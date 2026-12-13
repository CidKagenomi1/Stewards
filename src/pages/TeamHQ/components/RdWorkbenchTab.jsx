import React, { useEffect, useState } from 'react';
import CustomerPartsPanel from './CustomerPartsPanel.jsx';
import AeroAngleVisualizer from './AeroAngleVisualizer.jsx';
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
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 170px), 1fr))', gap: '10px' }}>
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
              onClick={() => setSelectedDept(deptId)}
              style={{
                textAlign: 'left',
                background: active ? 'var(--clr-bg-elevated)' : 'var(--clr-bg-surface)',
                border: `2px solid ${active ? 'var(--clr-status-blue)' : 'var(--clr-border-subtle)'}`,
                borderRadius: 'var(--rm-radius-sharp)',
                padding: '12px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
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

            <div
              style={{
                background: 'var(--clr-bg-elevated)',
                border: '1px solid var(--clr-border-subtle)',
                borderRadius: 'var(--rm-radius-sharp)',
                padding: '12px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <div>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                  Keseimbangan Aerodinamika (Aero Balance) &amp; Nilai Aero Dominan
                </div>
                <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginTop: '2px' }}>
                  Selisih Sudut Depan/Belakang: <strong>{(draftEval.aeroBalance.absDiff * 0.25).toFixed(1)}°</strong> (
                  {draftEval.aeroBalance.status === 'optimal'
                    ? 'Seimbang Optimal'
                    : draftEval.aeroBalance.status === 'front_heavy'
                    ? 'Terlalu Front-Heavy (Oversteer)'
                    : 'Terlalu Rear-Heavy (Understeer)'}
                  )
                  {draftEval.aeroBalance.penalty > 0 && (
                    <span className="rm-text-red"> • Penalti Efisiensi -{draftEval.aeroBalance.penalty}</span>
                  )}
                </div>
              </div>
              <span className="rm-tag rm-tag-info" style={{ fontSize: '12px' }}>
                Aero Dominan: {committedEval.dominantStats.aero} → {draftEval.dominantStats.aero} / 99
              </span>
            </div>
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
                <div
                  style={{
                    background: 'var(--clr-bg-elevated)',
                    border: '1px solid var(--clr-status-yellow)',
                    borderRadius: 'var(--rm-radius-sharp)',
                    padding: '8px 10px',
                    fontSize: '11px',
                    color: 'var(--clr-text-secondary)',
                    marginBottom: '8px',
                  }}
                >
                  <strong className="rm-text-yellow">Info Tim Privateer:</strong> Perubahan konsep Inwash/Outwash dilakukan dengan mengontrak konsep sasis pabrikan melalui <strong>Supply Market</strong>.
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '10px', marginBottom: '10px' }}>
                {Object.values(AIRFLOW_MODES).map((mode) => {
                  const selected = draftDesign.chassis.airflowMode === mode.id;
                  const modeDisabled = isDeptBusy || !isFactory;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      disabled={modeDisabled}
                      onClick={() => updateDeptField('chassis', 'airflowMode', mode.id)}
                      style={{
                        textAlign: 'left',
                        background: 'var(--clr-bg-elevated)',
                        border: `2px solid ${selected ? 'var(--clr-status-blue)' : 'var(--clr-border-subtle)'}`,
                        borderRadius: 'var(--rm-radius-sharp)',
                        padding: '10px 12px',
                        cursor: modeDisabled ? 'not-allowed' : 'pointer',
                        opacity: !isFactory && !selected ? 0.6 : 1,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                        <strong style={{ fontSize: '13px', color: 'var(--clr-heading)' }}>{mode.label}</strong>
                        <span className={`rm-tag ${mode.legalityOffset >= 0 ? 'rm-tag-success' : 'rm-tag-warning'}`}>
                          Batas {mode.legalityOffset >= 0 ? `+${mode.legalityOffset}` : mode.legalityOffset}
                        </span>
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', lineHeight: 1.45 }}>
                        {mode.desc}
                      </div>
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
                <div
                  style={{
                    background: 'var(--clr-bg-elevated)',
                    border: '1px solid var(--clr-status-yellow)',
                    borderRadius: 'var(--rm-radius-sharp)',
                    padding: '8px 10px',
                    fontSize: '11px',
                    color: 'var(--clr-text-secondary)',
                    marginBottom: '8px',
                  }}
                >
                  <strong className="rm-text-yellow">Info Tim Privateer:</strong> Anda dapat mengadopsi varian sidepod pabrikan (Downwash, Bathtub, Zeropod, Aggressive Undercut) lewat <strong>Supply Market</strong>, lalu melakukan penyempurnaan minor (+1/+2) di workbench ini.
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))', gap: '10px', marginBottom: '10px' }}>
                {Object.values(SIDEPOD_DESIGNS).map((sp) => {
                  const selected = draftDesign.chassis.sidepodDesign === sp.id;
                  const spDisabled = isDeptBusy || !isFactory;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      disabled={spDisabled}
                      onClick={() => updateDeptField('chassis', 'sidepodDesign', sp.id)}
                      style={{
                        textAlign: 'left',
                        background: 'var(--clr-bg-elevated)',
                        border: `2px solid ${selected ? 'var(--clr-status-blue)' : 'var(--clr-border-subtle)'}`,
                        borderRadius: 'var(--rm-radius-sharp)',
                        padding: '10px 12px',
                        cursor: spDisabled ? 'not-allowed' : 'pointer',
                        opacity: !isFactory && !selected ? 0.6 : 1,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                        <strong style={{ fontSize: '12px', color: 'var(--clr-heading)' }}>{sp.label}</strong>
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', lineHeight: 1.4, marginBottom: '6px' }}>
                        {sp.desc}
                      </div>
                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', fontSize: '10px' }}>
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
          </div>
        )}

        {/* ENGINE WORKBENCH */}
        {selectedDept === 'engine' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {!isFactory && (
              <div
                style={{
                  background: 'var(--clr-bg-elevated)',
                  border: '1px solid var(--clr-status-yellow)',
                  borderRadius: 'var(--rm-radius-sharp)',
                  padding: '10px 12px',
                  fontSize: '12px',
                  color: 'var(--clr-status-yellow)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                <span>
                  Tim Privateer tidak memiliki pabrik mesin in-house. Beli Intake, Turbo, atau Header Exhaust dari tim Pabrikan melalui <strong>Supply Market</strong>.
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
              <div
                style={{
                  background: 'var(--clr-bg-elevated)',
                  border: '1px solid var(--clr-status-blue)',
                  borderRadius: 'var(--rm-radius-sharp)',
                  padding: '10px 12px',
                  fontSize: '12px',
                  color: 'var(--clr-text-secondary)',
                }}
              >
                <strong className="rm-text-blue">Regulasi Aspirasi ({regulations?.engineAspiration || 'Naturally Aspirated'}):</strong>{' '}
                Komponen <strong>Turbo Size</strong> otomatis dinonaktifkan karena regulasi mesin saat ini tanpa turbocharger.
              </div>
            )}

            <SubComponentControl
              subId="intakeSize"
              label="Intake Size (Airbox Plenum)"
              hint="Mengatur volume udara masuk ke ruang bakar (HP meningkat, bobot naik ringan & suhu kerja naik)."
              committedValue={committedDesign.engine.intakeSize}
              draftValue={draftDesign.engine.intakeSize}
              allowance={allowances.intakeSize}
              disabled={isDeptBusy || !isFactory}
              teamBudget={activeTeam.budget ?? 0}
              onChange={(val) => updateDeptField('engine', 'intakeSize', val)}
              onDetune={handleDetuneSub}
            />

            <SubComponentControl
              subId="turboSize"
              label="Turbo Size (Compressor Wheel)"
              hint={
                draftEval.engineTelemetry?.turboEnabled ?? isTurboAllowedByRegulations(regulations)
                  ? 'Memompa tekanan boost & tenaga puncak (HP), namun menaikkan suhu operasi (°C) serta bobot mesin.'
                  : 'NONAKTIF — Regulasi Naturally Aspirated / Electric tidak menggunakan turbocharger.'
              }
              committedValue={committedDesign.engine.turboSize}
              draftValue={draftDesign.engine.turboSize}
              allowance={allowances.turboSize}
              disabled={
                isDeptBusy ||
                !isFactory ||
                !(draftEval.engineTelemetry?.turboEnabled ?? isTurboAllowedByRegulations(regulations))
              }
              teamBudget={activeTeam.budget ?? 0}
              onChange={(val) => updateDeptField('engine', 'turboSize', val)}
              onDetune={handleDetuneSub}
            />

            <SubComponentControl
              subId="exhaustHeader"
              label="Header Exhaust (Inconel)"
              hint="Pipa pembuangan ringan berkinerja tinggi: mengurangi bobot mesin (kg), menurunkan suhu (°C), dan menjaga reliabilitas."
              committedValue={committedDesign.engine.exhaustHeader}
              draftValue={draftDesign.engine.exhaustHeader}
              allowance={allowances.exhaustHeader}
              disabled={isDeptBusy || !isFactory}
              teamBudget={activeTeam.budget ?? 0}
              onChange={(val) => updateDeptField('engine', 'exhaustHeader', val)}
              onDetune={handleDetuneSub}
            />

            {/* Engine Physical Telemetry Bar */}
            {(() => {
              const comTel = committedEval.engineTelemetry;
              const drfTel = draftEval.engineTelemetry;
              if (!comTel || !drfTel) return null;
              return (
                <div
                  style={{
                    background: 'var(--clr-bg-elevated)',
                    border: '1px solid var(--clr-border-subtle)',
                    borderRadius: 'var(--rm-radius-sharp)',
                    padding: '12px',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))',
                    gap: '10px',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>Output Tenaga</div>
                    <div className="rm-text-yellow" style={{ fontSize: '14px', fontWeight: 800, fontFeatureSettings: "'tnum' 1" }}>
                      {comTel.horsepower} → {drfTel.horsepower} HP
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>Bobot Unit Tenaga</div>
                    <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--clr-heading)', fontFeatureSettings: "'tnum' 1" }}>
                      {comTel.engineWeightKg} → {drfTel.engineWeightKg} kg
                      {drfTel.chassisWeightDelta !== 0 && (
                        <span className={drfTel.chassisWeightDelta > 0 ? 'rm-text-green' : 'rm-text-red'} style={{ fontSize: '11px', marginLeft: '6px' }}>
                          (Sasis {drfTel.chassisWeightDelta > 0 ? `+${drfTel.chassisWeightDelta}` : drfTel.chassisWeightDelta})
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>Suhu Operasi &amp; Reliabilitas</div>
                    <div
                      className={drfTel.operatingTempC >= 106 ? 'rm-text-red' : 'rm-text-green'}
                      style={{ fontSize: '14px', fontWeight: 800, fontFeatureSettings: "'tnum' 1" }}
                    >
                      {comTel.operatingTempC}°C → {drfTel.operatingTempC}°C
                      {drfTel.reliabilityTempDelta !== 0 && (
                        <span style={{ fontSize: '11px', marginLeft: '6px' }}>
                          (Rel {drfTel.reliabilityTempDelta > 0 ? `+${drfTel.reliabilityTempDelta}` : drfTel.reliabilityTempDelta})
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* RELIABILITY WORKBENCH */}
        {selectedDept === 'reliability' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <SubComponentControl
              subId="coolingDurability"
              label="Pendinginan & Ketahanan Mekanis"
              hint={`Margin Pendinginan Sidepod saat ini: ${draftEval.handlingProfile.coolingMargin >= 0 ? `+${draftEval.handlingProfile.coolingMargin}` : draftEval.handlingProfile.coolingMargin}`}
              committedValue={committedDesign.reliability.coolingDurability}
              draftValue={draftDesign.reliability.coolingDurability}
              allowance={allowances.coolingDurability}
              disabled={isDeptBusy}
              teamBudget={activeTeam.budget ?? 0}
              onChange={(val) => updateDeptField('reliability', 'coolingDurability', val)}
              onDetune={handleDetuneSub}
            />
          </div>
        )}

        {/* SYSTEM WORKBENCH (Engine Mapping & Energy Mapping) */}
        {selectedDept === 'system' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {!(draftEval.systemTelemetry?.ersEnabled ?? isErsAllowedByRegulations(regulations)) && (
              <div
                style={{
                  background: 'var(--clr-bg-elevated)',
                  border: '1px solid var(--clr-status-blue)',
                  borderRadius: 'var(--rm-radius-sharp)',
                  padding: '10px 12px',
                  fontSize: '12px',
                  color: 'var(--clr-text-secondary)',
                }}
              >
                <strong className="rm-text-blue">Regulasi Hybrid ({regulations?.ersHybridSystem || 'Pure ICE'}):</strong>{' '}
                Komponen <strong>Energy Mapping (ERS)</strong> otomatis dinonaktifkan karena regulasi saat ini tidak memakai sistem hybrid MGU-K.
              </div>
            )}

            <SubComponentControl
              subId="engineMapping"
              label="ECU Engine Mapping (Push / Balance / Save)"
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
              label="ERS Energy Mapping (Harvest / Balance / Deploy)"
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

        {/* Dynamic Apply R&D Bar */}
        <div
          style={{
            marginTop: '16px',
            paddingTop: '14px',
            borderTop: '1px solid var(--clr-border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          {quote.ok ? (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: '8px' }}>
                <div style={{ background: 'var(--clr-bg-elevated)', padding: '8px 10px', borderRadius: 'var(--rm-radius-sharp)' }}>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>Estimasi Biaya</div>
                  <div className="rm-text-yellow" style={{ fontSize: '15px', fontWeight: 800, fontFeatureSettings: "'tnum' 1" }}>
                    {formatCompactCurrency(quote.cost)}
                  </div>
                </div>
                <div style={{ background: 'var(--clr-bg-elevated)', padding: '8px 10px', borderRadius: 'var(--rm-radius-sharp)' }}>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>Durasi Riset</div>
                  <div className="rm-text-blue" style={{ fontSize: '15px', fontWeight: 800, fontFeatureSettings: "'tnum' 1" }}>
                    {quote.durationRaces} Seri GP (Maks {MAX_RD_DURATION_RACES})
                  </div>
                </div>
                <div style={{ background: 'var(--clr-bg-elevated)', padding: '8px 10px', borderRadius: 'var(--rm-radius-sharp)' }}>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>Sukses Korelasi</div>
                  <div className="rm-text-green" style={{ fontSize: '15px', fontWeight: 800, fontFeatureSettings: "'tnum' 1" }}>
                    {Math.round(quote.correlationSuccessRate * 100)}%
                  </div>
                </div>
                <div style={{ background: 'var(--clr-bg-elevated)', padding: '8px 10px', borderRadius: 'var(--rm-radius-sharp)' }}>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>Nilai Dominan</div>
                  <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--clr-heading)', fontFeatureSettings: "'tnum' 1" }}>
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
                <div
                  style={{
                    background: 'rgba(239, 68, 68, 0.12)',
                    border: '1px solid var(--clr-status-red)',
                    borderRadius: 'var(--rm-radius-sharp)',
                    padding: '10px 12px',
                    fontSize: '12px',
                    color: 'var(--clr-text-primary)',
                  }}
                >
                  <strong className="rm-text-red">PERINGATAN GREY AREA FIA:</strong> Target desain melewati batas allowance pada{' '}
                  <strong>
                    {quote.departmentViolations
                      .map((v) => `${v.label} (${formatSubsystemDelta(v.subId, v.allowance, v.currentLevel)})`)
                      .join(', ')}
                  </strong>
                  . Proyeksi risiko razia pasca-GP naik menjadi{' '}
                  <strong>{Math.round((quote.projectedEval.estimatedDetectionProb || 0) * 100)}%</strong>.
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
