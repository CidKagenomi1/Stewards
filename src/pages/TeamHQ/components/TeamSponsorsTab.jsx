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
    <div className="rm-u-flex-col-lg">
      {/* Active Sponsors */}
      <div className="rm-card rm-work-panel">
        <div className="rm-section-head">
          <h2 className="rm-section-title">
            SLOT SPONSOR AKTIF ({teamSponsors.length}/{MAX_ACTIVE_TEAM_SPONSORS})
          </h2>
          <span className="rm-tag rm-tag-info rm-u-tnum">Rata-rata Mobil: {avgPerf}/100</span>
        </div>

        {teamSponsors.length === 0 ? (
          <p className="rm-thq-empty-copy">
            Belum ada sponsor tim aktif. Pilih hingga {MAX_ACTIVE_TEAM_SPONSORS} sponsor dari katalog di bawah untuk pemasukan rutin &amp; bonus target per GP.
          </p>
        ) : (
          <div className="rm-sp-grid">
            {teamSponsors.map((sp) => (
              <div key={sp.id} className="rm-sp-card">
                <div className="rm-sp-card-head">
                  <div>
                    <div className="rm-sp-name">{sp.name}</div>
                    <div className="rm-u-text-meta">
                      Tier {sp.tier} • {sp.industry}
                    </div>
                  </div>
                  <span className="rm-tag rm-tag-warning rm-u-tnum">
                    {sp.contractUnit === 'season'
                      ? `Sisa ${sp.seasonsRemaining ?? 1} Musim`
                      : `Sisa ${sp.racesRemaining} Seri`}
                  </span>
                </div>

                <div className="rm-sp-pay-row rm-u-tnum">
                  <span>Base: <strong className="rm-text-green">{formatCompactCurrency(sp.basePerRace)}</strong>/GP</span>
                  <span>Bonus: <strong className="rm-text-yellow">+{formatCompactCurrency(sp.targetBonus)}</strong></span>
                </div>

                <div className="rm-sp-target">
                  Target: <strong>{sp.targetLabel}</strong>
                </div>

                <div className="rm-u-flex-between rm-u-text-meta rm-u-tnum">
                  <span className={(sp.missedStreak || 0) >= 2 ? 'rm-text-red' : 'rm-u-text-secondary'}>
                    Gagal: <strong>{sp.missedStreak || 0}/3</strong>
                  </span>
                  <span className="rm-u-text-secondary">
                    Cair: <strong>{formatCurrency(sp.totalEarned || 0)}</strong>
                  </span>
                </div>

                <button
                  type="button"
                  className="rm-btn rm-btn-outline rm-u-btn-xs"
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
      <div className="rm-card rm-work-panel">
        <div className="rm-section-head">
          <h2 className="rm-section-title">KATALOG BURSA SPONSOR TIM ({TEAM_SPONSOR_CATALOG.length} BRAND)</h2>
          <div className="rm-u-flex-row-sm-wrap">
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
                className={`rm-btn ${tierFilter === f.key ? 'rm-btn-primary' : 'rm-btn-outline'} rm-u-btn-xs`}
                onClick={() => setTierFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rm-sp-grid">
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
              <div key={sp.id} className="rm-sp-card rm-sp-card--catalog">
                <div>
                  <div className="rm-sp-card-head rm-u-mb-6">
                    <strong className="rm-sp-catalog-name">{sp.name}</strong>
                    <span className={`rm-tag ${sp.tier >= 4 ? 'rm-tag-purple' : sp.tier === 3 ? 'rm-tag-warning' : 'rm-tag-info'}`}>
                      Tier {sp.tier}
                    </span>
                  </div>
                  <div className="rm-sp-industry">
                    {sp.industry} • {(sp.durationRaces || 0) >= 12 ? 2 : 1} Musim
                  </div>
                  <p className="rm-sp-desc">{sp.description}</p>
                  <div className="rm-sp-pay-row rm-u-tnum">
                    <span>Bayaran: <strong className="rm-text-green">{formatCompactCurrency(sp.basePerRace)}</strong>/GP</span>
                    <span>Bonus: <strong className="rm-text-yellow">+{formatCompactCurrency(sp.targetBonus)}</strong></span>
                  </div>
                  <div className="rm-sp-target">
                    Misi: <strong>{sp.targetLabel}</strong>
                  </div>
                </div>

                <div>
                  {statusReason && (
                    <div className="rm-sp-reason">
                      {statusReason}
                    </div>
                  )}
                  <button
                    type="button"
                    className={`rm-btn rm-btn-primary rm-u-w-full rm-u-btn-sm${disabled ? ' is-dim' : ''}`}
                    disabled={disabled}
                    onClick={() => handleSign(sp)}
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
