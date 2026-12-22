import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Film,
  Gauge,
  MonitorPlay,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import { SILKY_EASE } from './SmoothMotion';

export const TAHFIZH_CAMP_EVALUASI_URL =
  'https://tahfizh-camp-attaufiq-evaluasi-presensi.ai.studio/';

export const TAHFIZH_CAMP_VLOG_URL =
  'https://drive.google.com/drive/folders/1i6j5ZFUvdyA3U_NwTS9aWFoTMogScSU6?usp=sharing';

export const TAHFIZH_CAMP_VLOG_SUBMIT_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSdEBvZ68IlYumieo5MXdJcygp3jdxGJGQ8sdqpx6F2tJKZMpQ/viewform?usp=dialog';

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

                    <div className="tc-vlog-graphic" aria-label="Ketentuan format vlog: tegak portrait 9:16, resolusi 720p, 30 fps, durasi minimal 90 detik">
                      <div className="tc-vlog-frame-wrap" aria-hidden="true">
                        <svg
                          viewBox="0 0 88 144"
                          className="tc-vlog-frame-svg"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <defs>
                            <linearGradient id="tcFrameBg" x1="0" y1="0" x2="88" y2="144" gradientUnits="userSpaceOnUse">
                              <stop offset="0%" stopColor="#0B1A63" />
                              <stop offset="100%" stopColor="#1734A8" />
                            </linearGradient>
                          </defs>
                          <rect x="3" y="3" width="82" height="138" rx="14" fill="url(#tcFrameBg)" stroke="#FDD000" strokeWidth="2.5" />
                          <rect x="31" y="10" width="26" height="4" rx="2" fill="rgba(255,255,255,0.28)" />
                          {/* Viewfinder corners */}
                          <path d="M16 32V24H24" stroke="#00A1E9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M72 32V24H64" stroke="#00A1E9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M16 106V114H24" stroke="#00A1E9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M72 106V114H64" stroke="#00A1E9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          {/* Ratio label */}
                          <text x="44" y="42" textAnchor="middle" fill="#FDD000" fontSize="11" fontWeight="800" fontFamily="monospace">
                            9:16
                          </text>
                          {/* Play circle */}
                          <circle cx="44" cy="70" r="16" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />
                          <path d="M40 63L52 70L40 77V63Z" fill="#FDD000" />
                          {/* Resolution / FPS micro tag */}
                          <text x="44" y="102" textAnchor="middle" fill="#FFFFFF" fontSize="8.5" fontWeight="700" fontFamily="monospace">
                            720p · 30fps
                          </text>
                          {/* Progress timeline */}
                          <rect x="16" y="122" width="56" height="4" rx="2" fill="rgba(255,255,255,0.2)" />
                          <rect x="16" y="122" width="40" height="4" rx="2" fill="#FDD000" />
                          <text x="44" y="135" textAnchor="middle" fill="#9BD8FF" fontSize="7.5" fontWeight="700" fontFamily="monospace">
                            ≥ 01:30
                          </text>
                        </svg>
                      </div>

                      <div className="tc-vlog-specs">
                        <div className="tc-vlog-specs-title">Ketentuan Format Video</div>
                        <div className="tc-vlog-spec-grid">
                          <div className="tc-vlog-spec">
                            <span className="tc-vlog-spec-ico" aria-hidden="true">
                              <Smartphone size={15} strokeWidth={2.3} />
                            </span>
                            <div>
                              <span className="tc-vlog-spec-val">Portrait</span>
                              <span className="tc-vlog-spec-lbl">Tegak · 9:16</span>
                            </div>
                          </div>
                          <div className="tc-vlog-spec">
                            <span className="tc-vlog-spec-ico" aria-hidden="true">
                              <MonitorPlay size={15} strokeWidth={2.3} />
                            </span>
                            <div>
                              <span className="tc-vlog-spec-val">720p HD</span>
                              <span className="tc-vlog-spec-lbl">720 × 1280</span>
                            </div>
                          </div>
                          <div className="tc-vlog-spec">
                            <span className="tc-vlog-spec-ico" aria-hidden="true">
                              <Gauge size={15} strokeWidth={2.3} />
                            </span>
                            <div>
                              <span className="tc-vlog-spec-val">30 fps</span>
                              <span className="tc-vlog-spec-lbl">Frame Rate</span>
                            </div>
                          </div>
                          <div className="tc-vlog-spec">
                            <span className="tc-vlog-spec-ico gold" aria-hidden="true">
                              <Clock size={15} strokeWidth={2.3} />
                            </span>
                            <div>
                              <span className="tc-vlog-spec-val">≥ 90 Detik</span>
                              <span className="tc-vlog-spec-lbl">Min. 1,5 mnt</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="tc-modal-cta-stack">
                      <a
                        href={TAHFIZH_CAMP_VLOG_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="tc-modal-cta tc-modal-cta-navy"
                      >
                        <span>Buka Folder Bahan Vlog</span>
                        <ExternalLink size={16} strokeWidth={2.3} aria-hidden="true" />
                      </a>
                      <a
                        href={TAHFIZH_CAMP_VLOG_SUBMIT_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="tc-modal-cta tc-modal-cta-sky"
                      >
                        <Upload size={16} strokeWidth={2.3} aria-hidden="true" />
                        <span>Pengumpulan Vlog</span>
                      </a>
                    </div>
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
