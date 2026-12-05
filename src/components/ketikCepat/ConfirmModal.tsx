import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  isDestructive?: boolean;
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Batal',
  isDestructive = false,
  isLoading = false,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="kc-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kc-confirm-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading) onCancel();
      }}
    >
      <div className="kc-modal-card">
        <div className="kc-modal-head">
          <div className="kc-modal-head-left">
            <span className={`kc-modal-icon ${isDestructive ? 'rose' : 'navy'}`}>
              <AlertTriangle size={20} aria-hidden="true" />
            </span>
            <div>
              <h3 id="kc-confirm-modal-title">{title}</h3>
            </div>
          </div>
          <button
            type="button"
            className="kc-modal-close"
            onClick={onCancel}
            disabled={isLoading}
            aria-label="Tutup dialog"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <p className="kc-modal-desc">{description}</p>

        <div className="kc-modal-actions">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="games-util-btn"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={isDestructive ? 'kc-danger-btn' : 'btn-primary kc-submit-btn'}
          >
            {isLoading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
