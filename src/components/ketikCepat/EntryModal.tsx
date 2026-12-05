import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Keyboard, X } from 'lucide-react';

interface EntryModalProps {
  isOpen: boolean;
  initialName: string;
  initialClass: string;
  onSubmit: (name: string, className: string) => void;
  onClose: () => void;
}

export const EntryModal: React.FC<EntryModalProps> = ({
  isOpen,
  initialName,
  initialClass,
  onSubmit,
  onClose,
}) => {
  const [name, setName] = useState(initialName);
  const [className, setClassName] = useState(initialClass);
  const [error, setError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName(initialName);
    setClassName(initialClass);
    setError(null);
    const raf = requestAnimationFrame(() => {
      nameInputRef.current?.focus({ preventScroll: true });
      nameInputRef.current?.select();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, initialName, initialClass, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanClass = className.trim();
    if (!cleanName) {
      setError('Silakan masukkan nama lengkap Anda terlebih dahulu.');
      nameInputRef.current?.focus();
      return;
    }
    if (!cleanClass) {
      setError('Silakan masukkan kelas Anda (contoh: 7A, 10A, 12 IPA).');
      return;
    }
    setError(null);
    onSubmit(cleanName, cleanClass);
  };

  return (
    <div
      className="kc-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kc-entry-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="kc-modal-card">
        <div className="kc-modal-head">
          <div className="kc-modal-head-left">
            <span className="kc-modal-icon navy">
              <Keyboard size={20} aria-hidden="true" />
            </span>
            <div>
              <h3 id="kc-entry-modal-title">Identitas Peserta Ketik Cepat</h3>
              <p>Nama dan kelas dicatat ke papan peringkat 15 besar</p>
            </div>
          </div>
          <button
            type="button"
            className="kc-modal-close"
            onClick={onClose}
            aria-label="Tutup dialog"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="kc-modal-form">
          <div className="kc-field">
            <label htmlFor="kc-participant-name">Nama Peserta</label>
            <input
              ref={nameInputRef}
              id="kc-participant-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Contoh: Andi Pratama"
              maxLength={36}
            />
          </div>

          <div className="kc-field">
            <label htmlFor="kc-class-name">Kelas</label>
            <input
              id="kc-class-name"
              type="text"
              value={className}
              onChange={(e) => {
                setClassName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Contoh: 7A / 10B / 12A"
              maxLength={20}
            />
          </div>

          {error ? <p className="kc-form-error">{error}</p> : null}

          <div className="kc-modal-actions">
            <button type="button" className="games-util-btn" onClick={onClose}>
              Batal
            </button>
            <button type="submit" className="btn-primary kc-submit-btn">
              <span>Simpan &amp; Mulai Ketik</span>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
