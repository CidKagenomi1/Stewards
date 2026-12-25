import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import CustomerPartsPanel from './CustomerPartsPanel.jsx';
import AeroAngleVisualizer from './AeroAngleVisualizer.jsx';
import {
  getActiveTeamGreyAreaParts,
  isGreyAreaPartEngaged,
} from '../../../engine/greyAreaEngine.js';
import SecuEnergyMappingCharts from './SecuEnergyMappingCharts.jsx';
import DesignDiagnosisCard from './DesignDiagnosisCard.jsx';
import CarPerformanceSpiderChart from '../../../components/common/CarPerformanceSpiderChart.jsx';
import Icon from '../../../components/common/Icon.jsx';
import { F1CarViewport } from '../../../components/common/F1CarViewport.jsx';
import { RD_CAMERA_PRESETS } from '../../../three/rdCarConfig.js';
import { formatCompactCurrency } from '../../../utils/formatters.js';
import { downloadUpgradePoster } from '../../../utils/upgradePosterGenerator.js';
import {
  getTeamRdAllocationStatus,
  ALL_RD_DEPARTMENTS,
  isFactoryTeam,
  getSisterTeamRdSynergy,
  isOffSeasonRdWindow,
} from '../../../engine/teamPrincipalEngine.js';
import {
  MIN_DESIGN_LEVEL,
  MAX_DESIGN_LEVEL,
  MAX_RD_DURATION_RACES,
  AIRFLOW_MODES,
  SIDEPOD_DESIGNS,
  AERO_FRONT_WING_PARTS,
  AERO_REAR_WING_PARTS,
  AERO_VENTURI_PARTS,
  MACARENA_ROTATION_DIRS,
  getActiveAeroRegulationMode,
  getAeroActiveModeCatalog,
  ENGINE_CONFIG_PARTS,
  ENGINE_VOLUME_PARTS,
  ENGINE_TURBO_COUNT_PARTS,
  ENGINE_STANDARD_PRESETS,
  ENGINE_INTAKE_PARTS,
  ENGINE_COMBUSTION_PARTS,
  ENGINE_TURBO_PARTS,
  ENGINE_EXHAUST_PARTS,
  supportsStandardRdMode,
  applyEngineStandardPreset,
  detectEngineStandardPreset,
  RELIABILITY_COOLING_PARTS,
  RELIABILITY_OIL_PARTS,
  RELIABILITY_FORGING_PARTS,
  SYSTEM_BATTERY_PARTS,
  SYSTEM_MOTOR_PARTS,
  SYSTEM_GEARBOX_PARTS,
  CHASSIS_SUSPENSION_PARTS,
  CHASSIS_BRAKE_PARTS,
  CHASSIS_BALLAST_PARTS,
  CHASSIS_BARGEBOARD_PARTS,
  CHASSIS_FLOOR_EDGE_PARTS,
  RD_DETUNE_COST_PER_COMPONENT,
  ensureTeamCarDesign,
  evaluateCarDesign,
  computeCarTrackProfileRatings,
  diagnoseCarDesignHealth,
  diagnoseCarDesignChange,
  quoteDesignRdProject,
  isTurboAllowedByRegulations,
  isErsAllowedByRegulations,
  isEngineRdAllowedByRegulations,
  isOpenEngineFormulaByRegulations,
  levelToWingAngleDeg,
  levelToAirflowAngleDeg,
  levelToRideHeightMm,
  formatSubsystemMetric,
  formatSubsystemDelta,
} from '../../../engine/rdDesignEngine.js';

const DEPT_ORDER = ['aero', 'chassis', 'engine', 'reliability', 'system'];

function buildPartTradeoffBadges(part) {
  const badges = [];
  if (part.hpDelta) {
    badges.push({
      label: `HP ${part.hpDelta > 0 ? `+${part.hpDelta}` : part.hpDelta}`,
      cls: part.hpDelta > 0 ? 'rm-tag-success' : 'rm-tag-warning',
    });
  }
  if (part.weightDeltaKg) {
    badges.push({
      label: `Bobot ${part.weightDeltaKg > 0 ? `+${part.weightDeltaKg}` : part.weightDeltaKg} kg`,
      cls: part.weightDeltaKg < 0 ? 'rm-tag-success' : 'rm-tag-warning',
    });
  }
  if (part.responseDelta) {
    badges.push({
      label: `Respon ${part.responseDelta > 0 ? `+${part.responseDelta}` : part.responseDelta}`,
      cls: part.responseDelta > 0 ? 'rm-tag-info' : 'rm-tag-warning',
    });
  }
  if (part.straightDelta) {
    badges.push({
      label: `Lurusan ${part.straightDelta > 0 ? `+${part.straightDelta}` : part.straightDelta}`,
      cls: part.straightDelta > 0 ? 'rm-tag-purple' : 'rm-tag-warning',
    });
  }
  if (part.tempDeltaC) {
    badges.push({
      label: `Suhu ${part.tempDeltaC > 0 ? `+${part.tempDeltaC}` : part.tempDeltaC}°C`,
      cls: part.tempDeltaC < 0 ? 'rm-tag-success' : 'rm-tag-danger',
    });
  }
  if (part.coolingMarginDelta) {
    badges.push({
      label: `Cooling ${part.coolingMarginDelta > 0 ? `+${part.coolingMarginDelta}` : part.coolingMarginDelta}`,
      cls: part.coolingMarginDelta > 0 ? 'rm-tag-success' : 'rm-tag-danger',
    });
  }
  if (part.aeroDelta) {
    badges.push({
      label: `Aero ${part.aeroDelta > 0 ? `+${part.aeroDelta}` : part.aeroDelta}`,
      cls: part.aeroDelta > 0 ? 'rm-tag-info' : 'rm-tag-warning',
    });
  }
  if (part.aeroBonus) {
    badges.push({
      label: `Aero ${part.aeroBonus > 0 ? `+${part.aeroBonus}` : part.aeroBonus}`,
      cls: part.aeroBonus > 0 ? 'rm-tag-info' : 'rm-tag-warning',
    });
  }
  if (part.chassisDelta) {
    badges.push({
      label: `Sasis ${part.chassisDelta > 0 ? `+${part.chassisDelta}` : part.chassisDelta}`,
      cls: part.chassisDelta > 0 ? 'rm-tag-purple' : 'rm-tag-warning',
    });
  }
  if (part.chassisBonus) {
    badges.push({
      label: `Sasis ${part.chassisBonus > 0 ? `+${part.chassisBonus}` : part.chassisBonus}`,
      cls: part.chassisBonus > 0 ? 'rm-tag-purple' : 'rm-tag-warning',
    });
  }
  if (part.coolingDelta) {
    badges.push({
      label: `Cooling ${part.coolingDelta > 0 ? `+${part.coolingDelta}` : part.coolingDelta}`,
      cls: part.coolingDelta > 0 ? 'rm-tag-success' : 'rm-tag-warning',
    });
  }
  if (part.dragDelta) {
    badges.push({
      label: `Drag ${part.dragDelta > 0 ? `+${part.dragDelta}` : part.dragDelta}`,
      cls: part.dragDelta < 0 ? 'rm-tag-success' : 'rm-tag-warning',
    });
  }
  if (part.supplyEligible === false) {
    badges.push({
      label: 'In-House Pabrikan',
      cls: 'rm-tag-purple',
    });
  }
  if (part.porpoisingDelta) {
    badges.push({
      label: `Porpoising ${part.porpoisingDelta > 0 ? `+${part.porpoisingDelta}` : part.porpoisingDelta}%`,
      cls: part.porpoisingDelta < 0 ? 'rm-tag-success' : 'rm-tag-danger',
    });
  }
  if (part.kerbTolerance && part.kerbTolerance !== 'Normal') {
    badges.push({
      label: `Kerb: ${part.kerbTolerance}`,
      cls: part.kerbTolerance === 'Tinggi' ? 'rm-tag-success' : 'rm-tag-warning',
    });
  }
  if (typeof part.vortexIntensity === 'number') {
    const vp = Math.round(part.vortexIntensity * 100);
    badges.push({
      label: `Vortex ${vp}%`,
      cls: vp >= 80 ? 'rm-tag-warning' : 'rm-tag-info',
    });
  }
  if (part.tyreWearDelta) {
    const tw = Math.round(part.tyreWearDelta * 100);
    badges.push({
      label: `Aus Ban ${tw > 0 ? `+${tw}` : tw}%`,
      cls: tw < 0 ? 'rm-tag-success' : 'rm-tag-warning',
    });
  }
  if (part.bumpyMechDnfDelta) {
    badges.push({
      label: part.bumpyMechDnfDelta < 0 ? 'Kerb Tangguh' : 'Sensitif Kerb',
      cls: part.bumpyMechDnfDelta < 0 ? 'rm-tag-success' : 'rm-tag-warning',
    });
  }
  if (part.heavyBrakeMechDelta) {
    badges.push({
      label: part.heavyBrakeMechDelta < 0 ? 'Anti-Fade Rem' : 'Rentan Overheat Rem',
      cls: part.heavyBrakeMechDelta < 0 ? 'rm-tag-success' : 'rm-tag-danger',
    });
  }
  if (part.deployDeltaSec) {
    badges.push({
      label: `Deploy ${part.deployDeltaSec > 0 ? `+${part.deployDeltaSec}` : part.deployDeltaSec}s/lap`,
      cls: part.deployDeltaSec < 0 ? 'rm-tag-purple' : 'rm-tag-warning',
    });
  }
  if (part.batteryDrainDelta) {
    badges.push({
      label: `Baterai ${part.batteryDrainDelta > 0 ? `+${part.batteryDrainDelta}` : part.batteryDrainDelta}%/lap`,
      cls: part.batteryDrainDelta < 0 ? 'rm-tag-success' : 'rm-tag-warning',
    });
  }
  if (part.harvestGainDelta) {
    badges.push({
      label: `Harvest +${part.harvestGainDelta}%`,
      cls: 'rm-tag-success',
    });
  }
  if (part.highGProtection && part.highGProtection !== 'Normal') {
    badges.push({
      label: `High-G: ${part.highGProtection}`,
      cls: part.highGProtection === 'Maksimal' ? 'rm-tag-success' : 'rm-tag-danger',
    });
  }
  if (part.legalityOffset) {
    badges.push({
      label: `Batas FIA ${part.legalityOffset > 0 ? `+${part.legalityOffset}` : part.legalityOffset}`,
      cls: part.legalityOffset > 0 ? 'rm-tag-success' : 'rm-tag-warning',
    });
  }
  if (badges.length === 0) {
    badges.push({ label: 'Standar Seimbang', cls: 'rm-tag-info' });
  }
  return badges;
}

