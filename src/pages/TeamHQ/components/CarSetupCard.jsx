import React from 'react';
import {
  DEFAULT_CAR_SETUP,
  normalizeCarSetup,
  ensureTeamCarDesign,
  getRecommendedCarSetup,
  evaluateTrackMatch,
  isErsAllowedByRegulations,
} from '../../../engine/rdDesignEngine.js';

const START_ENGINE_OPTIONS = [
  { id: 'conserve', label: 'Save' },
  { id: 'balanced', label: 'Balance' },
  { id: 'push', label: 'Push' },
];

const START_ENERGY_OPTIONS = [
  { id: 'harvest', label: 'Harvest' },
  { id: 'balanced', label: 'Balance' },
  { id: 'deploy', label: 'Deploy' },
];

function formatWingTrimDeg(val, labels) {
  const num = Number(val) || 0;
  const deg = (num * 0.5).toFixed(1);
  const prefix = num > 0 ? '+' : '';
  return `${prefix}${deg}° (${labels[num] || 'Seimbang'})`;
}

function formatRideHeightTrimMm(val, labels) {
  const num = Number(val) || 0;
  const mm = num * 2;
  const prefix = mm > 0 ? '+' : '';
  return `${prefix}${mm} mm (${labels[num] || 'Standar'})`;
}

function formatTrimValue(val, labels) {
  const num = Number(val) || 0;
  const prefix = num > 0 ? `+${num}` : `${num}`;
  return `${prefix} (${labels[num] || 'Netral'})`;
}

const WING_LABELS = {
  '-3': 'Ultra Low Drag',
  '-2': 'Low Drag',
  '-1': 'Agak Rendah',
  0: 'Seimbang',
  1: 'Agak Tinggi',
  2: 'High Downforce',
  3: 'Max Downforce',
};

const RIDE_HEIGHT_LABELS = {
  '-2': 'Sangat Rendah',
  '-1': 'Rendah',
  0: 'Standar',
  1: 'Agak Tinggi',
  2: 'Tinggi / Aman',
};

const COOLING_LABELS = {
  '-2': 'Tertutup (Top Speed)',
  '-1': 'Agak Rapat',
  0: 'Standar',
  1: 'Terbuka Moderat',
  2: 'Max Cooling',
};

