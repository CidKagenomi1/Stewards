import React, { useState } from 'react';
import TeamLogo from '../../../components/common/TeamLogo.jsx';
import { formatCompactCurrency } from '../../../utils/formatters.js';
import {
  RD_DEPARTMENTS,
  getCustomerSubsystemCatalog,
} from '../../../engine/teamPrincipalEngine.js';
import {
  RD_SUBSYSTEMS,
  AIRFLOW_MODES,
  SIDEPOD_DESIGNS,
  ensureTeamCarDesign,
  getSubsystemLevelValue,
  isTurboAllowedByRegulations,
  formatSubsystemMetric,
  formatSubsystemDelta,
} from '../../../engine/rdDesignEngine.js';

const DEPT_ORDER = ['engine', 'aero', 'chassis', 'reliability'];

export default function CustomerPartsPanel({
  activeTeam,
  teams,
  regulations,
  buyManufacturerSubsystem,
  onFeedback,
}) {
  const [selectedDept, setSelectedDept] = useState('engine');
  const [selectedSubByDept, setSelectedSubByDept] = useState({
    engine: 'intakeSize',
    aero: 'frontWingAngle',
    chassis: 'chassisAirflow',
    reliability: 'coolingDurability',
  });

  const deptSubsystems = RD_SUBSYSTEMS.filter((s) => s.department === selectedDept);
  const activeSubId = selectedSubByDept[selectedDept] || deptSubsystems[0]?.id || 'intakeSize';
  const activeSub = RD_SUBSYSTEMS.find((s) => s.id === activeSubId) || deptSubsystems[0];

  const currentDesign = ensureTeamCarDesign(activeTeam);
  const currentSubLevel = getSubsystemLevelValue(currentDesign, activeSubId);
  const currentSubMetric = formatSubsystemMetric(activeSubId, currentSubLevel);
  const turboAllowed = isTurboAllowedByRegulations(regulations);
  const isTurboDisabled = activeSubId === 'turboSize' && !turboAllowed;

  const partSuppliers = activeTeam.partSuppliers || {};
  const catalog = isTurboDisabled
    ? []
    : getCustomerSubsystemCatalog(teams, activeSubId, activeTeam, regulations);

  const activeContracts = Object.entries(partSuppliers).filter(
    ([, sup]) => Boolean(sup && sup.contractSeason)
  );

  const handleSelectDept = (deptId) => {
    setSelectedDept(deptId);
  };

  const handleSelectSub = (subId) => {
    setSelectedSubByDept((prev) => ({ ...prev, [selectedDept]: subId }));
  };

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
              const deptMeta = RD_DEPARTMENTS.find((d) => d.id === key);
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
          {DEPT_ORDER.map((deptId) => {
            const dept = RD_DEPARTMENTS.find((d) => d.id === deptId);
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
          2. Pilih Sub-Komponen ({RD_DEPARTMENTS.find((d) => d.id === selectedDept)?.label})
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '8px', marginBottom: '16px' }}>
          {deptSubsystems.map((sub) => {
            const subLevel = getSubsystemLevelValue(currentDesign, sub.id);
            const subMetric = formatSubsystemMetric(sub.id, subLevel);
            const isSelected = activeSubId === sub.id;
            const contracted = Boolean(partSuppliers[sub.id]?.contractSeason);
            const lockedByReg = sub.id === 'turboSize' && !turboAllowed;

            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => handleSelectSub(sub.id)}
                style={{
                  textAlign: 'left',
                  background: isSelected ? 'var(--clr-bg-elevated)' : 'var(--clr-bg-primary)',
                  border: `2px solid ${isSelected ? 'var(--clr-status-blue)' : 'var(--clr-border-subtle)'}`,
                  borderRadius: 'var(--rm-radius-sharp)',
                  padding: '10px 12px',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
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
          </span>
        </div>

        {isTurboDisabled ? (
          <div
            style={{
              background: 'var(--clr-bg-elevated)',
              border: '1px solid var(--clr-status-blue)',
              borderRadius: 'var(--rm-radius-sharp)',
              padding: '12px',
              fontSize: '12px',
              color: 'var(--clr-text-secondary)',
            }}
          >
            Komponen <strong>Turbo Size</strong> tidak tersedia di Supply Market karena regulasi mesin saat ini menggunakan{' '}
            <strong>{regulations?.engineAspiration || 'Naturally Aspirated'}</strong>.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 285px), 1fr))', gap: '10px' }}>
            {catalog.map((offer) => {
              const delta = offer.customerSpecLevel - currentSubLevel;
              const isUpgrade = delta > 0;
              const subLocked = Boolean(
                partSuppliers[activeSubId]?.contractSeason ||
                  partSuppliers[offer.department]?.contractSeason
              );
              const canAfford = (activeTeam.budget ?? 0) >= offer.cost;
              const disabled = subLocked || !isUpgrade || !canAfford;

              const philoNote =
                offer.subId === 'chassisAirflow' && offer.philosophyOverride?.airflowMode
                  ? AIRFLOW_MODES[offer.philosophyOverride.airflowMode]?.id === 'outwash'
                    ? 'Outwash'
                    : 'Inwash'
                  : offer.subId === 'sidepod' && offer.philosophyOverride?.sidepodDesign
                  ? SIDEPOD_DESIGNS[offer.philosophyOverride.sidepodDesign]?.label?.split(' (')[0]
                  : '';

              return (
                <div
                  key={offer.supplierId}
                  style={{
                    background: 'var(--clr-bg-elevated)',
                    border: '1px solid var(--clr-border-subtle)',
                    borderRadius: 'var(--rm-radius-sharp)',
                    padding: '10px 12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: '1 1 160px' }}>
                    <TeamLogo
                      teamId={offer.supplierId}
                      teamName={offer.supplierName}
                      color={offer.supplierColor}
                      size={28}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                        {offer.supplierName}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
                        Spek: <strong>{offer.customerSpecMetric}</strong>{' '}
                        {isUpgrade ? (
                          <span className="rm-text-green">
                            ({formatSubsystemDelta(offer.subId, currentSubLevel, offer.customerSpecLevel)})
                          </span>
                        ) : (
                          <span style={{ color: 'var(--clr-text-muted)' }}>(Setara/kalah)</span>
                        )}
                      </div>
                      {philoNote && (
                        <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)' }}>
                          Filosofi: {philoNote}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="rm-btn rm-btn-primary"
                    disabled={disabled}
                    onClick={() => handleBuySubsystem(offer)}
                    style={{
                      padding: '6px 10px',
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
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
