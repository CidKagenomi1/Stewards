import React, { useState } from 'react';
import { formatCompactCurrency, formatCurrency } from '../../../utils/formatters.js';
import {
  MAX_ACTIVE_TEAM_SPONSORS,
  TEAM_SPONSOR_CATALOG,
  getTeamAvgPerformance,
  isSponsorEligibleForTeam,
} from '../../../engine/teamPrincipalEngine.js';

export default function TeamSponsorsTab({
  activeTeam,
  activeSponsors,
  constructorStandings,
  signTeamSponsor,
  terminateTeamSponsor,
  onFeedback,
}) {
  const [tierFilter, setTierFilter] = useState('all'); // 'all' | 1 | 2 | 3 | 4

  const teamSponsors = (activeSponsors || []).filter((s) => s.teamId === activeTeam.id);
  const avgPerf = getTeamAvgPerformance(activeTeam);
  const slotsFull = teamSponsors.length >= MAX_ACTIVE_TEAM_SPONSORS;

  const filteredCatalog = TEAM_SPONSOR_CATALOG.filter((sp) =>
    tierFilter === 'all' ? true : sp.tier === tierFilter
  );

  const handleSign = (sp) => {
    const res = signTeamSponsor(sp.id);
    if (res.ok) {
      const seasons = (sp.durationRaces || 0) >= 12 ? 2 : 1;
      onFeedback({
        ok: true,
        text: `Kontrak sponsor ${sp.name} resmi ditandatangani (${seasons} musim).`,
      });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  const handleTerminate = (sp) => {
    const res = terminateTeamSponsor(sp.id);
    if (res.ok) {
      onFeedback({ ok: true, text: `Kontrak sponsor ${sp.name} diakhiri.` });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Active Sponsors */}
      <div className="rm-card-featured">
        <div className="rm-section-head">
          <h2 className="rm-section-title">
            SLOT SPONSOR AKTIF ({teamSponsors.length}/{MAX_ACTIVE_TEAM_SPONSORS})
          </h2>
          <span className="rm-tag rm-tag-info">Rata-rata Mobil: {avgPerf}/100</span>
        </div>

        {teamSponsors.length === 0 ? (
          <p style={{ fontSize: '13px', color: 'var(--clr-text-secondary)', margin: 0 }}>
            Belum ada sponsor tim aktif. Pilih hingga {MAX_ACTIVE_TEAM_SPONSORS} sponsor dari katalog di bawah untuk mendapatkan pemasukan rutin &amp; bonus target per GP.
          </p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '12px' }}>
            {teamSponsors.map((sp) => (
              <div
                key={sp.id}
                style={{
                  background: 'var(--clr-bg-elevated)',
                  border: '1px solid var(--clr-border-subtle)',
                  borderRadius: 'var(--rm-radius-sharp)',
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                      {sp.name}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
                      Tier {sp.tier} • {sp.industry}
                    </div>
                  </div>
                  <span className="rm-tag rm-tag-warning">
                    {sp.contractUnit === 'season'
                      ? `Sisa ${sp.seasonsRemaining ?? 1} Musim`
                      : `Sisa ${sp.racesRemaining} Seri`}
                  </span>
                </div>

                <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)' }}>
                  Base: <strong className="rm-text-green">{formatCompactCurrency(sp.basePerRace)}</strong>/GP • Bonus Target:{' '}
                  <strong className="rm-text-yellow">+{formatCompactCurrency(sp.targetBonus)}</strong>
                </div>

                <div style={{ fontSize: '12px', color: 'var(--clr-heading)' }}>
                  Target: <strong>{sp.targetLabel}</strong>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px' }}>
                  <span style={{ color: (sp.missedStreak || 0) >= 2 ? 'var(--clr-status-red)' : 'var(--clr-text-secondary)' }}>
                    Gagal Beruntun: <strong>{sp.missedStreak || 0}/3</strong>
                  </span>
                  <span style={{ color: 'var(--clr-text-secondary)' }}>
                    Total Cair: <strong>{formatCurrency(sp.totalEarned || 0)}</strong>
                  </span>
                </div>

                <button
                  type="button"
                  className="rm-btn rm-btn-outline"
                  style={{ padding: '6px 10px', fontSize: '11px' }}
                  onClick={() => handleTerminate(sp)}
                >
                  Putus Kontrak Sponsor
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Catalog Filter */}
      <div className="rm-card">
        <div className="rm-section-head">
          <h2 className="rm-section-title">KATALOG BURSA SPONSOR TIM ({TEAM_SPONSOR_CATALOG.length} BRAND)</h2>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {[
              { key: 'all', label: 'Semua Tier' },
              { key: 1, label: 'Tier 1' },
              { key: 2, label: 'Tier 2' },
              { key: 3, label: 'Tier 3' },
              { key: 4, label: 'Tier 4 Elite' },
            ].map((f) => (
              <button
                key={String(f.key)}
                type="button"
                className={`rm-btn ${tierFilter === f.key ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                style={{ padding: '4px 10px', fontSize: '11px' }}
                onClick={() => setTierFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: '12px' }}>
          {filteredCatalog.map((sp) => {
            const alreadySigned = teamSponsors.some((s) => s.id === sp.id);
            const eligible = isSponsorEligibleForTeam(sp, activeTeam, constructorStandings);
            const disabled = alreadySigned || slotsFull || !eligible;

            let statusReason = '';
            if (alreadySigned) statusReason = 'Sudah dikontrak.';
            else if (slotsFull) statusReason = `Slot sponsor penuh (${teamSponsors.length}/${MAX_ACTIVE_TEAM_SPONSORS}).`;
            else if (!eligible) {
              statusReason =
                sp.tier === 4
                  ? `Syarat: Avg Mobil ${sp.minAvgPerf}+ atau Top 3 Konstruktor.`
                  : `Syarat: Avg Mobil ${sp.minAvgPerf}+ (Saat ini ${avgPerf}).`;
            }

            return (
              <div
                key={sp.id}
                style={{
                  background: 'var(--clr-bg-elevated)',
                  border: '1px solid var(--clr-border-subtle)',
                  borderRadius: 'var(--rm-radius-sharp)',
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <strong style={{ fontSize: '14px', color: 'var(--clr-heading)' }}>{sp.name}</strong>
                    <span className={`rm-tag ${sp.tier >= 4 ? 'rm-tag-purple' : sp.tier === 3 ? 'rm-tag-warning' : 'rm-tag-info'}`}>
                      Tier {sp.tier}
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)', marginBottom: '6px' }}>
                    {sp.industry} • Kontrak {(sp.durationRaces || 0) >= 12 ? 2 : 1} Musim
                  </div>
                  <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', margin: '0 0 8px', lineHeight: 1.45 }}>
                    {sp.description}
                  </p>
                  <div style={{ fontSize: '12px', marginBottom: '4px' }}>
                    Bayaran: <strong className="rm-text-green">{formatCompactCurrency(sp.basePerRace)}</strong>/GP • Bonus:{' '}
                    <strong className="rm-text-yellow">+{formatCompactCurrency(sp.targetBonus)}</strong>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--clr-heading)' }}>
                    Misi: <strong>{sp.targetLabel}</strong>
                  </div>
                </div>

                <div>
                  {statusReason && (
                    <div style={{ fontSize: '10px', color: 'var(--clr-status-yellow)', marginBottom: '6px' }}>
                      {statusReason}
                    </div>
                  )}
                  <button
                    type="button"
                    className="rm-btn rm-btn-primary"
                    disabled={disabled}
                    onClick={() => handleSign(sp)}
                    style={{ width: '100%', padding: '7px 10px', fontSize: '12px', opacity: disabled ? 0.5 : 1 }}
                  >
                    {alreadySigned ? 'Kontrak Aktif' : 'Tanda Tangani Kontrak'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
