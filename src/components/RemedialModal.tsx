import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SILKY_EASE } from './SmoothMotion';

interface RemedialSubGroup {
  label: string;
  students: string[];
}

interface RemedialGradeGroup {
  grade: string;
  formUrl: string;
  subGroups: RemedialSubGroup[];
}

const REMEDIAL_DATA: RemedialGradeGroup[] = [
  {
    grade: 'Kelas 10',
    formUrl:
      'https://docs.google.com/forms/d/e/1FAIpQLScugcb5Fov92ZzhrYHtiNlZgkrONiME8vEalIj30VyIrZGd0A/viewform?usp=dialog',
    subGroups: [
      {
        label: 'Perbaikan Informatika Kelas 10 Ikhwan',
        students: [
          'Deryl Frananda Umboh',
          'Fahllurrahman Afifdjuned',
          'Muhammad Hizam Syarif',
          'M. Ziqri Fadillah',
          'Rahly Alghazy Manantra',
          'Teguh',
        ],
      },
      {
        label: 'Perbaikan Informatika Kelas 10 Akhwat',
        students: [
          'Almira Tungga Dewi',
          'Nadine Zakiyah Angelica',
          'Shireen Kamila Hamdi',
          'Viola Berliyanti',
        ],
      },
    ],
  },
  {
    grade: 'Kelas 11',
    formUrl:
      'https://docs.google.com/forms/d/e/1FAIpQLSd0zxW7dzed9h_FaipGUzYgRrNg77GB0Eu2WMa7_f4wYvCvaA/viewform?usp=header',
    subGroups: [
      {
        label: 'Perbaikan Informatika Kelas 11 Ikhwan',
        students: [
          'Ahmad Rafif Mubarok',
          'Alif Rifqi Trihutama',
          'Kemas Habibi',
          'Muhammad Khalif Al-Akhtar',
          'Raihansyah Ramadhan',
        ],
      },
      {
        label: 'Perbaikan Informatika Kelas 11 Akhwat',
        students: [
          'Anas Tasya Fitri',
          'Deislerylla Bivarianty',
          'Olivia Tryana',
        ],
      },
    ],
  },
  {
    grade: 'Kelas 12',
    formUrl:
      'https://docs.google.com/forms/d/e/1FAIpQLSdS27RgD5burwu8fg81m5N5esT71DzqFMOKzt7PEJLv0MoGAw/viewform?usp=publish-editor',
    subGroups: [
      {
        label: 'Perbaikan Informatika Kelas 12 Ikhwan',
        students: [
          'Arfa Zidan',
          'Efanda Okta Andrian Suseno',
          'Muhammad Fachri',
          'Raffa Ghaitsan Ramadhan',
        ],
      },
    ],
  },
];

interface RemedialModalProps {
  open: boolean;
  onClose: () => void;
}

export function RemedialModal({ open, onClose }: RemedialModalProps) {
  const [showList, setShowList] = useState(false);

  useEffect(() => {
    if (!open) {
      setShowList(false);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="remedial-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="remedialModalTitle"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: SILKY_EASE }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onClose();
            }
          }}
        >
          <motion.div
            className={`remedial-modal-card${showList ? ' expanded' : ''}`}
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.28, ease: SILKY_EASE }}
          >
            <div className="remedial-modal-header">
              <div>
                <div className="remedial-modal-kicker">
                  Pemberitahuan Akademik · Informatika SMA Attaufiq
                </div>
                <h2 id="remedialModalTitle" className="remedial-modal-title">
                  {showList
                    ? 'Daftar Nama Perbaikan / Remidial SMA'
                    : 'Masa Perbaikan / Remidial Informatika SMA'}
                </h2>
              </div>
              <button
                type="button"
                className="remedial-modal-close"
                aria-label="Tutup popup remidial"
                onClick={onClose}
              >
                ✕
              </button>
            </div>

            {!showList ? (
              <div className="remedial-intro-body">
                <p className="remedial-intro-desc">
                  Saat ini pembelajaran Informatika jenjang SMA telah memasuki masa perbaikan
                  (remidial). Silakan klik tombol <strong>Cek</strong> di bawah untuk melihat daftar
                  nama ananda yang mengikuti remidial per kelas serta tautan pengerjaannya.
                </p>

                <div className="remedial-intro-actions">
                  <button
                    type="button"
                    className="remedial-btn-cek"
                    onClick={() => setShowList(true)}
                  >
                    Cek
                  </button>
                  <button type="button" className="remedial-btn-dismiss" onClick={onClose}>
                    Tutup
                  </button>
                </div>
              </div>
            ) : (
              <div className="remedial-list-body">
                <div className="remedial-grade-grid">
                  {REMEDIAL_DATA.map((gradeItem) => (
                    <section key={gradeItem.grade} className="remedial-grade-col">
                      <div className="remedial-grade-head">
                        <h3>{gradeItem.grade}</h3>
                        <span>
                          {gradeItem.subGroups.reduce((sum, sg) => sum + sg.students.length, 0)}{' '}
                          siswa
                        </span>
                      </div>

                      <div className="remedial-subgroups">
                        {gradeItem.subGroups.map((sub) => (
                          <div key={sub.label} className="remedial-subgroup-block">
                            <h4>{sub.label}</h4>
                            <ol className="remedial-student-list">
                              {sub.students.map((name) => (
                                <li key={name}>{name}</li>
                              ))}
                            </ol>
                          </div>
                        ))}
                      </div>

                      <div className="remedial-grade-footer">
                        <a
                          href={gradeItem.formUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="remedial-start-link"
                        >
                          Mulai Remidial →
                        </a>
                      </div>
                    </section>
                  ))}
                </div>

                <div className="remedial-list-actions">
                  <button
                    type="button"
                    className="remedial-btn-back"
                    onClick={() => setShowList(false)}
                  >
                    ← Kembali
                  </button>
                  <button type="button" className="remedial-btn-dismiss" onClick={onClose}>
                    Tutup
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
