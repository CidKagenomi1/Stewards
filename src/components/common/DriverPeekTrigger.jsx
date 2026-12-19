import React, { useState } from 'react';
import {
  DRIVER_ATTRIBUTE_DEFS,
  ensureDriverAttributes,
} from '../../engine/driverAttributesEngine.js';

/**
 * Interactive driver trigger:
 * - On hover ("shadow"): displays a compact floating card with the driver's Top 3 highest/key attributes + OVR.
 * - On click: triggers `onOpenDetail(driver)` to open the full DriverDetailModal.
 */
export default function DriverPeekTrigger({
  driver,
  onOpenDetail,
  children,
  className = '',
  style = {},
}) {
  const [hovered, setHovered] = useState(false);

  if (!driver) return children || null;

  const { attributes, ovr } = ensureDriverAttributes(driver);
  const topAttributes = [...DRIVER_ATTRIBUTE_DEFS]
    .sort((a, b) => {
      const diff = (attributes[b.id] ?? 0) - (attributes[a.id] ?? 0);
      if (diff !== 0) return diff;
      return b.weight - a.weight;
    })
    .slice(0, 3);

  return (
    <div
      role="button"
      tabIndex={0}
      className={className}
      style={{ position: 'relative', cursor: 'pointer', ...style }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      onClick={(e) => {
        // Don't hijack clicks on inner buttons/selects
        if (e.target.closest('button, select, input, a')) return;
        onOpenDetail?.(driver);
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDetail?.(driver);
        }
      }}
    >
      {children}

      {hovered && (
        <div
          role="tooltip"
          style={{
            position: 'absolute',
            left: '12px',
            right: '12px',
            bottom: 'calc(100% + 6px)',
            zIndex: 40,
            background: 'rgba(17, 19, 26, 0.97)',
            border: '1px solid var(--clr-border-strong)',
            borderRadius: 'var(--rm-radius-control)',
            padding: '10px 12px',
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.55)',
            pointerEvents: 'none',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--clr-heading)', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
              Atribut Terbaik {driver.name}
            </span>
            <span className="rm-text-yellow" style={{ fontSize: '12px', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>
              OVR {ovr}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
            {topAttributes.map((attr) => (
              <div
                key={attr.id}
                style={{
                  background: 'var(--rm-carbon-deep)',
                  border: '1px solid var(--clr-border-subtle)',
                  borderRadius: '4px',
                  padding: '4px 6px',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '9px', color: 'var(--clr-text-muted)', textTransform: 'uppercase' }}>
                  {attr.label}
                </div>
                <div className="rm-text-green" style={{ fontSize: '13px', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>
                  {attributes[attr.id]}
                </div>
              </div>
            ))}
          </div>

          <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', marginTop: '6px', textAlign: 'center' }}>
            Klik untuk melihat 10 atribut, trait &amp; detail lengkap
          </div>
        </div>
      )}
    </div>
  );
}
