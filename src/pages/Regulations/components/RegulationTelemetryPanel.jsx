import React from 'react';
import Icon from '../../../components/common/Icon.jsx';
import RegulationSpiderChart from './RegulationSpiderChart.jsx';

function barColor(value, invert = false) {
  if (invert) {
    if (value >= 65) return 'var(--clr-status-red)';
    if (value >= 35) return 'var(--clr-status-yellow)';
    return 'var(--clr-status-green)';
  }
  if (value >= 70) return 'var(--clr-status-green)';
  if (value >= 45) return 'var(--clr-status-yellow)';
  return 'var(--clr-status-red)';
}

function DeltaBadge({ current, base, suffix = '', decimals = 0, higherIsGood = true }) {
  if (base === undefined || base === null) return null;
  const rawDiff = current - base;
  const threshold = decimals > 0 ? 0.05 : 0.5;
  if (Math.abs(rawDiff) < threshold) return null;

  const formatted = decimals > 0 ? rawDiff.toFixed(decimals) : Math.round(rawDiff);
  const sign = rawDiff > 0 ? '+' : '';
  let tone = 'warn';
  if (higherIsGood === true) tone = rawDiff > 0 ? 'up' : 'down';
  else if (higherIsGood === false) tone = rawDiff < 0 ? 'up' : 'down';

  return (
    <span className={`rm-delta-pill ${tone}`}>
      {sign}
      {formatted}
      {suffix}
    </span>
  );
}

