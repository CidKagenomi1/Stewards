import React, { useEffect, useId } from 'react';
import Icon from './Icon.jsx';

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  variant = 'danger',
  onConfirm,
  onCancel,
}) {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="rm-modal-backdrop"
      onClick={onCancel}
      role="presentation"
    >
      <div
        className="rm-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: 'var(--radius-full)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: variant === 'danger' ? 'var(--rm-red-tint)' : 'var(--clr-amber-glow)',
              color: variant === 'danger' ? 'var(--clr-status-red)' : 'var(--clr-status-yellow)',
              flexShrink: 0,
            }}
          >
            <Icon name="alert-triangle" size={18} />
          </div>
          <h2
            id={titleId}
            style={{
              fontSize: '18px',
              fontWeight: 700,
              color: 'var(--clr-heading)',
              fontFamily: 'var(--font-heading)',
            }}
          >
            {title}
          </h2>
        </div>

        <p
          style={{
            fontSize: '13px',
            color: 'var(--clr-text-secondary)',
            lineHeight: 1.55,
            marginBottom: '20px',
          }}
        >
          {message}
        </p>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" className="rm-btn rm-btn-outline" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`rm-btn ${variant === 'danger' ? 'rm-btn-danger' : 'rm-btn-primary'}`}
            onClick={onConfirm}
            autoFocus
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
