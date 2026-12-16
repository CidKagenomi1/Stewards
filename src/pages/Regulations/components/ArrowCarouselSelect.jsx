import React from 'react';

/**
 * Compact left/right arrow carousel selector for multi-option technical choices.
 * Option shape matches OptionCardGroup: { value, title, desc, badges?, controversial? }
 */
export default function ArrowCarouselSelect({
  label,
  value,
  options = [],
  onChange,
  hint,
  disabled = false,
}) {
  if (!options.length) return null;

  const foundIndex = options.findIndex((opt) => opt.value === value);
  const currentIndex = foundIndex >= 0 ? foundIndex : 0;
  const activeOption = options[currentIndex];

  const handlePrev = () => {
    if (disabled) return;
    const prevIdx = (currentIndex - 1 + options.length) % options.length;
    onChange(options[prevIdx].value);
  };

  const handleNext = () => {
    if (disabled) return;
    const nextIdx = (currentIndex + 1) % options.length;
    onChange(options[nextIdx].value);
  };

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNext();
    }
  };

  return (
    <div onKeyDown={handleKeyDown}>
      <div className="rm-carousel-top">
        {label && <label className="rm-carousel-label">{label}</label>}
        <span className="rm-carousel-counter">
          {currentIndex + 1} / {options.length}
        </span>
      </div>

      <div
        className={`rm-carousel-box ${
          activeOption.controversial ? 'controversial' : ''
        }`}
        tabIndex={0}
        role="group"
        aria-label={label || 'Pemilih opsi'}
      >
        <button
          type="button"
          className="rm-carousel-btn"
          disabled={disabled}
          onClick={handlePrev}
          aria-label="Opsi sebelumnya"
          title="Sebelumnya (←)"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        <div className="rm-carousel-content">
          <div className="rm-carousel-title-row">
            <span className="rm-carousel-title">{activeOption.title}</span>
            {activeOption.controversial && (
              <span className="rm-eff-badge warn">Kontroversial</span>
            )}
          </div>

          {activeOption.desc && (
            <div className="rm-carousel-desc">{activeOption.desc}</div>
          )}

          {Array.isArray(activeOption.badges) &&
            activeOption.badges.length > 0 && (
              <div className="rm-opt-badges" style={{ marginTop: '6px' }}>
                {activeOption.badges.map((b, i) => (
                  <span
                    key={i}
                    className={`rm-eff-badge ${b.tone || 'info'}`}
                  >
                    {b.text}
                  </span>
                ))}
              </div>
            )}
        </div>

        <button
          type="button"
          className="rm-carousel-btn"
          disabled={disabled}
          onClick={handleNext}
          aria-label="Opsi berikutnya"
          title="Berikutnya (→)"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>

      <div className="rm-carousel-dots" role="tablist" aria-label="Daftar opsi">
        {options.map((opt, idx) => {
          const isSelected = idx === currentIndex;
          return (
            <button
              key={String(opt.value)}
              type="button"
              role="tab"
              aria-selected={isSelected}
              title={opt.title}
              aria-label={opt.title}
              disabled={disabled}
              onClick={() => !disabled && onChange(opt.value)}
              className={`rm-carousel-dot ${isSelected ? 'active' : ''} ${
                opt.controversial ? 'controversial' : ''
              }`}
            />
          );
        })}
      </div>

      {hint && (
        <span
          style={{
            fontSize: '11px',
            color: 'var(--clr-text-muted)',
            marginTop: '6px',
            display: 'block',
          }}
        >
          {hint}
        </span>
      )}
    </div>
  );
}
