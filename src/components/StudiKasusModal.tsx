import { type FormEvent, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Code2,
  Globe,
  LayoutTemplate,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { submitStudiKasusGuru } from '../data/supabaseDb';
import { SILKY_EASE } from './SmoothMotion';

interface StudiKasusModalProps {
  open: boolean;
  onClose: () => void;
}

type ModalView = 'info' | 'form' | 'success';

const REFERENSI_LIST = [
  {
    icon: Globe,
    title: 'Website Pembelajaran Mapel',
    desc: 'Ruang berbagi materi, tugas, dan aktivitas belajar siswa.',
  },
  {
    icon: LayoutTemplate,
    title: 'Landing Page PTI',
    desc: 'Pusat informasi terpadu agar tidak perlu buka tutup grup WA.',
  },
  {
    icon: Sparkles,
    title: 'Web / Aplikasi Khusus',
    desc: 'Alat bantu digital untuk kebutuhan atau aktivitas tertentu.',
  },
];

const INFO_TAMBAHAN = [
  'Batas pengajuan web/aplikasi adalah awal ajaran baru.',
  'Data dari bunda/ayah akan disortir terlebih dahulu, dikelompokkan, dan disesuaikan dengan tim/siswa pembuat.',
  'Pembelajaran dimulai awal semester dengan target penyelesaian awal–pertengahan Februari.',
  'Mohon kesediaan waktu apabila tim/siswa menghampiri untuk menggali atau mengonfirmasi kebutuhan web/app.',
];

export function StudiKasusModal({ open, onClose }: StudiKasusModalProps) {
  const [view, setView] = useState<ModalView>('info');
  const [namaGuru, setNamaGuru] = useState('');
  const [namaAplikasi, setNamaAplikasi] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [fitur, setFitur] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedAppName, setSubmittedAppName] = useState('');

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!namaGuru.trim() || !namaAplikasi.trim() || !deskripsi.trim() || !fitur.trim()) {
      setErrorMsg('Mohon lengkapi nama guru, rencana nama aplikasi, deskripsi, dan fitur yang diminta.');
      return;
    }

    setSubmitting(true);
    const res = await submitStudiKasusGuru({
      nama_guru: namaGuru,
      nama_aplikasi: namaAplikasi,
      deskripsi,
      fitur,
    });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Gagal mengirim pengajuan. Silakan coba lagi.');
      return;
    }

    setSubmittedAppName(namaAplikasi.trim());
    setNamaGuru('');
    setNamaAplikasi('');
    setDeskripsi('');
    setFitur('');
    setView('success');
  };

  const resetToForm = () => {
    setErrorMsg(null);
    setView('form');
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="sk-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sk-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: SILKY_EASE }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className="sk-modal-card"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.34, ease: SILKY_EASE }}
          >
            <div className="sk-modal-header">
              <div className="sk-modal-header-glow" aria-hidden="true" />
              <div className="sk-modal-header-top">
                <span className="sk-modal-kicker">
                  <Code2 size={14} strokeWidth={2.4} aria-hidden="true" />
                  Semester 2 · Studi Kasus Web &amp; App
                </span>
                <button
                  type="button"
                  className="sk-modal-close"
                  onClick={onClose}
                  aria-label="Tutup pemberitahuan"
                >
                  <X size={18} strokeWidth={2.4} />
                </button>
              </div>
              <h2 id="sk-modal-title" className="sk-modal-title">
                {view === 'form'
                  ? 'Form Pengajuan Studi Kasus Guru'
                  : view === 'success'
                    ? 'Pengajuan Berhasil Terkirim'
                    : 'Pengajuan Ide Web & Aplikasi untuk Siswa'}
              </h2>

              {view !== 'success' ? (
                <div className="sk-modal-tabs" role="tablist" aria-label="Tampilan popup">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={view === 'info'}
                    className={`sk-modal-tab${view === 'info' ? ' active' : ''}`}
                    onClick={() => {
                      setErrorMsg(null);
                      setView('info');
                    }}
                  >
                    <ClipboardList size={14} aria-hidden="true" />
                    <span>Informasi</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={view === 'form'}
                    className={`sk-modal-tab${view === 'form' ? ' active' : ''}`}
                    onClick={() => {
                      setErrorMsg(null);
                      setView('form');
                    }}
                  >
                    <Send size={14} aria-hidden="true" />
                    <span>Isi Form Pengajuan</span>
                  </button>
                </div>
              ) : null}
            </div>

            <div className="sk-modal-body">
              {view === 'info' ? (
                <div className="sk-info-wrap">
                  <p className="sk-lead">
                    <strong>Bismillah, bunda/ayah.</strong> Pada Semester 2 ini, salah satu materi
                    untuk <strong>Kelas 11 (Materi Utama)</strong> dan{' '}
                    <strong>Kelas 10 (Materi Akselerasi)</strong> berkaitan dengan pemrograman
                    aplikasi dan web. Apabila bunda/ayah ingin mengajukan ide web/aplikasi khusus
                    sebagai studi kasus maupun TA siswa, silakan mengisi form yang tersedia.
                  </p>

                  <div className="sk-section-label">Referensi yang Bisa Dibuat</div>
                  <div className="sk-ref-grid">
                    {REFERENSI_LIST.map((item) => {
                      const Icon = item.icon;
                      return (
                        <div key={item.title} className="sk-ref-card">
                          <span className="sk-ref-ico" aria-hidden="true">
                            <Icon size={17} strokeWidth={2.2} />
                          </span>
                          <div>
                            <strong>{item.title}</strong>
                            <span>{item.desc}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="sk-section-label">Informasi Tambahan</div>
                  <ol className="sk-notes-list">
                    {INFO_TAMBAHAN.map((text, idx) => (
                      <li key={idx}>
                        <span className="sk-note-num">{idx + 1}</span>
                        <span>{text}</span>
                      </li>
                    ))}
                  </ol>

                  <div className="sk-actions">
                    <button
                      type="button"
                      className="sk-cta-primary"
                      onClick={() => setView('form')}
                    >
                      <span>Isi Form Pengajuan Sekarang</span>
                      <ArrowRight size={17} strokeWidth={2.4} aria-hidden="true" />
                    </button>
                    <button type="button" className="sk-cta-secondary" onClick={onClose}>
                      Nanti Saja
                    </button>
                  </div>
                </div>
              ) : view === 'form' ? (
                <form className="sk-form" onSubmit={handleSubmit}>
                  {errorMsg ? (
                    <div className="sk-error-box" role="alert">
                      <AlertTriangle size={16} aria-hidden="true" />
                      <span>{errorMsg}</span>
                    </div>
                  ) : null}

                  <div className="sk-field">
                    <label htmlFor="sk-nama-guru">
                      Nama Guru <span className="sk-req">*</span>
                    </label>
                    <input
                      id="sk-nama-guru"
                      type="text"
                      required
                      maxLength={120}
                      placeholder="contoh: Bunda Sari Rahmawati"
                      value={namaGuru}
                      onChange={(e) => setNamaGuru(e.target.value)}
                    />
                  </div>

                  <div className="sk-field">
                    <label htmlFor="sk-nama-app">
                      Rencana Nama Aplikasi / Web <span className="sk-req">*</span>
                    </label>
                    <input
                      id="sk-nama-app"
                      type="text"
                      required
                      maxLength={160}
                      placeholder="contoh: Portal Materi Matematika / Landing Page PTI"
                      value={namaAplikasi}
                      onChange={(e) => setNamaAplikasi(e.target.value)}
                    />
                  </div>

                  <div className="sk-field">
                    <label htmlFor="sk-deskripsi">
                      Deskripsi Singkat <span className="sk-req">*</span>
                    </label>
                    <textarea
                      id="sk-deskripsi"
                      rows={3}
                      required
                      maxLength={2000}
                      placeholder="Jelaskan tujuan, siapa penggunanya, dan masalah apa yang ingin diselesaikan oleh web/aplikasi ini..."
                      value={deskripsi}
                      onChange={(e) => setDeskripsi(e.target.value)}
                    />
                  </div>

                  <div className="sk-field">
                    <label htmlFor="sk-fitur">
                      Fitur yang Diminta <span className="sk-req">*</span>
                    </label>
                    <textarea
                      id="sk-fitur"
                      rows={4}
                      required
                      maxLength={2000}
                      placeholder="Tuliskan fitur utama yang diharapkan (misal: daftar materi, form presensi, galeri foto, pencarian data, rekap otomatis)..."
                      value={fitur}
                      onChange={(e) => setFitur(e.target.value)}
                    />
                  </div>

                  <div className="sk-actions">
                    <button
                      type="button"
                      className="sk-cta-secondary"
                      onClick={() => {
                        setErrorMsg(null);
                        setView('info');
                      }}
                    >
                      <ArrowLeft size={15} aria-hidden="true" />
                      <span>Kembali</span>
                    </button>
                    <button
                      type="submit"
                      className="sk-cta-primary"
                      disabled={submitting}
                    >
                      <Send size={16} strokeWidth={2.3} aria-hidden="true" />
                      <span>{submitting ? 'Mengirim Pengajuan...' : 'Kirim Pengajuan'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="sk-success-wrap">
                  <div className="sk-success-icon" aria-hidden="true">
                    <CheckCircle2 size={36} strokeWidth={2.2} />
                  </div>
                  <h3>Jazaakumullah Khairan!</h3>
                  <p>
                    Pengajuan studi kasus <strong>&ldquo;{submittedAppName}&rdquo;</strong> sudah
                    tersimpan di database. Data akan disortir terlebih dahulu dan disesuaikan dengan
                    tim/siswa sebelum tahap konfirmasi kebutuhan.
                  </p>
                  <div className="sk-actions sk-actions-center">
                    <button type="button" className="sk-cta-primary" onClick={onClose}>
                      Selesai &amp; Tutup
                    </button>
                    <button type="button" className="sk-cta-secondary" onClick={resetToForm}>
                      Ajukan Ide Lain
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