export default function RegulationTelemetryPanel({
  telemetry,
  baselineTelemetry,
  paddock,
  baselinePaddock,
  regulations,
  isDirty,
  changedCount = 0,
  onRatify,
  onResetDraft,
  ratifyBlockedReason = '',
}) {
  const isOpenSpending = (regulations.costCapModel || '').includes('Open Spending');
  const capSummary = isOpenSpending
    ? 'Tanpa Batas Cap'
    : `Cap $${regulations.budgetCapMillions}M`;

  return (
    <div className="rm-reg-sidebar">
      {/* Draft Ratification Card pinned at top of sticky sidebar when dirty */}
      {isDirty && (
        <div className="rm-sidebar-ratify">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontWeight: 800, fontSize: '13px', color: 'var(--clr-heading)', fontFamily: 'var(--font-heading)', letterSpacing: '0.03em' }}>
              DRAFT: {changedCount} PERUBAHAN
            </span>
            <span className="rm-tag rm-tag-warning">Belum Disahkan</span>
          </div>
          <div style={{ fontSize: '12px', color: ratifyBlockedReason ? 'var(--clr-status-red)' : 'var(--clr-text-secondary)', lineHeight: 1.45 }}>
            {ratifyBlockedReason
              ? ratifyBlockedReason
              : paddock.needsVeto
              ? 'Paddock menolak paket ini. Gunakan Executive Veto (-4 Reputasi) atau sesuaikan aturan.'
              : `Konsensus paddock ${paddock.overallConsensus}% — Siap disahkan ke buku aturan resmi.`}
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="rm-btn rm-btn-outline"
              style={{ fontSize: '12px', padding: '6px 10px', flex: '0 0 auto' }}
              onClick={onResetDraft}
            >
              Reset
            </button>
            {paddock.needsVeto ? (
              <button
                type="button"
                className="rm-btn rm-btn-danger"
                disabled={Boolean(ratifyBlockedReason)}
                style={{
                  fontSize: '12px',
                  padding: '6px 12px',
                  flex: '1 1 auto',
                  justifyContent: 'center',
                  opacity: ratifyBlockedReason ? 0.5 : 1,
                }}
                onClick={() => onRatify(true)}
              >
                <Icon name="alert-triangle" size={14} />
                <span>Executive Veto (-4 Rep)</span>
              </button>
            ) : (
              <button
                type="button"
                className="rm-btn rm-btn-primary"
                disabled={Boolean(ratifyBlockedReason)}
                style={{
                  fontSize: '12px',
                  padding: '6px 12px',
                  flex: '1 1 auto',
                  justifyContent: 'center',
                  opacity: ratifyBlockedReason ? 0.5 : 1,
                }}
                onClick={() => onRatify(false)}
              >
                <Icon name="check" size={14} />
                <span>Sahkan Regulasi</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Telemetry Card */}
      <div className="rm-card" style={{ padding: '14px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '10px',
            paddingBottom: '8px',
            borderBottom: '1px solid var(--clr-border-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Icon name="zap" size={15} className="rm-text-red" />
            <h2 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--clr-heading)', letterSpacing: '0.04em' }}>
              LIVE TELEMETRI MOBIL
            </h2>
          </div>
          <span className={`rm-tag ${isDirty ? 'rm-tag-warning' : 'rm-tag-success'}`}>
            {isDirty ? 'Preview Draft' : 'Aktif'}
          </span>
        </div>

        <div className="rm-spec-summary-strip">
          <span className="rm-text-yellow">{telemetry.displacementLabel}</span>
          <span>• {regulations.minCarWeightKg} kg</span>
          <span>• {capSummary}</span>
        </div>

        <div className="rm-telemetry-metrics">
          <div className="rm-tele-tile">
            <div className="rm-tele-label">
              <span>Top Speed</span>
              <DeltaBadge current={telemetry.topSpeedKmh} base={baselineTelemetry?.topSpeedKmh} suffix=" km/h" />
            </div>
            <div className="rm-tele-value rm-text-yellow">{telemetry.topSpeedKmh} km/h</div>
            <div className="rm-tele-sub">Monza Straight</div>
          </div>

          <div className="rm-tele-tile">
            <div className="rm-tele-label">
              <span>Est. Lap Monza</span>
              <DeltaBadge
                current={telemetry.estimatedMonzaLapSec}
                base={baselineTelemetry?.estimatedMonzaLapSec}
                suffix="s"
                decimals={1}
                higherIsGood={false}
              />
            </div>
            <div className="rm-tele-value rm-text-blue">{telemetry.estimatedMonzaLapFormatted}</div>
            <div className="rm-tele-sub">Cornering {telemetry.corneringG} G</div>
          </div>

          <div className="rm-tele-tile">
            <div className="rm-tele-label">
              <span>Akustik</span>
              <DeltaBadge
                current={telemetry.acousticDb}
                base={baselineTelemetry?.acousticDb}
                suffix=" dB"
                higherIsGood={null}
              />
            </div>
            <div
              className="rm-tele-value"
              style={{ color: telemetry.acousticDb >= 132 ? '#fbbf24' : 'var(--clr-heading)' }}
            >
              {telemetry.acousticDb} dB
            </div>
            <div className="rm-tele-sub">{telemetry.acousticLabel}</div>
          </div>

          <div className="rm-tele-tile">
            <div className="rm-tele-label">
              <span>Peluang Salip</span>
              <DeltaBadge current={telemetry.overtakeIndex} base={baselineTelemetry?.overtakeIndex} />
            </div>
            <div className="rm-tele-value rm-text-green">{telemetry.overtakeIndex}/99</div>
            <div className="rm-tele-sub">Indeks Duel &amp; Aero</div>
          </div>

          <div className="rm-tele-tile">
            <div className="rm-tele-label">
              <span>DNF Mekanis</span>
              <DeltaBadge
                current={telemetry.dnfRiskPct}
                base={baselineTelemetry?.dnfRiskPct}
                suffix="%"
                higherIsGood={false}
              />
            </div>
            <div
              className="rm-tele-value"
              style={{ color: telemetry.dnfRiskPct >= 15 ? 'var(--clr-status-red)' : 'var(--clr-heading)' }}
            >
              {telemetry.dnfRiskPct}%
            </div>
            <div className="rm-tele-sub">Risiko Gagal Mesin</div>
          </div>

          <div className="rm-tele-tile">
            <div className="rm-tele-label">
              <span>Risiko Insiden</span>
              <DeltaBadge
                current={telemetry.incidentRiskPct}
                base={baselineTelemetry?.incidentRiskPct}
                suffix="%"
                higherIsGood={false}
              />
            </div>
            <div
              className="rm-tele-value"
              style={{ color: telemetry.incidentRiskPct >= 44 ? 'var(--clr-status-red)' : 'var(--clr-heading)' }}
            >
              {telemetry.incidentRiskPct}%
            </div>
            <div className="rm-tele-sub">Insiden Lintasan</div>
          </div>
        </div>

        <RegulationSpiderChart
          telemetry={telemetry}
          baselineTelemetry={baselineTelemetry}
          paddock={paddock}
          baselinePaddock={baselinePaddock}
          isDirty={isDirty}
        />

        <div className="rm-meter-item">
          <div className="rm-meter-head">
            <span>Indeks Kontroversi</span>
            <span style={{ color: telemetry.controversyScore >= 50 ? 'var(--clr-status-yellow)' : 'var(--clr-text-primary)' }}>
              {telemetry.controversialFlags.length} Direktif ({telemetry.controversyScore}%)
            </span>
          </div>
          <div className="rm-meter-track">
            <div
              className="rm-meter-fill"
              style={{
                width: `${Math.max(4, telemetry.controversyScore)}%`,
                background: barColor(telemetry.controversyScore, true),
              }}
            />
          </div>
        </div>

        {telemetry.controversialFlags.length > 0 && (
          <div className="rm-flag-chips">
            {telemetry.controversialFlags.map((flag) => (
              <span key={flag.id} className="rm-flag-chip" title={flag.detail}>
                {flag.label}
              </span>
            ))}
          </div>
        )}

        {telemetry.safetyAlert && (
          <div className="rm-alert-box danger">
            <Icon name="alert-triangle" size={14} />
            <span>{telemetry.safetyAlert}</span>
          </div>
        )}
      </div>

      {/* Politik Paddock & Peta Grid Card */}
      <div className="rm-card" style={{ padding: '14px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '10px',
            paddingBottom: '8px',
            borderBottom: '1px solid var(--clr-border-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Icon name="shield" size={15} className="rm-text-yellow" />
            <h2 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--clr-heading)', letterSpacing: '0.04em' }}>
              POLITIK PADDOCK &amp; GRID
            </h2>
          </div>
          <span className={`rm-tag ${paddock.needsVeto ? 'rm-tag-danger' : 'rm-tag-info'}`}>
            {paddock.needsVeto ? 'Butuh Veto' : `Konsensus ${paddock.overallConsensus}%`}
          </span>
        </div>

        <div className="rm-meter-row">
          <div className="rm-meter-item">
            <div className="rm-meter-head">
              <span>Tim Pabrikan (Factory)</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <DeltaBadge current={paddock.factoryApproval} base={baselinePaddock?.factoryApproval} suffix="%" />
                <strong>{paddock.factoryApproval}%</strong>
              </span>
            </div>
            <div className="rm-meter-track">
              <div
                className="rm-meter-fill"
                style={{ width: `${paddock.factoryApproval}%`, background: barColor(paddock.factoryApproval) }}
              />
            </div>
          </div>

          <div className="rm-meter-item">
            <div className="rm-meter-head">
              <span>Tim Independen (Privateer)</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <DeltaBadge current={paddock.privateerApproval} base={baselinePaddock?.privateerApproval} suffix="%" />
                <strong>{paddock.privateerApproval}%</strong>
              </span>
            </div>
            <div className="rm-meter-track">
              <div
                className="rm-meter-fill"
                style={{ width: `${paddock.privateerApproval}%`, background: barColor(paddock.privateerApproval) }}
              />
            </div>
          </div>

          <div className="rm-meter-item">
            <div className="rm-meter-head">
              <span>Fans &amp; Hak Siar TV</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <DeltaBadge current={paddock.fansApproval} base={baselinePaddock?.fansApproval} suffix="%" />
                <strong>{paddock.fansApproval}%</strong>
              </span>
            </div>
            <div className="rm-meter-track">
              <div
                className="rm-meter-fill"
                style={{ width: `${paddock.fansApproval}%`, background: barColor(paddock.fansApproval) }}
              />
            </div>
          </div>
        </div>

        <div className={`rm-alert-box ${paddock.needsVeto ? 'danger' : ''}`}>
          <Icon name={paddock.needsVeto ? 'alert-triangle' : 'check'} size={14} />
          <span>{paddock.headlineSummary}</span>
        </div>

        <div className="rm-impact-split">
          <div className="rm-impact-col">
            <div className="rm-tele-label rm-text-green" style={{ marginBottom: '4px' }}>
              ▲ Paling Diuntungkan
            </div>
            {paddock.winners.map((t) => (
              <div key={t.teamId} className="rm-impact-row">
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--clr-heading)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: t.color, display: 'inline-block' }} />
                    {t.teamName}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>{t.reason}</div>
                </div>
                <span className="rm-eff-badge pos">{t.deltaLabel}</span>
              </div>
            ))}
          </div>

          <div className="rm-impact-col">
            <div className="rm-tele-label rm-text-red" style={{ marginBottom: '4px' }}>
              ▼ Paling Tertekan
            </div>
            {paddock.losers.map((t) => (
              <div key={t.teamId} className="rm-impact-row">
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--clr-heading)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: t.color, display: 'inline-block' }} />
                    {t.teamName}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>{t.reason}</div>
                </div>
                <span className="rm-eff-badge neg">{t.deltaLabel}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
