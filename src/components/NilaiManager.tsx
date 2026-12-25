import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardList,
  LayoutGrid,
  Plus,
  RefreshCw,
  Save,
  Search,
  Table2,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { NilaiBulkUpload } from './NilaiBulkUpload';
import { NilaiMatrixSheet } from './NilaiMatrixSheet';
import {
  KELAS_LIST,
  normalizeKelas,
  normalizeSemester,
  type NilaiItem,
  SEMESTER_LIST,
  type Semester,
  type TugasItem,
} from '../data/sheets';
import {
  buildStudentKey,
  buildStudentSummaries,
  isRosterPlaceholder,
  normalizeKomponenKey,
  parseSkor,
  type StudentGradeSummary,
} from '../data/nilaiHelpers';
import {
  createSupabaseRow,
  deleteSupabaseRow,
  fetchSupabaseRowsDirect,
  updateSupabaseRow,
} from '../data/supabaseDb';

interface NilaiManagerProps {
  nilaiTableExists: boolean;
  onDataChanged?: () => void;
  onOpenMigration?: () => void;
}

const MANUAL_OPTION = '__MANUAL__';

export function NilaiManager({
  nilaiTableExists,
  onDataChanged,
  onOpenMigration,
}: NilaiManagerProps) {
  const [nilaiRows, setNilaiRows] = useState<NilaiItem[]>([]);
  const [tugasRows, setTugasRows] = useState<TugasItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Filters
  const [filterMapel, setFilterMapel] = useState<string>('Semua');
  const [filterKelas, setFilterKelas] = useState<string>('Semua');
  const [filterSemester, setFilterSemester] = useState<'Semua' | Semester>('Semua');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick Add / Update Form state
  const [formNisn, setFormNisn] = useState('');
  const [formNama, setFormNama] = useState('');
  const [formMapel, setFormMapel] = useState<'Informatika' | 'KKA'>('Informatika');
  const [formKelas, setFormKelas] = useState<string>('Kelas 10');
  const [formKompChoice, setFormKompChoice] = useState<string>('');
  const [formKompManual, setFormKompManual] = useState<string>('');
  const [formSkor, setFormSkor] = useState<string>('');
  const [savingForm, setSavingForm] = useState(false);

  // Selected student detail drawer/panel
  const [selectedStudentKey, setSelectedStudentKey] = useState<string | null>(null);
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [savingBatch, setSavingBatch] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [viewMode, setViewMode] = useState<'matrix' | 'detail'>('matrix');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [nRes, tRes] = await Promise.all([
        fetchSupabaseRowsDirect('nilai'),
        fetchSupabaseRowsDirect('tugas'),
      ]);
      setNilaiRows(nRes.rows as NilaiItem[]);
      setTugasRows(tRes.rows as TugasItem[]);
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal memuat data nilai & tugas.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (nilaiTableExists) {
      void loadAll();
    }
  }, [nilaiTableExists, loadAll]);

  // All unique students (across nilaiRows) for autocomplete / quick select
  const allStudents = useMemo(
    () => buildStudentSummaries(nilaiRows, tugasRows, filterSemester),
    [nilaiRows, tugasRows, filterSemester]
  );

  // Filtered student summaries for table
  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allStudents.filter((s) => {
      if (filterMapel !== 'Semua' && s.mapel !== filterMapel) return false;
      if (filterKelas !== 'Semua' && s.kelas !== filterKelas) return false;
      if (q && !s.nama.toLowerCase().includes(q) && !s.nisn.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allStudents, filterMapel, filterKelas, searchQuery]);

  // KPI metrics
  const kpiStats = useMemo(() => {
    const totalSiswa = filteredStudents.length;
    const totalEntri = filteredStudents.reduce((acc, s) => acc + s.rows.length, 0);
    const totalMissing = filteredStudents.reduce((acc, s) => acc + s.unfinishedTasks.length, 0);
    const avgOverall =
      totalSiswa > 0
        ? Math.round(filteredStudents.reduce((acc, s) => acc + s.rataRata, 0) / totalSiswa)
        : 0;
    return { totalSiswa, totalEntri, totalMissing, avgOverall };
  }, [filteredStudents]);

  // Relevant tasks for the Quick Add form
  const formAvailableTugas = useMemo(() => {
    return tugasRows.filter((t) => {
      const mMatch = (t.Mapel || '').trim().toLowerCase() === formMapel.toLowerCase();
      const kMatch = normalizeKelas(t.Kelas || '') === normalizeKelas(formKelas);
      if (!mMatch || !kMatch) return false;
      if (filterSemester !== 'Semua' && normalizeSemester(t.Semester) !== filterSemester) {
        return false;
      }
      return Boolean((t.Judul || '').trim());
    });
  }, [tugasRows, formMapel, formKelas, filterSemester]);

  // Keep formKompChoice valid when switching Mapel/Kelas
  useEffect(() => {
    if (formKompChoice === MANUAL_OPTION) return;
    const stillExists = formAvailableTugas.some((t) => (t.Judul || '').trim() === formKompChoice);
    if (!stillExists) {
      setFormKompChoice(
        formAvailableTugas.length > 0 ? (formAvailableTugas[0].Judul || '').trim() : MANUAL_OPTION
      );
    }
  }, [formAvailableTugas, formKompChoice]);

  // Auto-fill existing score if (NISN, Mapel, Komponen) already exists
  const activeKompName =
    formKompChoice === MANUAL_OPTION ? formKompManual.trim() : formKompChoice.trim();

  const existingMatchingRow = useMemo(() => {
    const nisn = formNisn.trim().toLowerCase();
    const kompKey = normalizeKomponenKey(activeKompName);
    if (!nisn || !kompKey) return null;
    return (
      nilaiRows.find(
        (r) =>
          (r.NISN || '').trim().toLowerCase() === nisn &&
          (r.Mapel || '').trim().toLowerCase() === formMapel.toLowerCase() &&
          normalizeKomponenKey(r.Komponen) === kompKey
      ) || null
    );
  }, [nilaiRows, formNisn, formMapel, activeKompName]);

  useEffect(() => {
    if (existingMatchingRow) {
      setFormSkor(String(existingMatchingRow.Skor ?? ''));
    }
  }, [existingMatchingRow]);

  const handleSelectExistingStudent = (studentKey: string) => {
    if (!studentKey) return;
    const found = allStudents.find((s) => s.key === studentKey);
    if (!found) return;
    setFormNisn(found.nisn);
    setFormNama(found.nama);
    setFormMapel(found.mapel === 'KKA' ? 'KKA' : 'Informatika');
    setFormKelas(found.kelas || 'Kelas 10');
  };

  const handleSaveSingle = async (e: FormEvent) => {
    e.preventDefault();
    const nisn = formNisn.trim();
    const nama = formNama.trim();
    const komponen = activeKompName;
    if (!nisn || !nama || !komponen) {
      setFeedback({ type: 'err', msg: 'NISN, Nama Siswa, dan Komponen Penilaian wajib diisi.' });
      return;
    }

    const skorNum = parseSkor(formSkor);
    setSavingForm(true);
    setFeedback(null);

    const payload: NilaiItem = {
      NISN: nisn,
      Nama: nama,
      Mapel: formMapel,
      Kelas: formKelas,
      Komponen: komponen,
      Skor: String(skorNum),
    };

    const res =
      existingMatchingRow && existingMatchingRow.id != null
        ? await updateSupabaseRow('nilai', existingMatchingRow.id, payload)
        : await createSupabaseRow('nilai', payload);

    setSavingForm(false);

    if (res.error) {
      setFeedback({ type: 'err', msg: `Gagal menyimpan nilai: ${res.error}` });
      return;
    }

    setFeedback({
      type: 'ok',
      msg: existingMatchingRow
        ? `Nilai "${komponen}" untuk ${nama} berhasil diperbarui menjadi ${skorNum}.`
        : `Nilai "${komponen}" (${skorNum}) untuk ${nama} berhasil ditambahkan.`,
    });
    setFormSkor('');
    if (formKompChoice === MANUAL_OPTION) {
      setFormKompManual('');
    }
    await loadAll();
    onDataChanged?.();
  };

  // Currently selected student in detail panel
  const selectedStudent: StudentGradeSummary | null = useMemo(() => {
    if (!selectedStudentKey) return null;
    return allStudents.find((s) => s.key === selectedStudentKey) || null;
  }, [allStudents, selectedStudentKey]);

  const selectedStudentTugas = useMemo(() => {
    if (!selectedStudent) return [];
    return tugasRows.filter((t) => {
      const mMatch =
        (t.Mapel || '').trim().toLowerCase() === selectedStudent.mapel.toLowerCase();
      const kMatch = normalizeKelas(t.Kelas || '') === normalizeKelas(selectedStudent.kelas);
      if (!mMatch || !kMatch) return false;
      if (filterSemester !== 'Semua' && normalizeSemester(t.Semester) !== filterSemester) {
        return false;
      }
      return Boolean((t.Judul || '').trim());
    });
  }, [selectedStudent, tugasRows, filterSemester]);

  const selectedStudentManualRows = useMemo(() => {
    if (!selectedStudent) return [];
    const taskKeys = new Set(selectedStudentTugas.map((t) => normalizeKomponenKey(t.Judul)));
    return selectedStudent.rows.filter(
      (r) => !taskKeys.has(normalizeKomponenKey(r.Komponen)) && !isRosterPlaceholder(r.Komponen)
    );
  }, [selectedStudent, selectedStudentTugas]);

  const openStudentPanel = (student: StudentGradeSummary) => {
    setSelectedStudentKey(student.key);
    const initialDrafts: Record<string, string> = {};
    student.rows.forEach((r) => {
      initialDrafts[normalizeKomponenKey(r.Komponen)] = String(r.Skor ?? '');
    });
    setDraftScores(initialDrafts);
  };

  // Sync draft scores when student selection or semester filter changes
  useEffect(() => {
    if (!selectedStudent) return;
    const nextDrafts: Record<string, string> = {};
    selectedStudent.rows.forEach((r) => {
      nextDrafts[normalizeKomponenKey(r.Komponen)] = String(r.Skor ?? '');
    });
    setDraftScores(nextDrafts);
  }, [selectedStudentKey, selectedStudent]);

  const handleSaveBatch = async () => {
    if (!selectedStudent) return;
    setSavingBatch(true);
    setFeedback(null);

    let savedCount = 0;
    const errors: string[] = [];

    for (const tugas of selectedStudentTugas) {
      const title = (tugas.Judul || '').trim();
      const key = normalizeKomponenKey(title);
      const rawVal = draftScores[key];
      if (rawVal === undefined || rawVal.trim() === '') continue;

      const parsed = parseSkor(rawVal);
      const existing = selectedStudent.rows.find(
        (r) => normalizeKomponenKey(r.Komponen) === key
      );

      if (existing && parseSkor(existing.Skor) === parsed) {
        continue; // Unchanged
      }

      const payload: NilaiItem = {
        NISN: selectedStudent.nisn,
        Nama: selectedStudent.nama,
        Mapel: selectedStudent.mapel,
        Kelas: selectedStudent.kelas,
        Komponen: title,
        Skor: String(parsed),
      };

      const res =
        existing && existing.id != null
          ? await updateSupabaseRow('nilai', existing.id, payload)
          : await createSupabaseRow('nilai', payload);

      if (res.error) {
        errors.push(`${title}: ${res.error}`);
      } else {
        savedCount += 1;
      }
    }

    setSavingBatch(false);

    if (errors.length > 0) {
      setFeedback({ type: 'err', msg: `Beberapa nilai gagal disimpan (${errors[0]}).` });
    } else if (savedCount === 0) {
      setFeedback({ type: 'ok', msg: 'Tidak ada perubahan skor untuk disimpan.' });
    } else {
      setFeedback({
        type: 'ok',
        msg: `${savedCount} nilai aktivitas untuk ${selectedStudent.nama} berhasil disimpan.`,
      });
    }

    await loadAll();
    onDataChanged?.();
  };

  const handleDeleteEntry = async (row: NilaiItem) => {
    if (row.id == null) return;
    setConfirmDeleteId(null);
    const res = await deleteSupabaseRow('nilai', row.id);
    if (res.error) {
      setFeedback({ type: 'err', msg: `Gagal menghapus nilai: ${res.error}` });
      return;
    }
    setFeedback({ type: 'ok', msg: `Entri nilai "${row.Komponen}" berhasil dihapus.` });
    await loadAll();
    onDataChanged?.();
  };

  if (!nilaiTableExists) {
    return (
      <div className="dash-alert warn">
        <AlertTriangle size={20} />
        <div className="dash-alert-body">
          <strong>
            Tabel <code>public.nilai</code> belum dibuat di Supabase.
          </strong>
          <p>
            Jalankan skrip SQL di tab Analisis &amp; Migrasi terlebih dahulu agar pengolahan nilai
            bisa menyimpan langsung ke database.
          </p>
        </div>
        {onOpenMigration ? (
          <button type="button" className="btn-primary" onClick={onOpenMigration}>
            Buka Analisis &amp; Migrasi →
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="nm-wrap">
      {feedback ? (
        <div className={`dash-feedback ${feedback.type}`}>
          {feedback.type === 'ok' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{feedback.msg}</span>
        </div>
      ) : null}

      {/* KPI Summary Strip */}
      <div className="nm-kpi-grid">
        <div className="nm-kpi-card">
          <span className="nm-kpi-ico navy" aria-hidden="true">
            <Users size={18} />
          </span>
          <div>
            <span className="nm-kpi-label">Siswa Terdata</span>
            <strong className="nm-kpi-val">{kpiStats.totalSiswa}</strong>
          </div>
        </div>
        <div className="nm-kpi-card">
          <span className="nm-kpi-ico gold" aria-hidden="true">
            <Award size={18} />
          </span>
          <div>
            <span className="nm-kpi-label">Rata-rata Kelas</span>
            <strong className="nm-kpi-val">{kpiStats.avgOverall}</strong>
          </div>
        </div>
        <div className="nm-kpi-card">
          <span className="nm-kpi-ico sky" aria-hidden="true">
            <ClipboardList size={18} />
          </span>
          <div>
            <span className="nm-kpi-label">Total Entri Nilai</span>
            <strong className="nm-kpi-val">{kpiStats.totalEntri}</strong>
          </div>
        </div>
        <div className="nm-kpi-card">
          <span className="nm-kpi-ico warn" aria-hidden="true">
            <AlertTriangle size={18} />
          </span>
          <div>
            <span className="nm-kpi-label">Tugas Belum Dikerjakan</span>
            <strong className="nm-kpi-val">{kpiStats.totalMissing}</strong>
          </div>
        </div>
      </div>

      {/* Prominent Bulk Upload + View Mode Action Bar */}
      <div className="nm-top-action-bar">
        <div className="nmx-view-switch" role="tablist" aria-label="Mode tampilan pengolahan nilai">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'matrix'}
            className={`nmx-view-btn${viewMode === 'matrix' ? ' active' : ''}`}
            onClick={() => setViewMode('matrix')}
          >
            <Table2 size={15} />
            <span>Matriks TP / Aktivitas</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'detail'}
            className={`nmx-view-btn${viewMode === 'detail' ? ' active' : ''}`}
            onClick={() => setViewMode('detail')}
          >
            <LayoutGrid size={15} />
            <span>Input Satuan &amp; Rekap</span>
          </button>
        </div>

        <button
          type="button"
          className={`nm-upload-toggle-btn${showBulkUpload ? ' active' : ''}`}
          onClick={() => setShowBulkUpload((prev) => !prev)}
        >
          <Upload size={16} />
          <span>{showBulkUpload ? 'Tutup Panel Upload' : 'Upload Massal Siswa & Nilai'}</span>
        </button>
      </div>

      {showBulkUpload ? (
        <NilaiBulkUpload
          existingRows={nilaiRows}
          onClose={() => setShowBulkUpload(false)}
          onSuccess={async (msg) => {
            setFeedback({ type: 'ok', msg });
            await loadAll();
            onDataChanged?.();
          }}
        />
      ) : null}

      {viewMode === 'matrix' ? (
        <NilaiMatrixSheet
          nilaiRows={nilaiRows}
          tugasRows={tugasRows}
          students={filteredStudents}
          filterMapel={filterMapel}
          filterKelas={filterKelas}
          filterSemester={filterSemester}
          searchQuery={searchQuery}
          onFilterMapelChange={setFilterMapel}
          onFilterKelasChange={setFilterKelas}
          onFilterSemesterChange={setFilterSemester}
          onSearchQueryChange={setSearchQuery}
          onReload={loadAll}
          onSaved={async (msg) => {
            setFeedback({ type: 'ok', msg });
            await loadAll();
            onDataChanged?.();
          }}
          onError={(msg) => setFeedback({ type: 'err', msg })}
        />
      ) : (
      <div className="nm-main-grid">
        {/* Form Tambah / Update Nilai Cepat */}
        <section className="dash-card nm-form-card">
          <div className="dash-card-head">
            <div>
              <h2>Tambah / Perbarui Nilai</h2>
              <p>Total &amp; rata-rata langsung tersinkron ke halaman Cek Nilai siswa.</p>
            </div>
          </div>

          <form className="dash-form" onSubmit={handleSaveSingle}>
            {allStudents.length > 0 ? (
              <div>
                <label htmlFor="nm-pick-student">Pilih Siswa yang Sudah Ada (opsional)</label>
                <select
                  id="nm-pick-student"
                  value={
                    formNisn
                      ? buildStudentKey(formNisn, formMapel)
                      : ''
                  }
                  onChange={(e) => handleSelectExistingStudent(e.target.value)}
                >
                  <option value="">— Ketik siswa baru atau pilih dari daftar —</option>
                  {allStudents.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.nama} ({s.kelas} · {s.mapel} · {s.nisn})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="dash-row-2">
              <div>
                <label htmlFor="nm-nisn">NISN / No. Induk</label>
                <input
                  id="nm-nisn"
                  type="text"
                  required
                  placeholder="cth: 3312001"
                  value={formNisn}
                  onChange={(e) => setFormNisn(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="nm-nama">Nama Siswa</label>
                <input
                  id="nm-nama"
                  type="text"
                  required
                  placeholder="cth: Ahmad Fauzan"
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                />
              </div>
            </div>

            <div className="dash-row-2">
              <div>
                <label htmlFor="nm-mapel">Mapel</label>
                <select
                  id="nm-mapel"
                  value={formMapel}
                  onChange={(e) => setFormMapel(e.target.value as 'Informatika' | 'KKA')}
                >
                  <option value="Informatika">Informatika</option>
                  <option value="KKA">KKA</option>
                </select>
              </div>
              <div>
                <label htmlFor="nm-kelas">Kelas</label>
                <select
                  id="nm-kelas"
                  value={formKelas}
                  onChange={(e) => setFormKelas(e.target.value)}
                >
                  {KELAS_LIST.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="nm-komp">Komponen Penilaian / Aktivitas</label>
              <select
                id="nm-komp"
                value={formKompChoice}
                onChange={(e) => setFormKompChoice(e.target.value)}
              >
                {formAvailableTugas.map((t) => {
                  const title = (t.Judul || '').trim();
                  return (
                    <option key={t.id || title} value={title}>
                      [{t.Jenis || 'Tugas'} · {normalizeSemester(t.Semester)}] {title}
                    </option>
                  );
                })}
                <option value={MANUAL_OPTION}>+ Komponen Lainnya (ketik manual)</option>
              </select>
            </div>

            {formKompChoice === MANUAL_OPTION ? (
              <div>
                <label htmlFor="nm-komp-manual">Nama Komponen Manual</label>
                <input
                  id="nm-komp-manual"
                  type="text"
                  required
                  placeholder="cth: UTS, UAS, Keaktifan, Proyek Akhir"
                  value={formKompManual}
                  onChange={(e) => setFormKompManual(e.target.value)}
                />
              </div>
            ) : null}

            <div>
              <label htmlFor="nm-skor">
                Skor (0–100)
                {existingMatchingRow ? (
                  <span className="nm-inline-note"> · Memperbarui skor sebelumnya ({existingMatchingRow.Skor})</span>
                ) : null}
              </label>
              <input
                id="nm-skor"
                type="number"
                min={0}
                max={100}
                required
                placeholder="0 - 100"
                value={formSkor}
                onChange={(e) => setFormSkor(e.target.value)}
              />
              <span className="nm-field-hint">
                Isi <strong>0</strong> jika siswa belum mengerjakan tugas agar otomatis tampil di
                daftar <strong>Belum Dikerjakan</strong>.
              </span>
            </div>

            <button type="submit" className="btn-primary dash-submit" disabled={savingForm}>
              {existingMatchingRow ? <Save size={16} /> : <Plus size={16} />}
              <span>
                {savingForm
                  ? 'Menyimpan...'
                  : existingMatchingRow
                    ? 'Perbarui Nilai'
                    : 'Tambahkan Nilai'}
              </span>
            </button>
          </form>
        </section>

        {/* Tabel Rekap Total & Progres Siswa */}
        <section className="dash-card nm-table-card">
          <div className="dash-list-head">
            <div>
              <h2>Rekap Total &amp; Aktivitas Siswa</h2>
              <p>
                {filteredStudents.length} siswa · Klik <strong>Kelola Nilai</strong> untuk isi
                skor seluruh tugas per siswa sekaligus.
              </p>
            </div>
            <button
              type="button"
              className="dash-icon-btn"
              onClick={() => void loadAll()}
              title="Muat ulang data nilai"
            >
              <RefreshCw size={15} />
            </button>
          </div>

          <div className="dash-toolbar nm-toolbar">
            <div className="dash-search-box">
              <Search size={15} />
              <input
                type="text"
                placeholder="Cari nama atau NISN..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <select
              value={filterMapel}
              onChange={(e) => setFilterMapel(e.target.value)}
              aria-label="Filter Mapel"
            >
              <option value="Semua">Semua Mapel</option>
              <option value="Informatika">Informatika</option>
              <option value="KKA">KKA</option>
            </select>
            <select
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
              aria-label="Filter Kelas"
            >
              <option value="Semua">Semua Kelas</option>
              {KELAS_LIST.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
            <select
              value={filterSemester}
              onChange={(e) => setFilterSemester(e.target.value as 'Semua' | Semester)}
              aria-label="Filter Semester"
            >
              <option value="Semua">Semua Semester</option>
              {SEMESTER_LIST.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Detail Panel Kelola Nilai per Siswa */}
          {selectedStudent ? (
            <div className="nm-student-panel">
              <div className="nm-student-panel-head">
                <div>
                  <h3>
                    {selectedStudent.nama}{' '}
                    <span className="dash-mono-tag">NISN {selectedStudent.nisn}</span>
                  </h3>
                  <p>
                    {selectedStudent.mapel} · {selectedStudent.kelas} · Total:{' '}
                    <strong>{selectedStudent.totalSkor}</strong> · Rata-rata:{' '}
                    <strong>{selectedStudent.rataRata}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  className="dash-icon-btn"
                  onClick={() => setSelectedStudentKey(null)}
                  title="Tutup panel siswa"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="nm-student-tasks">
                <div className="nm-subhead">
                  <span>
                    Daftar Tugas &amp; Kuis ({selectedStudent.completedTasks.length}/
                    {selectedStudent.totalTasks} selesai)
                  </span>
                  <button
                    type="button"
                    className="btn-primary nm-batch-btn"
                    onClick={() => void handleSaveBatch()}
                    disabled={savingBatch || selectedStudentTugas.length === 0}
                  >
                    <Save size={14} />
                    <span>{savingBatch ? 'Menyimpan...' : 'Simpan Semua'}</span>
                  </button>
                </div>

                {selectedStudentTugas.length === 0 ? (
                  <p className="nm-empty-mini">
                    Belum ada data tugas untuk {selectedStudent.mapel} · {selectedStudent.kelas}
                    {filterSemester !== 'Semua' ? ` · ${filterSemester}` : ''}.
                  </p>
                ) : (
                  <div className="nm-task-list">
                    {selectedStudentTugas.map((t) => {
                      const title = (t.Judul || '').trim();
                      const key = normalizeKomponenKey(title);
                      const val = draftScores[key] ?? '';
                      const numVal = val.trim() === '' ? null : parseSkor(val);
                      const isDone = numVal !== null && numVal > 0;
                      const matchedRow = selectedStudent.rows.find(
                        (r) => normalizeKomponenKey(r.Komponen) === key
                      );
                      return (
                        <div
                          key={t.id || title}
                          className={`nm-task-row${isDone ? ' done' : ' pending'}`}
                        >
                          <div className="nm-task-info">
                            <span className="dash-mono-tag">
                              {t.Jenis || 'Tugas'} · {normalizeSemester(t.Semester)}
                            </span>
                            <strong>{title}</strong>
                            <span className={`nm-task-status ${isDone ? 'ok' : 'warn'}`}>
                              {isDone
                                ? 'Selesai / Sudah dinilai'
                                : numVal === 0
                                  ? 'Skor 0 — Belum dikerjakan'
                                  : 'Belum ada nilai'}
                            </span>
                          </div>
                          <div className="nm-task-actions">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              placeholder="—"
                              value={val}
                              aria-label={`Skor untuk ${title}`}
                              onChange={(e) =>
                                setDraftScores((prev) => ({
                                  ...prev,
                                  [key]: e.target.value,
                                }))
                              }
                            />
                            {matchedRow?.id != null ? (
                              confirmDeleteId === matchedRow.id ? (
                                <div className="dash-confirm-inline">
                                  <button
                                    type="button"
                                    className="dash-btn-danger-sm"
                                    onClick={() => void handleDeleteEntry(matchedRow)}
                                  >
                                    Hapus
                                  </button>
                                  <button
                                    type="button"
                                    className="dash-btn-ghost-sm"
                                    onClick={() => setConfirmDeleteId(null)}
                                  >
                                    Batal
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  className="dash-icon-btn danger"
                                  title="Hapus nilai ini"
                                  onClick={() => setConfirmDeleteId(matchedRow.id ?? null)}
                                >
                                  <Trash2 size={14} />
                                </button>
                              )
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {selectedStudentManualRows.length > 0 ? (
                <div className="nm-manual-section">
                  <div className="nm-subhead">
                    <span>Komponen Nilai Lainnya ({selectedStudentManualRows.length})</span>
                  </div>
                  <div className="nm-task-list">
                    {selectedStudentManualRows.map((row) => (
                      <div key={row.id || row.Komponen} className="nm-task-row done">
                        <div className="nm-task-info">
                          <strong>{row.Komponen}</strong>
                          <span className="nm-task-status ok">Komponen manual</span>
                        </div>
                        <div className="nm-task-actions">
                          <span className="dash-score-hi nm-manual-score">{row.Skor}</span>
                          {row.id != null ? (
                            confirmDeleteId === row.id ? (
                              <div className="dash-confirm-inline">
                                <button
                                  type="button"
                                  className="dash-btn-danger-sm"
                                  onClick={() => void handleDeleteEntry(row)}
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  className="dash-btn-ghost-sm"
                                  onClick={() => setConfirmDeleteId(null)}
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="dash-icon-btn danger"
                                title="Hapus nilai ini"
                                onClick={() => setConfirmDeleteId(row.id ?? null)}
                              >
                                <Trash2 size={14} />
                              </button>
                            )
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {loading ? (
            <div className="dash-empty">Memuat data rekap nilai siswa...</div>
          ) : filteredStudents.length === 0 ? (
            <div className="dash-empty">
              Belum ada data nilai untuk filter ini. Tambahkan nilai siswa melalui form di samping.
            </div>
          ) : (
            <div className="dash-table-scroll">
              <table className="dash-table">
                <thead>
                  <tr>
                    <th>Siswa</th>
                    <th>Mapel / Kelas</th>
                    <th>Total &amp; Rata-rata</th>
                    <th>Aktivitas &amp; Belum Dikerjakan</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((s) => {
                    const pct =
                      s.totalTasks > 0
                        ? Math.round((s.completedTasks.length / s.totalTasks) * 100)
                        : 100;
                    const isSelected = selectedStudentKey === s.key;
                    return (
                      <tr key={s.key} className={isSelected ? 'nm-row-active' : undefined}>
                        <td>
                          <strong>{s.nama}</strong>
                          <div className="dash-cell-sub">NISN {s.nisn}</div>
                        </td>
                        <td>
                          <strong>{s.mapel}</strong>
                          <div className="dash-cell-sub">{s.kelas}</div>
                        </td>
                        <td>
                          <div className="nm-score-cell">
                            <span className="nm-total-num">{s.totalSkor}</span>
                            <span className="dash-cell-sub">
                              Rata-rata <strong>{s.rataRata}</strong> (
                              {s.rows.filter((r) => !isRosterPlaceholder(r.Komponen)).length}{' '}
                              komponen)
                            </span>
                          </div>
                        </td>
                        <td>
                          {s.totalTasks === 0 ? (
                            <span className="dash-cell-sub">Tidak ada tugas terdaftar</span>
                          ) : (
                            <div className="nm-prog-cell">
                              <div className="nm-prog-top">
                                <span>
                                  {s.completedTasks.length}/{s.totalTasks} selesai
                                </span>
                                <span
                                  className={
                                    s.unfinishedTasks.length > 0 ? 'nm-miss-count' : 'nm-all-done'
                                  }
                                >
                                  {s.unfinishedTasks.length > 0
                                    ? `${s.unfinishedTasks.length} belum`
                                    : 'Lengkap'}
                                </span>
                              </div>
                              <div className="nm-prog-track" aria-hidden="true">
                                <div
                                  className={`nm-prog-fill${s.unfinishedTasks.length === 0 ? ' complete' : ''}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              {s.unfinishedTasks.length > 0 ? (
                                <div className="nm-miss-preview">
                                  {s.unfinishedTasks
                                    .slice(0, 2)
                                    .map((u) => u.tugas.Judul)
                                    .join(', ')}
                                  {s.unfinishedTasks.length > 2
                                    ? ` +${s.unfinishedTasks.length - 2} lainnya`
                                    : ''}
                                </div>
                              ) : null}
                            </div>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`nm-manage-btn${isSelected ? ' active' : ''}`}
                            onClick={() => openStudentPanel(s)}
                          >
                            {isSelected ? 'Sedang Dibuka' : 'Kelola Nilai'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
      )}
    </div>
  );
}
