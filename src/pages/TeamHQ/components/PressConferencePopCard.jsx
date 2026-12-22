import React, { useEffect, useId } from 'react';
import Icon from '../../../components/common/Icon.jsx';

export default function PressConferencePopCard({
  isOpen,
  pressPending,
  lastRaceSummary,
  onSelectChoice,
  onClose,
  onReopen,
}) {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen || !pressPending || !lastRaceSummary) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, pressPending, lastRaceSummary, onClose]);

  if (!pressPending || !lastRaceSummary) return null;

  if (!isOpen) {
    return (
      <button
        type="button"
        className="rm-press-popcard-pill"
        onClick={onReopen}
        aria-label="Buka Konferensi Pers Pasca-GP"
      >
        <span className="rm-press-popcard-dot" aria-hidden="true" />
        <span>Konferensi Pers</span>
        <span className="rm-tag rm-tag-info">Seri #{lastRaceSummary.round}</span>
      </button>
    );
  }

  return (
    <div
      className="rm-modal-backdrop"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="rm-modal-dialog rm-press-popcard"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rm-press-popcard-head">
          <div>
            <div className="rm-press-popcard-meta">
              <span className="rm-tag rm-tag-info">Seri #{lastRaceSummary.round}</span>
            </div>
            <h2 id={titleId} className="rm-section-title">Konferensi Pers Pasca-GP</h2>
            <p className="rm-thq-card-sub">
              Wartawan paddock menunggu tanggapan Anda setelah {lastRaceSummary.raceName}. Opsional.
            </p>
          </div>
          <button
            type="button"
            className="rm-modal-close-btn"
            aria-label="Tutup sementara konferensi pers"
            onClick={onClose}
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <div className="rm-thq-press-grid">
          <button
            type="button"
            className="rm-btn rm-btn-outline rm-thq-action-tile"
            onClick={() => onSelectChoice('praise')}
          >
            <span className="rm-thq-action-title">Puji Pembalap &amp; Kru</span>
            <span className="rm-thq-action-meta">+4% moral pembalap, +15K fans</span>
          </button>
          <button
            type="button"
            className="rm-btn rm-btn-outline rm-thq-action-tile"
            onClick={() => onSelectChoice('mind_games')}
          >
            <span className="rm-thq-action-title">Mind Games ke Rival</span>
            <span className="rm-thq-action-meta">+35K fans, panaskan paddock</span>
          </button>
          <button
            type="button"
            className="rm-btn rm-btn-outline rm-thq-action-tile"
            onClick={() => onSelectChoice('fair_play')}
          >
            <span className="rm-thq-action-title">Komitmen Fair Play</span>
            <span className="rm-thq-action-meta">-4% kecurigaan, +3% dewan</span>
          </button>
          <button
            type="button"
            className="rm-btn rm-btn-ghost rm-thq-action-tile"
            onClick={() => onSelectChoice('no_comment')}
          >
            <span className="rm-thq-action-title">No Comment</span>
            <span className="rm-thq-action-meta">Lewati pers tanpa efek</span>
          </button>
        </div>
      </div>
    </div>
  );
}