export default function CarSetupCard({
  activeTeam,
  nextCircuit,
  regulations,
  updateTeamCarSetup,
  onFeedback,
}) {
  const setup = normalizeCarSetup(activeTeam?.carSetup);
  const design = ensureTeamCarDesign(activeTeam);
  const match = evaluateTrackMatch(activeTeam, nextCircuit, regulations, setup);
  const deltaSign = match.effectiveCarScoreDelta >= 0 ? '+' : '';
  const tierClass =
    match.matchTier.tone === 'success'
      ? 'rm-tag-success'
      : match.matchTier.tone === 'warning'
      ? 'rm-tag-warning'
      : 'rm-tag-info';

  const handlePatch = (patch) => {
    updateTeamCarSetup(patch);
  };

  const handleAutoSetup = () => {
    const rec = getRecommendedCarSetup(design, nextCircuit, regulations);
    const res = updateTeamCarSetup(rec);
    if (res.ok && onFeedback) {
      onFeedback({
        ok: true,
        text: `Setup Mobil otomatis disesuaikan untuk ${match.circuitName} (${match.profile.label}).`,
      });
    }
  };

  const handleResetSetup = () => {
    const res = updateTeamCarSetup({ ...DEFAULT_CAR_SETUP });
    if (res.ok && onFeedback) {
      onFeedback({
        ok: true,
        text: 'Setup Mobil dikembalikan ke setelan netral (0 / 0 / 0).',
      });
    }
  };

  const wearDeltaPct = Math.round((match.tyreWearMult - 1) * 100);
  const mechDeltaPct = Math.round((match.mechDnfMult - 1) * 100);
  const overtakePct = Math.round(match.overtakeBonus * 100);
  const ersEnabled = isErsAllowedByRegulations(regulations);

  return (
    <div className="rm-card">
      <div className="rm-section-head">
        <div>
          <h2 className="rm-section-title">SETUP MOBIL</h2>
          <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '2px' }}>
            {match.circuitName} • {match.profile.label}
          </div>
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <span className="rm-tag rm-tag-info">Instan Tanpa R&amp;D</span>
          <span className={`rm-tag ${tierClass}`}>
            {match.matchTier.label} ({deltaSign}{match.effectiveCarScoreDelta})
          </span>
        </div>
      </div>

      {/* Summary Banner: Base AVG + Track Match = Effective Rating */}
      <div
        style={{
          background: 'var(--clr-bg-elevated)',
          border: '1px solid var(--clr-border-subtle)',
          borderRadius: 'var(--rm-radius-sharp)',
          padding: '10px 12px',
          marginBottom: '12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ fontSize: '12px', color: 'var(--clr-text-secondary)' }}>
            AVG Mobil <strong style={{ color: 'var(--clr-heading)' }}>{match.baseAvgRating}</strong> • Track Match{' '}
            <strong className={match.effectiveCarScoreDelta >= 0 ? 'rm-text-green' : 'rm-text-yellow'}>
              {deltaSign}{match.effectiveCarScoreDelta}
            </strong>
          </span>
          <span className="rm-tag rm-tag-purple" style={{ fontSize: '12px', fontFeatureSettings: "'tnum' 1" }}>
            Rating Efektif: {match.effectiveRating}
          </span>
        </div>

        {match.archetype && (
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="rm-tag rm-tag-info" style={{ fontSize: '10px' }}>
              Arketipe: {match.archetype}
            </span>
            {(match.activeSynergies || []).map((syn) => (
              <span key={syn.id} className="rm-tag rm-tag-success" style={{ fontSize: '10px' }}>
                Sinergi: {syn.label}
              </span>
            ))}
          </div>
        )}

        {match.highlights.length > 0 && (
          <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', lineHeight: 1.45 }}>
            {match.highlights.map((txt, idx) => (
              <div key={idx}>• {txt}</div>
            ))}
          </div>
        )}
      </div>

      {/* 3 Instant Setup Sliders */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '12px' }}>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
            <span style={{ fontWeight: 600, color: 'var(--clr-heading)' }}>Trim Sayap / Aero (AoA)</span>
            <span className="rm-text-blue" style={{ fontWeight: 700, fontFeatureSettings: "'tnum' 1" }}>
              {formatWingTrimDeg(setup.wingTrim, WING_LABELS)}
            </span>
          </div>
          <input
            type="range"
            min="-3"
            max="3"
            step="1"
            value={setup.wingTrim}
            onChange={(e) => handlePatch({ wingTrim: Number(e.target.value) })}
            className="rm-range"
            aria-label="Trim Sayap Aero"
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--clr-text-muted)' }}>
            <span>-1.5° Low Drag</span>
            <span>0.0° Seimbang</span>
            <span>+1.5° High Downforce</span>
          </div>
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
            <span style={{ fontWeight: 600, color: 'var(--clr-heading)' }}>Trim Ride Height</span>
            <span className="rm-text-purple" style={{ fontWeight: 700, fontFeatureSettings: "'tnum' 1" }}>
              {formatRideHeightTrimMm(setup.rideHeightTrim, RIDE_HEIGHT_LABELS)}
            </span>
          </div>
          <input
            type="range"
            min="-2"
            max="2"
            step="1"
            value={setup.rideHeightTrim}
            onChange={(e) => handlePatch({ rideHeightTrim: Number(e.target.value) })}
            className="rm-range"
            aria-label="Trim Ride Height"
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--clr-text-muted)' }}>
            <span>-4 mm Rendah (Agresif)</span>
            <span>0 mm Standar</span>
            <span>+4 mm Tinggi (Aman)</span>
          </div>
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
            <span style={{ fontWeight: 600, color: 'var(--clr-heading)' }}>Bukaan Pendinginan</span>
            <span className="rm-text-green" style={{ fontWeight: 700, fontFeatureSettings: "'tnum' 1" }}>
              {formatTrimValue(setup.coolingTrim, COOLING_LABELS)}
            </span>
          </div>
          <input
            type="range"
            min="-2"
            max="2"
            step="1"
            value={setup.coolingTrim}
            onChange={(e) => handlePatch({ coolingTrim: Number(e.target.value) })}
            className="rm-range"
            aria-label="Bukaan Pendinginan"
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--clr-text-muted)' }}>
            <span>-2 Tertutup (Top Speed)</span>
            <span>0 Standar</span>
            <span>+2 Max Cooling</span>
          </div>
        </div>
      </div>

      {/* Start ECU & Energy Mapping Selectors */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '10px', marginBottom: '12px' }}>
        <div style={{ background: 'var(--clr-bg-elevated)', border: '1px solid var(--clr-border-subtle)', borderRadius: 'var(--rm-radius-sharp)', padding: '8px 10px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--clr-heading)', marginBottom: '6px' }}>
            Start Engine Mapping
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            {START_ENGINE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`rm-btn ${setup.startEngineMode === opt.id ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                onClick={() => handlePatch({ startEngineMode: opt.id })}
                style={{ flex: 1, padding: '5px 8px', fontSize: '11px' }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ background: 'var(--clr-bg-elevated)', border: '1px solid var(--clr-border-subtle)', borderRadius: 'var(--rm-radius-sharp)', padding: '8px 10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--clr-heading)' }}>
              Start Energy Mapping (ERS)
            </span>
            {!ersEnabled && (
              <span style={{ fontSize: '10px', color: 'var(--clr-text-muted)' }}>Nonaktif (Pure ICE)</span>
            )}
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            {START_ENERGY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={!ersEnabled}
                className={`rm-btn ${setup.startEnergyMode === opt.id ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                onClick={() => handlePatch({ startEnergyMode: opt.id })}
                style={{
                  flex: 1,
                  padding: '5px 8px',
                  fontSize: '11px',
                  opacity: ersEnabled ? 1 : 0.45,
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Impact Chips */}
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
        <span className={`rm-tag ${wearDeltaPct <= 0 ? 'rm-tag-success' : 'rm-tag-warning'}`}>
          Aus Ban: {wearDeltaPct >= 0 ? `+${wearDeltaPct}` : wearDeltaPct}%
        </span>
        <span className={`rm-tag ${mechDeltaPct <= 0 ? 'rm-tag-success' : 'rm-tag-warning'}`}>
          Risiko Mekanis: {mechDeltaPct >= 0 ? `+${mechDeltaPct}` : mechDeltaPct}%
        </span>
        <span className={`rm-tag ${overtakePct >= 0 ? 'rm-tag-info' : 'rm-tag-purple'}`}>
          Overtake / Dirty Air: {overtakePct >= 0 ? `+${overtakePct}` : overtakePct}%
        </span>
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="rm-btn rm-btn-primary"
          onClick={handleAutoSetup}
          style={{ flex: '1 1 170px', padding: '7px 12px', fontSize: '12px' }}
        >
          Rekomendasi Insinyur
        </button>
        <button
          type="button"
          className="rm-btn rm-btn-outline"
          onClick={handleResetSetup}
          style={{ flex: '0 1 auto', padding: '7px 12px', fontSize: '12px' }}
        >
          Reset Netral
        </button>
      </div>
    </div>
  );
}
