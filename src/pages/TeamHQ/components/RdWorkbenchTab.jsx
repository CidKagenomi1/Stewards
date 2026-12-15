import React, { useEffect, useState } from 'react';
import CustomerPartsPanel from './CustomerPartsPanel.jsx';
import AeroAngleVisualizer from './AeroAngleVisualizer.jsx';
import MultiElementWingVisualizer from './MultiElementWingVisualizer.jsx';
import SidepodTopViewVisualizer from './SidepodTopViewVisualizer.jsx';
import DesignDiagnosisCard from './DesignDiagnosisCard.jsx';
import { formatCompactCurrency } from '../../../utils/formatters.js';
import { downloadUpgradePoster } from '../../../utils/upgradePosterGenerator.js';
import {
  MAX_CONCURRENT_RD,
  MAX_PERFORMANCE_STAT,
  ALL_RD_DEPARTMENTS,
  isFactoryTeam,
} from '../../../engine/teamPrincipalEngine.js';
import {
  MIN_DESIGN_LEVEL,
  MAX_DESIGN_LEVEL,
  MAX_RD_DURATION_RACES,
  AIRFLOW_MODES,
  SIDEPOD_DESIGNS,
  AERO_VENTURI_PARTS,
  getActiveAeroRegulationMode,
  getAeroActiveModeCatalog,
  ENGINE_INTAKE_PARTS,
  ENGINE_COMBUSTION_PARTS,
  ENGINE_TURBO_PARTS,
  ENGINE_EXHAUST_PARTS,
  RELIABILITY_COOLING_PARTS,
  RELIABILITY_OIL_PARTS,
  RELIABILITY_FORGING_PARTS,
  SYSTEM_BATTERY_PARTS,
  SYSTEM_MOTOR_PARTS,
  SYSTEM_GEARBOX_PARTS,
  CHASSIS_SUSPENSION_PARTS,
  CHASSIS_BRAKE_PARTS,
  CHASSIS_BALLAST_PARTS,
  RD_DETUNE_COST_PER_COMPONENT,
  ensureTeamCarDesign,
  evaluateCarDesign,
  diagnoseCarDesignHealth,
  diagnoseCarDesignChange,
  quoteDesignRdProject,
  isTurboAllowedByRegulations,
  isErsAllowedByRegulations,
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

function PartSelectorSection({
  title,
  catalog,
  selectedId,
  committedId,
  disabled,
  onSelect,
  actionButton = null,
}) {
  return (
    <div>
      <div className="rm-rd-section-head">
        <div className="rm-rd-section-title">{title}</div>
        {actionButton}
      </div>
      <div className="rm-rd-part-grid">
        {Object.values(catalog).map((part) => {
          const selected = selectedId === part.id;
          const isCommitted = committedId === part.id;
          const isDraftNew = selected && !isCommitted;
          const badges = buildPartTradeoffBadges(part);
          return (
            <button
              key={part.id}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              onClick={() => onSelect(part.id)}
              className={`rm-rd-part-card${selected ? ' is-selected' : ''}${disabled && !selected ? ' is-disabled' : ''}`}
            >
              <div className="rm-rd-part-top">
                <div className="rm-rd-part-title-wrap">
                  <span
                    className={`rm-rd-part-radio${selected ? ' is-selected' : ''}`}
                    aria-hidden="true"
                  />
                  <strong className="rm-rd-part-title">{part.label}</strong>
                </div>
                {isCommitted ? (
                  <span className="rm-tag rm-tag-info" style={{ fontSize: '10px', flexShrink: 0 }}>
                    Terpasang
                  </span>
                ) : isDraftNew ? (
                  <span className="rm-tag rm-tag-warning" style={{ fontSize: '10px', flexShrink: 0 }}>
                    Draft Baru
                  </span>
                ) : null}
              </div>
              <div className="rm-rd-part-desc">{part.desc}</div>
              <div className="rm-rd-part-badges">
                {badges.map((b, idx) => (
                  <span key={`${part.id}_b_${idx}`} className={`rm-tag ${b.cls}`}>
                    {b.label}
                  </span>
                ))}
              </div>
            </button>
          );
        })}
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
  hint,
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
  const draftPct = toScalePct(draftValue);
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
    <div
      style={{
        background: 'var(--clr-bg-elevated)',
        border: `1px solid ${isDraftOver ? 'var(--clr-status-red)' : 'var(--clr-border-subtle)'}`,
        borderRadius: 'var(--rm-radius-sharp)',
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div>
          <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--clr-heading)' }}>
            {label}
          </div>
          {hint && (
            <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>{hint}</div>
          )}
        </div>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
          <span className={`rm-tag ${isDraftOver ? 'rm-tag-danger' : 'rm-tag-success'}`}>
            {isDraftOver ? `GREY AREA (${overMetric})` : 'LEGAL FIA'}
          </span>
          <span className="rm-tag rm-tag-info" style={{ fontFeatureSettings: "'tnum' 1" }}>
            {committedMetric}
            {delta !== 0 ? ` → ${draftMetric} (${deltaMetric})` : ''} / Batas {allowanceMetric}
          </span>
        </div>
      </div>

      {/* AoA CFD Airfoil Visualizer OR Horizontal Bar */}
      {useAngleVisualizer ? (
        <AeroAngleVisualizer
          angleDeg={toAngle(draftValue)}
          allowanceDeg={toAngle(allowance)}
          committedDeg={toAngle(committedValue)}
          isGreyArea={isDraftOver}
          variant={angleVariant}
        />
      ) : (
        <div style={{ position: 'relative', height: '10px', background: 'var(--clr-bg-primary)', borderRadius: '999px', overflow: 'hidden' }}>
          <div
            style={{
              width: `${draftPct}%`,
              height: '100%',
              background: isDraftOver ? 'var(--clr-status-red)' : 'var(--clr-status-blue)',
              transition: 'width 0.15s ease',
            }}
          />
          <div
            title={`Batas Allowance FIA: ${allowanceMetric}`}
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: `${allowancePct}%`,
              width: '2px',
              background: 'var(--clr-status-yellow)',
            }}
          />
        </div>
      )}

      {/* Slider + +/- steppers */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button
          type="button"
          className="rm-btn rm-btn-outline"
          disabled={disabled || draftValue <= MIN_DESIGN_LEVEL}
          onClick={() => onChange(Math.max(MIN_DESIGN_LEVEL, draftValue - 1))}
          style={{ padding: '4px 10px', fontSize: '12px', minWidth: '42px' }}
        >
          {decLabel}
        </button>
        <input
          type="range"
          min={MIN_DESIGN_LEVEL}
          max={MAX_DESIGN_LEVEL}
          step="1"
          value={draftValue}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          className="rm-range"
          aria-label={label}
          style={{ flex: 1 }}
        />
        <button
          type="button"
          className="rm-btn rm-btn-outline"
          disabled={disabled || draftValue >= MAX_DESIGN_LEVEL}
          onClick={() => onChange(Math.min(MAX_DESIGN_LEVEL, draftValue + 1))}
          style={{ padding: '4px 10px', fontSize: '12px', minWidth: '42px' }}
        >
          {incLabel}
        </button>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '11px', color: 'var(--clr-text-muted)' }}>
        <span>
          Zona Legal: {formatSubsystemMetric(subId, MIN_DESIGN_LEVEL)}–{allowanceMetric} • Zona Grey Area: {formatSubsystemMetric(subId, allowance + 1)}–{formatSubsystemMetric(subId, MAX_DESIGN_LEVEL)}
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
  rdQueue,
  rdHistory,
  applyDesignRdProject,
  cancelRdProject,
  detuneCarDesignToLegal,
  buyManufacturerSubsystem,
  onFeedback,
}) {
  const [subView, setSubView] = useState('workbench'); // 'workbench' | 'supply_market'
  const [marketTarget, setMarketTarget] = useState({ dept: 'engine', subId: 'intakeSize' });
  const [selectedDept, setSelectedDept] = useState('aero');
  const [draftDesign, setDraftDesign] = useState(() => ensureTeamCarDesign(activeTeam));

  const openSupplyMarketFor = (dept, subId) => {
    setMarketTarget({ dept, subId });
    setSubView('supply_market');
  };

  useEffect(() => {
    setDraftDesign(ensureTeamCarDesign(activeTeam));
    if (isFactoryTeam(activeTeam)) {
      setSubView('workbench');
    }
  }, [activeTeam]);

  const committedDesign = ensureTeamCarDesign(activeTeam);
  const committedEval = evaluateCarDesign(committedDesign, regulations);
  const draftEval = evaluateCarDesign(draftDesign, regulations);
  const designDiagnosis = diagnoseCarDesignChange(committedDesign, draftDesign, regulations);
  const healthAudit = diagnoseCarDesignHealth(committedDesign, regulations);
  const allowances = draftEval.effectiveAllowances;

  const isFactory = isFactoryTeam(activeTeam);
  const isDeptBusy = rdQueue.some((p) => p.department === selectedDept);
  const isQueueFull = rdQueue.length >= MAX_CONCURRENT_RD;
  const quote = quoteDesignRdProject(
    activeTeam,
    selectedDept,
    draftDesign[selectedDept],
    regulations
  );

  const updateDeptField = (dept, field, value) => {
    setDraftDesign((prev) => ({
      ...prev,
      [dept]: {
        ...(prev[dept] || {}),
        [field]: value,
      },
    }));
  };

  const handleResetDraft = () => {
    setDraftDesign(ensureTeamCarDesign(activeTeam));
  };

  const handleApplyRd = () => {
    const res = applyDesignRdProject(selectedDept, draftDesign[selectedDept]);
    if (res.ok) {
      const greyText = res.project.entersGreyArea
        ? ' [PERINGATAN: Memasuki Zona Grey Area FIA]'
        : '';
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
  const applyDisabled = !quote.ok || isDeptBusy || isQueueFull || !canAffordQuote;

  let blockReason = '';
  if (!quote.ok) blockReason = quote.reason;
  else if (isDeptBusy) blockReason = 'Departemen ini sedang menjalankan proyek R&D aktif.';
  else if (isQueueFull) blockReason = `Slot R&D penuh (${MAX_CONCURRENT_RD}/${MAX_CONCURRENT_RD}).`;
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
  const rideHeightMm = levelToRideHeightMm(draftDesign.chassis.rideHeight);
  const porpoisingPct = Math.round((draftEval.handlingProfile?.porpoisingRisk || 0) * 100);
  const activeContractsCount = Object.values(activeTeam?.partSuppliers || {}).filter(
    (s) => Boolean(s && s.contractSeason)
  ).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {!isFactory && (
        <div
          className="rm-card"
          style={{
            padding: '10px 14px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`rm-btn ${subView === 'workbench' ? 'rm-btn-primary' : 'rm-btn-outline'}`}
              onClick={() => setSubView('workbench')}
              style={{ padding: '7px 14px', fontSize: '12px' }}
            >
              R&amp;D Workbench (In-House Minor)
            </button>
            <button
              type="button"
              className={`rm-btn ${subView === 'supply_market' ? 'rm-btn-primary' : 'rm-btn-outline'}`}
              onClick={() => setSubView('supply_market')}
              style={{ padding: '7px 14px', fontSize: '12px' }}
            >
              Supply Market ({activeContractsCount} Kontrak)
            </button>
          </div>
          <span className="rm-tag rm-tag-warning">
            Privateer • Riset Minor + Beli Per Sub-Komponen
          </span>
        </div>
      )}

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
      ) : (
        <>

      {/* Active R&D Queue */}
      <div className="rm-card-featured">
        <div className="rm-section-head">
          <h2 className="rm-section-title">PROYEK R&amp;D AKTIF ({rdQueue.length}/{MAX_CONCURRENT_RD} SLOT)</h2>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <span className={`rm-tag ${isFactory ? 'rm-tag-purple' : 'rm-tag-warning'}`}>
              {isFactory ? 'Pabrikan (In-House R&D Penuh)' : 'Privateer (Minor +2 & Customer Parts)'}
            </span>
            <span className="rm-tag rm-tag-info">Budget: {formatCompactCurrency(activeTeam.budget ?? 0)}</span>
          </div>
        </div>
        {rdQueue.length === 0 ? (
          <p style={{ fontSize: '13px', color: 'var(--clr-text-secondary)', margin: 0 }}>
            Tidak ada proyek R&amp;D berjalan. Atur target desain sub-komponen di workbench bawah, lalu klik <strong>Apply R&amp;D</strong> (durasi maksimal {MAX_RD_DURATION_RACES} GP).
          </p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '10px' }}>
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
                    padding: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '13px', color: 'var(--clr-heading)' }}>
                      {deptInfo?.label || proj.department}
                    </strong>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      {proj.entersGreyArea && <span className="rm-tag rm-tag-danger">GREY AREA</span>}
                      <span className="rm-tag rm-tag-warning">
                        Sisa {proj.racesRemaining}/{proj.totalRaces} Seri
                      </span>
                    </div>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)' }}>
                    {proj.label} • Korelasi {Math.round((proj.correlationSuccessRate ?? 0.8) * 100)}%
                    {proj.projectedDominantStat ? ` • Target Dominan ${proj.projectedDominantStat}/99` : ''}
                  </div>
                  <div style={{ height: '6px', background: 'var(--clr-bg-primary)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div style={{ width: `${Math.max(12, pctDone)}%`, height: '100%', background: 'var(--clr-status-blue)' }} />
                  </div>
                  <button
                    type="button"
                    className="rm-btn rm-btn-outline"
                    onClick={() => handleCancelRd(proj.id)}
                    style={{ padding: '6px 10px', fontSize: '11px' }}
                  >
                    Batalkan Proyek (Refund 50%: {formatCompactCurrency(Math.round(proj.cost * 0.5))})
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Department Selector Strip */}
      <div className="rm-rd-dept-strip">
        {DEPT_ORDER.map((deptId) => {
          const dept = ALL_RD_DEPARTMENTS.find((d) => d.id === deptId);
          const stat =
            deptId === 'system'
              ? committedEval.systemTelemetry.systemRating
              : committedEval.dominantStats[deptId] ?? 0;
          const busy = rdQueue.some((p) => p.department === deptId);
          const hasGrey = committedEval.greyAreaViolations.some((v) => v.department === deptId);
          const active = selectedDept === deptId;

          return (
            <button
              key={deptId}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedDept(deptId)}
              className={`rm-rd-dept-tab${active ? ' is-active' : ''}`}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                  {dept?.shortLabel || deptId}
                </span>
                <span className={dept?.colorClass || 'rm-text-blue'} style={{ fontSize: '14px', fontWeight: 800, fontFeatureSettings: "'tnum' 1" }}>
                  {stat}/{MAX_PERFORMANCE_STAT}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                {busy && <span className="rm-tag rm-tag-warning">Riset Aktif</span>}
                {hasGrey ? (
                  <span className="rm-tag rm-tag-danger">Grey Area</span>
                ) : (
                  <span className="rm-tag rm-tag-success">Legal</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Engineering Workbench */}
      <div className="rm-card">
        <div className="rm-section-head">
          <div>
            <h2 className="rm-section-title">WORKBENCH R&amp;D — {(deptMeta?.label || selectedDept).toUpperCase()}</h2>
            <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', margin: '4px 0 0' }}>
              {deptMeta?.description}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <span className="rm-tag rm-tag-info">
              Dominan Saat Ini: {currentDeptStat}/99
            </span>
            <span className={`rm-tag ${draftDeptStat > currentDeptStat ? 'rm-tag-success' : 'rm-tag-purple'}`}>
              Proyeksi: {draftDeptStat}/99
            </span>
          </div>
        </div>

        {/* AERO WORKBENCH */}
        {selectedDept === 'aero' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '12px' }}>
              <SubComponentControl
                subId="frontWingAngle"
                label="Sudut Sayap Depan (Front Wing AoA)"
                hint="Mengatur Angle of Attack sayap depan untuk grip masuk tikungan (turn-in)."
                committedValue={committedDesign.aero.frontWingAngle}
                draftValue={draftDesign.aero.frontWingAngle}
                allowance={allowances.frontWingAngle}
                disabled={isDeptBusy}
                teamBudget={activeTeam.budget ?? 0}
                useAngleVisualizer
                angleVariant="front"
                onChange={(val) => updateDeptField('aero', 'frontWingAngle', val)}
                onDetune={handleDetuneSub}
              />
              <SubComponentControl
                subId="rearWingAngle"
                label="Sudut Sayap Belakang (Rear Wing AoA)"
                hint="Mengatur Angle of Attack sayap belakang: downforce puncak vs drag trek lurus."
                committedValue={committedDesign.aero.rearWingAngle}
                draftValue={draftDesign.aero.rearWingAngle}
                allowance={allowances.rearWingAngle}
                disabled={isDeptBusy}
                teamBudget={activeTeam.budget ?? 0}
                useAngleVisualizer
                angleVariant="rear"
                onChange={(val) => updateDeptField('aero', 'rearWingAngle', val)}
                onDetune={handleDetuneSub}
              />
            </div>

            {(() => {
              const aeroTel = draftEval.aeroTelemetry || {};
              const regMode = aeroTel.activeAeroRegMode ?? getActiveAeroRegulationMode(regulations);
              const activeModeCatalog = getAeroActiveModeCatalog(regulations);
              const porpPct = Math.round((draftEval.handlingProfile.porpoisingRisk || 0) * 100);
              return (
                <>
                  <MultiElementWingVisualizer
                    rearWingAngleDeg={levelToWingAngleDeg(draftDesign.aero.rearWingAngle)}
                    activeAeroRegMode={regMode}
                    activeAeroMode={draftDesign.aero.activeAeroMode}
                    venturiType={draftDesign.aero.venturiType}
                    isGreyArea={draftDesign.aero.rearWingAngle > allowances.rearWingAngle}
                  />

                  <PartSelectorSection
                    title="3. Venturi Tunnel (Lantai & Ground Effect)"
                    catalog={AERO_VENTURI_PARTS}
                    selectedId={draftDesign.aero.venturiType}
                    committedId={committedDesign.aero.venturiType}
                    disabled={isDeptBusy || !isFactory}
                    onSelect={(id) => updateDeptField('aero', 'venturiType', id)}
                    actionButton={
                      !isFactory ? (
                        <button
                          type="button"
                          className="rm-btn rm-btn-outline"
                          onClick={() => openSupplyMarketFor('aero', 'frontWingAngle')}
                          style={{ padding: '4px 10px', fontSize: '11px' }}
                        >
                          Cari Spek Venturi di Supply Market
                        </button>
                      ) : null
                    }
                  />

                  {regMode === 'disabled' && (
                    <div className="rm-rd-notice is-info">
                      <span>
                        <strong className="rm-text-blue">Regulasi Sayap Aktif ({regulations?.aeroActiveWings || 'Statis'}):</strong>{' '}
                        Mode <strong>DRS / Active Aero</strong> otomatis terkunci sesuai regulasi FIA saat ini.
                      </span>
                    </div>
                  )}

                  <PartSelectorSection
                    title={
                      regMode === 'active_aero'
                        ? '4. Active Aero Mode (X-Mode vs Z-Mode — Adaptif Regulasi)'
                        : regMode === 'drs'
                        ? '4. DRS Slot & Flap Opening (Adaptif Regulasi)'
                        : '4. DRS / Active Aero Mode (Nonaktif oleh Regulasi)'
                    }
                    catalog={activeModeCatalog}
                    selectedId={draftDesign.aero.activeAeroMode}
                    committedId={committedDesign.aero.activeAeroMode}
                    disabled={isDeptBusy || !isFactory || regMode === 'disabled'}
                    onSelect={(id) => updateDeptField('aero', 'activeAeroMode', id)}
                    actionButton={
                      !isFactory && regMode !== 'disabled' ? (
                        <button
                          type="button"
                          className="rm-btn rm-btn-outline"
                          onClick={() => openSupplyMarketFor('aero', 'rearWingAngle')}
                          style={{ padding: '4px 10px', fontSize: '11px' }}
                        >
                          Cari Paket Flap di Supply Market
                        </button>
                      ) : null
                    }
                  />

                  <div className="rm-rd-telemetry-strip">
                    <div className="rm-rd-telemetry-cell">
                      <div className="rm-rd-telemetry-label">Aero Balance &amp; Dominan</div>
                      <div className="rm-rd-telemetry-value">
                        Selisih {(draftEval.aeroBalance.absDiff * 0.25).toFixed(1)}° ({committedEval.dominantStats.aero} → {draftEval.dominantStats.aero})
                      </div>
                    </div>
                    <div className="rm-rd-telemetry-cell">
                      <div className="rm-rd-telemetry-label">Efisiensi Lurusan</div>
                      <div className="rm-rd-telemetry-value rm-text-purple">
                        {draftEval.handlingProfile.straightLineEfficiency} / 100
                      </div>
                    </div>
                    <div className="rm-rd-telemetry-cell">
                      <div className="rm-rd-telemetry-label">Risiko Porpoising</div>
                      <div className={`rm-rd-telemetry-value ${porpPct >= 25 ? 'rm-text-red' : 'rm-text-green'}`}>
                        {porpPct}% (Kerb: {aeroTel.kerbTolerance || 'Normal'})
                      </div>
                    </div>
                    <div className="rm-rd-telemetry-cell">
                      <div className="rm-rd-telemetry-label">Sistem Sayap Aktif</div>
                      <div className="rm-rd-telemetry-value rm-text-blue">
                        {regMode === 'disabled' ? 'Sayap Statis' : aeroTel.activeAeroLabel || 'Standard DRS'}
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* CHASSIS & SUSPENSION WORKBENCH */}
        {selectedDept === 'chassis' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Airflow Mode Cards */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--clr-text-secondary)', textTransform: 'uppercase' }}>
                  1. Filosofi Airflow Sasis (Inwash vs Outwash)
                </div>
                {!isFactory && (
                  <button
                    type="button"
                    className="rm-btn rm-btn-outline"
                    onClick={() => openSupplyMarketFor('chassis', 'chassisAirflow')}
                    style={{ padding: '4px 10px', fontSize: '11px' }}
                  >
                    Cari Konsep Airflow di Supply Market
                  </button>
                )}
              </div>
              {!isFactory && (
                <div className="rm-rd-notice is-warning" style={{ marginBottom: '8px', color: 'var(--clr-text-secondary)' }}>
                  <span>
                    <strong className="rm-text-yellow">Info Tim Privateer:</strong> Perubahan konsep Inwash/Outwash dilakukan dengan mengontrak konsep sasis pabrikan melalui <strong>Supply Market</strong>.
                  </span>
                </div>
              )}
              <div className="rm-rd-part-grid" style={{ marginBottom: '10px' }}>
                {Object.values(AIRFLOW_MODES).map((mode) => {
                  const selected = draftDesign.chassis.airflowMode === mode.id;
                  const modeDisabled = isDeptBusy || !isFactory;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      disabled={modeDisabled}
                      aria-pressed={selected}
                      onClick={() => updateDeptField('chassis', 'airflowMode', mode.id)}
                      className={`rm-rd-part-card${selected ? ' is-selected' : ''}${modeDisabled && !selected ? ' is-disabled' : ''}`}
                    >
                      <div className="rm-rd-part-top">
                        <div className="rm-rd-part-title-wrap">
                          <span
                            className={`rm-rd-part-radio${selected ? ' is-selected' : ''}`}
                            aria-hidden="true"
                          />
                          <strong className="rm-rd-part-title">{mode.label}</strong>
                        </div>
                        <span className={`rm-tag ${mode.legalityOffset >= 0 ? 'rm-tag-success' : 'rm-tag-warning'}`}>
                          Batas {mode.legalityOffset >= 0 ? `+${mode.legalityOffset}` : mode.legalityOffset}
                        </span>
                      </div>
                      <div className="rm-rd-part-desc">{mode.desc}</div>
                    </button>
                  );
                })}
              </div>
              <SubComponentControl
                subId="chassisAirflow"
                label="Sudut Defleksi Airflow Sasis"
                hint={`Mode terpilih: ${AIRFLOW_MODES[draftDesign.chassis.airflowMode]?.label} • Dirty Air Factor: ${draftEval.handlingProfile.dirtyAirFactor}x`}
                committedValue={committedDesign.chassis.airflowLevel}
                draftValue={draftDesign.chassis.airflowLevel}
                allowance={allowances.chassisAirflow}
                disabled={isDeptBusy}
                teamBudget={activeTeam.budget ?? 0}
                useAngleVisualizer
                angleVariant="airflow"
                onChange={(val) => updateDeptField('chassis', 'airflowLevel', val)}
                onDetune={handleDetuneSub}
              />
            </div>

            {/* Ride Height */}
            <div>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--clr-text-secondary)', marginBottom: '8px', textTransform: 'uppercase' }}>
                2. Ride Height &amp; Suspensi Ground Clearance
              </div>
              <SubComponentControl
                subId="rideHeight"
                label="Ride Height (Semakin Tinggi Level = Ground Clearance Makin Rendah)"
                hint={`Estimasi Ground Clearance: ~${rideHeightMm} mm • Risiko Porpoising/Plank Wear: ${porpoisingPct}%`}
                committedValue={committedDesign.chassis.rideHeight}
                draftValue={draftDesign.chassis.rideHeight}
                allowance={allowances.rideHeight}
                disabled={isDeptBusy}
                teamBudget={activeTeam.budget ?? 0}
                onChange={(val) => updateDeptField('chassis', 'rideHeight', val)}
                onDetune={handleDetuneSub}
              />
            </div>

            {/* Sidepod Design Cards + Level */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--clr-text-secondary)', textTransform: 'uppercase' }}>
                  3. Bentuk Desain Sidepod
                </div>
                {!isFactory && (
                  <button
                    type="button"
                    className="rm-btn rm-btn-outline"
                    onClick={() => openSupplyMarketFor('chassis', 'sidepod')}
                    style={{ padding: '4px 10px', fontSize: '11px' }}
                  >
                    Cari Varian Sidepod di Supply Market
                  </button>
                )}
              </div>
              {!isFactory && (
                <div className="rm-rd-notice is-warning" style={{ marginBottom: '8px', color: 'var(--clr-text-secondary)' }}>
                  <span>
                    <strong className="rm-text-yellow">Info Tim Privateer:</strong> Anda dapat mengadopsi varian sidepod pabrikan (Downwash, Bathtub, Zeropod, Aggressive Undercut) lewat <strong>Supply Market</strong>, lalu melakukan penyempurnaan minor (+1/+2) di workbench ini.
                  </span>
                </div>
              )}
              <div className="rm-rd-part-grid" style={{ marginBottom: '10px' }}>
                {Object.values(SIDEPOD_DESIGNS).map((sp) => {
                  const selected = draftDesign.chassis.sidepodDesign === sp.id;
                  const spDisabled = isDeptBusy || !isFactory;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      disabled={spDisabled}
                      aria-pressed={selected}
                      onClick={() => updateDeptField('chassis', 'sidepodDesign', sp.id)}
                      className={`rm-rd-part-card${selected ? ' is-selected' : ''}${spDisabled && !selected ? ' is-disabled' : ''}`}
                    >
                      <div className="rm-rd-part-top">
                        <div className="rm-rd-part-title-wrap">
                          <span
                            className={`rm-rd-part-radio${selected ? ' is-selected' : ''}`}
                            aria-hidden="true"
                          />
                          <strong className="rm-rd-part-title">{sp.label}</strong>
                        </div>
                      </div>
                      <div className="rm-rd-part-desc">{sp.desc}</div>
                      <div className="rm-rd-part-badges">
                        <span className="rm-tag rm-tag-info">Aero {sp.aeroBonus >= 0 ? `+${sp.aeroBonus}` : sp.aeroBonus}</span>
                        <span className="rm-tag rm-tag-purple">Sasis {sp.chassisBonus >= 0 ? `+${sp.chassisBonus}` : sp.chassisBonus}</span>
                        <span className={`rm-tag ${sp.coolingDelta >= 0 ? 'rm-tag-success' : 'rm-tag-warning'}`}>
                          Cooling {sp.coolingDelta >= 0 ? `+${sp.coolingDelta}` : sp.coolingDelta}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div style={{ marginBottom: '10px' }}>
                <SidepodTopViewVisualizer
                  sidepodDesign={draftDesign.chassis.sidepodDesign}
                  sidepodLevel={draftDesign.chassis.sidepodLevel}
                  allowance={allowances.sidepod}
                  airflowMode={draftDesign.chassis.airflowMode}
                  teamColor={activeTeam.color}
                />
              </div>
              <SubComponentControl
                subId="sidepod"
                label="Level Kemasan & Efisiensi Sidepod"
                hint={`Filosofi terpilih: ${SIDEPOD_DESIGNS[draftDesign.chassis.sidepodDesign]?.label}`}
                committedValue={committedDesign.chassis.sidepodLevel}
                draftValue={draftDesign.chassis.sidepodLevel}
                allowance={allowances.sidepod}
                disabled={isDeptBusy}
                teamBudget={activeTeam.budget ?? 0}
                onChange={(val) => updateDeptField('chassis', 'sidepodLevel', val)}
                onDetune={handleDetuneSub}
              />
            </div>

            <PartSelectorSection
              title="4. Suspension Geometry (Geometri Suspensi)"
              catalog={CHASSIS_SUSPENSION_PARTS}
              selectedId={draftDesign.chassis.suspensionType}
              committedId={committedDesign.chassis.suspensionType}
              disabled={isDeptBusy || !isFactory}
              onSelect={(id) => updateDeptField('chassis', 'suspensionType', id)}
              actionButton={
                !isFactory ? (
                  <button
                    type="button"
                    className="rm-btn rm-btn-outline"
                    onClick={() => openSupplyMarketFor('chassis', 'rideHeight')}
                    style={{ padding: '4px 10px', fontSize: '11px' }}
                  >
                    Cari Paket Sasis di Supply Market
                  </button>
                ) : null
              }
            />

            <PartSelectorSection
              title="5. Brake Package & Cooling Ducts"
              catalog={CHASSIS_BRAKE_PARTS}
              selectedId={draftDesign.chassis.brakeType}
              committedId={committedDesign.chassis.brakeType}
              disabled={isDeptBusy || !isFactory}
              onSelect={(id) => updateDeptField('chassis', 'brakeType', id)}
            />

            <PartSelectorSection
              title="6. Weight Distribution / Ballast Placement"
              catalog={CHASSIS_BALLAST_PARTS}
              selectedId={draftDesign.chassis.ballastType}
              committedId={committedDesign.chassis.ballastType}
              disabled={isDeptBusy || !isFactory}
              onSelect={(id) => updateDeptField('chassis', 'ballastType', id)}
            />

            {(() => {
              const chTel = draftEval.chassisTelemetry || {};
              const wearPct = Math.round((chTel.partTyreWearDelta || 0) * 100);
              return (
                <div className="rm-rd-telemetry-strip">
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Dampak Aus Ban Part</div>
                    <div className={`rm-rd-telemetry-value ${wearPct <= 0 ? 'rm-text-green' : 'rm-text-yellow'}`}>
                      {wearPct > 0 ? `+${wearPct}` : wearPct}%
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Stabilitas Heavy Braking</div>
                    <div className={`rm-rd-telemetry-value ${(chTel.heavyBrakeMechDelta || 0) <= 0 ? 'rm-text-green' : 'rm-text-red'}`}>
                      {(chTel.heavyBrakeMechDelta || 0) < 0 ? 'Anti-Fade Stabil' : 'Rawan Overheat'}
                    </div>
                  </div>
                  <div className="rm-rd-telemetry-cell">
                    <div className="rm-rd-telemetry-label">Respon Tikungan Total</div>
                    <div className="rm-rd-telemetry-value rm-text-blue">
                      {draftEval.engineTelemetry?.responseScore ?? 75} / 100
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* ENGINE WORKBENCH (Select Part System) */}
        {selectedDept === 'engine' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {!isFactory && (
              <div className="rm-rd-notice is-warning">
                <span>
                  Tim Privateer tidak memiliki pabrik mesin in-house. Beli varian Intake, Ruang Bakar, Turbo, atau Exhaust dari Pabrikan melalui <strong>Supply Market</strong>.
                </span>
                <button
                  type="button"
                  className="rm-btn rm-btn-outline"
                  onClick={() => openSupplyMarketFor('engine', 'intakeSize')}
                  style={{ padding: '5px 10px', fontSize: '11px', whiteSpace: 'nowrap' }}
                >
                  Buka Supply Market
                </button>
              </div>
            )}

            {!(draftEval.engineTelemetry?.turboEnabled ?? isTurboAllowedByRegulations(regulations)) && (
              <div className="rm-rd-notice is-info">
                <span>
                  <strong className="rm-text-blue">Regulasi Aspirasi ({regulations?.engineAspiration || 'Naturally Aspirated'}):</strong>{' '}
                  Pilihan <strong>Turbocharger</strong> otomatis dinonaktifkan karena regulasi mesin saat ini tanpa turbocharger.
                </span>
              </div>
            )}

            <PartSelectorSection
              title="1. Intake Manifold"
              catalog={ENGINE_INTAKE_PARTS}
              selectedId={draftDesign.engine.intakeType}
              committedId={committedDesign.engine.intakeType}
              disabled={isDeptBusy || !isFactory}
              onSelect={(id) => updateDeptField('engine', 'intakeType', id)}
            />

            <PartSelectorSection
              title="2. Ruang Bakar (Bore / Stroke)"
              catalog={ENGINE_COMBUSTION_PARTS}
              selectedId={draftDesign.engine.combustionType}
              committedId={committedDesign.engine.combustionType}
              disabled={isDeptBusy || !isFactory}
              onSelect={(id) => updateDeptField('engine', 'combustionType', id)}
            />

            <PartSelectorSection
              title="3. Turbocharger"
              catalog={ENGINE_TURBO_PARTS}
              selectedId={draftDesign.engine.turboType}
              committedId={committedDesign.engine.turboType}
              disabled={
                isDeptBusy ||
                !isFactory ||
                !(draftEval.engineTelemetry?.turboEnabled ?? isTurboAllowedByRegulations(regulations))
              }
              onSelect={(id) => updateDeptField('engine', 'turboType', id)}
            />

            <PartSelectorSection
              title="4. Exhaust Header"
              catalog={ENGINE_EXHAUST_PARTS}
              selectedId={draftDesign.engine.exhaustType}
              committedId={committedDesign.engine.exhaustType}
              disabled={isDeptBusy || !isFactory}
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
        )}

        {/* RELIABILITY WORKBENCH (Select Part System - Cooling, Lubrication, Internal Forging) */}
        {selectedDept === 'reliability' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {!isFactory && (
              <div className="rm-rd-notice is-warning">
                <span>
                  Tim Privateer mengadopsi paket Cooling, Dry Sump Oil, dan Internal Forging dari Pabrikan melalui <strong>Supply Market</strong>.
                </span>
                <button
                  type="button"
                  className="rm-btn rm-btn-outline"
                  onClick={() => openSupplyMarketFor('reliability', 'coolingDurability')}
                  style={{ padding: '5px 10px', fontSize: '11px', whiteSpace: 'nowrap' }}
                >
                  Cari Paket di Supply Market
                </button>
              </div>
            )}

            <PartSelectorSection
              title="1. Cooling System (Radiator & Intercooler)"
              catalog={RELIABILITY_COOLING_PARTS}
              selectedId={draftDesign.reliability.coolingType}
              committedId={committedDesign.reliability.coolingType}
              disabled={isDeptBusy || !isFactory}
              onSelect={(id) => updateDeptField('reliability', 'coolingType', id)}
            />

            <PartSelectorSection
              title="2. Dry Sump Lubrication (Sistem Sirkulasi & Pompa Oli)"
              catalog={RELIABILITY_OIL_PARTS}
              selectedId={draftDesign.reliability.lubricationType}
              committedId={committedDesign.reliability.lubricationType}
              disabled={isDeptBusy || !isFactory}
              onSelect={(id) => updateDeptField('reliability', 'lubricationType', id)}
            />

            <PartSelectorSection
              title="3. Internal Forging & Tolerance (Piston & Conrod)"
              catalog={RELIABILITY_FORGING_PARTS}
              selectedId={draftDesign.reliability.forgingType}
              committedId={committedDesign.reliability.forgingType}
              disabled={isDeptBusy || !isFactory}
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
        {selectedDept === 'system' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {!(draftEval.systemTelemetry?.ersEnabled ?? isErsAllowedByRegulations(regulations)) && (
              <div className="rm-rd-notice is-info">
                <span>
                  <strong className="rm-text-blue">Regulasi Hybrid ({regulations?.ersHybridSystem || 'Pure ICE'}):</strong>{' '}
                  Komponen <strong>Battery Pack, Motor ERS &amp; Energy Mapping</strong> otomatis dinonaktifkan karena regulasi saat ini tidak memakai sistem hybrid MGU-K.
                </span>
              </div>
            )}

            {!isFactory && (
              <div className="rm-rd-notice is-warning">
                <span>
                  Tim Privateer membeli paket Battery Pack, Motor ERS, dan Gearbox dari Pabrikan melalui <strong>Supply Market</strong>.
                </span>
                <button
                  type="button"
                  className="rm-btn rm-btn-outline"
                  onClick={() => openSupplyMarketFor('system', 'energyMapping')}
                  style={{ padding: '5px 10px', fontSize: '11px', whiteSpace: 'nowrap' }}
                >
                  Buka Supply Market
                </button>
              </div>
            )}

            <PartSelectorSection
              title="1. Energy Store / Battery Pack"
              catalog={SYSTEM_BATTERY_PARTS}
              selectedId={draftDesign.system.batteryType}
              committedId={committedDesign.system.batteryType}
              disabled={
                isDeptBusy ||
                !isFactory ||
                !(draftEval.systemTelemetry?.ersEnabled ?? isErsAllowedByRegulations(regulations))
              }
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
              disabled={
                isDeptBusy ||
                !isFactory ||
                !(draftEval.systemTelemetry?.ersEnabled ?? isErsAllowedByRegulations(regulations))
              }
              onSelect={(id) => updateDeptField('system', 'motorType', id)}
            />

            <PartSelectorSection
              title="3. Gearbox Casing & Differential (Transmisi & E-Diff)"
              catalog={SYSTEM_GEARBOX_PARTS}
              selectedId={draftDesign.system.gearboxType}
              committedId={committedDesign.system.gearboxType}
              disabled={isDeptBusy || !isFactory}
              onSelect={(id) => updateDeptField('system', 'gearboxType', id)}
            />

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
                draftEval.systemTelemetry?.ersEnabled ?? isErsAllowedByRegulations(regulations)
                  ? 'Mengkalibrasi penyaluran daya baterai saat Deploy serta kecepatan pengisian saat Harvest / Balance.'
                  : 'NONAKTIF — Regulasi Pure ICE Murni tidak mengizinkan sistem ERS Hybrid.'
              }
              committedValue={committedDesign.system.energyMapping}
              draftValue={draftDesign.system.energyMapping}
              allowance={allowances.energyMapping}
              disabled={
                isDeptBusy ||
                !(draftEval.systemTelemetry?.ersEnabled ?? isErsAllowedByRegulations(regulations))
              }
              teamBudget={activeTeam.budget ?? 0}
              onChange={(val) => updateDeptField('system', 'energyMapping', val)}
              onDetune={handleDetuneSub}
            />

            {/* Live 3-State Mapping Telemetry */}
            {(() => {
              const sysTel = draftEval.systemTelemetry;
              if (!sysTel) return null;
              return (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '10px' }}>
                  <div
                    style={{
                      background: 'var(--clr-bg-elevated)',
                      border: '1px solid var(--clr-border-subtle)',
                      borderRadius: 'var(--rm-radius-sharp)',
                      padding: '10px 12px',
                    }}
                  >
                    <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--clr-text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Kalibrasi 3-State Engine Mapping
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontFeatureSettings: "'tnum' 1" }}>
                      <div>
                        <strong className="rm-text-red">Push:</strong> {sysTel.engineMap.push.lapDeltaSec}s/lap • Ban {sysTel.engineMap.push.wearMult}x • Beban {sysTel.engineMap.push.mechMult}x
                      </div>
                      <div>
                        <strong className="rm-text-blue">Balance:</strong> {sysTel.engineMap.balanced.lapDeltaSec >= 0 ? `+${sysTel.engineMap.balanced.lapDeltaSec}` : sysTel.engineMap.balanced.lapDeltaSec}s/lap • Ban {sysTel.engineMap.balanced.wearMult}x • Beban {sysTel.engineMap.balanced.mechMult}x
                      </div>
                      <div>
                        <strong className="rm-text-green">Save:</strong> +{sysTel.engineMap.save.lapDeltaSec}s/lap • Ban {sysTel.engineMap.save.wearMult}x • Beban {sysTel.engineMap.save.mechMult}x
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      background: 'var(--clr-bg-elevated)',
                      border: '1px solid var(--clr-border-subtle)',
                      borderRadius: 'var(--rm-radius-sharp)',
                      padding: '10px 12px',
                    }}
                  >
                    <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--clr-text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>
                      Kalibrasi 3-State Energy Mapping (ERS)
                    </div>
                    {sysTel.ersEnabled ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontFeatureSettings: "'tnum' 1" }}>
                        <div>
                          <strong className="rm-text-yellow">Deploy:</strong> {sysTel.energyMap.deploy.lapDeltaSec}s/lap • Baterai -{sysTel.energyMap.deploy.batteryDrain}%/lap
                        </div>
                        <div>
                          <strong className="rm-text-blue">Balance:</strong> {sysTel.energyMap.balanced.lapDeltaSec >= 0 ? `+${sysTel.energyMap.balanced.lapDeltaSec}` : sysTel.energyMap.balanced.lapDeltaSec}s/lap • Baterai +{sysTel.energyMap.balanced.batteryGain}%/lap
                        </div>
                        <div>
                          <strong className="rm-text-green">Harvest:</strong> +{sysTel.energyMap.harvest.lapDeltaSec}s/lap • Baterai +{sysTel.energyMap.harvest.batteryGain}%/lap
                        </div>
                      </div>
                    ) : (
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                        ERS dinonaktifkan oleh regulasi FIA saat ini.
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* Live Chief Engineer Innovation Verdict & Cross-Dept Diagnosis */}
        <div style={{ marginTop: '16px' }}>
          <DesignDiagnosisCard diagnosis={designDiagnosis} healthAudit={healthAudit} />
        </div>

        {/* Dynamic Sticky Apply R&D Dock */}
        <div className={`rm-rd-apply-dock${quote.ok ? ' has-changes' : ''}`}>
          {quote.ok ? (
            <>
              <div className="rm-rd-telemetry-strip">
                <div className="rm-rd-telemetry-cell">
                  <div className="rm-rd-telemetry-label">Estimasi Biaya</div>
                  <div className="rm-rd-telemetry-value rm-text-yellow">
                    {formatCompactCurrency(quote.cost)}
                  </div>
                </div>
                <div className="rm-rd-telemetry-cell">
                  <div className="rm-rd-telemetry-label">Durasi Riset</div>
                  <div className="rm-rd-telemetry-value rm-text-blue">
                    {quote.durationRaces} Seri GP (Maks {MAX_RD_DURATION_RACES})
                  </div>
                </div>
                <div className="rm-rd-telemetry-cell">
                  <div className="rm-rd-telemetry-label">Sukses Korelasi</div>
                  <div className="rm-rd-telemetry-value rm-text-green">
                    {Math.round(quote.correlationSuccessRate * 100)}%
                  </div>
                </div>
                <div className="rm-rd-telemetry-cell">
                  <div className="rm-rd-telemetry-label">Nilai Dominan</div>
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
            <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)' }}>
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
              style={{ flex: '1 1 220px', padding: '9px 16px', fontSize: '13px', opacity: applyDisabled ? 0.5 : 1 }}
            >
              {quote.ok
                ? `Apply R&D (${formatCompactCurrency(quote.cost)} • ${quote.durationRaces} Seri GP)`
                : 'Atur Perubahan untuk Apply R&D'}
            </button>
          </div>
        </div>
      </div>

      {/* R&D History */}
      <div className="rm-card">
        <div className="rm-section-head">
          <h2 className="rm-section-title">RIWAYAT PENGEMBANGAN R&amp;D</h2>
          <span className="rm-tag rm-tag-info">{rdHistory.length} Catatan</span>
        </div>
        {rdHistory.length === 0 ? (
          <p style={{ fontSize: '13px', color: 'var(--clr-text-secondary)', margin: 0 }}>
            Belum ada proyek R&amp;D yang selesai.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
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
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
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
        </>
      )}
    </div>
  );
}
