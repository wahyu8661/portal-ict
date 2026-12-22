import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, ClipboardCheck, ExternalLink, Film, X } from 'lucide-react';
import { SILKY_EASE } from './SmoothMotion';

export const TAHFIZH_CAMP_EVALUASI_URL =
  'https://tahfizh-camp-attaufiq-evaluasi-presensi.ai.studio/';

export const TAHFIZH_CAMP_VLOG_URL =
  'https://drive.google.com/drive/folders/1i6j5ZFUvdyA3U_NwTS9aWFoTMogScSU6?usp=sharing';

interface TahfizhCampModalProps {
  open: boolean;
  onClose: () => void;
}

export function TahfizhCampModal({ open, onClose }: TahfizhCampModalProps) {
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

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="tc-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tc-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: SILKY_EASE }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            className="tc-modal-card"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.34, ease: SILKY_EASE }}
          >
            <div className="tc-modal-header">
              <div className="tc-modal-header-glow" aria-hidden="true" />
              <div className="tc-modal-header-top">
                <span className="tc-modal-kicker">
                  <BookOpen size={14} strokeWidth={2.4} aria-hidden="true" />
                  Kegiatan Tahfizh Camp
                </span>
                <button
                  type="button"
                  className="tc-modal-close"
                  onClick={onClose}
                  aria-label="Tutup pemberitahuan"
                >
                  <X size={18} strokeWidth={2.4} />
                </button>
              </div>
              <h2 id="tc-modal-title" className="tc-modal-title">
                Informasi Evaluasi &amp; Bahan Vlog
              </h2>
            </div>

            <div className="tc-modal-body">
              <p className="tc-modal-summary">
                Sehubungan dengan pelaksanaan kegiatan <strong>Tahfizh Camp Attaufiq</strong>,
                silakan akses tautan evaluasi presensi serta folder bahan vlog melalui menu di
                bawah ini.
              </p>

              <div className="tc-modal-list">
                <div className="tc-modal-item">
                  <span className="tc-modal-icon" aria-hidden="true">
                    <ClipboardCheck size={20} strokeWidth={2.2} />
                  </span>
                  <div className="tc-modal-item-content">
                    <h3>Evaluasi &amp; Presensi</h3>
                    <p>Isi lembar evaluasi dan presensi kegiatan Tahfizh Camp secara lengkap.</p>
                    <a
                      href={TAHFIZH_CAMP_EVALUASI_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tc-modal-cta"
                    >
                      <span>Isi Evaluasi Tahfizh Camp</span>
                      <ExternalLink size={16} strokeWidth={2.3} aria-hidden="true" />
                    </a>
                  </div>
                </div>

                <div className="tc-modal-item tc-modal-item-sky">
                  <span className="tc-modal-icon tc-modal-icon-sky" aria-hidden="true">
                    <Film size={20} strokeWidth={2.2} />
                  </span>
                  <div className="tc-modal-item-content">
                    <h3>Bahan Vlog Tahfizh Camp</h3>
                    <p>Akses folder Google Drive berisi dokumentasi dan bahan pembuatan vlog.</p>
                    <a
                      href={TAHFIZH_CAMP_VLOG_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tc-modal-cta tc-modal-cta-navy"
                    >
                      <span>Buka Folder Bahan Vlog</span>
                      <ExternalLink size={16} strokeWidth={2.3} aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>

              <div className="tc-modal-footer">
                <button type="button" className="tc-modal-secondary" onClick={onClose}>
                  Tutup Pemberitahuan
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
