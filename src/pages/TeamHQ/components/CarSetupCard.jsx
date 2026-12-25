import React, { useState } from 'react';
import AeroAngleVisualizer from './AeroAngleVisualizer.jsx';
import {
  DEFAULT_CAR_SETUP,
  normalizeCarSetup,
  ensureTeamCarDesign,
  evaluateCarDesign,
  getRecommendedCarSetup,
  evaluateTrackMatch,
  isErsAllowedByRegulations,
  levelToWingAngleDeg,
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
  collapsible = false,
  expanded,
  onToggleExpand,
}) {
  const [internalExpanded, setInternalExpanded] = useState(!collapsible);
  const isExpanded = !collapsible
    ? true
    : typeof expanded === 'boolean'
    ? expanded
    : internalExpanded;
  const handleToggleExpand = () => {
    if (typeof onToggleExpand === 'function') {
      onToggleExpand();
    } else {
      setInternalExpanded((v) => !v);
    }
  };
  const setup = normalizeCarSetup(activeTeam?.carSetup);
  const design = ensureTeamCarDesign(activeTeam);
  const designEval = evaluateCarDesign(design, regulations);
  const wingTrimDeg = (Number(setup.wingTrim) || 0) * 0.5;
  const baseFrontWingDeg = levelToWingAngleDeg(design.aero.frontWingAngle);
  const baseRearWingDeg = levelToWingAngleDeg(design.aero.rearWingAngle);
  const activeFrontWingDeg = Number((baseFrontWingDeg + wingTrimDeg).toFixed(2));
  const activeRearWingDeg = Number((baseRearWingDeg + wingTrimDeg).toFixed(2));
  const frontAllowanceDeg = levelToWingAngleDeg(designEval.effectiveAllowances.frontWingAngle);
  const rearAllowanceDeg = levelToWingAngleDeg(designEval.effectiveAllowances.rearWingAngle);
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

  if (collapsible && !isExpanded) {
    return (
      <div id="rm-car-setup" className="rm-card rm-hairline-panel rm-setup-compact-bar">
        <div className="rm-setup-compact-info">
          <div className="rm-setup-compact-title-row">
            <h2 className="rm-section-title">SETUP MOBIL</h2>
            <span className="rm-tag rm-tag-info rm-u-tnum">
              Efektif {match.effectiveRating}
            </span>
            <span className={`rm-tag ${tierClass} rm-u-tnum`}>
              {match.matchTier.label} ({deltaSign}{match.effectiveCarScoreDelta})
            </span>
          </div>
          <div className="rm-setup-subtitle">
            {match.circuitName} • {match.profile.label}
          </div>
        </div>
        <div className="rm-setup-compact-actions">
          <button
            type="button"
            className="rm-btn rm-btn-outline rm-u-btn-sm"
            onClick={handleAutoSetup}
          >
            Rekomendasi Insinyur
          </button>
          <button
            type="button"
            className="rm-btn rm-btn-ghost rm-u-btn-sm"
            onClick={handleToggleExpand}
            aria-expanded="false"
          >
            Atur Setup
          </button>
        </div>
      </div>
    );
  }

  return (
    <div id="rm-car-setup" className="rm-card rm-hairline-panel">
      <div className="rm-section-head">
        <div>
          <h2 className="rm-section-title">SETUP MOBIL</h2>
          <div className="rm-setup-subtitle">
            {match.circuitName} • {match.profile.label}
          </div>
        </div>
        <div className="rm-u-flex-row-sm-wrap">
          <span className="rm-tag rm-tag-info">Instan Tanpa R&amp;D</span>
          <span className={`rm-tag ${tierClass}`}>
            {match.matchTier.label} ({deltaSign}{match.effectiveCarScoreDelta})
          </span>
          {collapsible && (
            <button
              type="button"
              className="rm-btn rm-btn-ghost rm-u-btn-xs"
              onClick={handleToggleExpand}
              aria-expanded="true"
            >
              Ringkas
            </button>
          )}
        </div>
      </div>

      {/* Summary Banner: Base AVG + Track Match = Effective Rating */}
      <div className="rm-setup-summary">
        <div className="rm-u-flex-between rm-u-flex-wrap-sm">
          <span className="rm-u-text-meta rm-u-text-secondary">
            AVG Mobil <strong className="rm-u-heading">{match.baseAvgRating}</strong> • Track Match{' '}
            <strong className={match.effectiveCarScoreDelta >= 0 ? 'rm-text-green' : 'rm-text-yellow'}>
              {deltaSign}{match.effectiveCarScoreDelta}
            </strong>
          </span>
          <span className="rm-tag rm-tag-purple rm-u-tnum">
            Rating Efektif: {match.effectiveRating}
          </span>
        </div>

        {match.archetype && (
          <div className="rm-u-flex-row-sm-wrap">
            <span className="rm-tag rm-tag-info">
              Arketipe: {match.archetype}
            </span>
            {(match.activeSynergies || []).map((syn) => (
              <span key={syn.id} className="rm-tag rm-tag-success">
                Sinergi: {syn.label}
              </span>
            ))}
          </div>
        )}

        {match.highlights.length > 0 && (
          <div className="rm-setup-highlights">
            {match.highlights.map((txt, idx) => (
              <div key={idx}>• {txt}</div>
            ))}
          </div>
        )}
      </div>

      {/* Wide 2-Column Grid: Setup Controls (left) + Wing Animations (right) */}
      <div className="rm-setup-wide-grid">
        <div className="rm-setup-controls-col">
          {/* 3 Instant Setup Sliders */}
          <div className="rm-setup-sliders-panel">
            <div className="rm-setup-slider-row">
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

            <div className="rm-setup-slider-row">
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

            <div className="rm-setup-slider-row">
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
          <div className="rm-setup-mapping-grid">
            <div className="rm-setup-mapping-box">
              <div className="rm-setup-mapping-title">
                Start Engine Mapping
              </div>
              <div className="rm-u-flex-row-sm">
                {START_ENGINE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`rm-btn ${setup.startEngineMode === opt.id ? 'rm-btn-primary' : 'rm-btn-outline'} rm-u-flex-1 rm-u-btn-xs`}
                    onClick={() => handlePatch({ startEngineMode: opt.id })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rm-setup-mapping-box">
              <div className="rm-u-flex-between rm-setup-mapping-head">
                <span className="rm-setup-mapping-title">
                  Start Energy Mapping (ERS)
                </span>
                {!ersEnabled && (
                  <span className="rm-u-text-sub-muted">Nonaktif (Pure ICE)</span>
                )}
              </div>
              <div className="rm-u-flex-row-sm">
                {START_ENERGY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!ersEnabled}
                    className={`rm-btn ${setup.startEnergyMode === opt.id ? 'rm-btn-primary' : 'rm-btn-outline'} rm-u-flex-1 rm-u-btn-xs${ersEnabled ? '' : ' is-dim'}`}
                    onClick={() => handlePatch({ startEnergyMode: opt.id })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="rm-setup-wings-col" aria-label="Visualisasi animasi sayap depan dan belakang">
          <AeroAngleVisualizer
            angleDeg={activeFrontWingDeg}
            allowanceDeg={frontAllowanceDeg}
            committedDeg={baseFrontWingDeg}
            isGreyArea={activeFrontWingDeg > frontAllowanceDeg}
            variant="front"
            height={168}
          />
          <AeroAngleVisualizer
            angleDeg={activeRearWingDeg}
            allowanceDeg={rearAllowanceDeg}
            committedDeg={baseRearWingDeg}
            isGreyArea={activeRearWingDeg > rearAllowanceDeg}
            variant="rear"
            height={168}
          />
        </div>
      </div>

      {/* Full-width Footer: Impact Chips (left) + Action Buttons (right) */}
      <div className="rm-setup-footer">
        <div className="rm-setup-impacts">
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

        <div className="rm-setup-actions">
          <button
            type="button"
            className="rm-btn rm-btn-outline"
            onClick={handleResetSetup}
          >
            Reset Netral
          </button>
          <button
            type="button"
            className="rm-btn rm-btn-primary"
            onClick={handleAutoSetup}
          >
            Rekomendasi Insinyur
          </button>
        </div>
      </div>
    </div>
  );
}