function PartArrowSelector({
  title,
  catalog,
  selectedId,
  committedId,
  disabled,
  onSelect,
  actionButton = null,
}) {
  const parts = Object.values(catalog);
  const currentIndex = Math.max(
    0,
    parts.findIndex((p) => p.id === selectedId)
  );
  const activePart = parts[currentIndex] || parts[0];
  if (!activePart) return null;

  const isCommitted = committedId === activePart.id;
  const isDraftNew = !isCommitted;
  const badges = buildPartTradeoffBadges(activePart);

  const handleStep = (delta) => {
    if (disabled || parts.length <= 1) return;
    const nextIdx = (currentIndex + delta + parts.length) % parts.length;
    onSelect(parts[nextIdx].id);
  };

  return (
    <div className={`rm-rd-arrow-card${isDraftNew ? ' is-dirty' : ''}`}>
      <div className="rm-rd-section-head" style={{ marginBottom: 0 }}>
        <div className="rm-rd-section-title">{title}</div>
        <div className="rm-u-flex-row-sm-wrap">
          {isCommitted ? (
            <span className="rm-tag rm-tag-info rm-u-micro-text">
              Terpasang
            </span>
          ) : (
            <span className="rm-tag rm-tag-warning rm-u-micro-text">
              Draft Baru
            </span>
          )}
          {actionButton}
        </div>
      </div>

      <div className="rm-rd-arrow-stage">
        <button
          type="button"
          className="rm-rd-arrow-btn"
          disabled={disabled || parts.length <= 1}
          onClick={() => handleStep(-1)}
          aria-label={`${title} sebelumnya`}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M10 3.5L5.5 8L10 12.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <div className="rm-rd-arrow-center">
          <strong style={{ fontSize: '13px', color: 'var(--clr-heading)', lineHeight: 1.25 }}>
            {activePart.label}
          </strong>
          <div className="rm-rd-arrow-dots" role="tablist" aria-label={title}>
            {parts.map((part, idx) => (
              <button
                key={part.id}
                type="button"
                role="tab"
                aria-selected={idx === currentIndex}
                aria-label={part.shortLabel || part.label}
                disabled={disabled}
                onClick={() => onSelect(part.id)}
                className={`rm-rd-arrow-dot${idx === currentIndex ? ' is-active' : ''}`}
              />
            ))}
            <span className="rm-rd-arrow-count">
              {currentIndex + 1}/{parts.length}
            </span>
          </div>
        </div>

        <button
          type="button"
          className="rm-rd-arrow-btn"
          disabled={disabled || parts.length <= 1}
          onClick={() => handleStep(1)}
          aria-label={`${title} berikutnya`}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M6 3.5L10.5 8L6 12.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      <div className="rm-rd-part-desc">{activePart.desc}</div>
      <div className="rm-rd-part-badges">
        {badges.map((b, idx) => (
          <span key={`${activePart.id}_ab_${idx}`} className={`rm-tag ${b.cls}`}>
            {b.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function PartSelectorSection({
  title,
  catalog,
  selectedId,
  committedId,
  disabled,
  onSelect,
  actionButton = null,
}) {
  const parts = Object.values(catalog);
  const activePart = parts.find((p) => p.id === selectedId) || parts[0];
  if (!activePart) return null;

  const isCommitted = committedId === activePart.id;
  const isDraftNew = selectedId === activePart.id && !isCommitted;
  const badges = buildPartTradeoffBadges(activePart);

  return (
    <div>
      <div className="rm-rd-section-head">
        <div className="rm-rd-section-title">{title}</div>
        <div className="rm-u-flex-row-sm-wrap">
          {isCommitted ? (
            <span className="rm-rd-status-chip is-installed">Terpasang</span>
          ) : isDraftNew ? (
            <span className="rm-rd-status-chip is-draft">Draft</span>
          ) : null}
          {actionButton}
        </div>
      </div>

      <div className={`rm-rd-selector-box${isDraftNew ? ' is-dirty' : ''}`}>
        <div
          className={`rm-rd-selector-tabs${parts.length >= 4 ? ' is-scrollable' : ''}`}
          role="radiogroup"
          aria-label={title}
          data-tab-count={parts.length}
          style={{ '--tab-count': parts.length }}
        >
          {parts.map((part) => {
            const selected = selectedId === part.id;
            const partCommitted = committedId === part.id;
            return (
              <button
                key={part.id}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={disabled}
                onClick={() => onSelect(part.id)}
                className={`rm-rd-selector-tab${selected ? ' is-selected' : ''}${disabled && !selected ? ' is-disabled' : ''}`}
              >
                <span className="rm-rd-selector-tab-label">
                  {part.shortLabel || part.label}
                </span>
                {partCommitted && !selected && (
                  <span
                    className="rm-rd-selector-installed-dot"
                    title="Terpasang saat ini"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="rm-rd-selector-detail">
          <div className="rm-rd-selector-detail-top">
            <strong className="rm-rd-selector-active-name">{activePart.label}</strong>
            <div className="rm-rd-part-badges">
              {badges.map((b, idx) => (
                <span key={`${activePart.id}_b_${idx}`} className={`rm-tag ${b.cls}`}>
                  {b.label}
                </span>
              ))}
            </div>
          </div>
          <div className="rm-rd-part-desc">{activePart.desc}</div>
        </div>
      </div>
    </div>
  );
}

function toScalePct(val) {
  const span = MAX_DESIGN_LEVEL - MIN_DESIGN_LEVEL;
  if (span <= 0) return 0;
  return Math.max(0, Math.min(100, ((val - MIN_DESIGN_LEVEL) / span) * 100));
}

function SubComponentControl({
  subId,
  label,
  hint: _hint,
  committedValue,
  draftValue,
  allowance,
  disabled,
  teamBudget,
  useAngleVisualizer = false,
  angleVariant = 'front',
  onChange,
  onDetune,
}) {
  const isDraftOver = draftValue > allowance;
  const isCommittedOver = committedValue > allowance;
  const delta = draftValue - committedValue;
  const allowancePct = toScalePct(allowance);
  const canDetune = isCommittedOver && teamBudget >= RD_DETUNE_COST_PER_COMPONENT;

  const toAngle = angleVariant === 'airflow' ? levelToAirflowAngleDeg : levelToWingAngleDeg;
  const committedMetric = formatSubsystemMetric(subId, committedValue);
  const draftMetric = formatSubsystemMetric(subId, draftValue);
  const deltaMetric = formatSubsystemDelta(subId, committedValue, draftValue);
  const allowanceMetric = formatSubsystemMetric(subId, allowance);
  const overMetric = formatSubsystemDelta(subId, allowance, draftValue);
  const decLabel = useAngleVisualizer ? '-0.25°' : '-1';
  const incLabel = useAngleVisualizer ? '+0.25°' : '+1';

  return (
    <div className={`rm-rd-slider-card${isDraftOver ? ' is-over' : ''}`}>
      <div className="rm-rd-slider-head">
        <div className="rm-rd-slider-meta">
          <div className="rm-rd-slider-title">{label}</div>
          <div className="rm-rd-slider-status">
            <span className={`rm-rd-slider-pip${isDraftOver ? ' is-over' : ''}`} aria-hidden="true" />
            <span>
              {isDraftOver
                ? `Grey Area (${overMetric})`
                : `Legal · Batas ${allowanceMetric}`}
            </span>
          </div>
        </div>
        <div className="rm-rd-slider-readout-wrap">
          <span className={`rm-rd-slider-readout${isDraftOver ? ' is-over' : ''}`}>
            {draftMetric}
          </span>
          {delta !== 0 && (
            <span className="rm-rd-slider-delta">
              {committedMetric} ({deltaMetric})
            </span>
          )}
        </div>
      </div>

      {/* AoA CFD Airfoil Visualizer (only when angle visualizer enabled) */}
      {useAngleVisualizer && (
        <AeroAngleVisualizer
          angleDeg={toAngle(draftValue)}
          allowanceDeg={toAngle(allowance)}
          committedDeg={toAngle(committedValue)}
          isGreyArea={isDraftOver}
          variant={angleVariant}
        />
      )}

      {/* Single unified Slider with FIA allowance tick + +/- steppers */}
      <div className="rm-rd-slider-controls">
        <button
          type="button"
          className="rm-btn rm-btn-outline rm-rd-slider-step"
          disabled={disabled || draftValue <= MIN_DESIGN_LEVEL}
          onClick={() => onChange(Math.max(MIN_DESIGN_LEVEL, draftValue - 1))}
        >
          {decLabel}
        </button>
        <div className="rm-rd-slider-track-wrap">
          {!useAngleVisualizer && (
            <span
              className="rm-rd-slider-allowance-tick"
              title={`Batas Allowance FIA: ${allowanceMetric}`}
              style={{ left: `${allowancePct}%` }}
              aria-hidden="true"
            />
          )}
          <input
            type="range"
            min={MIN_DESIGN_LEVEL}
            max={MAX_DESIGN_LEVEL}
            step="1"
            value={draftValue}
            disabled={disabled}
            onChange={(e) => onChange(Number(e.target.value))}
            className="rm-range rm-rd-slider-input"
            aria-label={label}
          />
        </div>
        <button
          type="button"
          className="rm-btn rm-btn-outline rm-rd-slider-step"
          disabled={disabled || draftValue >= MAX_DESIGN_LEVEL}
          onClick={() => onChange(Math.min(MAX_DESIGN_LEVEL, draftValue + 1))}
        >
          {incLabel}
        </button>
      </div>

      <div className="rm-rd-slider-foot">
        <span>
          Legal {formatSubsystemMetric(subId, MIN_DESIGN_LEVEL)}–{allowanceMetric} · Grey {formatSubsystemMetric(subId, allowance + 1)}–{formatSubsystemMetric(subId, MAX_DESIGN_LEVEL)}
        </span>
        {isCommittedOver && (
          <button
            type="button"
            className="rm-btn rm-btn-outline"
            disabled={!canDetune}
            onClick={() => onDetune(subId, label)}
            style={{
              padding: '4px 9px',
              fontSize: '11px',
              borderColor: 'var(--clr-status-yellow)',
              opacity: canDetune ? 1 : 0.5,
            }}
          >
            Detune ke Legal ({formatCompactCurrency(RD_DETUNE_COST_PER_COMPONENT)})
          </button>
        )}
      </div>
    </div>
  );
}

export default function RdWorkbenchTab({
  activeTeam,
  teams,
  regulations,
  season = 1,
  racesCompleted = 0,
  seasonFinished = false,
  currentRoundIndex = 0,
  calendar = [],
  teamState = {},
  rdQueue,
  rdHistory,
  applyDesignRdProject,
  cancelRdProject,
  detuneCarDesignToLegal,
  buyManufacturerSubsystem,
  onFeedback,
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const isFactoryInit = isFactoryTeam(activeTeam);
  const [subView, setSubView] = useState(() => {
    const viewParam = searchParams.get('view');
    if (viewParam === 'history') return 'history';
    if (!isFactoryInit && viewParam === 'supply_market') return 'supply_market';
    return 'workbench';
  });
  const [marketTarget, setMarketTarget] = useState({ dept: 'engine', subId: 'intakeSize' });
  const [selectedDept, setSelectedDept] = useState(() => {
    const deptParam = searchParams.get('dept');
    if (DEPT_ORDER.includes(deptParam)) return deptParam;
    return 'aero';
  });
  const [rdMode, setRdMode] = useState('standard'); // 'standard' | 'advanced'
  const [draftDesign, setDraftDesign] = useState(() => ensureTeamCarDesign(activeTeam));

  const openSupplyMarketFor = (dept, subId) => {
    setMarketTarget({ dept, subId });
    setSubView('supply_market');
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('hq', 'team');
    nextParams.set('tab', 'laboratory');
    nextParams.set('view', 'supply_market');
    setSearchParams(nextParams, { replace: true });
  };

  const handleSelectSubView = (nextView) => {
    setSubView(nextView);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('hq', 'team');
    nextParams.set('tab', 'laboratory');
    nextParams.set('view', nextView);
    setSearchParams(nextParams, { replace: true });
  };

  const handleSelectDept = (deptId) => {
    setSelectedDept(deptId);
    const topbarKey = deptId === 'chassis' ? 'aero' : deptId;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('hq', 'team');
    nextParams.set('tab', 'laboratory');
    nextParams.set('dept', topbarKey);
    nextParams.set('view', 'workbench');
    setSearchParams(nextParams, { replace: true });
  };

  const engineRdAllowed = isEngineRdAllowedByRegulations(regulations);
  const isOpenFormula = isOpenEngineFormulaByRegulations(regulations);
  const visibleDeptOrder = engineRdAllowed
    ? DEPT_ORDER
    : DEPT_ORDER.filter((d) => d !== 'engine');

  // Sync topbar ?dept= and ?view= changes into local workbench state
  useEffect(() => {
    const viewParam = searchParams.get('view');
    if (viewParam === 'history') {
      setSubView('history');
    } else if (viewParam === 'supply_market' && !isFactoryTeam(activeTeam)) {
      setSubView('supply_market');
    } else if (viewParam === 'workbench') {
      setSubView('workbench');
    }

    const deptParam = searchParams.get('dept');
    if (!deptParam) return;
    if (deptParam === 'aero') {
      setSelectedDept((prev) => (prev === 'aero' || prev === 'chassis' ? prev : 'aero'));
    } else if (
      deptParam === 'reliability' ||
      deptParam === 'system' ||
      (deptParam === 'engine' && engineRdAllowed)
    ) {
      setSelectedDept(deptParam);
    }
  }, [searchParams, activeTeam, engineRdAllowed]);

  useEffect(() => {
    setDraftDesign(ensureTeamCarDesign(activeTeam));
    if (isFactoryTeam(activeTeam)) {
      setSubView((prev) => (prev === 'supply_market' ? 'workbench' : prev));
    }
  }, [activeTeam]);

  useEffect(() => {
    if (!engineRdAllowed && selectedDept === 'engine') {
      setSelectedDept('aero');
    }
  }, [engineRdAllowed, selectedDept]);

  const committedDesign = ensureTeamCarDesign(activeTeam);
  const committedEval = evaluateCarDesign(committedDesign, regulations);
  const draftEval = evaluateCarDesign(draftDesign, regulations);
  const designDiagnosis = diagnoseCarDesignChange(committedDesign, draftDesign, regulations);
  const healthAudit = diagnoseCarDesignHealth(committedDesign, regulations, activeTeam);
  const allowances = draftEval.effectiveAllowances;

  const isFactory = isFactoryTeam(activeTeam);
  const currentWeek = (racesCompleted || 0) + 1;
  const isOffSeasonInstant = isOffSeasonRdWindow({
    seasonFinished,
    currentRoundIndex,
    calendar,
  });
  const isDeptBusy = !isOffSeasonInstant && rdQueue.some((p) => p.department === selectedDept);
  const rdAlloc = getTeamRdAllocationStatus(
    activeTeam,
    regulations,
    teams,
    season,
    teamState,
    currentWeek,
    rdQueue
  );
  const maxRdSlots = rdAlloc.maxConcurrentSlots;
  const isQueueFull =
    !isOffSeasonInstant &&
    !rdAlloc.nonEngineUnlimited &&
    maxRdSlots !== null &&
    rdQueue.length >= maxRdSlots;
  const isEngineWeeklyLimitReached =
    !isOffSeasonInstant &&
    rdAlloc.isEngineEqualizationMode &&
    selectedDept === 'engine' &&
    rdAlloc.engineSlotsRemainingThisWeek <= 0;
  const isOutOfTokens =
    !isOffSeasonInstant && rdAlloc.isTokenMode && rdAlloc.tokensRemaining <= 0;
  const sisterSynergy = getSisterTeamRdSynergy(activeTeam, teams);
  const rawQuote = quoteDesignRdProject(
    activeTeam,
    selectedDept,
    draftDesign[selectedDept],
    regulations
  );
  const quote =
    rawQuote.ok && sisterSynergy.active
      ? {
          ...rawQuote,
          cost: Math.max(
            1_200_000,
            Math.round((rawQuote.cost * (1 - sisterSynergy.costDiscountPct)) / 100_000) * 100_000
          ),
          durationRaces:
            sisterSynergy.durationReduction > 0 && rawQuote.durationRaces >= 3
              ? Math.max(2, rawQuote.durationRaces - sisterSynergy.durationReduction)
              : rawQuote.durationRaces,
          correlationSuccessRate: Math.min(
            0.98,
            Number((rawQuote.correlationSuccessRate + sisterSynergy.correlationBonus).toFixed(2))
          ),
          sisterSynergy,
        }
      : rawQuote;

  const updateDeptField = (dept, field, value) => {
    setDraftDesign((prev) => ({
      ...prev,
      [dept]: {
        ...(prev[dept] || {}),
        [field]: value,
      },
    }));
    const camFieldMap = {
      sidepodDesign: 'sidepod',
      airflowMode: 'chassisAirflow',
      bargeboardType: 'bargeboardStage',
      floorEdgeType: 'floorEdgeStage',
    };
    const camKey = camFieldMap[field] || field;
    if (RD_CAMERA_PRESETS[camKey]) {
      setViewerFocusKey(camKey);
    }
  };

  const handleResetDraft = () => {
    setDraftDesign(ensureTeamCarDesign(activeTeam));
  };

  const handleApplyRd = () => {
    const res = applyDesignRdProject(selectedDept, draftDesign[selectedDept]);
    if (res.ok) {
      const greyText = res.project?.entersGreyArea
        ? ' [PERINGATAN: Memasuki Zona Grey Area FIA]'
        : '';
      if (res.instant) {
        const rep = res.report || res.project;
        if (rep?.failedCorrelation) {
          onFeedback({
            ok: false,
            text: `Riset instan ${rep.label} gagal uji korelasi (+0 poin, biaya ${formatCompactCurrency(
              rep.cost
            )} terpakai).`,
          });
        } else {
          onFeedback({
            ok: true,
            text: `Riset instan ${rep.label} selesai & langsung terpasang (${rep.previousStat} → ${
              rep.nextStat
            }, biaya ${formatCompactCurrency(rep.cost)}).${greyText}`,
          });
        }
        return;
      }
      onFeedback({
        ok: true,
        text: `Proyek ${res.project.label} dimulai (${res.project.totalRaces} seri GP, biaya ${formatCompactCurrency(
          res.project.cost
        )}).${greyText}`,
      });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  const handleCancelRd = (projectId) => {
    const res = cancelRdProject(projectId);
    if (res.ok) {
      onFeedback({
        ok: true,
        text: `Proyek dibatalkan. Refund 50% (${formatCompactCurrency(res.refund)}) dikembalikan ke kas tim.`,
      });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  const updateWingDesign = (side, partId) => {
    const isFront = side === 'front';
    const typeKey = isFront ? 'frontWingType' : 'rearWingType';
    const angleKey = isFront ? 'frontWingAngle' : 'rearWingAngle';
    const catalog = isFront ? AERO_FRONT_WING_PARTS : AERO_REAR_WING_PARTS;
    const comType = committedDesign.aero[typeKey] || 'flow_optimization';
    const comAngle = committedDesign.aero[angleKey];
    const baseNeutral = comAngle - (catalog[comType]?.targetAngleDelta || 0);
    const nextAngle = Math.max(
      MIN_DESIGN_LEVEL,
      Math.min(MAX_DESIGN_LEVEL, baseNeutral + (catalog[partId]?.targetAngleDelta || 0))
    );
    setDraftDesign((prev) => ({
      ...prev,
      aero: {
        ...prev.aero,
        [typeKey]: partId,
        [angleKey]: nextAngle,
      },
    }));
    setViewerFocusKey(typeKey);
  };

  const handleDetuneSub = (subId, label) => {
    const res = detuneCarDesignToLegal(subId);
    if (res.ok) {
      onFeedback({
        ok: true,
        text: `${label} diturunkan kembali ke spek legal FIA (-${formatCompactCurrency(res.cost)}).`,
      });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  const canAffordQuote = quote.ok && (activeTeam.budget ?? 0) >= quote.cost;
  const applyDisabled =
    !quote.ok ||
    isDeptBusy ||
    isQueueFull ||
    isEngineWeeklyLimitReached ||
    isOutOfTokens ||
    !canAffordQuote;

  let blockReason = '';
  if (!quote.ok) blockReason = quote.reason;
  else if (isDeptBusy) blockReason = 'Departemen ini sedang menjalankan proyek R&D aktif.';
  else if (isQueueFull) blockReason = `Slot R&D penuh (${maxRdSlots}/${maxRdSlots}).`;
  else if (isEngineWeeklyLimitReached)
    blockReason = 'R&D Mesin dibatasi maksimal 1 slot per minggu (1 slot/week).';
  else if (isOutOfTokens) blockReason = 'Jatah Upgrade Token musim ini sudah habis (0 tersisa).';
  else if (!canAffordQuote) blockReason = 'Kas operasional tim tidak mencukupi.';

  const deptMeta = ALL_RD_DEPARTMENTS.find((d) => d.id === selectedDept);
  const currentDeptStat =
    selectedDept === 'system'
      ? committedEval.systemTelemetry.systemRating
      : committedEval.dominantStats[selectedDept];
  const draftDeptStat =
    selectedDept === 'system'
      ? draftEval.systemTelemetry.systemRating
      : draftEval.dominantStats[selectedDept];
  const [viewerDrsOpen, setViewerDrsOpen] = useState(false);
  const [viewerStreamlines, setViewerStreamlines] = useState(true);
  const [viewerXray, setViewerXray] = useState(false);
  const [freeCamera, setFreeCamera] = useState(false);
  const [hideGarageHud, setHideGarageHud] = useState(false);
  const [viewerFocusKey, setViewerFocusKey] = useState('frontWingAngle');
  const [garageCategory, setGarageCategory] = useState('front_wing');
  const [isMobileGarage, setIsMobileGarage] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 820px)').matches
      : false
  );
  const [mobileGarageLayer, setMobileGarageLayer] = useState('hub');
  const [mobileSubPartId, setMobileSubPartId] = useState('wing_design');
  const [showMobileTelemetryDetail, setShowMobileTelemetryDetail] = useState(false);
  const [mobileActionCollapsed, setMobileActionCollapsed] = useState(false);
  const mobileActionDragRef = useRef({ startY: null, didDrag: false, skipClick: false });
  const isGarageMode = selectedDept === 'aero' || selectedDept === 'chassis';

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(max-width: 820px)');
    const handleChange = (e) => setIsMobileGarage(e.matches);
    setIsMobileGarage(mq.matches);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  useEffect(() => {
    if (isMobileGarage && isGarageMode && mobileGarageLayer === 'hub') {
      setViewerFocusKey('overview');
    }
  }, [isMobileGarage, isGarageMode, mobileGarageLayer]);

  const rideHeightMm = levelToRideHeightMm(draftDesign.chassis.rideHeight);

  const viewerConfig = useMemo(
    () => ({
      hasHalo: regulations?.halo !== false && regulations?.cockpitProtection !== 'open',
      drsOpen: viewerDrsOpen || draftDesign.aero.activeAeroMode === 'x_mode',
      livery: activeTeam?.color || 'red',
      compound: 'soft',
      showStreamlines: viewerStreamlines,
      wireframe: false,
      fixedCamera: !freeCamera,
      forceXray: viewerXray || selectedDept === 'reliability',
      focusKey: viewerFocusKey,

      // 1. AERO
      frontWingAngle: draftDesign.aero.frontWingAngle,
      rearWingAngle: draftDesign.aero.rearWingAngle,
      frontWingType: draftDesign.aero.frontWingType,
      rearWingType: draftDesign.aero.rearWingType,
      venturiType: draftDesign.aero.venturiType,
      activeAeroMode: draftDesign.aero.activeAeroMode,
      macarenaRotationDir: draftDesign.aero.macarenaRotationDir || 'cw',

      // 2. CHASSIS
      rideHeight: draftDesign.chassis.rideHeight,
      chassisAirflow: draftDesign.chassis.airflowMode,
      sidepod: draftDesign.chassis.sidepodDesign,
      suspensionType: draftDesign.chassis.suspensionType,
      brakeType: draftDesign.chassis.brakeType,
      ballastType: draftDesign.chassis.ballastType,
      bargeboardStage: draftDesign.chassis.bargeboardType,
      floorEdgeStage: draftDesign.chassis.floorEdgeType,

      // 3. RELIABILITY
      coolingDurability: draftDesign.reliability.coolingDurability,
      lubricationSystem: draftDesign.reliability.lubricationSystem,
      internalForging: draftDesign.reliability.internalForging,
    }),
    [
      regulations?.halo,
      regulations?.cockpitProtection,
      viewerDrsOpen,
      viewerStreamlines,
      viewerXray,
      freeCamera,
      selectedDept,
      viewerFocusKey,
      activeTeam?.color,
      draftDesign,
    ]
  );
  const activeContractsCount = Object.values(activeTeam?.partSuppliers || {}).filter(
    (s) => Boolean(s && s.contractSeason)
  ).length;

  const hasExpandedQueue = rdQueue.length > 0 || isOffSeasonInstant;

  return (
    <div className="rm-u-flex-col-lg">
      {/* Unified Laboratory Header + Mode Switcher */}
      <header className="rm-rd-header-row">
        <div className="rm-rd-header-left">
          <h1 className="rm-page-title">Laboratory</h1>
          <span className="rm-rd-slot-pill">
            {rdAlloc.nonEngineUnlimited
              ? `${rdQueue.length} R&D Aktif`
              : `${rdQueue.length}/${maxRdSlots} Slot R&D`}
          </span>
          {rdAlloc.isEngineEqualizationMode && (
            <span className={`rm-tag ${rdAlloc.engineSlotsRemainingThisWeek > 0 ? 'rm-tag-info' : 'rm-tag-warning'}`}>
              Mesin {rdAlloc.engineSlotsRemainingThisWeek}/{rdAlloc.engineMaxSlotsPerWeek}/wk
            </span>
          )}
          {rdAlloc.isTokenMode && (
            <span className={`rm-tag ${rdAlloc.tokensRemaining > 0 ? 'rm-tag-info' : 'rm-tag-danger'}`}>
              Token {rdAlloc.tokensRemaining}/{rdAlloc.tokenQuota}
            </span>
          )}
          {rdAlloc.isAduoMode && (
            <span className={`rm-tag ${rdAlloc.aduoBonusSlots > 0 ? 'rm-tag-success' : 'rm-tag-info'}`}>
              {rdAlloc.aduoBonusSlots > 0 ? 'ADUO +1 Slot' : 'ADUO Top 3'}
            </span>
          )}
          {isOffSeasonInstant && (
            <span className="rm-tag rm-tag-success">
              {seasonFinished ? 'After-Season' : 'Pre-Season'} · Instan (0 GP)
            </span>
          )}
          {subView === 'workbench' && supportsStandardRdMode(selectedDept) && (
            <div
              className="rm-rd-mode-toggle"
              role="group"
              aria-label={`Mode R&D ${deptMeta?.label || selectedDept}`}
            >
              <button
                type="button"
                aria-pressed={rdMode === 'standard'}
                onClick={() => setRdMode('standard')}
                className={`rm-rd-mode-btn ${rdMode === 'standard' ? 'active' : ''}`}
              >
                <Icon name="sliders" size={12} />
                <span>Standar</span>
              </button>
              <button
                type="button"
                aria-pressed={rdMode === 'advanced'}
                onClick={() => setRdMode('advanced')}
                className={`rm-rd-mode-btn ${rdMode === 'advanced' ? 'active-pro' : ''}`}
              >
                <Icon name="zap" size={12} />
                <span>Advance</span>
              </button>
            </div>
          )}
        </div>

        <div className="rm-rd-view-switch" role="tablist" aria-label="Mode Laboratory">
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'workbench'}
            className={`rm-rd-view-btn${subView === 'workbench' ? ' is-active' : ''}`}
            onClick={() => handleSelectSubView('workbench')}
          >
            R&amp;D Workbench
          </button>
          {!isFactory && (
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'supply_market'}
              className={`rm-rd-view-btn${subView === 'supply_market' ? ' is-active' : ''}`}
              onClick={() => handleSelectSubView('supply_market')}
            >
              Supply Market ({activeContractsCount})
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'history'}
            className={`rm-rd-view-btn${subView === 'history' ? ' is-active' : ''}`}
            onClick={() => handleSelectSubView('history')}
          >
            Riwayat ({rdHistory.length})
          </button>
        </div>
      </header>

      {!isFactory && subView === 'supply_market' ? (
        <CustomerPartsPanel
          activeTeam={activeTeam}
          teams={teams}
          regulations={regulations}
          initialDept={marketTarget.dept}
          initialSubId={marketTarget.subId}
          buyManufacturerSubsystem={buyManufacturerSubsystem}
          onFeedback={onFeedback}
        />
      ) : subView === 'history' ? (
        <div className="rm-work-panel">
          <div className="rm-section-head">
            <div>
              <h2 className="rm-section-title">RIWAYAT PENGEMBANGAN R&amp;D</h2>
              <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', margin: '4px 0 0' }}>
                Arsip proyek pengembangan yang telah selesai beserta hasil uji korelasi dan poster upgrade.
              </p>
            </div>
            <span className="rm-tag rm-tag-info">{rdHistory.length} Catatan</span>
          </div>
          {rdHistory.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '10px', padding: '12px 0 4px' }}>
              <p style={{ fontSize: '13px', color: 'var(--clr-text-secondary)', margin: 0 }}>
                Belum ada proyek R&amp;D yang selesai.
              </p>
              <button
                type="button"
                className="rm-btn rm-btn-outline"
                onClick={() => handleSelectSubView('workbench')}
                style={{ padding: '6px 12px', fontSize: '12px' }}
              >
                Kembali ke R&amp;D Workbench
              </button>
            </div>
          ) : (
            <div className="rm-u-flex-col-sm">
              {rdHistory.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '8px',
                    background: 'var(--clr-bg-elevated)',
                    padding: '8px 12px',
                    borderRadius: 'var(--rm-radius-sharp)',
                    fontSize: '12px',
                  }}
                >
                  <div>
                    <strong>{ALL_RD_DEPARTMENTS.find((d) => d.id === item.department)?.label || item.department}</strong> — {item.label}{' '}
                    <span style={{ color: 'var(--clr-text-muted)' }}>(Seri #{item.completedAtRace})</span>
                  </div>
                  <div className="rm-u-flex-row-sm-wrap">
                    {item.entersGreyArea && <span className="rm-tag rm-tag-warning">Grey Area</span>}
                    {item.failedCorrelation ? (
                      <span className="rm-tag rm-tag-danger">Gagal Korelasi (+0)</span>
                    ) : (
                      <span className="rm-tag rm-tag-success">
                        {item.actualGain >= 0 ? `+${item.actualGain}` : item.actualGain} ({item.previousStat} → {item.nextStat})
                      </span>
                    )}
                    <button
                      type="button"
                      className="rm-btn rm-btn-outline"
                      onClick={() => {
                        const res = downloadUpgradePoster({
                          team: activeTeam,
                          report: item,
                          regulations,
                          season,
                        });
                        if (res.ok && onFeedback) {
                          onFeedback({
                            ok: true,
                            text: `Poster upgrade berhasil diunduh (${res.filename}).`,
                          });
                        }
                      }}
                      style={{ padding: '4px 9px', fontSize: '11px', whiteSpace: 'nowrap' }}
                    >
                      Download Poster
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>

      {/* Active R&D Queue Strip (compact single-line bar when empty + off-season instant window) */}
      {hasExpandedQueue && rdQueue.length === 0 && isOffSeasonInstant && (
        <div className="rm-rd-instant-bar" role="status">
          <span className="rm-rd-instant-pip" aria-hidden="true" />
          <span className="rm-rd-instant-text">
            <strong>{`R&D 0/${maxRdSlots}`}</strong>
            <span aria-hidden="true"> · </span>
            {`Jendela ${seasonFinished ? 'After-Season' : 'Pre-Season'} Instan (0 GP)`}
          </span>
          {rdAlloc.isAduoMode && (
            <span className="rm-rd-instant-meta">Mesin: Next Season</span>
          )}
        </div>
      )}
      {hasExpandedQueue && rdQueue.length > 0 && (
        <div className="rm-work-panel rm-rd-queue-strip">
          <div className="rm-section-head" style={{ marginBottom: '8px' }}>
            <h2 className="rm-section-title">
              {rdAlloc.nonEngineUnlimited
                ? `Proyek R&D Aktif (${rdQueue.length} Aktif · Non-Mesin Bebas Slot)`
                : `Proyek R&D Aktif (${rdQueue.length}/${maxRdSlots} Slot)`}
            </h2>
            <div className="rm-u-flex-wrap-sm">
              {rdAlloc.isAduoMode && (
                <span className="rm-tag rm-tag-info">Mesin &amp; Reliabilitas: Next Season</span>
              )}
            </div>
          </div>
          {isOffSeasonInstant && (
            <div className="rm-rd-notice is-info" style={{ marginBottom: rdQueue.length > 0 ? '8px' : 0 }}>
              <span>
                <strong className="rm-text-blue">
                  Jendela Riset {seasonFinished ? 'After-Season' : 'Pre-Season'} Aktif:
                </strong>{' '}
                Proyek R&amp;D selesai <strong>instan (0 Seri GP)</strong> dan langsung terpasang.
              </span>
            </div>
          )}
          {rdQueue.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '8px' }}>
              {rdQueue.map((proj) => {
                const deptInfo = ALL_RD_DEPARTMENTS.find((d) => d.id === proj.department);
                const pctDone = Math.round(((proj.totalRaces - proj.racesRemaining) / proj.totalRaces) * 100);
                return (
                  <div
                    key={proj.id}
                    style={{
                      background: 'var(--clr-bg-elevated)',
                      border: `1px solid ${proj.entersGreyArea ? 'var(--clr-status-red)' : 'var(--clr-border-subtle)'}`,
                      borderRadius: 'var(--rm-radius-sharp)',
                      padding: '10px 12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '13px', color: 'var(--clr-heading)' }}>
                        {deptInfo?.label || proj.department}
                      </strong>
                      <div className="rm-u-flex-wrap-sm">
                        {proj.forNextSeason && <span className="rm-tag rm-tag-info">NEXT SEASON</span>}
                        {proj.entersGreyArea && <span className="rm-tag rm-tag-danger">GREY AREA</span>}
                        <span className="rm-tag rm-tag-warning">
                          Sisa {proj.racesRemaining}/{proj.totalRaces} Seri
                        </span>
                      </div>
                    </div>
                    <div className="rm-u-text-sub">
                      {proj.label} · Korelasi {Math.round((proj.correlationSuccessRate ?? 0.8) * 100)}%
                      {proj.projectedDominantStat ? ` · Target ${proj.projectedDominantStat}/99` : ''}
                    </div>
                    <div style={{ height: '6px', background: 'var(--clr-bg-primary)', borderRadius: '999px', overflow: 'hidden' }}>
                      <div style={{ width: `${Math.max(12, pctDone)}%`, height: '100%', background: 'var(--clr-status-blue)' }} />
                    </div>
                    <button
                      type="button"
                      className="rm-btn rm-btn-outline"
                      onClick={() => handleCancelRd(proj.id)}
                      style={{ padding: '5px 10px', fontSize: '11px' }}
                    >
                      Batalkan Proyek (Refund 50%: {formatCompactCurrency(Math.round(proj.cost * 0.5))})
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Two-Column Sticky Workspace (Full-Bleed Garage Mode for Aero & Chassis) */}
      <div className={`rm-rd-workspace${isGarageMode ? ' is-garage-mode' : ''}${hasExpandedQueue ? ' has-active-queue' : ''}`}>
        <div className="rm-rd-main">
          {/* Mobile/Tablet Department Selector Strip (Desktop lives in Topbar Center) */}
          <div className="rm-rd-dept-strip rm-rd-dept-strip--mobile-only">
        {visibleDeptOrder
          .filter((deptId) => deptId !== 'chassis')
          .map((deptId) => {
          const isAeroCombo = deptId === 'aero';
          const dept = ALL_RD_DEPARTMENTS.find((d) => d.id === deptId);
          const stat = isAeroCombo
            ? `${committedEval.dominantStats.aero ?? 0}/${committedEval.dominantStats.chassis ?? 0}`
            : deptId === 'system'
            ? committedEval.systemTelemetry.systemRating
            : committedEval.dominantStats[deptId] ?? 0;
          const busy = isAeroCombo
            ? rdQueue.some((p) => p.department === 'aero' || p.department === 'chassis')
            : rdQueue.some((p) => p.department === deptId);
          const hasGrey = isAeroCombo
            ? committedEval.greyAreaViolations.some((v) => v.department === 'aero' || v.department === 'chassis')
            : committedEval.greyAreaViolations.some((v) => v.department === deptId);
          const active = isAeroCombo
            ? selectedDept === 'aero' || selectedDept === 'chassis'
            : selectedDept === deptId;

          return (
            <button
              key={deptId}
              type="button"
              aria-pressed={active}
              onClick={() => {
                if (isAeroCombo) {
                  const catDept =
                    garageCategory === 'sidepod' ||
                    garageCategory === 'airflow_susp' ||
                    garageCategory === 'brakes_ballast'
                      ? 'chassis'
                      : 'aero';
                  handleSelectDept(catDept);
                } else {
                  handleSelectDept(deptId);
                }
              }}
              className={`rm-rd-dept-tab${active ? ' is-active' : ''}`}
            >
              <div className="rm-rd-dept-tab-inner">
                <span
                  className={`rm-rd-dept-pip ${
                    hasGrey
                      ? 'rm-rd-dept-pip--grey'
                      : busy
                      ? 'rm-rd-dept-pip--busy'
                      : 'rm-rd-dept-pip--legal'
                  }`}
                  aria-hidden="true"
                  title={hasGrey ? 'Grey Area' : busy ? 'Riset Aktif' : 'Legal'}
                />
                <span className="rm-rd-dept-tab-label">
                  {isAeroCombo ? 'Aero & Sasis' : dept?.shortLabel || deptId}
                </span>
                <span className={`rm-rd-dept-tab-stat ${dept?.colorClass || 'rm-text-blue'}`}>
                  {isAeroCombo ? stat : stat}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* UNIFIED AERO & CHASSIS 3D GARAGE WORKBENCH */}
      {isGarageMode ? (() => {
        const curPhys = committedEval.physicsTelemetry || {};
        const drfPhys = draftEval.physicsTelemetry || {};
        const aeroTel = draftEval.aeroTelemetry || {};
        const regMode = aeroTel.activeAeroRegMode ?? getActiveAeroRegulationMode(regulations);
        const activeModeCatalog = getAeroActiveModeCatalog(regulations);
        const porpPct = Math.round((draftEval.handlingProfile.porpoisingRisk || 0) * 100);
        const deptDelta = draftDeptStat - currentDeptStat;

        const garageCategories = [
          {
            id: 'front_wing',
            dept: 'aero',
            title: 'Sayap Depan',
            subtitle: AERO_FRONT_WING_PARTS[draftDesign.aero.frontWingType]?.label || 'Front Wing',
            cam: 'frontWingAngle',
            isDirty:
              draftDesign.aero.frontWingType !== committedDesign.aero.frontWingType ||
              draftDesign.aero.frontWingAngle !== committedDesign.aero.frontWingAngle,
            subParts: [
              { id: 'wing_design', label: 'Wing Design', cam: 'frontWingType', dept: 'aero' },
              { id: 'wing_angle', label: 'Sudut Sayap', cam: 'frontWingAngle', dept: 'aero' },
            ],
          },
          {
            id: 'rear_wing',
            dept: 'aero',
            title: 'Sayap Belakang',
            subtitle: AERO_REAR_WING_PARTS[draftDesign.aero.rearWingType]?.label || 'Rear Wing',
            cam: 'rearWingAngle',
            isDirty:
              draftDesign.aero.rearWingType !== committedDesign.aero.rearWingType ||
              draftDesign.aero.activeAeroMode !== committedDesign.aero.activeAeroMode ||
              draftDesign.aero.macarenaRotationDir !== committedDesign.aero.macarenaRotationDir ||
              draftDesign.aero.rearWingAngle !== committedDesign.aero.rearWingAngle,
            subParts: [
              { id: 'wing_design', label: 'Wing Design', cam: 'rearWingType', dept: 'aero' },
              {
                id: 'active_aero',
                label: regMode === 'active_aero' ? 'Active Aero' : 'DRS / Flap',
                cam: 'activeAeroMode',
                dept: 'aero',
              },
              { id: 'wing_angle', label: 'Sudut Sayap', cam: 'rearWingAngle', dept: 'aero' },
            ],
          },
          {
            id: 'venturi',
            dept: 'aero',
            title: 'Venturi & Lantai',
            subtitle: AERO_VENTURI_PARTS[draftDesign.aero.venturiType]?.label || 'Venturi',
            cam: 'venturiType',
            isDirty:
              draftDesign.aero.venturiType !== committedDesign.aero.venturiType ||
              draftDesign.chassis.bargeboardType !== committedDesign.chassis.bargeboardType ||
              draftDesign.chassis.floorEdgeType !== committedDesign.chassis.floorEdgeType,
            subParts: [
              { id: 'venturi_tunnel', label: 'Venturi', cam: 'venturiType', dept: 'aero' },
              { id: 'bargeboard', label: 'Bargeboard', cam: 'bargeboardStage', dept: 'chassis' },
              { id: 'floor_edge', label: 'Floor Edge', cam: 'floorEdgeStage', dept: 'chassis' },
            ],
          },
          {
            id: 'sidepod',
            dept: 'chassis',
            title: 'Sidepod & Ride',
            subtitle: SIDEPOD_DESIGNS[draftDesign.chassis.sidepodDesign]?.label || 'Sidepod',
            cam: 'sidepod',
            isDirty:
              draftDesign.chassis.sidepodDesign !== committedDesign.chassis.sidepodDesign ||
              draftDesign.chassis.sidepodLevel !== committedDesign.chassis.sidepodLevel ||
              draftDesign.chassis.rideHeight !== committedDesign.chassis.rideHeight,
            subParts: [
              { id: 'sidepod_design', label: 'Desain', cam: 'sidepod', dept: 'chassis' },
              { id: 'sidepod_level', label: 'Kemasan', cam: 'sidepodLevel', dept: 'chassis' },
              { id: 'ride_height', label: 'Ride Height', cam: 'rideHeight', dept: 'chassis' },
            ],
          },
          {
            id: 'airflow_susp',
            dept: 'chassis',
            title: 'Airflow & Suspensi',
            subtitle: AIRFLOW_MODES[draftDesign.chassis.airflowMode]?.label || 'Airflow',
            cam: 'bargeboardStage',
            isDirty:
              draftDesign.chassis.airflowMode !== committedDesign.chassis.airflowMode ||
              draftDesign.chassis.suspensionType !== committedDesign.chassis.suspensionType,
            subParts: [
              { id: 'airflow_mode', label: 'Airflow', cam: 'chassisAirflow', dept: 'chassis' },
              { id: 'suspension', label: 'Suspensi', cam: 'suspensionType', dept: 'chassis' },
            ],
          },
          {
            id: 'brakes_ballast',
            dept: 'chassis',
            title: 'Rem & Ballast',
            subtitle: CHASSIS_BRAKE_PARTS[draftDesign.chassis.brakeType]?.label || 'Brakes',
            cam: 'brakeType',
            isDirty:
              draftDesign.chassis.brakeType !== committedDesign.chassis.brakeType ||
              draftDesign.chassis.ballastType !== committedDesign.chassis.ballastType,
            subParts: [
              { id: 'brakes', label: 'Rem', cam: 'brakeType', dept: 'chassis' },
              { id: 'ballast', label: 'Ballast', cam: 'ballastType', dept: 'chassis' },
            ],
          },
        ];

        const selectGarageCategory = (cat) => {
          setGarageCategory(cat.id);
          setSelectedDept(cat.dept);
          setViewerFocusKey(cat.cam);
        };

        const renderMacarenaRotationControl = () => {
          if (draftDesign.aero.activeAeroMode !== 'macarena_wing' || regMode === 'disabled') {
            return null;
          }
          const activeDir = draftDesign.aero.macarenaRotationDir === 'ccw' ? 'ccw' : 'cw';
          return (
            <div className="rm-rd-macarena-dir-box">
              <div className="rm-rd-macarena-dir-head">
                <span className="rm-rd-macarena-dir-label">Arah Rotasi Macarena</span>
                <button
                  type="button"
                  disabled={isDeptBusy}
                  aria-pressed={viewerDrsOpen}
                  onClick={() => setViewerDrsOpen((v) => !v)}
                  className={`rm-rd-macarena-test-btn${viewerDrsOpen ? ' is-active' : ''}`}
                >
                  {viewerDrsOpen ? 'Tutup Flap' : 'Simulasi Flip'}
                </button>
              </div>
              <div className="rm-rd-macarena-dir-grid">
                {Object.values(MACARENA_ROTATION_DIRS).map((dir) => {
                  const selected = activeDir === dir.id;
                  return (
                    <button
                      key={dir.id}
                      type="button"
                      disabled={isDeptBusy}
                      aria-pressed={selected}
                      onClick={() => {
                        updateDeptField('aero', 'macarenaRotationDir', dir.id);
                        setViewerDrsOpen(true);
                      }}
                      className={`rm-rd-macarena-dir-btn${selected ? ' is-active' : ''}`}
                    >
                      {dir.id === 'cw' ? '↻ ' : '↺ '}
                      {dir.label}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        };

        if (isMobileGarage) {
          const activeCatIndex = Math.max(
            0,
            garageCategories.findIndex((c) => c.id === garageCategory)
          );
          const activeCat = garageCategories[activeCatIndex] || garageCategories[0];
          const activeSubPart =
            activeCat.subParts.find((s) => s.id === mobileSubPartId) || activeCat.subParts[0];
          const hasDeptGrey = draftEval.greyAreaViolations.some(
            (v) => v.department === selectedDept
          );

          const openMobileCategory = (cat) => {
            const firstSub = cat.subParts[0];
            setGarageCategory(cat.id);
            setSelectedDept(firstSub.dept);
            setMobileSubPartId(firstSub.id);
            setViewerFocusKey(firstSub.cam);
            setMobileGarageLayer('detail');
          };

          const stepMobileCategory = (dir) => {
            const len = garageCategories.length;
            const nextCat = garageCategories[(activeCatIndex + dir + len) % len];
            openMobileCategory(nextCat);
          };

          const selectMobileSubPart = (sub) => {
            setMobileSubPartId(sub.id);
            setSelectedDept(sub.dept);
            setViewerFocusKey(sub.cam);
          };

          const returnToMobileHub = () => {
            setMobileGarageLayer('hub');
            setFreeCamera(false);
            setViewerFocusKey('overview');
          };

          const handleActionHandlePointerDown = (e) => {
            mobileActionDragRef.current.startY = e.clientY;
            mobileActionDragRef.current.didDrag = false;
            mobileActionDragRef.current.skipClick = false;
            if (typeof e.currentTarget.setPointerCapture === 'function') {
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore capture failures on synthetic events
              }
            }
          };

          const handleActionHandlePointerMove = (e) => {
            const drag = mobileActionDragRef.current;
            if (drag.startY === null) return;
            if (Math.abs(e.clientY - drag.startY) > 8) {
              drag.didDrag = true;
            }
          };

          const handleActionHandlePointerUp = (e) => {
            const drag = mobileActionDragRef.current;
            if (drag.startY === null) return;
            const deltaY = e.clientY - drag.startY;
            drag.startY = null;
            if (deltaY >= 24) {
              drag.skipClick = true;
              setMobileActionCollapsed(true);
            } else if (deltaY <= -24) {
              drag.skipClick = true;
              setMobileActionCollapsed(false);
            } else if (drag.didDrag) {
              drag.skipClick = true;
            }
            drag.didDrag = false;
          };

          const handleActionHandlePointerCancel = () => {
            mobileActionDragRef.current.startY = null;
            mobileActionDragRef.current.didDrag = false;
            mobileActionDragRef.current.skipClick = false;
          };

          const handleActionHandleClick = () => {
            if (mobileActionDragRef.current.skipClick) {
              mobileActionDragRef.current.skipClick = false;
              return;
            }
            setMobileActionCollapsed((v) => !v);
          };

          const renderMobileSubPartControl = () => {
            if (activeCat.id === 'front_wing') {
              if (activeSubPart.id === 'wing_angle') {
                return (
                  <SubComponentControl
                    subId="frontWingAngle"
                    label="Sudut Sayap Depan"
                    hint={`Batas FIA: ${formatSubsystemMetric('frontWingAngle', allowances.frontWingAngle)}`}
                    committedValue={committedDesign.aero.frontWingAngle}
                    draftValue={draftDesign.aero.frontWingAngle}
                    allowance={allowances.frontWingAngle}
                    disabled={isDeptBusy}
                    teamBudget={activeTeam.budget ?? 0}
                    onChange={(val) => updateDeptField('aero', 'frontWingAngle', val)}
                    onDetune={handleDetuneSub}
                  />
                );
              }
              return (
                <PartArrowSelector
                  title="Wing Design Depan"
                  catalog={AERO_FRONT_WING_PARTS}
                  selectedId={draftDesign.aero.frontWingType}
                  committedId={committedDesign.aero.frontWingType}
                  disabled={isDeptBusy}
                  onSelect={(id) => updateWingDesign('front', id)}
                  actionButton={
                    !isFactory ? (
                      <button
                        type="button"
                        className="rm-btn rm-btn-outline rm-u-btn-xs"
                        onClick={() => openSupplyMarketFor('aero', 'frontWingAngle')}
                      >
                        Market
                      </button>
                    ) : null
                  }
                />
              );
            }

            if (activeCat.id === 'rear_wing') {
              if (activeSubPart.id === 'active_aero') {
                return (
                  <>
                    <PartArrowSelector
                      title={
                        regMode === 'active_aero'
                          ? 'Active Aero Mode'
                          : regMode === 'drs'
                          ? 'DRS Slot & Flap'
                          : 'DRS (Terkunci)'
                      }
                      catalog={activeModeCatalog}
                      selectedId={draftDesign.aero.activeAeroMode}
                      committedId={committedDesign.aero.activeAeroMode}
                      disabled={isDeptBusy || regMode === 'disabled'}
                      onSelect={(id) => {
                        updateDeptField('aero', 'activeAeroMode', id);
                        if (id === 'macarena_wing') setViewerDrsOpen(true);
                      }}
                    />
                    {renderMacarenaRotationControl()}
                  </>
                );
              }
              if (activeSubPart.id === 'wing_angle') {
                return (
                  <SubComponentControl
                    subId="rearWingAngle"
                    label="Sudut Sayap Belakang"
                    hint={`Batas FIA: ${formatSubsystemMetric('rearWingAngle', allowances.rearWingAngle)}`}
                    committedValue={committedDesign.aero.rearWingAngle}
                    draftValue={draftDesign.aero.rearWingAngle}
                    allowance={allowances.rearWingAngle}
                    disabled={isDeptBusy}
                    teamBudget={activeTeam.budget ?? 0}
                    onChange={(val) => updateDeptField('aero', 'rearWingAngle', val)}
                    onDetune={handleDetuneSub}
                  />
                );
              }
              return (
                <PartArrowSelector
                  title="Wing Design Belakang"
                  catalog={AERO_REAR_WING_PARTS}
                  selectedId={draftDesign.aero.rearWingType}
                  committedId={committedDesign.aero.rearWingType}
                  disabled={isDeptBusy}
                  onSelect={(id) => updateWingDesign('rear', id)}
                  actionButton={
                    !isFactory ? (
                      <button
                        type="button"
                        className="rm-btn rm-btn-outline rm-u-btn-xs"
                        onClick={() => openSupplyMarketFor('aero', 'rearWingAngle')}
                      >
                        Market
                      </button>
                    ) : null
                  }
                />
              );
            }

            if (activeCat.id === 'venturi') {
              if (activeSubPart.id === 'bargeboard') {
                return (
                  <PartArrowSelector
                    title="Bargeboard (Stage 1–5)"
                    catalog={CHASSIS_BARGEBOARD_PARTS}
                    selectedId={draftDesign.chassis.bargeboardType}
                    committedId={committedDesign.chassis.bargeboardType}
                    disabled={isDeptBusy}
                    onSelect={(id) => {
                      setSelectedDept('chassis');
                      updateDeptField('chassis', 'bargeboardType', id);
                    }}
                  />
                );
              }
              if (activeSubPart.id === 'floor_edge') {
                return (
                  <PartArrowSelector
                    title="Floor Edge Wing (Stage 1–5)"
                    catalog={CHASSIS_FLOOR_EDGE_PARTS}
                    selectedId={draftDesign.chassis.floorEdgeType}
                    committedId={committedDesign.chassis.floorEdgeType}
                    disabled={isDeptBusy}
                    onSelect={(id) => {
                      setSelectedDept('chassis');
                      updateDeptField('chassis', 'floorEdgeType', id);
                    }}
                  />
                );
              }
              return (
                <PartArrowSelector
                  title="Venturi Tunnel (Ground Effect)"
                  catalog={AERO_VENTURI_PARTS}
                  selectedId={draftDesign.aero.venturiType}
                  committedId={committedDesign.aero.venturiType}
                  disabled={isDeptBusy}
                  onSelect={(id) => {
                    setSelectedDept('aero');
                    updateDeptField('aero', 'venturiType', id);
                  }}
                />
              );
            }

            if (activeCat.id === 'sidepod') {
              if (activeSubPart.id === 'sidepod_level') {
                return (
                  <SubComponentControl
                    subId="sidepod"
                    label="Level Kemasan Sidepod"
                    hint={`Filosofi: ${SIDEPOD_DESIGNS[draftDesign.chassis.sidepodDesign]?.label}`}
                    committedValue={committedDesign.chassis.sidepodLevel}
                    draftValue={draftDesign.chassis.sidepodLevel}
                    allowance={allowances.sidepod}
                    disabled={isDeptBusy}
                    teamBudget={activeTeam.budget ?? 0}
                    onChange={(val) => updateDeptField('chassis', 'sidepodLevel', val)}
                    onDetune={handleDetuneSub}
                  />
                );
              }
              if (activeSubPart.id === 'ride_height') {
                return (
                  <SubComponentControl
                    subId="rideHeight"
                    label="Ride Height"
                    hint={`Ground Clearance: ~${rideHeightMm} mm`}
                    committedValue={committedDesign.chassis.rideHeight}
                    draftValue={draftDesign.chassis.rideHeight}
                    allowance={allowances.rideHeight}
                    disabled={isDeptBusy}
                    teamBudget={activeTeam.budget ?? 0}
                    onChange={(val) => updateDeptField('chassis', 'rideHeight', val)}
                    onDetune={handleDetuneSub}
                  />
                );
              }
              return (
                <PartArrowSelector
                  title="Bentuk Desain Sidepod"
                  catalog={SIDEPOD_DESIGNS}
                  selectedId={draftDesign.chassis.sidepodDesign}
                  committedId={committedDesign.chassis.sidepodDesign}
                  disabled={isDeptBusy}
                  onSelect={(id) => updateDeptField('chassis', 'sidepodDesign', id)}
                  actionButton={
                    !isFactory ? (
                      <button
                        type="button"
                        className="rm-btn rm-btn-outline rm-u-btn-xs"
                        onClick={() => openSupplyMarketFor('chassis', 'sidepod')}
                      >
                        Market
                      </button>
                    ) : null
                  }
                />
              );
            }

            if (activeCat.id === 'airflow_susp') {
              if (activeSubPart.id === 'suspension') {
                return (
                  <PartSelectorSection
                    title="Suspension Geometry"
                    catalog={CHASSIS_SUSPENSION_PARTS}
                    selectedId={draftDesign.chassis.suspensionType}
                    committedId={committedDesign.chassis.suspensionType}
                    disabled={isDeptBusy}
                    onSelect={(id) => updateDeptField('chassis', 'suspensionType', id)}
                  />
                );
              }
              return (
                <div className="rm-u-flex-col-sm">
                  <div className="rm-rd-m-section-label">Filosofi Airflow Sasis</div>
                  {Object.values(AIRFLOW_MODES).map((mode) => {
                    const selected = draftDesign.chassis.airflowMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        disabled={isDeptBusy}
                        aria-pressed={selected}
                        onClick={() => updateDeptField('chassis', 'airflowMode', mode.id)}
                        className={`rm-rd-part-card rm-rd-m-airflow-card${selected ? ' is-selected' : ''}`}
                      >
                        <div className="rm-rd-part-top">
                          <strong className="rm-rd-part-title rm-rd-m-airflow-title">{mode.label}</strong>
                          <span className={`rm-tag ${mode.legalityOffset > 0 ? 'rm-tag-success' : 'rm-tag-info'}`}>
                            {mode.legalityOffset > 0 ? `+${mode.legalityOffset}` : 'Legal'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            }

            if (activeSubPart.id === 'ballast') {
              return (
                <PartSelectorSection
                  title="Weight Distribution / Ballast"
                  catalog={CHASSIS_BALLAST_PARTS}
                  selectedId={draftDesign.chassis.ballastType}
                  committedId={committedDesign.chassis.ballastType}
                  disabled={isDeptBusy}
                  onSelect={(id) => updateDeptField('chassis', 'ballastType', id)}
                />
              );
            }
            return (
              <PartSelectorSection
                title="Brake Package & Ducts"
                catalog={CHASSIS_BRAKE_PARTS}
                selectedId={draftDesign.chassis.brakeType}
                committedId={committedDesign.chassis.brakeType}
                disabled={isDeptBusy}
                onSelect={(id) => updateDeptField('chassis', 'brakeType', id)}
              />
            );
          };

          return (
            <div
              className={`rm-rd-garage-shell rm-rd-garage-shell--mobile${hasExpandedQueue ? ' has-active-queue' : ''}${mobileActionCollapsed ? ' is-action-collapsed' : ''}`}
            >
              {/* Layer 2 Header (shown only in detail view) */}
              {mobileGarageLayer === 'detail' && (
                <div className="rm-rd-m-detail-header">
                  <button
                    type="button"
                    className="rm-rd-m-back-btn"
                    onClick={returnToMobileHub}
                  >
                    ← Semua Part
                  </button>
                  <div className="rm-rd-m-stepper">
                    <button
                      type="button"
                      className="rm-rd-m-step-btn"
                      aria-label="Part sebelumnya"
                      onClick={() => stepMobileCategory(-1)}
                    >
                      ‹
                    </button>
                    <span className="rm-rd-m-step-title">{activeCat.title}</span>
                    <button
                      type="button"
                      className="rm-rd-m-step-btn"
                      aria-label="Part berikutnya"
                      onClick={() => stepMobileCategory(1)}
                    >
                      ›
                    </button>
                  </div>
                </div>
              )}

              {/* Persistent 3D Stage (same React position across Hub & Detail so WebGL never remounts) */}
              <div className={`rm-rd-m-stage${mobileGarageLayer === 'detail' ? ' is-detail' : ''}`}>
                <div className="rm-rd-m-viewport">
                  <F1CarViewport
                    config={viewerConfig}
                    focusKey={viewerFocusKey}
                    forceXray={viewerXray}
                    style={{ height: '100%' }}
                  />
                </div>
                <div className="rm-rd-m-cam-strip" role="group" aria-label="Kontrol kamera 3D">
                  <button
                    type="button"
                    aria-pressed={freeCamera}
                    onClick={() => setFreeCamera((v) => !v)}
                    className={`rm-rd-m-cam-btn${freeCamera ? ' is-active' : ''}`}
                  >
                    {freeCamera ? 'Free: ON' : 'Free Cam'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewerFocusKey === 'overview'}
                    onClick={() => setViewerFocusKey('overview')}
                    className={`rm-rd-m-cam-btn${viewerFocusKey === 'overview' ? ' is-active' : ''}`}
                  >
                    Overview
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewerDrsOpen}
                    onClick={() => setViewerDrsOpen((v) => !v)}
                    className={`rm-rd-m-cam-btn${viewerDrsOpen ? ' is-active' : ''}`}
                  >
                    DRS
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewerStreamlines}
                    onClick={() => setViewerStreamlines((v) => !v)}
                    className={`rm-rd-m-cam-btn${viewerStreamlines ? ' is-active' : ''}`}
                  >
                    CFD
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewerXray}
                    onClick={() => setViewerXray((v) => !v)}
                    className={`rm-rd-m-cam-btn${viewerXray ? ' is-active' : ''}`}
                  >
                    X-Ray
                  </button>
                </div>
              </div>

              {mobileGarageLayer === 'hub' ? (
                <>
                  {/* Compact Collapsible Telemetry Summary */}
                  <div className="rm-rd-m-telemetry">
                    <div className="rm-rd-m-telemetry-bar">
                      <div className="rm-rd-m-telemetry-summary">
                        <span className="rm-text-blue">
                          A {committedEval.dominantStats.aero}→{draftEval.dominantStats.aero}
                        </span>
                        <span className="rm-rd-m-sep">•</span>
                        <span className="rm-text-purple">
                          S {committedEval.dominantStats.chassis}→{draftEval.dominantStats.chassis}
                        </span>
                        <span className="rm-rd-m-sep">•</span>
                        <span>DF {drfPhys.downforceKg ?? 0}kg</span>
                      </div>
                      <button
                        type="button"
                        className="rm-rd-m-detail-toggle"
                        aria-expanded={showMobileTelemetryDetail}
                        onClick={() => setShowMobileTelemetryDetail((v) => !v)}
                      >
                        {showMobileTelemetryDetail ? 'Tutup' : 'Detail'}
                      </button>
                    </div>
                    {showMobileTelemetryDetail && (
                      <div className="rm-rd-m-telemetry-grid">
                        <div className="rm-rd-garage-stat">
                          <span className="rm-rd-garage-stat-label">Aero Rating</span>
                          <span className="rm-rd-garage-stat-val rm-text-blue">
                            {committedEval.dominantStats.aero} → {draftEval.dominantStats.aero}/99
                          </span>
                        </div>
                        <div className="rm-rd-garage-stat">
                          <span className="rm-rd-garage-stat-label">Sasis Rating</span>
                          <span className="rm-rd-garage-stat-val rm-text-purple">
                            {committedEval.dominantStats.chassis} → {draftEval.dominantStats.chassis}/99
                          </span>
                        </div>
                        <div className="rm-rd-garage-stat">
                          <span className="rm-rd-garage-stat-label">Downforce</span>
                          <span className="rm-rd-garage-stat-val">
                            {curPhys.downforceKg ?? 0} → {drfPhys.downforceKg ?? 0} kg
                          </span>
                        </div>
                        <div className="rm-rd-garage-stat">
                          <span className="rm-rd-garage-stat-label">L/D Efficiency</span>
                          <span className="rm-rd-garage-stat-val rm-text-green">
                            {curPhys.downforceToDrag ?? '0.00'} → {drfPhys.downforceToDrag ?? '0.00'}
                          </span>
                        </div>
                        <div className="rm-rd-garage-stat">
                          <span className="rm-rd-garage-stat-label">Bobot Total</span>
                          <span className="rm-rd-garage-stat-val">
                            {curPhys.totalWeightKg ?? 800} → {drfPhys.totalWeightKg ?? 800} kg
                          </span>
                        </div>
                        <div className="rm-rd-garage-stat">
                          <span className="rm-rd-garage-stat-label">Porpoising &amp; Ride</span>
                          <span className={`rm-rd-garage-stat-val ${porpPct >= 25 ? 'rm-text-red' : 'rm-text-green'}`}>
                            {porpPct}% • ~{rideHeightMm} mm
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Layer 1: 2x3 Part Category Hub Grid */}
                  <div className="rm-rd-m-hub-grid">
                    {garageCategories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => openMobileCategory(cat)}
                        className={`rm-rd-m-hub-card${cat.isDirty ? ' is-dirty' : ''}`}
                      >
                        <div className="rm-rd-m-hub-card-top">
                          <span className={`rm-tag rm-rd-m-dept-tag ${cat.dept === 'aero' ? 'rm-tag-info' : 'rm-tag-purple'}`}>
                            {cat.dept === 'aero' ? 'AERO' : 'SASIS'}
                          </span>
                          {cat.isDirty && (
                            <span className="rm-rd-m-dirty-dot" aria-label="Ada perubahan draft" />
                          )}
                        </div>
                        <strong className="rm-rd-m-hub-card-title">{cat.title}</strong>
                        <div className="rm-rd-m-hub-card-foot">
                          <span className="rm-rd-m-hub-card-sub">{cat.subtitle}</span>
                          <span className="rm-rd-m-hub-chevron" aria-hidden="true">›</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  {/* Layer 2: Sub-Part Tab Strip */}
                  <div className="rm-rd-m-subtabs" role="tablist" aria-label={`Sub-part ${activeCat.title}`}>
                    {activeCat.subParts.map((sub) => {
                      const isSubActive = sub.id === activeSubPart.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          role="tab"
                          aria-selected={isSubActive}
                          onClick={() => selectMobileSubPart(sub)}
                          className={`rm-rd-m-subtab${isSubActive ? ' is-active' : ''}`}
                        >
                          {sub.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Layer 2: Single Active Sub-Part Control */}
                  <div className="rm-rd-m-subpanel" role="tabpanel">
                    {renderMobileSubPartControl()}
                  </div>
                </>
              )}

              {/* Persistent Fixed Collapsible Action Bar */}
              <div
                className={`rm-rd-m-action-bar${mobileActionCollapsed ? ' is-collapsed' : ''}`}
                role="region"
                aria-label="Ringkasan dan aksi R&D"
              >
                <button
                  type="button"
                  className="rm-rd-m-action-handle"
                  aria-expanded={!mobileActionCollapsed}
                  aria-label={mobileActionCollapsed ? 'Buka panel aksi R&D' : 'Lipat panel aksi R&D'}
                  title={
                    mobileActionCollapsed
                      ? 'Ketuk atau geser ke atas untuk membuka'
                      : 'Ketuk atau geser ke bawah untuk melipat'
                  }
                  onClick={handleActionHandleClick}
                  onPointerDown={handleActionHandlePointerDown}
                  onPointerMove={handleActionHandlePointerMove}
                  onPointerUp={handleActionHandlePointerUp}
                  onPointerCancel={handleActionHandlePointerCancel}
                >
                  <span className="rm-rd-m-action-grip" aria-hidden="true" />
                  {mobileActionCollapsed ? (
                    <span className="rm-rd-m-action-handle-row">
                      <span className="rm-rd-m-action-meta">
                        <strong className="rm-rd-m-action-rating">
                          {selectedDept === 'aero' ? 'A' : 'S'}{draftDeptStat}
                          <span className="rm-rd-m-action-max">/99</span>
                        </strong>
                        <span className={`rm-tag ${deptDelta >= 0 ? 'rm-tag-success' : 'rm-tag-warning'}`}>
                          {deptDelta >= 0 ? `+${deptDelta}` : deptDelta} pts
                        </span>
                        <span className={`rm-tag ${hasDeptGrey ? 'rm-tag-danger' : 'rm-tag-info'}`}>
                          {hasDeptGrey ? 'GREY AREA' : 'LEGAL FIA'}
                        </span>
                      </span>
                      <span className="rm-rd-m-handle-chevron" aria-hidden="true">▲</span>
                    </span>
                  ) : (
                    <span className="rm-rd-m-handle-chevron is-expanded" aria-hidden="true">▼</span>
                  )}
                </button>

                <div
                  className="rm-rd-m-action-collapse"
                  aria-hidden={mobileActionCollapsed}
                >
                  <div className="rm-rd-m-action-body">
                    <div className="rm-rd-m-action-top">
                      <div className="rm-rd-m-action-meta">
                        <strong className="rm-rd-m-action-rating">
                          {selectedDept === 'aero' ? 'A' : 'S'}{draftDeptStat}
                          <span className="rm-rd-m-action-max">/99</span>
                        </strong>
                        <span className={`rm-tag ${deptDelta >= 0 ? 'rm-tag-success' : 'rm-tag-warning'}`}>
                          {deptDelta >= 0 ? `+${deptDelta}` : deptDelta} pts
                        </span>
                        <span className={`rm-tag ${hasDeptGrey ? 'rm-tag-danger' : 'rm-tag-info'}`}>
                          {hasDeptGrey ? 'GREY AREA' : 'LEGAL FIA'}
                        </span>
                      </div>
                      <div className="rm-rd-m-action-btns">
                        <button
                          type="button"
                          className="rm-btn rm-btn-outline rm-rd-m-reset-btn"
                          tabIndex={mobileActionCollapsed ? -1 : undefined}
                          onClick={handleResetDraft}
                        >
                          Reset
                        </button>
                        <button
                          type="button"
                          className="rm-btn rm-btn-primary rm-rd-m-apply-btn"
                          tabIndex={mobileActionCollapsed ? -1 : undefined}
                          disabled={applyDisabled}
                          onClick={handleApplyRd}
                        >
                          {quote.ok
                            ? isOffSeasonInstant
                              ? `Apply (${formatCompactCurrency(quote.cost)})`
                              : `Apply (${formatCompactCurrency(quote.cost)} • ${quote.durationRaces} GP)`
                            : 'Ubah Spec'}
                        </button>
                      </div>
                    </div>
                    {blockReason && quote.ok && (
                      <div className="rm-rd-m-block-reason">{blockReason}</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        }

        return (
          <div className={`rm-rd-garage-shell${hasExpandedQueue ? ' has-active-queue' : ''}`}>
            {/* 1. Top Telemetry Bar */}
            <div className="rm-rd-garage-topbar">
              <div className="rm-rd-garage-stat">
                <span className="rm-rd-garage-stat-label">Aero Rating</span>
                <span className="rm-rd-garage-stat-val rm-text-blue">
                  {committedEval.dominantStats.aero} → {draftEval.dominantStats.aero}/99
                </span>
              </div>
              <div className="rm-rd-garage-stat">
                <span className="rm-rd-garage-stat-label">Sasis Rating</span>
                <span className="rm-rd-garage-stat-val rm-text-purple">
                  {committedEval.dominantStats.chassis} → {draftEval.dominantStats.chassis}/99
                </span>
              </div>
              <div className="rm-rd-garage-stat">
                <span className="rm-rd-garage-stat-label">Downforce</span>
                <span className="rm-rd-garage-stat-val">
                  {curPhys.downforceKg ?? 0} → {drfPhys.downforceKg ?? 0} kg
                </span>
              </div>
              <div className="rm-rd-garage-stat">
                <span className="rm-rd-garage-stat-label">L/D Efficiency</span>
                <span className="rm-rd-garage-stat-val rm-text-green">
                  {curPhys.downforceToDrag ?? '0.00'} → {drfPhys.downforceToDrag ?? '0.00'}
                </span>
              </div>
              <div className="rm-rd-garage-stat">
                <span className="rm-rd-garage-stat-label">Bobot Total</span>
                <span className="rm-rd-garage-stat-val">
                  {curPhys.totalWeightKg ?? 800} → {drfPhys.totalWeightKg ?? 800} kg
                </span>
              </div>
              <div className="rm-rd-garage-stat">
                <span className="rm-rd-garage-stat-label">Porpoising &amp; Ride</span>
                <span className={`rm-rd-garage-stat-val ${porpPct >= 25 ? 'rm-text-red' : 'rm-text-green'}`}>
                  {porpPct}% • ~{rideHeightMm} mm
                </span>
              </div>
            </div>

            {/* 2. 3-Column Engineering Desk: Category Rail + Center 3D + Right Inspector */}
            <div className={`rm-rd-garage-desk${hideGarageHud ? ' is-focus-3d' : ''}`}>
              {!hideGarageHud && (
                <nav className="rm-rd-garage-cat-rail" aria-label="Kategori Aero & Sasis">
                  <div className="rm-rd-garage-rail-title">Kategori</div>
                  <div className="rm-rd-garage-rail-list">
                    {garageCategories.map((cat) => {
                      const isActive = garageCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => selectGarageCategory(cat)}
                          className={`rm-rd-garage-cat-btn${isActive ? ' is-active' : ''}`}
                        >
                          <div className="rm-rd-garage-cat-head">
                            <strong className="rm-rd-garage-cat-title">{cat.title}</strong>
                            <span className={`rm-rd-garage-cat-dept ${cat.dept === 'aero' ? 'is-aero' : 'is-chassis'}`}>
                              {cat.dept === 'aero' ? 'AERO' : 'SASIS'}
                            </span>
                          </div>
                          <span className="rm-rd-garage-cat-sub">
                            {cat.subtitle}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </nav>
              )}

              {/* Center Full-Height 3D Stage */}
              <div className="rm-rd-garage-stage">
                <div className="rm-rd-garage-viewport">
                  <F1CarViewport
                    config={viewerConfig}
                    focusKey={viewerFocusKey}
                    forceXray={viewerXray}
                    style={{ height: '100%' }}
                  />
                </div>

                {/* Top-Left 3D View Bar */}
                <div className="rm-rd-garage-view-bar" role="group" aria-label="Tampilan 3D">
                  <button
                    type="button"
                    aria-pressed={viewerFocusKey === 'overview'}
                    className={`rm-rd-tool-btn${viewerFocusKey === 'overview' ? ' is-active' : ''}`}
                    onClick={() => setViewerFocusKey('overview')}
                  >
                    Overview
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewerDrsOpen}
                    className={`rm-rd-tool-btn${viewerDrsOpen ? ' is-active' : ''}`}
                    onClick={() => setViewerDrsOpen((v) => !v)}
                  >
                    DRS
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewerStreamlines}
                    className={`rm-rd-tool-btn${viewerStreamlines ? ' is-active' : ''}`}
                    onClick={() => setViewerStreamlines((v) => !v)}
                  >
                    CFD
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewerXray}
                    className={`rm-rd-tool-btn${viewerXray ? ' is-active' : ''}`}
                    onClick={() => setViewerXray((v) => !v)}
                  >
                    X-Ray
                  </button>
                </div>

                {/* Bottom-Right Camera Bar */}
                <div className="rm-rd-garage-cam-bar" role="group" aria-label="Kontrol kamera 3D">
                  <button
                    type="button"
                    aria-pressed={freeCamera}
                    onClick={() => setFreeCamera((v) => !v)}
                    className={`rm-rd-tool-btn${freeCamera ? ' is-active' : ''}`}
                  >
                    {freeCamera ? 'Free Cam: ON' : 'Free Cam'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={hideGarageHud}
                    onClick={() => setHideGarageHud((v) => !v)}
                    className={`rm-rd-tool-btn${hideGarageHud ? ' is-active' : ''}`}
                  >
                    {hideGarageHud ? 'Tampilkan Panel' : 'Fokus 3D'}
                  </button>
                </div>
              </div>

              {/* Right Inspector Sidebar */}
              {!hideGarageHud && (
                <aside className="rm-rd-garage-inspector" aria-label="Inspektor Konfigurasi Aero & Sasis">
                  <div className="rm-rd-garage-controls rm-rd-garage-left-panel">
                  {garageCategory === 'front_wing' && (
                    <>
                      <PartArrowSelector
                        title="Wing Design Depan"
                        catalog={AERO_FRONT_WING_PARTS}
                        selectedId={draftDesign.aero.frontWingType}
                        committedId={committedDesign.aero.frontWingType}
                        disabled={isDeptBusy}
                        onSelect={(id) => updateWingDesign('front', id)}
                        actionButton={
                          !isFactory ? (
                            <button
                              type="button"
                              className="rm-btn rm-btn-outline rm-u-btn-xs"
                              onClick={() => openSupplyMarketFor('aero', 'frontWingAngle')}
                             
                            >
                              Market
                            </button>
                          ) : null
                        }
                      />
                      <SubComponentControl
                        subId="frontWingAngle"
                        label="Sudut Sayap Depan"
                        hint={`Batas FIA: ${formatSubsystemMetric('frontWingAngle', allowances.frontWingAngle)}`}
                        committedValue={committedDesign.aero.frontWingAngle}
                        draftValue={draftDesign.aero.frontWingAngle}
                        allowance={allowances.frontWingAngle}
                        disabled={isDeptBusy}
                        teamBudget={activeTeam.budget ?? 0}
                        onChange={(val) => updateDeptField('aero', 'frontWingAngle', val)}
                        onDetune={handleDetuneSub}
                      />
                    </>
                  )}

                  {garageCategory === 'rear_wing' && (
                    <>
                      <PartArrowSelector
                        title="Wing Design Belakang"
                        catalog={AERO_REAR_WING_PARTS}
                        selectedId={draftDesign.aero.rearWingType}
                        committedId={committedDesign.aero.rearWingType}
                        disabled={isDeptBusy}
                        onSelect={(id) => updateWingDesign('rear', id)}
                        actionButton={
                          !isFactory ? (
                            <button
                              type="button"
                              className="rm-btn rm-btn-outline rm-u-btn-xs"
                              onClick={() => openSupplyMarketFor('aero', 'rearWingAngle')}
                             
                            >
                              Market
                            </button>
                          ) : null
                        }
                      />
                      <PartArrowSelector
                        title={
                          regMode === 'active_aero'
                            ? 'Active Aero Mode'
                            : regMode === 'drs'
                            ? 'DRS Slot & Flap'
                            : 'DRS (Terkunci)'
                        }
                        catalog={activeModeCatalog}
                        selectedId={draftDesign.aero.activeAeroMode}
                        committedId={committedDesign.aero.activeAeroMode}
                        disabled={isDeptBusy || regMode === 'disabled'}
                        onSelect={(id) => {
                          updateDeptField('aero', 'activeAeroMode', id);
                          if (id === 'macarena_wing') setViewerDrsOpen(true);
                        }}
                      />
                      {renderMacarenaRotationControl()}
                      <SubComponentControl
                        subId="rearWingAngle"
                        label="Sudut Sayap Belakang"
                        hint={`Batas FIA: ${formatSubsystemMetric('rearWingAngle', allowances.rearWingAngle)}`}
                        committedValue={committedDesign.aero.rearWingAngle}
                        draftValue={draftDesign.aero.rearWingAngle}
                        allowance={allowances.rearWingAngle}
                        disabled={isDeptBusy}
                        teamBudget={activeTeam.budget ?? 0}
                        onChange={(val) => updateDeptField('aero', 'rearWingAngle', val)}
                        onDetune={handleDetuneSub}
                      />
                    </>
                  )}

                  {garageCategory === 'venturi' && (
                    <>
                      <PartArrowSelector
                        title="Venturi Tunnel (Ground Effect)"
                        catalog={AERO_VENTURI_PARTS}
                        selectedId={draftDesign.aero.venturiType}
                        committedId={committedDesign.aero.venturiType}
                        disabled={isDeptBusy}
                        onSelect={(id) => updateDeptField('aero', 'venturiType', id)}
                      />
                      <PartArrowSelector
                        title="Bargeboard (Stage 1–5)"
                        catalog={CHASSIS_BARGEBOARD_PARTS}
                        selectedId={draftDesign.chassis.bargeboardType}
                        committedId={committedDesign.chassis.bargeboardType}
                        disabled={isDeptBusy}
                        onSelect={(id) => {
                          setSelectedDept('chassis');
                          updateDeptField('chassis', 'bargeboardType', id);
                        }}
                      />
                      <PartArrowSelector
                        title="Floor Edge Wing (Stage 1–5)"
                        catalog={CHASSIS_FLOOR_EDGE_PARTS}
                        selectedId={draftDesign.chassis.floorEdgeType}
                        committedId={committedDesign.chassis.floorEdgeType}
                        disabled={isDeptBusy}
                        onSelect={(id) => {
                          setSelectedDept('chassis');
                          updateDeptField('chassis', 'floorEdgeType', id);
                        }}
                      />
                    </>
                  )}

                  {garageCategory === 'sidepod' && (
                    <>
                      <PartArrowSelector
                        title="Bentuk Desain Sidepod"
                        catalog={SIDEPOD_DESIGNS}
                        selectedId={draftDesign.chassis.sidepodDesign}
                        committedId={committedDesign.chassis.sidepodDesign}
                        disabled={isDeptBusy}
                        onSelect={(id) => updateDeptField('chassis', 'sidepodDesign', id)}
                        actionButton={
                          !isFactory ? (
                            <button
                              type="button"
                              className="rm-btn rm-btn-outline rm-u-btn-xs"
                              onClick={() => openSupplyMarketFor('chassis', 'sidepod')}
                             
                            >
                              Market
                            </button>
                          ) : null
                        }
                      />
                      <SubComponentControl
                        subId="sidepod"
                        label="Level Kemasan Sidepod"
                        hint={`Filosofi: ${SIDEPOD_DESIGNS[draftDesign.chassis.sidepodDesign]?.label}`}
                        committedValue={committedDesign.chassis.sidepodLevel}
                        draftValue={draftDesign.chassis.sidepodLevel}
                        allowance={allowances.sidepod}
                        disabled={isDeptBusy}
                        teamBudget={activeTeam.budget ?? 0}
                        onChange={(val) => updateDeptField('chassis', 'sidepodLevel', val)}
                        onDetune={handleDetuneSub}
                      />
                      <SubComponentControl
                        subId="rideHeight"
                        label="Ride Height"
                        hint={`Ground Clearance: ~${rideHeightMm} mm`}
                        committedValue={committedDesign.chassis.rideHeight}
                        draftValue={draftDesign.chassis.rideHeight}
                        allowance={allowances.rideHeight}
                        disabled={isDeptBusy}
                        teamBudget={activeTeam.budget ?? 0}
                        onChange={(val) => updateDeptField('chassis', 'rideHeight', val)}
                        onDetune={handleDetuneSub}
                      />
                    </>
                  )}

                  {garageCategory === 'airflow_susp' && (
                    <>
                      <div className="rm-u-flex-col-sm">
                        <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--clr-text-secondary)', textTransform: 'uppercase' }}>
                          Filosofi Airflow Sasis
                        </div>
                        {Object.values(AIRFLOW_MODES).map((mode) => {
                          const selected = draftDesign.chassis.airflowMode === mode.id;
                          return (
                            <button
                              key={mode.id}
                              type="button"
                              disabled={isDeptBusy}
                              aria-pressed={selected}
                              onClick={() => updateDeptField('chassis', 'airflowMode', mode.id)}
                              className={`rm-rd-part-card${selected ? ' is-selected' : ''}`}
                              style={{ padding: '8px 10px' }}
                            >
                              <div className="rm-rd-part-top">
                                <strong className="rm-rd-part-title" style={{ fontSize: '12px' }}>{mode.label}</strong>
                                <span className={`rm-tag ${mode.legalityOffset > 0 ? 'rm-tag-success' : 'rm-tag-info'}`}>
                                  {mode.legalityOffset > 0 ? `+${mode.legalityOffset}` : 'Legal'}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      <PartSelectorSection
                        title="Suspension Geometry"
                        catalog={CHASSIS_SUSPENSION_PARTS}
                        selectedId={draftDesign.chassis.suspensionType}
                        committedId={committedDesign.chassis.suspensionType}
                        disabled={isDeptBusy}
                        onSelect={(id) => updateDeptField('chassis', 'suspensionType', id)}
                      />
                    </>
                  )}

                  {garageCategory === 'brakes_ballast' && (
                    <>
                      <PartSelectorSection
                        title="Brake Package & Ducts"
                        catalog={CHASSIS_BRAKE_PARTS}
                        selectedId={draftDesign.chassis.brakeType}
                        committedId={committedDesign.chassis.brakeType}
                        disabled={isDeptBusy}
                        onSelect={(id) => updateDeptField('chassis', 'brakeType', id)}
                      />
                      <PartSelectorSection
                        title="Weight Distribution / Ballast"
                        catalog={CHASSIS_BALLAST_PARTS}
                        selectedId={draftDesign.chassis.ballastType}
                        committedId={committedDesign.chassis.ballastType}
                        disabled={isDeptBusy}
                        onSelect={(id) => updateDeptField('chassis', 'ballastType', id)}
                      />
                    </>
                  )}
                  </div>

                  {/* Sticky Rating & Action Footer */}
                  <div className="rm-rd-garage-action-footer">
                    <div className="rm-rd-garage-score-row">
                      <div>
                        <div className="rm-rd-garage-score-dept">
                          {selectedDept === 'aero' ? 'DEPARTEMEN AERO' : 'DEPARTEMEN SASIS'}
                        </div>
                        <div className="rm-rd-garage-score-val">
                          {selectedDept === 'aero' ? 'A' : 'S'}{draftDeptStat}
                          <span className="rm-rd-garage-score-max">/99</span>
                        </div>
                      </div>
                      <div className="rm-rd-garage-score-tags">
                        <span className={`rm-tag ${deptDelta >= 0 ? 'rm-tag-success' : 'rm-tag-warning'}`}>
                          {deptDelta >= 0 ? `+${deptDelta}` : deptDelta} pts
                        </span>
                        <span className={`rm-tag ${draftEval.greyAreaViolations.some((v) => v.department === selectedDept) ? 'rm-tag-danger' : 'rm-tag-info'}`}>
                          {draftEval.greyAreaViolations.some((v) => v.department === selectedDept) ? 'GREY AREA' : 'LEGAL FIA'}
                        </span>
                      </div>
                    </div>

                    {blockReason && quote.ok && (
                      <div className="rm-rd-garage-block-note">{blockReason}</div>
                    )}

                    <div className="rm-rd-garage-action-row">
                      <button
                        type="button"
                        className="rm-btn rm-btn-outline rm-rd-garage-reset-btn"
                        onClick={handleResetDraft}
                      >
                        Reset
                      </button>
                      <button
                        type="button"
                        className="rm-btn rm-btn-primary rm-rd-garage-apply-btn"
                        disabled={applyDisabled}
                        onClick={handleApplyRd}
                      >
                        {quote.ok
                          ? isOffSeasonInstant
                            ? `Apply (${formatCompactCurrency(quote.cost)})`
                            : `Apply (${formatCompactCurrency(quote.cost)} • ${quote.durationRaces} GP)`
                          : 'Ubah Spec'}
                      </button>
                    </div>
                  </div>
                </aside>
              )}
            </div>
          </div>
        );
      })() : (
      /* Main Engineering Workbench for Engine, Reliability, System */
      <div className="rm-work-panel rm-rd-wb-panel">
        <div className="rm-section-head rm-rd-wb-head">
          <div>
            <h2 className="rm-section-title">WORKBENCH R&amp;D — {(deptMeta?.label || selectedDept).toUpperCase()}</h2>
            <p className="rm-rd-wb-desc">
              {deptMeta?.description}
            </p>
          </div>
          <span className="rm-rd-wb-mobile-rating rm-u-tnum">
            {currentDeptStat} → {draftDeptStat}/99
          </span>
          <div className="rm-rd-wb-ratings">
            <span className="rm-tag rm-tag-info rm-u-tnum">
              Rating Departemen: {currentDeptStat}/99
            </span>
            <span
              className={`rm-tag ${draftDeptStat > currentDeptStat ? 'rm-tag-success' : 'rm-tag-purple'}`}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              Proyeksi: {draftDeptStat}/99
            </span>
          </div>
        </div>

        {/* ENGINE WORKBENCH (Standard Preset Mode vs Advance Granular Mode) */}
        {selectedDept === 'engine' && engineRdAllowed && (() => {
          const isStandardEngineMode = rdMode === 'standard';
          const turboAllowedByReg = isTurboAllowedByRegulations(regulations);
          const isNaByOpenChoice = isOpenFormula && draftDesign.engine.turboCount === 'na';
          const turboActive = turboAllowedByReg && !isNaByOpenChoice;
          const stepOffset = isOpenFormula ? 3 : 0;

          if (isStandardEngineMode) {
            const activePresetId = detectEngineStandardPreset(draftDesign.engine, regulations);
            const committedPresetId = detectEngineStandardPreset(committedDesign.engine, regulations);
            const comTel = committedEval.engineTelemetry;
            const drfTel = draftEval.engineTelemetry;
            const tempDiff =
              comTel && drfTel
                ? Number((drfTel.operatingTempC - comTel.operatingTempC).toFixed(1))
                : 0;
            const presetStepNumber = isOpenFormula ? '3. ' : '';

            return (
              <div className="rm-u-flex-col-lg">
                {isOpenFormula && (
                  <>
                    <PartSelectorSection
                      title="1. Konfigurasi Mesin (Regulasi BoP Bebas — I6 / V6 / V8)"
                      catalog={ENGINE_CONFIG_PARTS}
                      selectedId={draftDesign.engine.engineConfig}
                      committedId={committedDesign.engine.engineConfig}
                      disabled={isDeptBusy}
                      onSelect={(id) => updateDeptField('engine', 'engineConfig', id)}
                    />

                    <PartSelectorSection
                      title="2. Volume Mesin (Regulasi BoP Bebas — 1.6L s/d 4.0L)"
                      catalog={ENGINE_VOLUME_PARTS}
                      selectedId={draftDesign.engine.engineVolume}
                      committedId={committedDesign.engine.engineVolume}
                      disabled={isDeptBusy}
                      onSelect={(id) => updateDeptField('engine', 'engineVolume', id)}
                    />
                  </>
                )}

                {(() => {
                  const presets = Object.values(ENGINE_STANDARD_PRESETS);
                  const activePreset = presets.find((p) => p.id === activePresetId) || null;
                  const isPresetDirty = Boolean(activePreset && activePreset.id !== committedPresetId);
                  return (
                    <div>
                      <div className="rm-rd-section-head">
                        <div className="rm-rd-section-title">
                          {`${presetStepNumber}Paket Karakter Mesin (Mode Standar)`}
                        </div>
                        {activePreset ? (
                          activePreset.id === committedPresetId ? (
                            <span className="rm-rd-status-chip is-installed">Terpasang</span>
                          ) : (
                            <span className="rm-rd-status-chip is-draft">Draft</span>
                          )
                        ) : (
                          <span className="rm-rd-status-chip is-custom">Custom Spec</span>
                        )}
                      </div>

                      <div className={`rm-rd-selector-box${isPresetDirty ? ' is-dirty' : ''}`}>
                        <div
                          className="rm-rd-selector-tabs"
                          role="radiogroup"
                          aria-label="Paket Karakter Mesin"
                          style={{ '--tab-count': presets.length }}
                        >
                          {presets.map((preset) => {
                            const isSelected = activePresetId === preset.id;
                            const isCommitted = committedPresetId === preset.id;
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                role="radio"
                                aria-checked={isSelected}
                                disabled={isDeptBusy}
                                onClick={() =>
                                  setDraftDesign((prev) => ({
                                    ...prev,
                                    engine: applyEngineStandardPreset(prev.engine, preset.id, regulations),
                                  }))
                                }
                                className={`rm-rd-selector-tab${isSelected ? ' is-selected' : ''}${isDeptBusy && !isSelected ? ' is-disabled' : ''}`}
                              >
                                <span className="rm-rd-selector-tab-label">
                                  {preset.shortLabel || preset.label}
                                </span>
                                {isCommitted && !isSelected && (
                                  <span
                                    className="rm-rd-selector-installed-dot"
                                    title="Terpasang saat ini"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        <div className="rm-rd-selector-detail">
                          {activePreset ? (
                            <>
                              <div className="rm-rd-selector-detail-top">
                                <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap', minWidth: 0 }}>
                                  <strong className="rm-rd-selector-active-name">{activePreset.label}</strong>
                                  <span className="rm-rd-preset-tagline">{activePreset.tagline}</span>
                                </div>
                                <span className={`rm-tag rm-tag-${activePreset.badgeTone}`}>
                                  {activePreset.shortLabel}
                                </span>
                              </div>
                              <div className="rm-rd-part-desc">{activePreset.desc}</div>
                            </>
                          ) : (
                            <div className="rm-rd-part-desc">
                              <strong className="rm-text-blue">Custom Spec (Dari Mode Advance):</strong>{' '}
                              Kombinasi sub-komponen saat ini adalah racikan manual dan{' '}
                              <strong>tidak akan ditimpa otomatis</strong> selama Anda tidak memilih salah satu paket karakter di atas.
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Simplified Impact Summary for Standard Mode */}
                {comTel && drfTel && (
                  <div className="rm-rd-telemetry-strip">
                    <div className="rm-rd-telemetry-cell">
                      <div className="rm-rd-telemetry-label">Output Tenaga</div>
                      <div className="rm-rd-telemetry-value rm-text-yellow">
                        {comTel.horsepower} → {drfTel.horsepower} HP
                      </div>
                    </div>
                    <div className="rm-rd-telemetry-cell">
                      <div className="rm-rd-telemetry-label">Respon Tikungan</div>
                      <div className="rm-rd-telemetry-value rm-text-blue">
                        {comTel.responseScore} → {drfTel.responseScore}
                      </div>
                    </div>
                    <div className="rm-rd-telemetry-cell">
                      <div className="rm-rd-telemetry-label">Suhu Operasi</div>
                      <div className={`rm-rd-telemetry-value ${drfTel.operatingTempC >= 106 ? 'rm-text-red' : 'rm-text-green'}`}>
                        {comTel.operatingTempC}°C → {drfTel.operatingTempC}°C
                        {tempDiff !== 0 && (
                          <span style={{ fontSize: '11px', marginLeft: '6px' }}>
                            ({tempDiff > 0 ? `+${tempDiff}` : tempDiff}°C)
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="rm-rd-telemetry-cell">
                      <div className="rm-rd-telemetry-label">Estimasi Biaya &amp; Durasi</div>
                      <div className="rm-rd-telemetry-value">
                        {quote.ok
                          ? `${formatCompactCurrency(quote.cost)} • ${quote.durationRaces} Seri`
                          : 'Belum ada perubahan'}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          }

          return (
          <div className="rm-u-flex-col-lg">
            {isOpenFormula && (
              <>
                <PartSelectorSection
                  title="1. Konfigurasi Mesin (Regulasi BoP Bebas — I6 / V6 / V8)"
                  catalog={ENGINE_CONFIG_PARTS}
                  selectedId={draftDesign.engine.engineConfig}
                  committedId={committedDesign.engine.engineConfig}
                  disabled={isDeptBusy}
                  onSelect={(id) => updateDeptField('engine', 'engineConfig', id)}
                />

                <PartSelectorSection
                  title="2. Volume Mesin (Regulasi BoP Bebas — 1.6L s/d 4.0L)"
                  catalog={ENGINE_VOLUME_PARTS}
                  selectedId={draftDesign.engine.engineVolume}
                  committedId={committedDesign.engine.engineVolume}
                  disabled={isDeptBusy}
                  onSelect={(id) => updateDeptField('engine', 'engineVolume', id)}
                />

                <PartSelectorSection
                  title="3. Jumlah Turbocharger (Regulasi BoP Bebas)"
                  catalog={ENGINE_TURBO_COUNT_PARTS}
                  selectedId={draftDesign.engine.turboCount}
                  committedId={committedDesign.engine.turboCount}
                  disabled={isDeptBusy}
                  onSelect={(id) => updateDeptField('engine', 'turboCount', id)}
                />
              </>
            )}

            {!turboActive && (
              <div className="rm-rd-notice is-info">
                <span>
                  <strong className="rm-text-blue">
                    {isNaByOpenChoice
                      ? 'Pilihan 0 Turbo (Naturally Aspirated):'
                      : `Regulasi Aspirasi (${regulations?.engineAspiration || 'Naturally Aspirated'}):`}
                  </strong>{' '}
                  Pilihan <strong>Turbocharger</strong> otomatis dinonaktifkan karena{' '}
                  {isNaByOpenChoice
                    ? 'konfigurasi jumlah turbo saat ini diset tanpa turbocharger.'
                    : 'regulasi mesin saat ini tanpa turbocharger.'}
                </span>
              </div>
            )}

            <PartSelectorSection
              title={`${1 + stepOffset}. Intake Manifold`}
              catalog={ENGINE_INTAKE_PARTS}
              selectedId={draftDesign.engine.intakeType}
              committedId={committedDesign.engine.intakeType}
              disabled={isDeptBusy}
              onSelect={(id) => updateDeptField('engine', 'intakeType', id)}
            />

            <PartSelectorSection
              title={`${2 + stepOffset}. Ruang Bakar (Bore / Stroke)`}
              catalog={ENGINE_COMBUSTION_PARTS}
              selectedId={draftDesign.engine.combustionType}
              committedId={committedDesign.engine.combustionType}
              disabled={isDeptBusy}
              onSelect={(id) => updateDeptField('engine', 'combustionType', id)}
            />

            <PartSelectorSection
              title={`${3 + stepOffset}. Turbocharger`}
              catalog={ENGINE_TURBO_PARTS}
              selectedId={draftDesign.engine.turboType}
              committedId={committedDesign.engine.turboType}
              disabled={isDeptBusy || !turboActive}
              onSelect={(id) => updateDeptField('engine', 'turboType', id)}
            />

            <PartSelectorSection
              title={`${4 + stepOffset}. Exhaust Header`}
              catalog={ENGINE_EXHAUST_PARTS}
              selectedId={draftDesign.engine.exhaustType}
              committedId={committedDesign.engine.exhaustType}
              disabled={isDeptBusy}
              onSelect={(id) => updateDeptField('engine', 'exhaustType', id)}
            />

            {/* Engine Physical Telemetry Bar (No Volume Bars) */}
            {(() => {
              const comTel = committedEval.engineTelemetry;
              const drfTel = draftEval.engineTelemetry;
              if (!comTel || !drfTel) return null;
              return (
                <div className="rm-rd-telemetry-strip">
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Output Tenaga</div>
                    <div className="rm-rd-telemetry-value rm-text-yellow">
                      {comTel.horsepower} → {drfTel.horsepower} HP
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Bobot Unit Tenaga</div>
                    <div className="rm-rd-telemetry-value">
                      {comTel.engineWeightKg} → {drfTel.engineWeightKg} kg
                      {drfTel.chassisWeightDelta !== 0 && (
                        <span className={drfTel.chassisWeightDelta > 0 ? 'rm-text-green' : 'rm-text-red'} style={{ fontSize: '11px', marginLeft: '6px' }}>
                          (Sasis {drfTel.chassisWeightDelta > 0 ? `+${drfTel.chassisWeightDelta}` : drfTel.chassisWeightDelta})
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Respon Tikungan</div>
                    <div className="rm-rd-telemetry-value rm-text-blue">
                      {comTel.responseScore} → {drfTel.responseScore}
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Kemampuan Lurusan</div>
                    <div className="rm-rd-telemetry-value rm-text-purple">
                      {comTel.straightSpeedScore} → {drfTel.straightSpeedScore}
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Suhu Operasi</div>
                    <div className={`rm-rd-telemetry-value ${drfTel.operatingTempC >= 106 ? 'rm-text-red' : 'rm-text-green'}`}>
                      {comTel.operatingTempC}°C → {drfTel.operatingTempC}°C
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
          );
        })()}

        {/* RELIABILITY WORKBENCH (Select Part System - Cooling, Lubrication, Internal Forging) */}
        {selectedDept === 'reliability' && (
          <div className="rm-u-flex-col-lg">
            <PartSelectorSection
              title="1. Cooling System (Radiator & Intercooler)"
              catalog={RELIABILITY_COOLING_PARTS}
              selectedId={draftDesign.reliability.coolingType}
              committedId={committedDesign.reliability.coolingType}
              disabled={isDeptBusy}
              onSelect={(id) => updateDeptField('reliability', 'coolingType', id)}
            />

            <PartSelectorSection
              title="2. Dry Sump Lubrication (Sistem Sirkulasi & Pompa Oli)"
              catalog={RELIABILITY_OIL_PARTS}
              selectedId={draftDesign.reliability.lubricationType}
              committedId={committedDesign.reliability.lubricationType}
              disabled={isDeptBusy}
              onSelect={(id) => updateDeptField('reliability', 'lubricationType', id)}
            />

            <PartSelectorSection
              title="3. Internal Forging & Tolerance (Piston & Conrod)"
              catalog={RELIABILITY_FORGING_PARTS}
              selectedId={draftDesign.reliability.forgingType}
              committedId={committedDesign.reliability.forgingType}
              disabled={isDeptBusy}
              onSelect={(id) => updateDeptField('reliability', 'forgingType', id)}
            />

            {/* Reliability Physical Telemetry Bar */}
            {(() => {
              const drfRel = draftEval.reliabilityTelemetry;
              const drfEng = draftEval.engineTelemetry;
              if (!drfRel || !drfEng) return null;
              const dnfPct = Math.round((drfRel.partMechDnfDelta || 0) * 100);
              return (
                <div className="rm-rd-telemetry-strip">
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Margin Pendinginan</div>
                    <div className={`rm-rd-telemetry-value ${draftEval.handlingProfile.coolingMargin >= 0 ? 'rm-text-green' : 'rm-text-red'}`}>
                      {draftEval.handlingProfile.coolingMargin >= 0
                        ? `+${draftEval.handlingProfile.coolingMargin}`
                        : draftEval.handlingProfile.coolingMargin}
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Proteksi Oli High-G</div>
                    <div className="rm-rd-telemetry-value rm-text-blue">
                      {drfRel.highGProtection}
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Suhu Operasi Mesin</div>
                    <div className={`rm-rd-telemetry-value ${drfEng.operatingTempC >= 106 ? 'rm-text-red' : 'rm-text-green'}`}>
                      {drfEng.operatingTempC}°C
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Modifikasi Risiko DNF</div>
                    <div className={`rm-rd-telemetry-value ${dnfPct <= 0 ? 'rm-text-green' : 'rm-text-red'}`}>
                      {dnfPct >= 0 ? `+${dnfPct}` : dnfPct}%
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* SYSTEM WORKBENCH (Hardware Select-Parts + Engine/Energy Mapping) */}
        {selectedDept === 'system' && (() => {
          const sysTel = draftEval.systemTelemetry;
          const ersAllowed = sysTel?.ersEnabled ?? isErsAllowedByRegulations(regulations);
          const deployProfile = sysTel?.ersDeploymentProfile;
          const harvestProfile = sysTel?.mgukHarvestProfile;

          return (
            <div className="rm-rd-sys-stack">
              {!ersAllowed && (
                <div className="rm-rd-notice is-info">
                  <span>
                    <strong className="rm-text-blue">Regulasi Hybrid ({regulations?.ersHybridSystem || 'Pure ICE'}):</strong>{' '}
                    Komponen <strong>Battery Pack, Motor ERS &amp; Energy Mapping</strong> otomatis dinonaktifkan karena regulasi saat ini tidak memakai sistem hybrid MGU-K.
                  </span>
                </div>
              )}

              {/* Ringkasan Telemetri System */}
              {sysTel && (
                <div className="rm-rd-sys-kpi-strip">
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">System Rating</div>
                    <div className="rm-rd-telemetry-value">{sysTel.systemRating}</div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Peak ERS Output</div>
                    <div className="rm-rd-telemetry-value" style={{ color: ersAllowed ? '#facc15' : 'var(--clr-text-muted)' }}>
                      {ersAllowed && deployProfile
                        ? `${deployProfile.peakKw} kW / ${deployProfile.peakHp} HP`
                        : '0 kW (Nonaktif)'}
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Max MGU-K Harvest</div>
                    <div className="rm-rd-telemetry-value" style={{ color: ersAllowed ? '#4ade80' : 'var(--clr-text-muted)' }}>
                      {ersAllowed && harvestProfile ? `${harvestProfile.maxHarvestKw} kW` : '0 kW'}
                    </div>
                  </div>
                </div>
              )}

              {/* Grup 1: Hardware Sistem & Transmisi */}
              <div className="rm-rd-sys-group">
                <div className="rm-rd-sys-group-head">
                  <div className="rm-rd-sys-group-title">Arsitektur Hardware Sistem &amp; Transmisi</div>
                  <div className="rm-rd-sys-group-sub">Pemilihan modul baterai, motor MGU-K, dan casing gearbox</div>
                </div>

                <PartSelectorSection
                  title="1. Energy Store / Battery Pack"
                  catalog={SYSTEM_BATTERY_PARTS}
                  selectedId={draftDesign.system.batteryType}
                  committedId={committedDesign.system.batteryType}
                  disabled={isDeptBusy || !ersAllowed}
                  onSelect={(id) => updateDeptField('system', 'batteryType', id)}
                />

                <PartSelectorSection
                  title={
                    regulations?.overtakeSystem?.includes('Push-to-Pass')
                      ? '2. Push-to-Pass / Motor Unit (Adaptif Regulasi)'
                      : regulations?.engineLayout === 'Electric' || regulations?.engineFormula?.includes('Electric')
                      ? '2. Drive Motor Winding (Full EV)'
                      : '2. KERS / MGU-K Motor Unit'
                  }
                  catalog={SYSTEM_MOTOR_PARTS}
                  selectedId={draftDesign.system.motorType}
                  committedId={committedDesign.system.motorType}
                  disabled={isDeptBusy || !ersAllowed}
                  onSelect={(id) => updateDeptField('system', 'motorType', id)}
                />

                <PartSelectorSection
                  title="3. Gearbox Casing & Differential (Transmisi & E-Diff)"
                  catalog={SYSTEM_GEARBOX_PARTS}
                  selectedId={draftDesign.system.gearboxType}
                  committedId={committedDesign.system.gearboxType}
                  disabled={isDeptBusy}
                  onSelect={(id) => updateDeptField('system', 'gearboxType', id)}
                />
              </div>

              {/* Grup 2: Kalibrasi SECU & Telemetri Hybrid */}
              <div className="rm-rd-sys-group">
                <div className="rm-rd-sys-group-head">
                  <div>
                    <div className="rm-rd-sys-group-title">Kalibrasi SECU &amp; Telemetri Hybrid</div>
                    <div className="rm-rd-sys-group-sub">Peta tenaga mesin (4a), manajemen energi ERS (4b), dan kurva deployment/harvest</div>
                  </div>
                  <span className="rm-tag rm-tag-info">
                    {regulations?.ersHybridSystem || 'Standar 160 kW MGU-K'}
                  </span>
                </div>

                <div className="rm-rd-sys-sliders">
                  <SubComponentControl
                    subId="engineMapping"
                    label="4a. SECU Engine Mapping (Push / Balance / Save)"
                    hint="Mengkalibrasi efisiensi peta ECU saat Push (kecepatan), Balance (konsistensi), dan Save (hemat ban & ketahanan)."
                    committedValue={committedDesign.system.engineMapping}
                    draftValue={draftDesign.system.engineMapping}
                    allowance={allowances.engineMapping}
                    disabled={isDeptBusy}
                    teamBudget={activeTeam.budget ?? 0}
                    onChange={(val) => updateDeptField('system', 'engineMapping', val)}
                    onDetune={handleDetuneSub}
                  />

                  <SubComponentControl
                    subId="energyMapping"
                    label="4b. SECU Energy Mapping (Harvest / Balance / Deploy)"
                    hint={
                      ersAllowed
                        ? 'Mengkalibrasi penyaluran daya baterai saat Deploy serta kecepatan pengisian saat Harvest / Balance.'
                        : 'NONAKTIF — Regulasi Pure ICE Murni tidak mengizinkan sistem ERS Hybrid.'
                    }
                    committedValue={committedDesign.system.energyMapping}
                    draftValue={draftDesign.system.energyMapping}
                    allowance={allowances.energyMapping}
                    disabled={isDeptBusy || !ersAllowed}
                    teamBudget={activeTeam.budget ?? 0}
                    onChange={(val) => updateDeptField('system', 'energyMapping', val)}
                    onDetune={handleDetuneSub}
                  />
                </div>

                {sysTel && (
                  <div className="rm-rd-sys-telemetry-block">
                    <div className="rm-rd-sys-grid">
                      <div className="rm-rd-sys-card">
                        <div className="rm-rd-sys-card-title">Kalibrasi 3-State Engine Mapping</div>
                        <div className="rm-rd-sys-mode-list">
                          <div className="rm-rd-sys-mode-row is-push">
                            <strong className="rm-text-red">Push</strong>
                            <div className="rm-rd-sys-mode-metrics">
                              <span>{sysTel.engineMap.push.lapDeltaSec}s/lap</span>
                              <span>Ban {sysTel.engineMap.push.wearMult}x</span>
                              <span>Beban {sysTel.engineMap.push.mechMult}x</span>
                            </div>
                          </div>
                          <div className="rm-rd-sys-mode-row is-balance">
                            <strong className="rm-text-blue">Balance</strong>
                            <div className="rm-rd-sys-mode-metrics">
                              <span>
                                {sysTel.engineMap.balanced.lapDeltaSec >= 0
                                  ? `+${sysTel.engineMap.balanced.lapDeltaSec}`
                                  : sysTel.engineMap.balanced.lapDeltaSec}
                                s/lap
                              </span>
                              <span>Ban {sysTel.engineMap.balanced.wearMult}x</span>
                              <span>Beban {sysTel.engineMap.balanced.mechMult}x</span>
                            </div>
                          </div>
                          <div className="rm-rd-sys-mode-row is-save">
                            <strong className="rm-text-green">Save</strong>
                            <div className="rm-rd-sys-mode-metrics">
                              <span>+{sysTel.engineMap.save.lapDeltaSec}s/lap</span>
                              <span>Ban {sysTel.engineMap.save.wearMult}x</span>
                              <span>Beban {sysTel.engineMap.save.mechMult}x</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="rm-rd-sys-card">
                        <div className="rm-rd-sys-card-title">Kalibrasi 3-State Energy Mapping (ERS)</div>
                        {sysTel.ersEnabled ? (
                          <div className="rm-rd-sys-mode-list">
                            <div className="rm-rd-sys-mode-row is-deploy">
                              <strong className="rm-text-yellow">Deploy</strong>
                              <div className="rm-rd-sys-mode-metrics">
                                <span>{sysTel.energyMap.deploy.lapDeltaSec}s/lap</span>
                                <span>Baterai -{sysTel.energyMap.deploy.batteryDrain}%/lap</span>
                              </div>
                            </div>
                            <div className="rm-rd-sys-mode-row is-balance">
                              <strong className="rm-text-blue">Balance</strong>
                              <div className="rm-rd-sys-mode-metrics">
                                <span>
                                  {sysTel.energyMap.balanced.lapDeltaSec >= 0
                                    ? `+${sysTel.energyMap.balanced.lapDeltaSec}`
                                    : sysTel.energyMap.balanced.lapDeltaSec}
                                  s/lap
                                </span>
                                <span>Baterai +{sysTel.energyMap.balanced.batteryGain}%/lap</span>
                              </div>
                            </div>
                            <div className="rm-rd-sys-mode-row is-save">
                              <strong className="rm-text-green">Harvest</strong>
                              <div className="rm-rd-sys-mode-metrics">
                                <span>+{sysTel.energyMap.harvest.lapDeltaSec}s/lap</span>
                                <span>Baterai +{sysTel.energyMap.harvest.batteryGain}%/lap</span>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="rm-u-text-meta">
                            ERS dinonaktifkan oleh regulasi FIA saat ini.
                          </div>
                        )}
                      </div>
                    </div>

                    <SecuEnergyMappingCharts
                      draftSystemTelemetry={sysTel}
                      committedSystemTelemetry={committedEval.systemTelemetry}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })()}

      </div>
      )}
        </div>

        {/* Sticky Live Telemetry, Track Profile & Apply Dock Sidebar */}
        {!isGarageMode && (
        <div id="rm-rd-telemetry-sidebar" className="rm-rd-sidebar">
          {/* Live Physics & 5-Pillar Track Performance Preview */}
          {(() => {
            const curPhys = committedEval.physicsTelemetry || {};
            const drfPhys = draftEval.physicsTelemetry || {};
            const curTrack = computeCarTrackProfileRatings(committedEval);
            const drfTrack = computeCarTrackProfileRatings(draftEval);

            return (
              <div className="rm-work-panel rm-rd-sidebar-card">
                <div className="rm-section-head" style={{ marginBottom: 0 }}>
                  <h2 className="rm-section-title">TELEMETRI &amp; PROFIL MOBIL</h2>
                  <span className="rm-tag rm-tag-info">Live Draft</span>
                </div>

                <div className="rm-rd-phys-grid">
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Power (HP)</div>
                    <div className="rm-rd-telemetry-value rm-text-yellow">
                      {curPhys.powerHp ?? 0} → {drfPhys.powerHp ?? 0} HP
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Downforce (kg)</div>
                    <div className="rm-rd-telemetry-value rm-text-blue">
                      {curPhys.downforceKg ?? 0} → {drfPhys.downforceKg ?? 0} kg
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Bobot (Mesin + Sasis)</div>
                    <div className="rm-rd-telemetry-value">
                      {curPhys.totalWeightKg ?? 0} → {drfPhys.totalWeightKg ?? 0} kg
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)', fontWeight: 500 }}>
                        Mesin {drfPhys.engineWeightKg ?? 0} + Sasis {drfPhys.chassisWeightKg ?? 0} kg
                      </div>
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Power-to-Weight</div>
                    <div className="rm-rd-telemetry-value rm-text-green">
                      {curPhys.powerToWeight ?? 0} → {drfPhys.powerToWeight ?? 0} HP/t
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Downforce-to-Drag (L/D)</div>
                    <div className="rm-rd-telemetry-value rm-text-purple">
                      {curPhys.downforceToDrag ?? 0} → {drfPhys.downforceToDrag ?? 0}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <CarPerformanceSpiderChart
                    metrics={curTrack}
                    compareMetrics={drfTrack}
                    teamColor={activeTeam.color}
                  />
                </div>

                <div className="rm-rd-pillar-grid">
                  {drfTrack.map((metric, idx) => {
                    const curVal = curTrack[idx]?.value ?? metric.value;
                    const diff = metric.value - curVal;
                    return (
                      <div key={metric.id} className="rm-rd-pillar-item">
                        <div className="rm-rd-pillar-label">{metric.label}</div>
                        <div className="rm-rd-pillar-val">
                          {curVal} → {metric.value}{' '}
                          {diff !== 0 && (
                            <span className={diff > 0 ? 'rm-text-green' : 'rm-text-red'}>
                              ({diff > 0 ? `+${diff}` : diff})
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Compact Black-Ops Hardware Status Strip */}
          {getActiveTeamGreyAreaParts(activeTeam).length > 0 && (
            <div
              style={{
                background: 'rgba(234, 179, 8, 0.08)',
                border: '1px solid var(--clr-status-yellow)',
                borderRadius: 'var(--rm-radius-sharp)',
                padding: '8px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '6px',
                fontSize: '11px',
              }}
            >
              <strong style={{ color: 'var(--clr-status-yellow)' }}>
                Black-Ops Hardware Terpasang:
              </strong>
              <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                {getActiveTeamGreyAreaParts(activeTeam).map((part) => {
                  const engaged = isGreyAreaPartEngaged(activeTeam, part);
                  return (
                    <span
                      key={part.id}
                      className={`rm-tag ${engaged ? 'rm-tag-warning' : 'rm-tag-info'}`}
                      style={{ fontSize: '11px' }}
                    >
                      {part.name} {engaged ? '(Aktif)' : '(Stand-by)'}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live Chief Engineer Innovation Verdict & Cross-Dept Diagnosis */}
          <DesignDiagnosisCard diagnosis={designDiagnosis} healthAudit={healthAudit} />

          {/* Dynamic Apply R&D Dock */}
          <div className={`rm-rd-apply-dock${quote.ok ? ' has-changes' : ''}`}>
            {quote.ok ? (
              <>
                <div className="rm-rd-telemetry-strip" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Estimasi Biaya</div>
                    <div className="rm-rd-telemetry-value rm-text-yellow">
                      {formatCompactCurrency(quote.cost)}
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Durasi Riset</div>
                    <div className={`rm-rd-telemetry-value ${isOffSeasonInstant ? 'rm-text-green' : 'rm-text-blue'}`}>
                      {isOffSeasonInstant
                        ? 'Instan (0 Seri GP)'
                        : `${quote.durationRaces} Seri GP (Maks ${MAX_RD_DURATION_RACES})`}
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Sukses Korelasi</div>
                    <div className="rm-rd-telemetry-value rm-text-green">
                      {Math.round(quote.correlationSuccessRate * 100)}%
                      {sisterSynergy.active && (
                        <div style={{ fontSize: '11px', color: 'var(--clr-status-blue)', fontWeight: 600, marginTop: '2px' }}>
                          Sinergi Sister-Team (-{Math.round(sisterSynergy.costDiscountPct * 100)}% Biaya, +
                          {Math.round(sisterSynergy.correlationBonus * 100)}% Korelasi)
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Rating Departemen</div>
                    <div className="rm-rd-telemetry-value">
                      {quote.currentDominantStat} → {quote.projectedDominantStat}{' '}
                      {quote.dominantDelta !== 0 && (
                        <span className={quote.dominantDelta > 0 ? 'rm-text-green' : 'rm-text-red'}>
                          ({quote.dominantDelta > 0 ? `+${quote.dominantDelta}` : quote.dominantDelta})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {quote.entersGreyArea && (
                  <div className="rm-rd-notice is-danger">
                    <span>
                      <strong className="rm-text-red">PERINGATAN GREY AREA FIA:</strong> Target desain melewati batas allowance pada{' '}
                      <strong>
                        {quote.departmentViolations
                          .map((v) => `${v.label} (${formatSubsystemDelta(v.subId, v.allowance, v.currentLevel)})`)
                          .join(', ')}
                      </strong>
                      . Proyeksi risiko razia pasca-GP naik menjadi{' '}
                      <strong>{Math.round((quote.projectedEval.estimatedDetectionProb || 0) * 100)}%</strong>.
                    </span>
                  </div>
                )}
              </>
            ) : (
              <div className="rm-u-text-sub">
                {quote.reason}
              </div>
            )}

            {blockReason && quote.ok && (
              <div style={{ fontSize: '12px', color: 'var(--clr-status-yellow)' }}>{blockReason}</div>
            )}

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="rm-btn rm-btn-outline"
                onClick={handleResetDraft}
                style={{ flex: '0 1 auto', padding: '9px 14px', fontSize: '12px' }}
              >
                Reset Draft
              </button>
              <button
                type="button"
                className="rm-btn rm-btn-primary"
                disabled={applyDisabled}
                onClick={handleApplyRd}
                style={{ flex: '1 1 200px', padding: '9px 16px', fontSize: '13px', opacity: applyDisabled ? 0.5 : 1 }}
              >
                {quote.ok
                  ? isOffSeasonInstant
                    ? `Apply R&D Instan (${formatCompactCurrency(quote.cost)} • 0 Seri GP)`
                    : `Apply R&D (${formatCompactCurrency(quote.cost)} • ${quote.durationRaces} Seri GP)`
                  : 'Atur Perubahan untuk Apply R&D'}
              </button>
            </div>
          </div>
        </div>
        )}

        {!isGarageMode && (
          <div className="rm-rd-mobile-apply-bar" role="region" aria-label="Ringkasan & Aksi R&D">
            <div className="rm-rd-mobile-apply-meta rm-u-tnum">
              {quote.ok ? (
                <>
                  <span className="rm-rd-mobile-apply-stats">
                    <strong>{quote.currentDominantStat} → {quote.projectedDominantStat}/99</strong>
                    <span className="rm-text-yellow">{formatCompactCurrency(quote.cost)}</span>
                    <span>{isOffSeasonInstant ? '0 GP' : `${quote.durationRaces} GP`}</span>
                  </span>
                  {quote.entersGreyArea && (
                    <span className="rm-tag rm-tag-danger">GREY</span>
                  )}
                </>
              ) : (
                <span className="rm-rd-mobile-apply-stats">
                  <strong>{currentDeptStat}/99</strong>
                  <span>Belum ada perubahan</span>
                </span>
              )}
            </div>

            <div className="rm-rd-mobile-apply-actions">
              <button
                type="button"
                className="rm-btn rm-btn-outline rm-rd-mobile-sub-btn"
                onClick={() => {
                  document.getElementById('rm-rd-telemetry-sidebar')?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                  });
                }}
              >
                Telemetri
              </button>
              {quote.ok && (
                <button
                  type="button"
                  className="rm-btn rm-btn-outline rm-rd-mobile-sub-btn"
                  onClick={handleResetDraft}
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                className="rm-btn rm-btn-primary rm-rd-mobile-cta-btn"
                disabled={applyDisabled}
                onClick={handleApplyRd}
              >
                {quote.ok
                  ? isOffSeasonInstant
                    ? 'Apply Instan'
                    : 'Apply R&D'
                  : 'Ubah Spec'}
              </button>
            </div>
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
}
