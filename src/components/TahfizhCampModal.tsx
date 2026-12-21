import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, ClipboardCheck, ExternalLink, X } from 'lucide-react';
import { SILKY_EASE } from './SmoothMotion';

export const TAHFIZH_CAMP_EVALUASI_URL =
  'https://tahfizh-camp-attaufiq-evaluasi-presensi.ai.studio/';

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
                Pemberitahuan Pengisian Evaluasi
              </h2>
            </div>

            <div className="tc-modal-body">
              <div className="tc-modal-intro">
                <span className="tc-modal-icon" aria-hidden="true">
                  <ClipboardCheck size={22} strokeWidth={2.2} />
                </span>
                <div>
                  <p className="tc-modal-lead">
                    Sehubungan dengan pelaksanaan kegiatan <strong>Tahfizh Camp Attaufiq</strong>,
                    mohon kesediaannya untuk mengisi lembar evaluasi dan presensi melalui halaman
                    khusus yang telah disediakan.
                  </p>
                </div>
              </div>

              <p className="tc-modal-note">
                Silakan tekan tombol di bawah ini untuk membuka formulir evaluasi dan presensi
                Tahfizh Camp secara lengkap.
              </p>

              <div className="tc-modal-actions">
                <a
                  href={TAHFIZH_CAMP_EVALUASI_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tc-modal-cta"
                >
                  <span>Isi Evaluasi Tahfizh Camp</span>
                  <ExternalLink size={17} strokeWidth={2.3} aria-hidden="true" />
                </a>
                <button type="button" className="tc-modal-secondary" onClick={onClose}>
                  Tutup
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
