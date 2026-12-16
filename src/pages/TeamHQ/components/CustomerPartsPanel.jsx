import React, { useEffect, useState } from 'react';
import TeamLogo from '../../../components/common/TeamLogo.jsx';
import DesignDiagnosisCard from './DesignDiagnosisCard.jsx';
import { formatCompactCurrency } from '../../../utils/formatters.js';
import {
  ALL_RD_DEPARTMENTS,
  getCustomerSubsystemCatalog,
} from '../../../engine/teamPrincipalEngine.js';
import {
  RD_SUBSYSTEMS,
  AIRFLOW_MODES,
  SIDEPOD_DESIGNS,
  AERO_FRONT_WING_PARTS,
  AERO_REAR_WING_PARTS,
  AERO_VENTURI_PARTS,
  getActiveAeroRegulationMode,
  getAeroActiveModeCatalog,
  CHASSIS_SUSPENSION_PARTS,
  CHASSIS_BARGEBOARD_PARTS,
  CHASSIS_FLOOR_EDGE_PARTS,
  SYSTEM_GEARBOX_PARTS,
  SYSTEM_BATTERY_PARTS,
  ENGINE_CONFIG_PARTS,
  ENGINE_TURBO_COUNT_PARTS,
  ENGINE_INTAKE_PARTS,
  ENGINE_COMBUSTION_PARTS,
  ENGINE_TURBO_PARTS,
  ENGINE_EXHAUST_PARTS,
  RELIABILITY_COOLING_PARTS,
  RELIABILITY_OIL_PARTS,
  RELIABILITY_FORGING_PARTS,
  ensureTeamCarDesign,
  getSubsystemLevelValue,
  applySubsystemValueToCarDesign,
  diagnoseCarDesignChange,
  isTurboAllowedByRegulations,
  isErsAllowedByRegulations,
  isEngineRdAllowedByRegulations,
  isOpenEngineFormulaByRegulations,
  formatSubsystemMetric,
  formatSubsystemDelta,
} from '../../../engine/rdDesignEngine.js';

const DEPT_ORDER = ['engine', 'aero', 'chassis', 'reliability', 'system'];

