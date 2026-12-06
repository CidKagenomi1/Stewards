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
          return (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`rm-opt-card ${isSelected ? 'selected' : ''} ${
                opt.controversial ? 'controversial' : ''
              }`}
              aria-pressed={isSelected}
            >
              <div className="rm-opt-title">
                <span>{opt.title}</span>
                {opt.controversial && (
                  <span className="rm-eff-badge warn">Kontroversial</span>
                )}
              </div>
              {opt.desc && <div className="rm-opt-desc">{opt.desc}</div>}
              {Array.isArray(opt.badges) && opt.badges.length > 0 && (
                <div className="rm-opt-badges">
                  {opt.badges.map((b, i) => (
                    <span key={i} className={`rm-eff-badge ${b.tone || 'info'}`}>
                      {b.text}
                    </span>
                  ))}
                </div>
              )}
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
