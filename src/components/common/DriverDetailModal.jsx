import React, { useEffect, useId } from 'react';
import Icon from './Icon.jsx';
import { formatCompactCurrency } from '../../utils/formatters.js';
import {
  DRIVER_ATTRIBUTE_DEFS,
  ensureDriverAttributes,
} from '../../engine/driverAttributesEngine.js';
import { TRAIT_CATALOG, ensureDriverTraits } from '../../engine/driverTraitsCatalog.js';
import {
  PERSONALITY_CATALOG,
  detectPersonalitySynergies,
  ensureDriverPersonalities,
} from '../../engine/driverPersonalityEngine.js';
import { getScoutedPotentialEstimate } from '../../engine/academyEngine.js';

export default function DriverDetailModal({ isOpen, driver, onClose }) {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !driver) return null;

  const { attributes, ovr } = ensureDriverAttributes(driver);
  const traits = ensureDriverTraits(driver);
  const personalities = ensureDriverPersonalities(driver);
  const synergies = detectPersonalitySynergies(personalities);
  const isAcademy = Boolean(driver.isAcademyDriver);
  const scout = isAcademy ? getScoutedPotentialEstimate(driver) : null;

  const discoveredTraits = traits.filter((t) => (isAcademy ? t.discovered : true));
  const hiddenCount = isAcademy ? traits.length - discoveredTraits.length : 0;
  const trainingHistory = driver.academyStatus?.trainingHistory || [];

  return (
    <div className="rm-modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="rm-modal-dialog rm-modal-dialog--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '760px' }}
      >
        {/* Header */}
        <div className="rm-modal-header">
          <div className="rm-modal-header-main">
            <div className="rm-modal-meta-row">
              <span className={`rm-tag ${isAcademy ? 'rm-tag-purple' : 'rm-tag-info'}`}>
                {isAcademy ? 'AKADEMI TIM' : driver.teamName || 'PEMBALAP PRO'}
              </span>
              <span className="rm-tag rm-tag-warning">
                Usia {driver.age ?? 25} Tahun • {driver.nationality}
              </span>
            </div>
            <h2 id={titleId} className="rm-modal-title" style={{ marginTop: '6px' }}>
              {driver.name}
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                Current OVR
              </div>
              <div className="rm-text-yellow" style={{ fontSize: '26px', fontWeight: 800, fontFamily: 'var(--font-heading)', lineHeight: 1 }}>
                {ovr}
              </div>
            </div>
            <button
              type="button"
              className="rm-lr-icon-btn"
              onClick={onClose}
              aria-label="Tutup detail pembalap"
            >
              <Icon name="x" size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="rm-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '18px' }}>
          {/* Scouting / Contract Summary */}
          {isAcademy && scout ? (
            <div
              style={{
                background: 'var(--rm-carbon-deep)',
                border: '1px solid var(--clr-border-subtle)',
                borderRadius: 'var(--rm-radius-control)',
                padding: '10px 14px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                  Estimasi Potensi Scouting ({scout.confidenceLabel})
                </div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                  {scout.minEst} – {scout.maxEst} OVR
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <span className="rm-tag rm-tag-purple">{scout.tierLabel}</span>
                <span className="rm-tag rm-tag-info">
                  Sesi Latihan: {driver.academyStatus?.sessionsCompleted || 0}
                </span>
              </div>
            </div>
          ) : (
            <div
              style={{
                background: 'var(--rm-carbon-deep)',
                border: '1px solid var(--clr-border-subtle)',
                borderRadius: 'var(--rm-radius-control)',
                padding: '10px 14px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                flexWrap: 'wrap',
                fontSize: '12px',
              }}
            >
              <span>
                Gaji Kontrak:{' '}
                <strong className="rm-text-green">{formatCompactCurrency(driver.salary ?? 0)} / musim</strong>
              </span>
              <span>
                Sisa Kontrak: <strong>{driver.contractSeasonsLeft ?? 1} Musim</strong>
              </span>
              <span>
                Peran: <strong>{driver.roleStatus === 'number1' ? 'Pembalap No. 1' : driver.roleStatus === 'support' ? 'Support' : 'Setara'}</strong>
              </span>
            </div>
          )}

          {/* 10 Base Attributes */}
          <div>
            <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '8px' }}>
              10 Atribut Dasar Pembalap
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
              {DRIVER_ATTRIBUTE_DEFS.map((def) => {
                const val = attributes[def.id] ?? 60;
                const barColor =
                  val >= 85
                    ? 'var(--clr-status-green)'
                    : val >= 72
                    ? 'var(--clr-status-blue)'
                    : val >= 60
                    ? 'var(--clr-status-yellow)'
                    : 'var(--clr-status-red)';
                return (
                  <div
                    key={def.id}
                    style={{
                      background: 'var(--clr-bg-elevated)',
                      border: '1px solid var(--clr-border-subtle)',
                      borderRadius: 'var(--rm-radius-sharp)',
                      padding: '8px 10px',
                    }}
                    title={def.desc}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                      <span style={{ color: 'var(--clr-text-secondary)', fontWeight: 600 }}>{def.label}</span>
                      <strong style={{ color: barColor, fontFamily: 'var(--font-heading)', fontSize: '14px', fontFeatureSettings: "'tnum' 1" }}>
                        {val}
                      </strong>
                    </div>
                    <div style={{ height: '5px', background: 'var(--rm-carbon-deep)', borderRadius: '999px', overflow: 'hidden' }}>
                      <div style={{ width: `${val}%`, height: '100%', background: barColor }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Traits */}
          <div>
            <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '8px' }}>
              Bakat Khusus / Traits ({discoveredTraits.length}/{traits.length} {isAcademy ? 'Terungkap' : 'Aktif'})
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '8px' }}>
              {discoveredTraits.map((t) => {
                const meta = TRAIT_CATALOG[t.id];
                if (!meta) return null;
                return (
                  <div
                    key={t.id}
                    style={{
                      background: 'var(--clr-bg-elevated)',
                      border: `1px solid ${meta.isNegative ? 'rgba(239,68,68,0.4)' : 'rgba(16,185,129,0.35)'}`,
                      borderRadius: 'var(--rm-radius-sharp)',
                      padding: '8px 10px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                      <strong style={{ fontSize: '12px', color: meta.isNegative ? 'var(--clr-status-red)' : 'var(--clr-status-green)' }}>
                        {meta.name}
                      </strong>
                      <span className="rm-tag rm-tag-info" style={{ fontSize: '9px', textTransform: 'uppercase' }}>
                        {meta.category}
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', lineHeight: 1.4 }}>
                      {meta.description}
                    </div>
                  </div>
                );
              })}
              {Array.from({ length: hiddenCount }).map((_, idx) => (
                <div
                  key={`hidden_detail_${idx}`}
                  style={{
                    background: 'var(--rm-carbon-deep)',
                    border: '1px dashed var(--clr-border-subtle)',
                    borderRadius: 'var(--rm-radius-sharp)',
                    padding: '8px 10px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                  }}
                >
                  <strong style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>? Trait Tersembunyi</strong>
                  <span style={{ fontSize: '11px', color: 'var(--clr-text-muted)', marginTop: '2px' }}>
                    Jalankan latihan akademi atau sesi uji untuk mengungkap bakat ini.
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Personalities & Synergies */}
          <div>
            <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '8px' }}>
              Personality &amp; Interaksi Karakter
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '8px', marginBottom: synergies.length > 0 ? '10px' : 0 }}>
              {personalities.map((pid) => {
                const meta = PERSONALITY_CATALOG[pid];
                if (!meta) return null;
                return (
                  <div
                    key={pid}
                    style={{
                      background: 'var(--clr-bg-elevated)',
                      border: '1px solid var(--clr-border-subtle)',
                      borderRadius: 'var(--rm-radius-sharp)',
                      padding: '8px 10px',
                    }}
                  >
                    <strong style={{ fontSize: '12px', color: 'var(--clr-heading)' }}>{meta.name}</strong>
                    <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '2px' }}>
                      {meta.description}
                    </div>
                  </div>
                );
              })}
            </div>
            {synergies.length > 0 && (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {synergies.map((syn) => (
                  <span key={syn.id} className="rm-tag rm-tag-warning" title={syn.desc}>
                    Kombinasi: {syn.label} — {syn.desc}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Academy Training History */}
          {isAcademy && trainingHistory.length > 0 && (
            <div>
              <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)', textTransform: 'uppercase', fontWeight: 700, marginBottom: '6px' }}>
                Riwayat Latihan Akademi Terbaru
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '130px', overflowY: 'auto' }}>
                {trainingHistory.slice(0, 6).map((h, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '11px',
                      padding: '5px 8px',
                      background: 'var(--rm-carbon-deep)',
                      borderRadius: '4px',
                      color: 'var(--clr-text-secondary)',
                    }}
                  >
                    <span>
                      M{h.season} • {h.focusLabel}
                    </span>
                    <strong
                      className={
                        h.outcome === 'breakthrough'
                          ? 'rm-text-green'
                          : h.outcome === 'attribute_gain'
                          ? 'rm-text-yellow'
                          : ''
                      }
                    >
                      {h.outcome === 'breakthrough'
                        ? `Terobosan (${h.ovrDelta > 0 ? `+${h.ovrDelta} OVR` : 'Atribut Naik'})`
                        : h.outcome === 'attribute_gain'
                        ? `Naik Atribut (${h.ovrDelta > 0 ? `+${h.ovrDelta} OVR` : '+1 Stat'})`
                        : 'Tanpa Kenaikan OVR'}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
