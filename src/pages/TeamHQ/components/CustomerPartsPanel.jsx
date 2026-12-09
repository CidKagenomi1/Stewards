import React, { useState } from 'react';
import TeamLogo from '../../../components/common/TeamLogo.jsx';
import { formatCompactCurrency } from '../../../utils/formatters.js';
import {
  RD_DEPARTMENTS,
  getCustomerPartsCatalog,
} from '../../../engine/teamPrincipalEngine.js';

export default function CustomerPartsPanel({
  activeTeam,
  teams,
  buyManufacturerPart,
  onFeedback,
}) {
  const [selectedDept, setSelectedDept] = useState('engine');

  const partSuppliers = activeTeam.partSuppliers || {};
  const catalog = getCustomerPartsCatalog(teams, selectedDept, activeTeam);
  const currentStat = Number(activeTeam.performance?.[selectedDept] ?? 0);

  const handleBuyPart = (offer) => {
    const res = buyManufacturerPart(offer.supplierId, offer.department);
    if (res.ok) {
      onFeedback({
        ok: true,
        text: `Berhasil membeli ${
          RD_DEPARTMENTS.find((d) => d.id === offer.department)?.shortLabel || offer.department
        } (Spek ${offer.customerSpecStat}/99) dari ${offer.supplierName} seharga ${formatCompactCurrency(
          offer.cost
        )}!`,
      });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  return (
    <div className="rm-card-featured" style={{ borderLeft: '4px solid var(--clr-status-yellow)' }}>
      <div className="rm-section-head">
        <div>
          <h2 className="rm-section-title">BURSA PEMASOK KOMPONEN PABRIKAN (CUSTOMER PARTS)</h2>
          <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', margin: '4px 0 0', lineHeight: 1.45 }}>
            <strong>Mode Tim Privateer (Kontrak 1 Musim):</strong> Mesin (<em>Power Unit</em>) <strong>wajib kontrak dari Pabrikan</strong> per musim, sedangkan Aero/Sayap, Sasis, dan Reliabilitas bebas kontrak Pabrikan atau riset Minor in-house.
          </p>
        </div>
        <span className="rm-tag rm-tag-warning">Kontrak 1 Musim</span>
      </div>

      {/* Active Suppliers Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: '8px', marginBottom: '12px' }}>
        {RD_DEPARTMENTS.map((dept) => {
          const sup = partSuppliers[dept.id];
          return (
            <div
              key={dept.id}
              style={{
                background: 'var(--clr-bg-elevated)',
                border: '1px solid var(--clr-border-subtle)',
                borderRadius: 'var(--rm-radius-sharp)',
                padding: '8px 10px',
                fontSize: '11px',
              }}
            >
              <div style={{ color: 'var(--clr-text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                {dept.shortLabel} ({activeTeam.performance?.[dept.id] ?? 0})
              </div>
              <div style={{ color: 'var(--clr-heading)', fontWeight: 600, marginTop: '2px' }}>
                {sup
                  ? `${sup.supplierName} (${sup.specStat})${sup.contractSeason ? ` • Musim ${sup.contractSeason}` : ''}`
                  : 'Bawaan / In-House Minor'}
              </div>
            </div>
          );
        })}
      </div>

      {/* Department Tabs */}
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
        {RD_DEPARTMENTS.map((dept) => (
          <button
            key={dept.id}
            type="button"
            className={`rm-btn ${selectedDept === dept.id ? 'rm-btn-primary' : 'rm-btn-outline'}`}
            style={{ padding: '5px 11px', fontSize: '12px' }}
            onClick={() => setSelectedDept(dept.id)}
          >
            {dept.shortLabel} {dept.id === 'engine' ? '(Wajib Pabrikan)' : ''}
          </button>
        ))}
      </div>

      {/* Manufacturer Offers */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 270px), 1fr))', gap: '10px' }}>
        {catalog.map((offer) => {
          const delta = offer.customerSpecStat - currentStat;
          const isUpgrade = delta > 0;
          const deptLocked = Boolean(partSuppliers[selectedDept]?.contractSeason);
          const canAfford = (activeTeam.budget ?? 0) >= offer.cost;
          const disabled = deptLocked || !isUpgrade || !canAfford;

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
                  size={26}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                    {offer.supplierName}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
                    Customer Spec: <strong>{offer.customerSpecStat}/99</strong>{' '}
                    {isUpgrade ? (
                      <span className="rm-text-green">(+{delta})</span>
                    ) : (
                      <span style={{ color: 'var(--clr-text-muted)' }}>(Sudah setara/kalah)</span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="rm-btn rm-btn-primary"
                disabled={disabled}
                onClick={() => handleBuyPart(offer)}
                style={{
                  padding: '6px 10px',
                  fontSize: '11px',
                  whiteSpace: 'nowrap',
                  opacity: disabled ? 0.5 : 1,
                }}
              >
                {deptLocked
                  ? 'Terkontrak Musim Ini'
                  : `Kontrak 1 Musim (${formatCompactCurrency(offer.cost)})`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
