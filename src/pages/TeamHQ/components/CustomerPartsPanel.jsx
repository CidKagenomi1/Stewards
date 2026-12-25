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

function getCurrentSubSpecNote(
  activeSubId,
  currentDesign,
  { isOpenFormula, activeAeroRegMode, activeAeroCatalog }
) {
  switch (activeSubId) {
    case 'frontWingAngle':
      return `${AERO_FRONT_WING_PARTS[currentDesign.aero.frontWingType]?.shortLabel || 'Flow-Opt'} • ${
        AERO_VENTURI_PARTS[currentDesign.aero.venturiType]?.shortLabel || 'Balanced Venturi'
      }`;
    case 'rearWingAngle':
      return `${AERO_REAR_WING_PARTS[currentDesign.aero.rearWingType]?.shortLabel || 'Flow-Opt'} • ${
        activeAeroRegMode === 'disabled'
          ? 'Sayap Statis'
          : activeAeroCatalog[currentDesign.aero.activeAeroMode]?.shortLabel || 'Balanced'
      }`;
    case 'sidepod':
      return SIDEPOD_DESIGNS[currentDesign.chassis.sidepodDesign]?.label?.split(' (')[0] || '';
    case 'chassisAirflow':
      return `${currentDesign.chassis.airflowMode === 'outwash' ? 'Outwash' : 'Inwash'} • Bargeboard ${
        CHASSIS_BARGEBOARD_PARTS[currentDesign.chassis.bargeboardType]?.shortLabel || 'Stage 2'
      } • Floor ${CHASSIS_FLOOR_EDGE_PARTS[currentDesign.chassis.floorEdgeType]?.shortLabel || 'Stage 2'}`;
    case 'rideHeight':
      return CHASSIS_SUSPENSION_PARTS[currentDesign.chassis.suspensionType]?.shortLabel || 'Compliant Grip';
    case 'intakeSize':
      return isOpenFormula
        ? `${ENGINE_CONFIG_PARTS[currentDesign.engine.engineConfig]?.shortLabel || 'V6'} • ${
            ENGINE_TURBO_COUNT_PARTS[currentDesign.engine.turboCount]?.shortLabel || '1 Turbo'
          } • ${ENGINE_INTAKE_PARTS[currentDesign.engine.intakeType]?.shortLabel || 'Stage 2'}`
        : ENGINE_INTAKE_PARTS[currentDesign.engine.intakeType]?.shortLabel || 'Stage 2';
    case 'combustionChamber':
      return ENGINE_COMBUSTION_PARTS[currentDesign.engine.combustionType]?.shortLabel || 'Square';
    case 'turboSize':
      return ENGINE_TURBO_PARTS[currentDesign.engine.turboType]?.shortLabel || 'Small Turbo';
    case 'exhaustHeader':
      return ENGINE_EXHAUST_PARTS[currentDesign.engine.exhaustType]?.shortLabel || 'Equal-Length';
    case 'coolingDurability':
      return RELIABILITY_COOLING_PARTS[currentDesign.reliability.coolingType]?.shortLabel || 'Balanced Cooling';
    case 'lubricationSystem':
      return RELIABILITY_OIL_PARTS[currentDesign.reliability.lubricationType]?.shortLabel || 'Standard Scavenge';
    case 'internalForging':
      return RELIABILITY_FORGING_PARTS[currentDesign.reliability.forgingType]?.shortLabel || 'Reinforced Endurance';
    case 'engineMapping':
      return SYSTEM_GEARBOX_PARTS[currentDesign.system.gearboxType]?.shortLabel || 'Titanium Gearbox';
    case 'energyMapping':
      return SYSTEM_BATTERY_PARTS[currentDesign.system.batteryType]?.shortLabel || 'Endurance Pack';
    default:
      return '';
  }
}