export default function CustomerPartsPanel({
  activeTeam,
  teams,
  regulations,
  initialDept = 'engine',
  initialSubId = 'intakeSize',
  buyManufacturerSubsystem,
  onFeedback,
}) {
  const engineRdAllowed = isEngineRdAllowedByRegulations(regulations);
  const isOpenFormula = isOpenEngineFormulaByRegulations(regulations);
  const visibleDeptOrder = engineRdAllowed
    ? DEPT_ORDER
    : DEPT_ORDER.filter((d) => d !== 'engine');

  const safeInitialDept = !engineRdAllowed && initialDept === 'engine' ? 'aero' : initialDept || 'engine';
  const [selectedDept, setSelectedDept] = useState(safeInitialDept);
  const [selectedSubByDept, setSelectedSubByDept] = useState({
    engine: 'intakeSize',
    aero: 'frontWingAngle',
    chassis: 'chassisAirflow',
    reliability: 'coolingDurability',
    system: 'engineMapping',
    ...(initialDept && initialSubId ? { [initialDept]: initialSubId } : {}),
  });
  const [philosophyFilter, setPhilosophyFilter] = useState('all');

  useEffect(() => {
    if (initialDept) {
      const nextDept = !engineRdAllowed && initialDept === 'engine' ? 'aero' : initialDept;
      setSelectedDept(nextDept);
      if (initialSubId && nextDept === initialDept) {
        setSelectedSubByDept((prev) => ({ ...prev, [initialDept]: initialSubId }));
      }
      setPhilosophyFilter('all');
    }
  }, [initialDept, initialSubId, engineRdAllowed]);

  useEffect(() => {
    if (!engineRdAllowed && selectedDept === 'engine') {
      setSelectedDept('aero');
    }
  }, [engineRdAllowed, selectedDept]);

  const deptSubsystems = RD_SUBSYSTEMS.filter((s) => s.department === selectedDept);
  const activeSubId = selectedSubByDept[selectedDept] || deptSubsystems[0]?.id || 'intakeSize';
  const activeSub = RD_SUBSYSTEMS.find((s) => s.id === activeSubId) || deptSubsystems[0];

  const currentDesign = ensureTeamCarDesign(activeTeam);
  const currentSubLevel = getSubsystemLevelValue(currentDesign, activeSubId);
  const currentSubMetric = formatSubsystemMetric(activeSubId, currentSubLevel);
  const turboAllowed = isTurboAllowedByRegulations(regulations);
  const ersAllowed = isErsAllowedByRegulations(regulations);
  const isTurboDisabled = activeSubId === 'turboSize' && !turboAllowed;
  const isErsDisabled = activeSubId === 'energyMapping' && !ersAllowed;
  const isLockedByRegulation = isTurboDisabled || isErsDisabled;

  const partSuppliers = activeTeam.partSuppliers || {};
  const catalog = isLockedByRegulation
    ? []
    : getCustomerSubsystemCatalog(teams, activeSubId, activeTeam, regulations);

  const activeContracts = Object.entries(partSuppliers).filter(
    ([, sup]) => Boolean(sup && sup.contractSeason)
  );

  const handleSelectDept = (deptId) => {
    setSelectedDept(deptId);
    setPhilosophyFilter('all');
  };

  const handleSelectSub = (subId) => {
    setSelectedSubByDept((prev) => ({ ...prev, [selectedDept]: subId }));
    setPhilosophyFilter('all');
  };

  const activeAeroRegMode = getActiveAeroRegulationMode(regulations);
  const activeAeroCatalog = getAeroActiveModeCatalog(regulations);

  const filteredCatalog = catalog.filter((offer) => {
    if (philosophyFilter === 'all') return true;
    if (activeSubId === 'frontWingAngle') {
      return offer.philosophyOverride?.venturiType === philosophyFilter;
    }
    if (activeSubId === 'rearWingAngle') {
      return offer.philosophyOverride?.activeAeroMode === philosophyFilter;
    }
    if (activeSubId === 'sidepod') {
      return offer.philosophyOverride?.sidepodDesign === philosophyFilter;
    }
    if (activeSubId === 'chassisAirflow') {
      return offer.philosophyOverride?.airflowMode === philosophyFilter;
    }
    return true;
  });

  const handleBuySubsystem = (offer) => {
    const res = buyManufacturerSubsystem(offer.supplierId, offer.subId);
    if (res.ok) {
      onFeedback({
        ok: true,
        text: `Berhasil mengontrak ${offer.shortLabel} (${offer.customerSpecMetric}) dari ${
          offer.supplierName
        } seharga ${formatCompactCurrency(offer.cost)}!`,
      });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header & Active Contracts Summary */}
      <div className="rm-card-featured" style={{ borderLeft: '4px solid var(--clr-status-yellow)' }}>
        <div className="rm-section-head">
          <div>
            <h2 className="rm-section-title">SUPPLY MARKET — BURSA SUB-KOMPONEN PABRIKAN</h2>
            <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', margin: '4px 0 0', lineHeight: 1.45 }}>
              <strong>Mode Tim Privateer (Kontrak 1 Musim per Sub-Komponen):</strong> Pilih kategori departemen lalu beli sub-komponen secara terpisah dari tim Pabrikan untuk dikombinasikan dengan paket riset in-house Anda.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <span className="rm-tag rm-tag-warning">Kontrak Aktif: {activeContracts.length}</span>
            <span className="rm-tag rm-tag-info">
              Budget: {formatCompactCurrency(activeTeam.budget ?? 0)}
            </span>
          </div>
        </div>

        {/* Active Sub-Component Contracts Strip */}
        {activeContracts.length === 0 ? (
          <div
            style={{
              background: 'var(--clr-bg-elevated)',
              border: '1px dashed var(--clr-border-subtle)',
              borderRadius: 'var(--rm-radius-sharp)',
              padding: '10px 12px',
              fontSize: '12px',
              color: 'var(--clr-text-secondary)',
            }}
          >
            Belum ada kontrak sub-komponen pabrikan aktif musim ini. Pilih kategori &amp; komponen di bawah untuk mulai mengontrak part pabrikan.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 200px), 1fr))', gap: '8px' }}>
            {activeContracts.map(([key, sup]) => {
              const subMeta = RD_SUBSYSTEMS.find((s) => s.id === key);
              const deptMeta = ALL_RD_DEPARTMENTS.find((d) => d.id === key);
              const label = subMeta?.shortLabel || deptMeta?.shortLabel || key;
              const specText = sup.specMetric || (sup.specStat ? `${sup.specStat}/99` : '');
              return (
                <div
                  key={key}
                  style={{
                    background: 'var(--clr-bg-elevated)',
                    border: '1px solid var(--clr-border-subtle)',
                    borderRadius: 'var(--rm-radius-sharp)',
                    padding: '8px 10px',
                    fontSize: '11px',
                  }}
                >
                  <div style={{ color: 'var(--clr-text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                    {label} ({specText})
                  </div>
                  <div style={{ color: 'var(--clr-heading)', fontWeight: 600, marginTop: '2px' }}>
                    {sup.supplierName} • Musim {sup.contractSeason}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Category & Sub-Component Picker + Offers */}
      <div className="rm-card">
        {/* Step 1: 4 Department Categories */}
        <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--clr-text-muted)', textTransform: 'uppercase', marginBottom: '8px' }}>
          1. Kategori Departemen
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
          {visibleDeptOrder.map((deptId) => {
            const dept = ALL_RD_DEPARTMENTS.find((d) => d.id === deptId);
            const active = selectedDept === deptId;
            return (
              <button
                key={deptId}
                type="button"
                className={`rm-btn ${active ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                style={{ padding: '6px 12px', fontSize: '12px' }}
                onClick={() => handleSelectDept(deptId)}
              >
                {dept?.shortLabel || deptId} {deptId === 'engine' ? '(Wajib Pabrikan)' : ''}
              </button>
            );
          })}
        </div>

        {/* Step 2: Sub-Components within Selected Category */}
        <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--clr-text-muted)', textTransform: 'uppercase', marginBottom: '8px' }}>
          2. Pilih Sub-Komponen ({ALL_RD_DEPARTMENTS.find((d) => d.id === selectedDept)?.label})
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '8px', marginBottom: '16px' }}>
          {deptSubsystems.map((sub) => {
            const subLevel = getSubsystemLevelValue(currentDesign, sub.id);
            const subMetric = formatSubsystemMetric(sub.id, subLevel);
            const isSelected = activeSubId === sub.id;
            const contracted = Boolean(partSuppliers[sub.id]?.contractSeason);
            const lockedByReg =
              (sub.id === 'turboSize' && !turboAllowed) ||
              (sub.id === 'energyMapping' && !ersAllowed);

            return (
              <button
                key={sub.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleSelectSub(sub.id)}
                className={`rm-rd-market-sub-btn${isSelected ? ' is-selected' : ''}`}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                  <strong style={{ fontSize: '12px', color: 'var(--clr-heading)' }}>
                    {sub.shortLabel}
                  </strong>
                  <span className="rm-text-blue" style={{ fontSize: '12px', fontWeight: 700, fontFeatureSettings: "'tnum' 1" }}>
                    {subMetric}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                  {lockedByReg ? (
                    <span className="rm-tag rm-tag-warning">Nonaktif (NA/EV)</span>
                  ) : contracted ? (
                    <span className="rm-tag rm-tag-success">Terkontrak</span>
                  ) : (
                    <span className="rm-tag rm-tag-info">Tersedia</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Step 3: Supplier Catalog for Selected Sub-Component */}
        <div className="rm-section-head" style={{ marginBottom: '10px' }}>
          <h3 className="rm-section-title">
            PEMASOK: {(activeSub?.label || activeSubId).toUpperCase()}
          </h3>
          <span className="rm-tag rm-tag-info">
            Spek Anda Saat Ini: {currentSubMetric}
            {activeSubId === 'frontWingAngle'
              ? ` (${AERO_FRONT_WING_PARTS[currentDesign.aero.frontWingType]?.shortLabel || 'Flow-Opt'} • ${
                  AERO_VENTURI_PARTS[currentDesign.aero.venturiType]?.shortLabel || 'Balanced Venturi'
                })`
              : activeSubId === 'rearWingAngle'
              ? ` (${AERO_REAR_WING_PARTS[currentDesign.aero.rearWingType]?.shortLabel || 'Flow-Opt'} • ${
                  activeAeroRegMode === 'disabled'
                    ? 'Sayap Statis'
                    : activeAeroCatalog[currentDesign.aero.activeAeroMode]?.shortLabel || 'Balanced'
                })`
              : activeSubId === 'sidepod'
              ? ` (${SIDEPOD_DESIGNS[currentDesign.chassis.sidepodDesign]?.label?.split(' (')[0]})`
              : activeSubId === 'chassisAirflow'
              ? ` (${currentDesign.chassis.airflowMode === 'outwash' ? 'Outwash' : 'Inwash'} • Bargeboard ${
                  CHASSIS_BARGEBOARD_PARTS[currentDesign.chassis.bargeboardType]?.shortLabel || 'Stage 2'
                } • Floor ${CHASSIS_FLOOR_EDGE_PARTS[currentDesign.chassis.floorEdgeType]?.shortLabel || 'Stage 2'})`
              : activeSubId === 'rideHeight'
              ? ` (${CHASSIS_SUSPENSION_PARTS[currentDesign.chassis.suspensionType]?.shortLabel || 'Compliant Grip'})`
              : activeSubId === 'intakeSize'
              ? isOpenFormula
                ? ` (${ENGINE_CONFIG_PARTS[currentDesign.engine.engineConfig]?.shortLabel || 'V6'} • ${
                    ENGINE_TURBO_COUNT_PARTS[currentDesign.engine.turboCount]?.shortLabel || '1 Turbo'
                  } • ${ENGINE_INTAKE_PARTS[currentDesign.engine.intakeType]?.shortLabel || 'Stage 2'})`
                : ` (${ENGINE_INTAKE_PARTS[currentDesign.engine.intakeType]?.shortLabel || 'Stage 2'})`
              : activeSubId === 'combustionChamber'
              ? ` (${ENGINE_COMBUSTION_PARTS[currentDesign.engine.combustionType]?.shortLabel || 'Square'})`
              : activeSubId === 'turboSize'
              ? ` (${ENGINE_TURBO_PARTS[currentDesign.engine.turboType]?.shortLabel || 'Small Turbo'})`
              : activeSubId === 'exhaustHeader'
              ? ` (${ENGINE_EXHAUST_PARTS[currentDesign.engine.exhaustType]?.shortLabel || 'Equal-Length'})`
              : activeSubId === 'coolingDurability'
              ? ` (${RELIABILITY_COOLING_PARTS[currentDesign.reliability.coolingType]?.shortLabel || 'Balanced Cooling'})`
              : activeSubId === 'lubricationSystem'
              ? ` (${RELIABILITY_OIL_PARTS[currentDesign.reliability.lubricationType]?.shortLabel || 'Standard Scavenge'})`
              : activeSubId === 'internalForging'
              ? ` (${RELIABILITY_FORGING_PARTS[currentDesign.reliability.forgingType]?.shortLabel || 'Reinforced Endurance'})`
              : activeSubId === 'engineMapping'
              ? ` (${SYSTEM_GEARBOX_PARTS[currentDesign.system.gearboxType]?.shortLabel || 'Titanium Gearbox'})`
              : activeSubId === 'energyMapping'
              ? ` (${SYSTEM_BATTERY_PARTS[currentDesign.system.batteryType]?.shortLabel || 'Endurance Pack'})`
              : ''}
          </span>
        </div>

        {(activeSubId === 'sidepod' ||
          activeSubId === 'chassisAirflow' ||
          activeSubId === 'frontWingAngle' ||
          (activeSubId === 'rearWingAngle' && activeAeroRegMode !== 'disabled')) && (
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px', alignItems: 'center' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--clr-text-muted)', marginRight: '4px' }}>
              Filter Konsep:
            </span>
            <button
              type="button"
              className={`rm-btn ${philosophyFilter === 'all' ? 'rm-btn-primary' : 'rm-btn-outline'}`}
              style={{ padding: '4px 10px', fontSize: '11px' }}
              onClick={() => setPhilosophyFilter('all')}
            >
              Semua Varian ({catalog.length})
            </button>
            {(activeSubId === 'sidepod'
              ? Object.values(SIDEPOD_DESIGNS)
              : activeSubId === 'chassisAirflow'
              ? Object.values(AIRFLOW_MODES)
              : activeSubId === 'frontWingAngle'
              ? Object.values(AERO_VENTURI_PARTS)
              : Object.values(activeAeroCatalog)
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                className={`rm-btn ${philosophyFilter === item.id ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                style={{ padding: '4px 10px', fontSize: '11px' }}
                onClick={() => setPhilosophyFilter(item.id)}
              >
                {item.shortLabel || item.label.split(' (')[0]}
              </button>
            ))}
          </div>
        )}

        {isTurboDisabled ? (
          <div className="rm-rd-notice is-info">
            <span>
              Komponen <strong>Turbo Size</strong> tidak tersedia di Supply Market karena regulasi mesin saat ini menggunakan{' '}
              <strong>{regulations?.engineAspiration || 'Naturally Aspirated'}</strong>.
            </span>
          </div>
        ) : isErsDisabled ? (
          <div className="rm-rd-notice is-info">
            <span>
              Komponen <strong>Energy Mapping (ERS)</strong> tidak tersedia di Supply Market karena regulasi saat ini memakai{' '}
              <strong>{regulations?.ersHybridSystem || 'Pure ICE (Tanpa Hybrid)'}</strong>.
            </span>
          </div>
        ) : filteredCatalog.length === 0 ? (
          <div
            style={{
              background: 'var(--clr-bg-elevated)',
              border: '1px dashed var(--clr-border-subtle)',
              borderRadius: 'var(--rm-radius-sharp)',
              padding: '12px',
              fontSize: '12px',
              color: 'var(--clr-text-secondary)',
            }}
          >
            Tidak ada pemasok pabrikan untuk filter konsep ini. Pilih <strong>Semua Varian</strong> untuk melihat seluruh pemasok.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 330px), 1fr))', gap: '10px' }}>
            {filteredCatalog.map((offer) => {
              const delta = offer.customerSpecLevel - currentSubLevel;
              const isUpgrade = delta > 0;
              const changesPhilosophy =
                (offer.subId === 'frontWingAngle' &&
                  ((offer.philosophyOverride?.frontWingType &&
                    offer.philosophyOverride.frontWingType !== currentDesign.aero.frontWingType) ||
                    (offer.philosophyOverride?.venturiType &&
                      offer.philosophyOverride.venturiType !== currentDesign.aero.venturiType))) ||
                (offer.subId === 'rearWingAngle' &&
                  ((offer.philosophyOverride?.rearWingType &&
                    offer.philosophyOverride.rearWingType !== currentDesign.aero.rearWingType) ||
                    (offer.philosophyOverride?.activeAeroMode &&
                      offer.philosophyOverride.activeAeroMode !== currentDesign.aero.activeAeroMode))) ||
                (offer.subId === 'sidepod' &&
                  Boolean(offer.philosophyOverride?.sidepodDesign) &&
                  offer.philosophyOverride.sidepodDesign !== currentDesign.chassis.sidepodDesign) ||
                (offer.subId === 'chassisAirflow' &&
                  ((offer.philosophyOverride?.airflowMode &&
                    offer.philosophyOverride.airflowMode !== currentDesign.chassis.airflowMode) ||
                    (offer.philosophyOverride?.bargeboardType &&
                      offer.philosophyOverride.bargeboardType !== currentDesign.chassis.bargeboardType) ||
                    (offer.philosophyOverride?.floorEdgeType &&
                      offer.philosophyOverride.floorEdgeType !== currentDesign.chassis.floorEdgeType))) ||
                (offer.subId === 'intakeSize' &&
                  ((offer.philosophyOverride?.engineConfig &&
                    offer.philosophyOverride.engineConfig !== currentDesign.engine.engineConfig) ||
                    (offer.philosophyOverride?.turboCount &&
                      offer.philosophyOverride.turboCount !== currentDesign.engine.turboCount) ||
                    (offer.philosophyOverride?.intakeType &&
                      offer.philosophyOverride.intakeType !== currentDesign.engine.intakeType))) ||
                (offer.subId === 'combustionChamber' &&
                  Boolean(offer.philosophyOverride?.combustionType) &&
                  offer.philosophyOverride.combustionType !== currentDesign.engine.combustionType) ||
                (offer.subId === 'turboSize' &&
                  ((offer.philosophyOverride?.turboCount &&
                    offer.philosophyOverride.turboCount !== currentDesign.engine.turboCount) ||
                    (offer.philosophyOverride?.turboType &&
                      offer.philosophyOverride.turboType !== currentDesign.engine.turboType))) ||
                (offer.subId === 'exhaustHeader' &&
                  Boolean(offer.philosophyOverride?.exhaustType) &&
                  offer.philosophyOverride.exhaustType !== currentDesign.engine.exhaustType) ||
                (offer.subId === 'coolingDurability' &&
                  Boolean(offer.philosophyOverride?.coolingType) &&
                  offer.philosophyOverride.coolingType !== currentDesign.reliability.coolingType) ||
                (offer.subId === 'lubricationSystem' &&
                  Boolean(offer.philosophyOverride?.lubricationType) &&
                  offer.philosophyOverride.lubricationType !== currentDesign.reliability.lubricationType) ||
                (offer.subId === 'internalForging' &&
                  Boolean(offer.philosophyOverride?.forgingType) &&
                  offer.philosophyOverride.forgingType !== currentDesign.reliability.forgingType) ||
                (offer.subId === 'rideHeight' &&
                  ((offer.philosophyOverride?.suspensionType &&
                    offer.philosophyOverride.suspensionType !== currentDesign.chassis.suspensionType) ||
                    (offer.philosophyOverride?.brakeType &&
                      offer.philosophyOverride.brakeType !== currentDesign.chassis.brakeType) ||
                    (offer.philosophyOverride?.ballastType &&
                      offer.philosophyOverride.ballastType !== currentDesign.chassis.ballastType))) ||
                (offer.subId === 'engineMapping' &&
                  Boolean(offer.philosophyOverride?.gearboxType) &&
                  offer.philosophyOverride.gearboxType !== currentDesign.system.gearboxType) ||
                (offer.subId === 'energyMapping' &&
                  ((offer.philosophyOverride?.batteryType &&
                    offer.philosophyOverride.batteryType !== currentDesign.system.batteryType) ||
                    (offer.philosophyOverride?.motorType &&
                      offer.philosophyOverride.motorType !== currentDesign.system.motorType)));
              const subLocked = Boolean(
                partSuppliers[activeSubId]?.contractSeason ||
                  partSuppliers[offer.department]?.contractSeason
              );
              const canAfford = (activeTeam.budget ?? 0) >= offer.cost;
              const canBuy = isUpgrade || changesPhilosophy;
              const disabled = subLocked || !canBuy || !canAfford;

              const simulatedLevel = Math.max(currentSubLevel, offer.customerSpecLevel);
              const simulatedDesign = applySubsystemValueToCarDesign(
                currentDesign,
                offer.subId,
                simulatedLevel,
                offer.philosophyOverride
              );
              const offerDiagnosis = diagnoseCarDesignChange(currentDesign, simulatedDesign, regulations);

              return (
                <div key={offer.supplierId} className="rm-rd-market-offer">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: '1 1 170px' }}>
                      <TeamLogo
                        teamId={offer.supplierId}
                        teamName={offer.supplierName}
                        color={offer.supplierColor}
                        size={30}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--clr-heading)', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span>{offer.supplierName}</span>
                          {offer.isThirdParty && (
                            <span className="rm-tag rm-tag-warning" style={{ fontSize: '9px' }}>
                              Pihak Ke-3 • Basic
                            </span>
                          )}
                          {offer.isSisterTeam && (
                            <span className="rm-tag rm-tag-info" style={{ fontSize: '9px' }}>
                              SISTER TEAM (-30%)
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
                          Spek: <strong>{offer.customerSpecMetric}</strong>{' '}
                          {isUpgrade ? (
                            <span className="rm-text-green">
                              ({formatSubsystemDelta(offer.subId, currentSubLevel, offer.customerSpecLevel)})
                            </span>
                          ) : changesPhilosophy ? (
                            <span className="rm-text-blue">(Adopsi Konsep • Level dipertahankan)</span>
                          ) : (
                            <span style={{ color: 'var(--clr-text-muted)' }}>(Setara/kalah)</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="rm-btn rm-btn-primary"
                      disabled={disabled}
                      onClick={() => handleBuySubsystem(offer)}
                      style={{
                        padding: '6px 11px',
                        fontSize: '11px',
                        whiteSpace: 'nowrap',
                        opacity: disabled ? 0.5 : 1,
                      }}
                    >
                      {subLocked
                        ? 'Terkontrak'
                        : `Kontrak (${formatCompactCurrency(offer.cost)})`}
                    </button>
                  </div>

                  {offer.supplierPhilosophyTag && (
                    <div>
                      <span className="rm-tag rm-tag-purple" style={{ fontSize: '10px' }}>
                        {offer.supplierPhilosophyTag}
                      </span>
                    </div>
                  )}

                  {canBuy && <DesignDiagnosisCard diagnosis={offerDiagnosis} compact />}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
