import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  STUDI_KASUS_STATUS_LIST,
  type StudiKasusGuruItem,
  type StudiKasusStatus,
} from '../data/sheets';
import {
  deleteStudiKasusGuru,
  fetchStudiKasusGuru,
  SUPABASE_STUDI_KASUS_SQL,
  updateStudiKasusStatus,
} from '../data/supabaseDb';

export function StudiKasusManager() {
  const [rows, setRows] = useState<StudiKasusGuruItem[]>([]);
  const [tableExists, setTableExists] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  const [filterStatus, setFilterStatus] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const loadRows = useCallback(async () => {
    setLoading(true);
    const res = await fetchStudiKasusGuru();
    setTableExists(res.exists);
    setRows(res.rows);
    if (res.exists && res.error) {
      setFeedback({ type: 'err', msg: `Gagal memuat pengajuan: ${res.error}` });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_STUDI_KASUS_SQL);
      setCopiedSql(true);
      setFeedback({
        type: 'ok',
        msg: 'SQL tabel studi_kasus_guru tersalin. Jalankan di Supabase Dashboard → SQL Editor.',
      });
      window.setTimeout(() => setCopiedSql(false), 2600);
    } catch {
      setFeedback({ type: 'err', msg: 'Gagal menyalin SQL ke clipboard.' });
    }
  };

  const handleStatusChange = async (id: number, nextStatus: StudiKasusStatus) => {
    setFeedback(null);
    const res = await updateStudiKasusStatus(id, nextStatus);
    if (res.error) {
      setFeedback({ type: 'err', msg: `Gagal mengubah status: ${res.error}` });
      return;
    }
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r)));
    setFeedback({ type: 'ok', msg: `Status pengajuan diperbarui menjadi "${nextStatus}".` });
  };

  const handleDelete = async (id: number) => {
    setConfirmDeleteId(null);
    const res = await deleteStudiKasusGuru(id);
    if (res.error) {
      setFeedback({ type: 'err', msg: `Gagal menghapus pengajuan: ${res.error}` });
      return;
    }
    setRows((prev) => prev.filter((r) => r.id !== id));
    setFeedback({ type: 'ok', msg: 'Pengajuan studi kasus berhasil dihapus.' });
  };

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterStatus !== 'Semua' && (r.status || 'Menunggu Review') !== filterStatus) {
        return false;
      }
      if (!q) return true;
      return (
        r.nama_guru.toLowerCase().includes(q) ||
        r.nama_aplikasi.toLowerCase().includes(q) ||
        r.deskripsi.toLowerCase().includes(q) ||
        r.fitur.toLowerCase().includes(q)
      );
    });
  }, [rows, filterStatus, searchQuery]);

  const counts = useMemo(() => {
    const total = rows.length;
    const menunggu = rows.filter((r) => (r.status || 'Menunggu Review') === 'Menunggu Review').length;
    const proses = rows.filter(
      (r) => r.status === 'Dikelompokkan' || r.status === 'Sedang Dikerjakan'
    ).length;
    const selesai = rows.filter((r) => r.status === 'Selesai').length;
    return { total, menunggu, proses, selesai };
  }, [rows]);

  const formatDate = (iso?: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <div className="skm-wrap">
      {feedback ? (
        <div className={`dash-feedback ${feedback.type}`}>
          {feedback.type === 'ok' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{feedback.msg}</span>
        </div>
      ) : null}

      {!tableExists ? (
        <div className="dash-alert warn">
          <AlertTriangle size={20} />
          <div className="dash-alert-body">
            <strong>
              Tabel <code>public.studi_kasus_guru</code> belum dibuat di Supabase.
            </strong>
            <p>
              Salin dan jalankan skrip SQL berikut satu kali di{' '}
              <strong>Supabase Dashboard → SQL Editor</strong> agar form pengajuan guru dari popup
              halaman depan langsung tersimpan dan tampil di sini.
            </p>
          </div>
          <div className="dash-btn-row">
            <button type="button" className="btn-primary" onClick={handleCopySql}>
              <Copy size={15} />
              <span>{copiedSql ? 'SQL Tersalin!' : 'Salin SQL Studi Kasus'}</span>
            </button>
            <button type="button" className="btn-ghost" onClick={() => void loadRows()}>
              <RefreshCw size={15} />
              <span>Cek Ulang</span>
            </button>
          </div>
        </div>
      ) : null}

      <div className="nm-kpi-grid">
        <div className="nm-kpi-card">
          <div>
            <span className="nm-kpi-label">Total Pengajuan</span>
            <strong className="nm-kpi-val">{counts.total}</strong>
          </div>
        </div>
        <div className="nm-kpi-card">
          <div>
            <span className="nm-kpi-label">Menunggu Review</span>
            <strong className="nm-kpi-val">{counts.menunggu}</strong>
          </div>
        </div>
        <div className="nm-kpi-card">
          <div>
            <span className="nm-kpi-label">Dikelompokkan / Proses</span>
            <strong className="nm-kpi-val">{counts.proses}</strong>
          </div>
        </div>
        <div className="nm-kpi-card">
          <div>
            <span className="nm-kpi-label">Selesai</span>
            <strong className="nm-kpi-val">{counts.selesai}</strong>
          </div>
        </div>
      </div>

      <section className="dash-card">
        <div className="dash-list-head">
          <div>
            <h2>Daftar Pengajuan Studi Kasus Guru</h2>
            <p>
              {filteredRows.length} pengajuan ditampilkan · Data masuk otomatis dari popup
              halaman utama.
            </p>
          </div>
          <div className="dash-btn-row">
            <button type="button" className="dash-icon-btn" onClick={handleCopySql} title="Salin SQL tabel">
              <Copy size={15} />
            </button>
            <button
              type="button"
              className="dash-icon-btn"
              onClick={() => void loadRows()}
              title="Muat ulang pengajuan"
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </div>

        <div className="dash-toolbar nm-toolbar">
          <div className="dash-search-box">
            <Search size={15} />
            <input
              type="text"
              placeholder="Cari nama guru, aplikasi, atau fitur..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            aria-label="Filter Status"
          >
            <option value="Semua">Semua Status</option>
            {STUDI_KASUS_STATUS_LIST.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="dash-empty">Memuat data pengajuan guru...</div>
        ) : filteredRows.length === 0 ? (
          <div className="dash-empty">
            {tableExists
              ? 'Belum ada pengajuan studi kasus yang masuk untuk filter ini.'
              : 'Jalankan SQL tabel studi_kasus_guru terlebih dahulu untuk mulai menerima pengajuan.'}
          </div>
        ) : (
          <div className="skm-card-list">
            {filteredRows.map((item) => {
              const id = Number(item.id);
              const currentStatus = item.status || 'Menunggu Review';
              return (
                <article key={id} className="skm-card">
                  <div className="skm-card-top">
                    <div>
                      <div className="skm-card-meta">
                        <span className="dash-mono-tag">{item.nama_guru}</span>
                        <span className="skm-date">{formatDate(item.created_at)}</span>
                      </div>
                      <h3>{item.nama_aplikasi}</h3>
                    </div>

                    <div className="skm-card-actions">
                      <select
                        value={currentStatus}
                        aria-label={`Status untuk ${item.nama_aplikasi}`}
                        onChange={(e) =>
                          void handleStatusChange(id, e.target.value as StudiKasusStatus)
                        }
                      >
                        {STUDI_KASUS_STATUS_LIST.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>

                      {confirmDeleteId === id ? (
                        <div className="dash-confirm-inline">
                          <button
                            type="button"
                            className="dash-btn-danger-sm"
                            onClick={() => void handleDelete(id)}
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
                          title="Hapus pengajuan"
                          onClick={() => setConfirmDeleteId(id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="skm-card-body">
                    <div>
                      <span className="skm-detail-label">Deskripsi</span>
                      <p>{item.deskripsi}</p>
                    </div>
                    <div>
                      <span className="skm-detail-label">Fitur yang Diminta</span>
                      <p>{item.fitur}</p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
