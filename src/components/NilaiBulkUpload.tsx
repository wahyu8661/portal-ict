import { type ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import {
  KELAS_LIST,
  normalizeKelas,
  type NilaiItem,
} from '../data/sheets';
import {
  normalizeKomponenKey,
  parseSkor,
  ROSTER_PLACEHOLDER_KOMPONEN,
} from '../data/nilaiHelpers';
import { bulkInsertNilaiRows, updateSupabaseRow } from '../data/supabaseDb';

interface NilaiBulkUploadProps {
  existingRows: NilaiItem[];
  onClose: () => void;
  onSuccess: (message: string) => Promise<void> | void;
}

interface ParsedPreviewRow {
  lineNo: number;
  nisn: string;
  nama: string;
  kelas: string;
  mapel: 'Informatika' | 'KKA';
  komponen: string;
  skor: number;
  status: 'new' | 'update' | 'skip' | 'error';
  reason?: string;
  existingId?: number;
}

const ROMAN_KELAS_MAP: Record<string, string> = {
  vii: 'Kelas 7',
  viii: 'Kelas 8',
  ix: 'Kelas 9',
  x: 'Kelas 10',
  xi: 'Kelas 11',
  xii: 'Kelas 12',
};

function smartNormalizeKelas(raw: string, fallbackKelas: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return fallbackKelas;

  const direct = normalizeKelas(trimmed);
  if (KELAS_LIST.includes(direct)) return direct;

  // Match bare digits or labels like "10", "10 Ikhwan", "Kelas 11 Akhwat", "Kls 8"
  const numMatch = trimmed.match(/(?:kelas|kls|k)?\s*(7|8|9|10|11|12)\b/i);
  if (numMatch) return `Kelas ${numMatch[1]}`;

  // Match Roman numerals like "X", "XI", "XII", "X IPA"
  const romanMatch = trimmed.match(/^(xii|xi|x|ix|viii|vii)\b/i);
  if (romanMatch) {
    const mapped = ROMAN_KELAS_MAP[romanMatch[1].toLowerCase()];
    if (mapped) return mapped;
  }

  return trimmed;
}

function smartNormalizeMapel(raw: string, fallback: 'Informatika' | 'KKA'): 'Informatika' | 'KKA' {
  const lower = raw.trim().toLowerCase();
  if (!lower) return fallback;
  if (lower.includes('kka') || lower.includes('koding') || lower.includes('ai')) return 'KKA';
  if (lower.includes('inf')) return 'Informatika';
  return fallback;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function detectDelimiter(sampleLines: string[]): string {
  const text = sampleLines.slice(0, 5).join('\n');
  const tabs = (text.match(/\t/g) || []).length;
  const semis = (text.match(/;/g) || []).length;
  const commas = (text.match(/,/g) || []).length;
  if (tabs >= semis && tabs >= commas && tabs > 0) return '\t';
  if (semis >= commas && semis > 0) return ';';
  return ',';
}

function generateAutoNisn(nama: string, kelas: string, index: number): string {
  const num = kelas.match(/\d+/)?.[0] || '00';
  const clean = nama
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 6)
    .toUpperCase();
  return `${num}-${clean || 'SISWA'}-${String(index).padStart(2, '0')}`;
}

export function NilaiBulkUpload({
  existingRows,
  onClose,
  onSuccess,
}: NilaiBulkUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [rawText, setRawText] = useState('');
  const [defaultMapel, setDefaultMapel] = useState<'Informatika' | 'KKA'>('Informatika');
  const [defaultKelas, setDefaultKelas] = useState<string>('Kelas 10');
  const [defaultKomponen, setDefaultKomponen] = useState<string>(ROSTER_PLACEHOLDER_KOMPONEN);
  const [updateExisting, setUpdateExisting] = useState<boolean>(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Index existing rows for instant duplicate detection
  const existingMap = useMemo(() => {
    const map = new Map<string, NilaiItem>();
    existingRows.forEach((r) => {
      const key = `${(r.NISN || '').trim().toLowerCase()}__${(r.Mapel || '')
        .trim()
        .toLowerCase()}__${normalizeKomponenKey(r.Komponen)}`;
      map.set(key, r);
    });
    return map;
  }, [existingRows]);

  // Parse rawText into structured preview rows
  const parsedRows = useMemo<ParsedPreviewRow[]>(() => {
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.replace(/^\uFEFF/, '').trim())
      .filter((l) => l.length > 0);

    if (lines.length === 0) return [];

    const delimiter = detectDelimiter(lines);
    const firstCols = splitDelimitedLine(lines[0], delimiter).map((c) => c.toLowerCase());

    const hasHeader = firstCols.some(
      (c) =>
        c === 'nama' ||
        c.includes('nama siswa') ||
        c === 'nisn' ||
        c.includes('no induk') ||
        c === 'kelas' ||
        c === 'komponen' ||
        c === 'skor' ||
        c === 'nilai'
    );

    const findIdx = (patterns: string[]) =>
      firstCols.findIndex((col) => patterns.some((p) => col.includes(p)));

    let idxNisn = hasHeader ? findIdx(['nisn', 'induk', 'nis']) : -1;
    let idxNama = hasHeader ? findIdx(['nama']) : -1;
    let idxKelas = hasHeader ? findIdx(['kelas', 'rombel', 'kls']) : -1;
    let idxMapel = hasHeader ? findIdx(['mapel', 'pelajaran']) : -1;
    let idxKomponen = hasHeader ? findIdx(['komponen', 'tugas', 'aktivitas', 'penilaian']) : -1;
    let idxSkor = hasHeader ? findIdx(['skor', 'nilai', 'angka']) : -1;

    const startLine = hasHeader ? 1 : 0;

    // Fallback positional mapping when there is no header row
    if (!hasHeader) {
      const colCount = firstCols.length;
      if (colCount >= 6) {
        idxNisn = 0;
        idxNama = 1;
        idxKelas = 2;
        idxMapel = 3;
        idxKomponen = 4;
        idxSkor = 5;
      } else if (colCount === 4) {
        idxNisn = 0;
        idxNama = 1;
        idxKelas = 2;
        idxMapel = 3;
      } else if (colCount === 3) {
        // Detect if col 0 looks like NISN (mostly digits) or Nama
        const looksLikeNisn = /^\d{4,}$/.test(firstCols[0].replace(/[\s-]/g, ''));
        if (looksLikeNisn) {
          idxNisn = 0;
          idxNama = 1;
          idxKelas = 2;
        } else {
          idxNama = 0;
          idxKelas = 1;
          idxMapel = 2;
        }
      } else if (colCount === 2) {
        idxNama = 0;
        idxKelas = 1;
      } else {
        idxNama = 0;
      }
    }

    const results: ParsedPreviewRow[] = [];
    const seenBatchKeys = new Set<string>();
    const cleanDefaultKomp = defaultKomponen.trim() || ROSTER_PLACEHOLDER_KOMPONEN;

    for (let i = startLine; i < lines.length; i += 1) {
      const cols = splitDelimitedLine(lines[i], delimiter);
      const rawNama = idxNama >= 0 ? (cols[idxNama] || '').trim() : '';
      const rawNisn = idxNisn >= 0 ? (cols[idxNisn] || '').trim() : '';
      const rawKelas = idxKelas >= 0 ? (cols[idxKelas] || '').trim() : '';
      const rawMapel = idxMapel >= 0 ? (cols[idxMapel] || '').trim() : '';
      const rawKomp = idxKomponen >= 0 ? (cols[idxKomponen] || '').trim() : '';
      const rawSkor = idxSkor >= 0 ? (cols[idxSkor] || '').trim() : '';

      if (!rawNama && !rawNisn) continue;

      const kelas = smartNormalizeKelas(rawKelas, defaultKelas);
      const mapel = smartNormalizeMapel(rawMapel, defaultMapel);
      const komponen = rawKomp || cleanDefaultKomp;
      const skor = rawSkor !== '' ? parseSkor(rawSkor) : 0;

      if (!rawNama) {
        results.push({
          lineNo: i + 1,
          nisn: rawNisn,
          nama: '',
          kelas,
          mapel,
          komponen,
          skor,
          status: 'error',
          reason: 'Nama siswa kosong',
        });
        continue;
      }

      const finalNisn = rawNisn || generateAutoNisn(rawNama, kelas, i + 1);
      const dupKey = `${finalNisn.toLowerCase()}__${mapel.toLowerCase()}__${normalizeKomponenKey(
        komponen
      )}`;

      if (seenBatchKeys.has(dupKey)) {
        results.push({
          lineNo: i + 1,
          nisn: finalNisn,
          nama: rawNama,
          kelas,
          mapel,
          komponen,
          skor,
          status: 'skip',
          reason: 'Duplikat di dalam file',
        });
        continue;
      }
      seenBatchKeys.add(dupKey);

      const existing = existingMap.get(dupKey);
      if (existing) {
        results.push({
          lineNo: i + 1,
          nisn: finalNisn,
          nama: rawNama,
          kelas,
          mapel,
          komponen,
          skor,
          status: updateExisting ? 'update' : 'skip',
          reason: updateExisting ? `Timpa skor (${existing.Skor} → ${skor})` : 'Sudah terdaftar',
          existingId: existing.id,
        });
      } else {
        results.push({
          lineNo: i + 1,
          nisn: finalNisn,
          nama: rawNama,
          kelas,
          mapel,
          komponen,
          skor,
          status: 'new',
          reason: rawNisn ? undefined : 'ID otomatis (NISN kosong)',
        });
      }
    }

    return results;
  }, [rawText, defaultMapel, defaultKelas, defaultKomponen, updateExisting, existingMap]);

  const stats = useMemo(() => {
    let addCount = 0;
    let updateCount = 0;
    let skipCount = 0;
    let errCount = 0;
    parsedRows.forEach((r) => {
      if (r.status === 'new') addCount += 1;
      else if (r.status === 'update') updateCount += 1;
      else if (r.status === 'skip') skipCount += 1;
      else errCount += 1;
    });
    return { addCount, updateCount, skipCount, errCount };
  }, [parsedRows]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      setRawText(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => {
      setErrorMsg('Gagal membaca file. Pastikan file berformat .csv atau .txt.');
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleDownloadTemplate = () => {
    const csvContent = [
      'NISN,Nama,Kelas,Mapel,Komponen,Skor',
      `3312001,Ahmad Fauzan,${defaultKelas},${defaultMapel},${ROSTER_PLACEHOLDER_KOMPONEN},0`,
      `3312002,Aisyah Putri,${defaultKelas},${defaultMapel},${ROSTER_PLACEHOLDER_KOMPONEN},0`,
      `3312003,Budi Santoso,${defaultKelas},${defaultMapel},${ROSTER_PLACEHOLDER_KOMPONEN},0`,
    ].join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `template-upload-siswa-${defaultKelas.toLowerCase().replace(/\s+/g, '-')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImport = async () => {
    const toInsert = parsedRows.filter((r) => r.status === 'new');
    const toUpdate = parsedRows.filter((r) => r.status === 'update' && r.existingId != null);

    if (toInsert.length === 0 && toUpdate.length === 0) {
      setErrorMsg('Tidak ada data baru atau pembaruan untuk diunggah.');
      return;
    }

    setImporting(true);
    setErrorMsg(null);

    let inserted = 0;
    let updated = 0;
    const errors: string[] = [];

    if (toInsert.length > 0) {
      const insertItems: NilaiItem[] = toInsert.map((r) => ({
        NISN: r.nisn,
        Nama: r.nama,
        Kelas: r.kelas,
        Mapel: r.mapel,
        Komponen: r.komponen,
        Skor: String(r.skor),
      }));
      const res = await bulkInsertNilaiRows(insertItems);
      inserted = res.inserted;
      if (res.error) errors.push(res.error);
    }

    for (const r of toUpdate) {
      const res = await updateSupabaseRow('nilai', r.existingId!, {
        NISN: r.nisn,
        Nama: r.nama,
        Kelas: r.kelas,
        Mapel: r.mapel,
        Komponen: r.komponen,
        Skor: String(r.skor),
      });
      if (res.error) errors.push(`${r.nama}: ${res.error}`);
      else updated += 1;
    }

    setImporting(false);

    if (errors.length > 0) {
      setErrorMsg(`Sebagian data gagal disimpan: ${errors[0]}`);
      if (inserted > 0 || updated > 0) {
        await onSuccess(`${inserted} data baru ditambahkan, ${updated} diperbarui (dengan kendala).`);
      }
      return;
    }

    await onSuccess(
      `Upload berhasil! ${inserted} data baru ditambahkan${
        updated > 0 ? ` dan ${updated} data diperbarui` : ''
      }.`
    );
    setRawText('');
    setFileName(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onClose();
  };

  return (
    <section className="dash-card nbu-card">
      <div className="dash-card-head nbu-head">
        <div>
          <h2>Upload Massal Daftar Siswa &amp; Nilai</h2>
          <p>
            Upload file <strong>.CSV</strong> atau tempel langsung daftar nama &amp; kelas dari
            Excel / Google Sheets. Mendukung format <code>NISN, Nama, Kelas</code> maupun{' '}
            <code>Nama, Kelas</code> saja.
          </p>
        </div>
        <div className="nbu-head-actions">
          <button type="button" className="btn-ghost" onClick={handleDownloadTemplate}>
            <Download size={15} />
            <span>Unduh Template CSV</span>
          </button>
          <button type="button" className="dash-icon-btn" onClick={onClose} title="Tutup panel upload">
            <X size={16} />
          </button>
        </div>
      </div>

      {errorMsg ? (
        <div className="dash-feedback err" role="alert">
          <AlertTriangle size={16} />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      <div className="nbu-defaults-grid">
        <div>
          <label htmlFor="nbu-mapel">Mapel Default</label>
          <select
            id="nbu-mapel"
            value={defaultMapel}
            onChange={(e) => setDefaultMapel(e.target.value as 'Informatika' | 'KKA')}
          >
            <option value="Informatika">Informatika</option>
            <option value="KKA">KKA</option>
          </select>
        </div>
        <div>
          <label htmlFor="nbu-kelas">Kelas Default (jika kolom kosong)</label>
          <select
            id="nbu-kelas"
            value={defaultKelas}
            onChange={(e) => setDefaultKelas(e.target.value)}
          >
            {KELAS_LIST.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="nbu-komp">Komponen Awal (jika kosong)</label>
          <input
            id="nbu-komp"
            type="text"
            value={defaultKomponen}
            placeholder={ROSTER_PLACEHOLDER_KOMPONEN}
            onChange={(e) => setDefaultKomponen(e.target.value)}
          />
        </div>
      </div>

      <div className="nbu-input-grid">
        <div className="nbu-dropzone">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            id="nbu-file"
            onChange={handleFileChange}
            className="nbu-file-input"
          />
          <label htmlFor="nbu-file" className="nbu-dropzone-label">
            <FileSpreadsheet size={28} strokeWidth={1.8} aria-hidden="true" />
            <strong>{fileName || 'Pilih file CSV / TXT'}</strong>
            <span>Ekspor dari Excel atau Google Sheets (mendukung pemisah koma, titik koma, atau tab)</span>
          </label>
        </div>

        <div className="nbu-paste-wrap">
          <label htmlFor="nbu-paste">Atau tempel (copy-paste) langsung dari Excel / Sheets</label>
          <textarea
            id="nbu-paste"
            rows={5}
            placeholder={`Contoh:\nNISN\tNama\tKelas\n3312001\tAhmad Fauzan\tKelas 10\n3312002\tAisyah Putri\tKelas 10\n3312003\tBudi Santoso\tKelas 11`}
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              if (fileName) setFileName(null);
            }}
          />
        </div>
      </div>

      <div className="nbu-options-row">
        <label className="dash-checkbox">
          <input
            type="checkbox"
            checked={updateExisting}
            onChange={(e) => setUpdateExisting(e.target.checked)}
          />
          <span>Perbarui skor apabila siswa &amp; komponen yang sama sudah ada di database</span>
        </label>
      </div>

      {parsedRows.length > 0 ? (
        <div className="nbu-preview">
          <div className="nbu-preview-head">
            <div className="nbu-stats">
              <span className="nbu-stat ok">{stats.addCount} baru</span>
              {stats.updateCount > 0 ? (
                <span className="nbu-stat upd">{stats.updateCount} diperbarui</span>
              ) : null}
              {stats.skipCount > 0 ? (
                <span className="nbu-stat skip">{stats.skipCount} dilewati</span>
              ) : null}
              {stats.errCount > 0 ? (
                <span className="nbu-stat err">{stats.errCount} bermasalah</span>
              ) : null}
            </div>

            <button
              type="button"
              className="btn-primary"
              disabled={importing || stats.addCount + stats.updateCount === 0}
              onClick={() => void handleImport()}
            >
              <Upload size={16} />
              <span>
                {importing
                  ? 'Mengunggah ke Supabase...'
                  : `Upload ${stats.addCount + stats.updateCount} Data Sekarang`}
              </span>
            </button>
          </div>

          <div className="dash-table-scroll nbu-table-scroll">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Baris</th>
                  <th>NISN</th>
                  <th>Nama Siswa</th>
                  <th>Kelas &amp; Mapel</th>
                  <th>Komponen &amp; Skor</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {parsedRows.slice(0, 100).map((row) => (
                  <tr key={`${row.lineNo}-${row.nisn}`}>
                    <td>
                      <span className="dash-mono-tag">#{row.lineNo}</span>
                    </td>
                    <td className="nbu-mono">{row.nisn || '—'}</td>
                    <td>
                      <strong>{row.nama || '(kosong)'}</strong>
                    </td>
                    <td>
                      {row.kelas} · <span className="dash-cell-sub">{row.mapel}</span>
                    </td>
                    <td>
                      {row.komponen} — <strong>{row.skor}</strong>
                    </td>
                    <td>
                      <span className={`nbu-row-status ${row.status}`}>
                        {row.status === 'new' ? (
                          <>
                            <CheckCircle2 size={13} /> Baru
                          </>
                        ) : row.status === 'update' ? (
                          'Perbarui'
                        ) : row.status === 'skip' ? (
                          'Lewati'
                        ) : (
                          'Error'
                        )}
                      </span>
                      {row.reason ? <div className="dash-cell-sub">{row.reason}</div> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {parsedRows.length > 100 ? (
              <p className="nbu-more-note">
                Menampilkan 100 dari {parsedRows.length} baris pertama pada pratinjau. Seluruh baris
                valid akan tetap ikut diunggah.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