function doesOfferChangePhilosophy(offer, currentDesign) {
  const po = offer.philosophyOverride;
  if (!po) return false;
  switch (offer.subId) {
    case 'frontWingAngle':
      return Boolean(
        (po.frontWingType && po.frontWingType !== currentDesign.aero.frontWingType) ||
          (po.venturiType && po.venturiType !== currentDesign.aero.venturiType)
      );
    case 'rearWingAngle':
      return Boolean(
        (po.rearWingType && po.rearWingType !== currentDesign.aero.rearWingType) ||
          (po.activeAeroMode && po.activeAeroMode !== currentDesign.aero.activeAeroMode)
      );
    case 'sidepod':
      return Boolean(po.sidepodDesign && po.sidepodDesign !== currentDesign.chassis.sidepodDesign);
    case 'chassisAirflow':
      return Boolean(
        (po.airflowMode && po.airflowMode !== currentDesign.chassis.airflowMode) ||
          (po.bargeboardType && po.bargeboardType !== currentDesign.chassis.bargeboardType) ||
          (po.floorEdgeType && po.floorEdgeType !== currentDesign.chassis.floorEdgeType)
      );
    case 'intakeSize':
      return Boolean(
        (po.engineConfig && po.engineConfig !== currentDesign.engine.engineConfig) ||
          (po.turboCount && po.turboCount !== currentDesign.engine.turboCount) ||
          (po.intakeType && po.intakeType !== currentDesign.engine.intakeType)
      );
    case 'combustionChamber':
      return Boolean(po.combustionType && po.combustionType !== currentDesign.engine.combustionType);
    case 'turboSize':
      return Boolean(
        (po.turboCount && po.turboCount !== currentDesign.engine.turboCount) ||
          (po.turboType && po.turboType !== currentDesign.engine.turboType)
      );
    case 'exhaustHeader':
      return Boolean(po.exhaustType && po.exhaustType !== currentDesign.engine.exhaustType);
    case 'coolingDurability':
      return Boolean(po.coolingType && po.coolingType !== currentDesign.reliability.coolingType);
    case 'lubricationSystem':
      return Boolean(po.lubricationType && po.lubricationType !== currentDesign.reliability.lubricationType);
    case 'internalForging':
      return Boolean(po.forgingType && po.forgingType !== currentDesign.reliability.forgingType);
    case 'rideHeight':
      return Boolean(
        (po.suspensionType && po.suspensionType !== currentDesign.chassis.suspensionType) ||
          (po.brakeType && po.brakeType !== currentDesign.chassis.brakeType) ||
          (po.ballastType && po.ballastType !== currentDesign.chassis.ballastType)
      );
    case 'engineMapping':
      return Boolean(po.gearboxType && po.gearboxType !== currentDesign.system.gearboxType);
    case 'energyMapping':
      return Boolean(
        (po.batteryType && po.batteryType !== currentDesign.system.batteryType) ||
          (po.motorType && po.motorType !== currentDesign.system.motorType)
      );
    default:
      return false;
  }
}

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
  const [showContracts, setShowContracts] = useState(false);
  const [selectedSupplierId, setSelectedSupplierId] = useState(null);
  const [showMobileDiagnosis, setShowMobileDiagnosis] = useState(false);

  useEffect(() => {
    if (initialDept) {
      const nextDept = !engineRdAllowed && initialDept === 'engine' ? 'aero' : initialDept;
      setSelectedDept(nextDept);
      if (initialSubId && nextDept === initialDept) {
        setSelectedSubByDept((prev) => ({ ...prev, [initialDept]: initialSubId }));
      }
      setPhilosophyFilter('all');
      setSelectedSupplierId(null);
      setShowMobileDiagnosis(false);
    }
  }, [initialDept, initialSubId, engineRdAllowed]);

  useEffect(() => {
    if (!engineRdAllowed && selectedDept === 'engine') {
      setSelectedDept('aero');
      setSelectedSupplierId(null);
      setShowMobileDiagnosis(false);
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
    setSelectedSupplierId(null);
    setShowMobileDiagnosis(false);
  };

  const handleSelectSub = (subId) => {
    setSelectedSubByDept((prev) => ({ ...prev, [selectedDept]: subId }));
    setPhilosophyFilter('all');
    setSelectedSupplierId(null);
    setShowMobileDiagnosis(false);
  };

  const handleSelectPhilosophy = (value) => {
    setPhilosophyFilter(value);
    setSelectedSupplierId(null);
    setShowMobileDiagnosis(false);
  };

  const activeAeroRegMode = getActiveAeroRegulationMode(regulations);
  const activeAeroCatalog = getAeroActiveModeCatalog(regulations);
  const currentSubSpecNote = getCurrentSubSpecNote(activeSubId, currentDesign, {
    isOpenFormula,
    activeAeroRegMode,
    activeAeroCatalog,
  });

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

  const enrichedOffers = filteredCatalog.map((offer) => {
    const delta = offer.customerSpecLevel - currentSubLevel;
    const isUpgrade = delta > 0;
    const changesPhilosophy = doesOfferChangePhilosophy(offer, currentDesign);
    const subLocked = Boolean(
      partSuppliers[activeSubId]?.contractSeason ||
        partSuppliers[offer.department]?.contractSeason
    );
    const canAfford = (activeTeam.budget ?? 0) >= offer.cost;
    const canBuy = isUpgrade || changesPhilosophy;
    return {
      offer,
      isUpgrade,
      changesPhilosophy,
      subLocked,
      canAfford,
      canBuy,
    };
  });

  const selectedEntry =
    (selectedSupplierId
      ? enrichedOffers.find((entry) => entry.offer.supplierId === selectedSupplierId)
      : null) ||
    enrichedOffers.find((entry) => entry.canBuy) ||
    enrichedOffers[0] ||
    null;

  const selectedOfferDiagnosis =
    selectedEntry && selectedEntry.canBuy
      ? diagnoseCarDesignChange(
          currentDesign,
          applySubsystemValueToCarDesign(
            currentDesign,
            selectedEntry.offer.subId,
            Math.max(currentSubLevel, selectedEntry.offer.customerSpecLevel),
            selectedEntry.offer.philosophyOverride
          ),
          regulations
        )
      : null;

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

  const showConceptFilter =
    activeSubId === 'sidepod' ||
    activeSubId === 'chassisAirflow' ||
    activeSubId === 'frontWingAngle' ||
    (activeSubId === 'rearWingAngle' && activeAeroRegMode !== 'disabled');

  const conceptFilterItems =
    activeSubId === 'sidepod'
      ? Object.values(SIDEPOD_DESIGNS)
      : activeSubId === 'chassisAirflow'
      ? Object.values(AIRFLOW_MODES)
      : activeSubId === 'frontWingAngle'
      ? Object.values(AERO_VENTURI_PARTS)
      : Object.values(activeAeroCatalog);

  return (
    <div className="rm-cp-stack">
      {/* Compact Telemetry Strip + Collapsible Active Contracts */}
      <div className="rm-work-panel rm-cp-topbar">
        <div className="rm-cp-topbar-row">
          <div className="rm-cp-topbar-left">
            <h2 className="rm-cp-topbar-title">BURSA SUB-KOMPONEN PABRIKAN</h2>
            <span className="rm-cp-topbar-sub">Kontrak 1 musim per sub-komponen</span>
          </div>

          <div className="rm-cp-topbar-right">
            <div className="rm-cp-budget">
              <span className="rm-cp-budget-label">Budget</span>
              <span className="rm-cp-budget-val rm-u-tnum">
                {formatCompactCurrency(activeTeam.budget ?? 0)}
              </span>
            </div>

            <button
              type="button"
              className={`rm-cp-contracts-toggle${showContracts ? ' is-open' : ''}${
                activeContracts.length === 0 ? ' is-empty' : ''
              }`}
              aria-expanded={showContracts}
              aria-controls="rm-cp-contracts-drawer"
              onClick={() => setShowContracts((prev) => !prev)}
            >
              <span>Kontrak Aktif ({activeContracts.length})</span>
              <span className="rm-cp-chevron" aria-hidden="true">
                {showContracts ? '▴' : '▾'}
              </span>
            </button>
          </div>
        </div>

        {showContracts && (
          <div id="rm-cp-contracts-drawer" className="rm-cp-contracts-drawer">
            {activeContracts.length === 0 ? (
              <div className="rm-cp-empty-box">
                Belum ada kontrak sub-komponen pabrikan aktif musim ini.
              </div>
            ) : (
              <div className="rm-cp-contracts-grid">
                {activeContracts.map(([key, sup]) => {
                  const subMeta = RD_SUBSYSTEMS.find((s) => s.id === key);
                  const deptMeta = ALL_RD_DEPARTMENTS.find((d) => d.id === key);
                  const label = subMeta?.shortLabel || deptMeta?.shortLabel || key;
                  const specText = sup.specMetric || (sup.specStat ? `${sup.specStat}/99` : '');
                  return (
                    <div key={key} className="rm-work-panel-elevated rm-cp-contract-card">
                      <div className="rm-cp-contract-label">
                        {label} {specText ? `(${specText})` : ''}
                      </div>
                      <div className="rm-cp-contract-supplier">
                        {sup.supplierName} • Musim {sup.contractSeason}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Master–Detail Procurement Workspace */}
      <div className="rm-work-panel rm-cp-workspace">
        {/* Minimalist Pit-Wall Department Tabs */}
        <div className="rm-cp-dept-tabs" role="tablist" aria-label="Kategori Departemen Supply Market">
          {visibleDeptOrder.map((deptId) => {
            const dept = ALL_RD_DEPARTMENTS.find((d) => d.id === deptId);
            const active = selectedDept === deptId;
            return (
              <button
                key={deptId}
                type="button"
                role="tab"
                aria-selected={active}
                className={`rm-cp-dept-tab${active ? ' is-active' : ''}`}
                onClick={() => handleSelectDept(deptId)}
              >
                <span>{dept?.shortLabel || deptId}</span>
                {deptId === 'engine' && (
                  <span className="rm-cp-dept-badge">Wajib</span>
                )}
              </button>
            );
          })}
        </div>

        {/* 2-Column Body: Subsystem Rail + Supplier Table & Inspector */}
        <div className="rm-cp-body">
          <aside className="rm-cp-rail" aria-label="Daftar Sub-Komponen">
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
                  className={`rm-cp-sub-item${isSelected ? ' is-selected' : ''}`}
                >
                  <div className="rm-cp-sub-top">
                    <span className="rm-cp-sub-name">{sub.shortLabel}</span>
                    <span className="rm-cp-sub-metric rm-u-tnum">{subMetric}</span>
                  </div>
                  {lockedByReg ? (
                    <span className="rm-cp-sub-status is-locked">Nonaktif</span>
                  ) : contracted ? (
                    <span className="rm-cp-sub-status is-contracted">Terkontrak</span>
                  ) : null}
                </button>
              );
            })}
          </aside>

          <section className="rm-cp-main">
            <div className="rm-cp-main-head">
              <h3 className="rm-cp-main-title">
                {(activeSub?.label || activeSubId).toUpperCase()}
              </h3>
              <div className="rm-cp-current-spec rm-u-tnum">
                <span>Spek Anda:</span>
                <strong>{currentSubMetric}</strong>
                {currentSubSpecNote && (
                  <span className="rm-cp-spec-note">({currentSubSpecNote})</span>
                )}
              </div>
            </div>

            {showConceptFilter && (
              <div className="rm-cp-filter-row" role="group" aria-label="Filter Konsep">
                <span className="rm-cp-filter-label">Konsep:</span>
                <button
                  type="button"
                  className={`rm-cp-filter-chip${philosophyFilter === 'all' ? ' is-active' : ''}`}
                  aria-pressed={philosophyFilter === 'all'}
                  onClick={() => handleSelectPhilosophy('all')}
                >
                  Semua ({catalog.length})
                </button>
                {conceptFilterItems.map((item) => {
                  const isActive = philosophyFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`rm-cp-filter-chip${isActive ? ' is-active' : ''}`}
                      aria-pressed={isActive}
                      onClick={() => handleSelectPhilosophy(item.id)}
                    >
                      {item.shortLabel || item.label.split(' (')[0]}
                    </button>
                  );
                })}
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
            ) : enrichedOffers.length === 0 ? (
              <div className="rm-cp-empty-box rm-cp-empty-box--lg">
                Tidak ada pemasok pabrikan untuk filter konsep ini. Pilih <strong>Semua</strong> untuk melihat seluruh pemasok.
              </div>
            ) : (
              <>
                <div className="rm-cp-table" role="list" aria-label="Daftar Pemasok Sub-Komponen">
                  <div className="rm-cp-table-head" aria-hidden="true">
                    <span>Pemasok</span>
                    <span>Konsep</span>
                    <span>Spek</span>
                    <span className="rm-cp-col-right">Biaya</span>
                  </div>

                  {enrichedOffers.map((entry) => {
                    const { offer, isUpgrade, changesPhilosophy, subLocked, canAfford, canBuy } = entry;
                    const isSelected = selectedEntry?.offer.supplierId === offer.supplierId;

                    return (
                      <button
                        key={offer.supplierId}
                        type="button"
                        role="listitem"
                        aria-pressed={isSelected}
                        onClick={() => {
                          setSelectedSupplierId(offer.supplierId);
                          setShowMobileDiagnosis(false);
                        }}
                        className={`rm-cp-row${isSelected ? ' is-selected' : ''}`}
                      >
                        <span className="rm-cp-cell-brand">
                          <TeamLogo
                            teamId={offer.supplierId}
                            teamName={offer.supplierName}
                            color={offer.supplierColor}
                            size={24}
                          />
                          <span className="rm-cp-brand-text">
                            <span className="rm-cp-supplier-name">{offer.supplierName}</span>
                            {(offer.isThirdParty || offer.isSisterTeam) && (
                              <span className="rm-cp-inline-tag">
                                {offer.isSisterTeam ? 'Sister -30%' : 'Pihak Ke-3'}
                              </span>
                            )}
                          </span>
                        </span>

                        <span className="rm-cp-cell-concept">
                          {offer.supplierPhilosophyTag || '—'}
                        </span>

                        <span className="rm-cp-cell-spec rm-u-tnum">
                          <strong className="rm-cp-spec-val">{offer.customerSpecMetric}</strong>
                          {isUpgrade ? (
                            <span className="rm-cp-delta rm-text-green">
                              {formatSubsystemDelta(offer.subId, currentSubLevel, offer.customerSpecLevel)}
                            </span>
                          ) : changesPhilosophy ? (
                            <span className="rm-cp-delta rm-text-blue">Adopsi</span>
                          ) : (
                            <span className="rm-cp-delta rm-cp-muted">Setara/kalah</span>
                          )}
                        </span>

                        <span className="rm-cp-cell-cost rm-u-tnum">
                          <strong className="rm-cp-cost-val">
                            {formatCompactCurrency(offer.cost)}
                          </strong>
                          {subLocked ? (
                            <span className="rm-cp-cost-note is-contracted">Terkontrak</span>
                          ) : !canAfford && canBuy ? (
                            <span className="rm-cp-cost-note">Budget kurang</span>
                          ) : null}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedEntry && (() => {
                  const { offer, isUpgrade, changesPhilosophy, subLocked, canAfford, canBuy } = selectedEntry;
                  const ctaLabel = subLocked
                    ? 'Sudah Terkontrak'
                    : !canBuy
                    ? 'Tidak Perlu Upgrade'
                    : !canAfford
                    ? 'Budget Tidak Cukup'
                    : `Kontrak (${formatCompactCurrency(offer.cost)})`;

                  return (
                    <div className="rm-cp-inspector">
                      <div className="rm-cp-inspector-head">
                        <div className="rm-cp-inspector-brand">
                          <TeamLogo
                            teamId={offer.supplierId}
                            teamName={offer.supplierName}
                            color={offer.supplierColor}
                            size={28}
                          />
                          <div className="rm-cp-inspector-meta">
                            <div className="rm-cp-inspector-title">
                              <span>{offer.supplierName}</span>
                              {offer.isSisterTeam && (
                                <span className="rm-cp-inline-tag is-info">Sister -30%</span>
                              )}
                              {offer.isThirdParty && (
                                <span className="rm-cp-inline-tag is-warn">Pihak Ke-3 • Basic</span>
                              )}
                            </div>
                            <div className="rm-cp-inspector-sub rm-u-tnum">
                              <span>Spek: <strong>{offer.customerSpecMetric}</strong></span>
                              {isUpgrade ? (
                                <span className="rm-text-green">
                                  ({formatSubsystemDelta(offer.subId, currentSubLevel, offer.customerSpecLevel)})
                                </span>
                              ) : changesPhilosophy ? (
                                <span className="rm-text-blue">(Adopsi Konsep)</span>
                              ) : (
                                <span className="rm-cp-muted">(Setara/kalah)</span>
                              )}
                              {offer.supplierPhilosophyTag && (
                                <span className="rm-cp-muted">• {offer.supplierPhilosophyTag}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="rm-cp-inspector-actions">
                          {canBuy && selectedOfferDiagnosis && (
                            <button
                              type="button"
                              className={`rm-cp-diag-toggle${showMobileDiagnosis ? ' is-open' : ''}`}
                              aria-expanded={showMobileDiagnosis}
                              onClick={() => setShowMobileDiagnosis((prev) => !prev)}
                            >
                              {showMobileDiagnosis ? 'Diagnosis ▴' : 'Diagnosis ▾'}
                            </button>
                          )}
                          <button
                            type="button"
                            className="rm-btn rm-btn-primary rm-cp-buy-btn"
                            disabled={subLocked || !canBuy || !canAfford}
                            onClick={() => handleBuySubsystem(offer)}
                          >
                            {ctaLabel}
                          </button>
                        </div>
                      </div>

                      <div className={`rm-cp-inspector-body${showMobileDiagnosis ? ' is-open' : ''}`}>
                        {canBuy && selectedOfferDiagnosis ? (
                          <DesignDiagnosisCard diagnosis={selectedOfferDiagnosis} compact />
                        ) : (
                          <p className="rm-cp-inspector-note">
                            Spek pemasok ini setara atau lebih rendah dari komponen Anda saat ini dan tidak mengubah konsep desain.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
