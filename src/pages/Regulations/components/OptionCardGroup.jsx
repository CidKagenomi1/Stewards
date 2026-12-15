import React from 'react';

/**
 * Tactile card selector replacing long dropdowns for regulation options.
 * Each option item: { value, title, desc, badges?: [{ text, tone: 'pos'|'neg'|'warn'|'info' }], controversial?: boolean }
 */
export default function OptionCardGroup({
  label,
  value,
  options,
  onChange,
  columns = 2,
  hint,
}) {
  return (
    <div>
      {label && (
        <label
          style={{
            fontSize: '12px',
            color: 'var(--clr-text-secondary)',
            display: 'block',
            marginBottom: '8px',
            fontWeight: 700,
          }}
        >
          {label}
        </label>
      )}

      <div className={`rm-opt-grid ${columns === 3 ? 'cols-3' : ''}`}>
        {options.map((opt) => {
          const isSelected = value === opt.value;
          const cardClassName = `rm-opt-card ${isSelected ? 'selected' : ''} ${
            opt.controversial ? 'controversial' : ''
          }`;
          const cardBody = (
            <>
              <div className="rm-opt-title">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
                  {opt.icon && (
                    <span className="rm-opt-icon" aria-hidden="true">
                      {opt.icon}
                    </span>
                  )}
                  <span>{opt.title}</span>
                </span>
                {opt.controversial && (
                  <span className="rm-eff-badge warn">Kontroversial</span>
                )}
              </div>
              {opt.desc && <div className="rm-opt-desc">{opt.desc}</div>}
              {opt.customContent && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                  style={{ marginTop: '8px' }}
                >
                  {opt.customContent}
                </div>
              )}
              {Array.isArray(opt.badges) && opt.badges.length > 0 && (
                <div className="rm-opt-badges">
                  {opt.badges.map((b, i) => (
                    <span key={i} className={`rm-eff-badge ${b.tone || 'info'}`}>
                      {b.text}
                    </span>
                  ))}
                </div>
              )}
            </>
          );

          if (opt.customContent) {
            return (
              <div
                key={String(opt.value)}
                role="button"
                tabIndex={0}
                onClick={() => onChange(opt.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onChange(opt.value);
                  }
                }}
                className={cardClassName}
                aria-pressed={isSelected}
                style={{ textAlign: 'left' }}
              >
                {cardBody}
              </div>
            );
          }

          return (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => onChange(opt.value)}
              className={cardClassName}
              aria-pressed={isSelected}
            >
              {cardBody}
            </button>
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
