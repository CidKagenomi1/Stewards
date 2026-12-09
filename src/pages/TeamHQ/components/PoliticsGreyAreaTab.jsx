import React, { useState } from 'react';
import TeamLogo from '../../../components/common/TeamLogo.jsx';
import { formatCompactCurrency } from '../../../utils/formatters.js';
import {
  GREY_AREA_CATALOG,
  GREY_AREA_DECOMMISSION_COST,
  RIVAL_PROTEST_COST,
  REGULATION_LOBBY_COST,
  POLITICS_COOLDOWN_RACES,
  REGULATION_LOBBY_TOPICS,
} from '../../../engine/teamPrincipalEngine.js';

export default function PoliticsGreyAreaTab({
  activeTeam,
  teams,
  regulations,
  racesCompleted,
  teamPrincipalState,
  installGreyArea,
  decommissionGreyArea,
  fileRivalProtest,
  lobbyRegulationChange,
  onFeedback,
}) {
  const [selectedRivalId, setSelectedRivalId] = useState('');

  const activeGreyIds = activeTeam.activeGreyAreas || [];
  const complianceRating = activeTeam.complianceRating ?? 85;
  const rivalTeams = (teams || []).filter((t) => t.id !== activeTeam.id && t.licenseActive);
  const chosenRivalId = selectedRivalId || rivalTeams[0]?.id || '';

  const protestCooldown = Math.max(
    0,
    POLITICS_COOLDOWN_RACES - ((racesCompleted || 0) - (teamPrincipalState.lastProtestRace ?? -10))
  );
  const lobbyCooldown = Math.max(
    0,
    POLITICS_COOLDOWN_RACES - ((racesCompleted || 0) - (teamPrincipalState.lastLobbyRace ?? -10))
  );

  const handleInstallGrey = (item) => {
    const res = installGreyArea(item.id);
    if (res.ok) {
      onFeedback({
        ok: true,
        text: `${item.name} terpasang permanen di mobil! Waspadai razia Scrutineering pasca-GP.`,
      });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  const handleDecommissionGrey = (item) => {
    const res = decommissionGreyArea(item.id);
    if (res.ok) {
      onFeedback({
        ok: true,
        text: `${item.name} berhasil dibongkar kembali ke spesifikasi legal (-${formatCompactCurrency(
          GREY_AREA_DECOMMISSION_COST
        )}).`,
      });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  const handleProtestRival = () => {
    if (!chosenRivalId) return;
    const res = fileRivalProtest(chosenRivalId);
    if (res.ok) {
      onFeedback({
        ok: res.hit,
        text: res.hit
          ? 'Protes membuahkan hasil! Tim rival dipanggil ke Sidang Scrutineering FIA.'
          : 'Protes ditolak FIA — mobil rival dinyatakan memenuhi regulasi.',
      });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  const handleLobbyReg = (topicId) => {
    const res = lobbyRegulationChange(topicId);
    if (res.ok) {
      onFeedback({ ok: res.approved, text: res.detail });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Grey Area Lab */}
      <div className="rm-card-featured">
        <div className="rm-section-head">
          <h2 className="rm-section-title">GREY AREA LAB (CELAH REGULASI TEKNIS)</h2>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <span className={`rm-tag ${complianceRating >= 75 ? 'rm-tag-success' : complianceRating >= 55 ? 'rm-tag-warning' : 'rm-tag-danger'}`}>
              Kepatuhan Teknis: {complianceRating}/100
            </span>
            <span className="rm-tag rm-tag-purple">Terpasang: {activeGreyIds.length}</span>
          </div>
        </div>
        <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginBottom: '12px', lineHeight: 1.5 }}>
          Inovasi abu-abu memberikan lonjakan performa instan, tetapi tetap <strong>aktif permanen</strong> di mobil hingga terciduk razia Scrutineering FIA (denda &amp; pencabutan paksa) atau Anda bongkar secara manual ke spek legal ({formatCompactCurrency(GREY_AREA_DECOMMISSION_COST)}).
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '12px' }}>
          {GREY_AREA_CATALOG.map((item) => {
            const isInstalled = activeGreyIds.includes(item.id);
            const canAffordInstall = (activeTeam.budget ?? 0) >= item.cost;
            const canAffordDecommission = (activeTeam.budget ?? 0) >= GREY_AREA_DECOMMISSION_COST;
            const boostSummary = Object.entries(item.statBoosts)
              .map(([k, v]) => `+${v} ${k.toUpperCase()}`)
              .join(', ');

            return (
              <div
                key={item.id}
                style={{
                  background: 'var(--clr-bg-elevated)',
                  border: `1px solid ${isInstalled ? 'var(--clr-status-red)' : 'var(--clr-border-subtle)'}`,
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
                    <strong style={{ fontSize: '13px', color: 'var(--clr-heading)' }}>{item.name}</strong>
                    <span className={`rm-tag ${isInstalled ? 'rm-tag-danger' : 'rm-tag-info'}`}>
                      {isInstalled ? 'AKTIF DI MOBIL' : boostSummary}
                    </span>
                  </div>
                  <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', margin: '0 0 6px', lineHeight: 1.45 }}>
                    {item.description}
                  </p>
                  <div style={{ fontSize: '11px', color: 'var(--clr-status-yellow)' }}>
                    Risiko: -{item.compliancePenalty} Kepatuhan Teknis ({boostSummary})
                  </div>
                </div>

                {isInstalled ? (
                  <button
                    type="button"
                    className="rm-btn rm-btn-outline"
                    disabled={!canAffordDecommission}
                    onClick={() => handleDecommissionGrey(item)}
                    style={{ width: '100%', padding: '7px 10px', fontSize: '12px', opacity: canAffordDecommission ? 1 : 0.5 }}
                  >
                    Bongkar ke Spek Legal ({formatCompactCurrency(GREY_AREA_DECOMMISSION_COST)})
                  </button>
                ) : (
                  <button
                    type="button"
                    className="rm-btn rm-btn-danger"
                    disabled={!canAffordInstall}
                    onClick={() => handleInstallGrey(item)}
                    style={{ width: '100%', padding: '7px 10px', fontSize: '12px', opacity: canAffordInstall ? 1 : 0.5 }}
                  >
                    Pasang Permanen ({formatCompactCurrency(item.cost)})
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Two-Column Politics: Rival Protest vs Regulation Lobby */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '16px' }}>
        {/* Rival Protest */}
        <div className="rm-card">
          <div className="rm-section-head">
            <h3 className="rm-section-title">PROTES RESMI TIM RIVAL</h3>
            <span className={`rm-tag ${protestCooldown > 0 ? 'rm-tag-warning' : 'rm-tag-info'}`}>
              {protestCooldown > 0 ? `Cooldown ${protestCooldown} Seri` : `Biaya ${formatCompactCurrency(RIVAL_PROTEST_COST)}`}
            </span>
          </div>
          <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginBottom: '12px', lineHeight: 1.5 }}>
            Laporkan tim kompetitor ke Scrutineering FIA jika mencurigai pemakaian komponen ilegal. Kasus terbukti akan masuk ke halaman Sidang Scrutineering.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <select
              className="rm-input"
              aria-label="Pilih tim rival untuk diprotes"
              value={chosenRivalId}
              onChange={(e) => setSelectedRivalId(e.target.value)}
            >
              {rivalTeams.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.name} ({rt.tier})
                </option>
              ))}
            </select>

            {chosenRivalId && (() => {
              const target = rivalTeams.find((t) => t.id === chosenRivalId);
              if (!target) return null;
              return (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--clr-bg-elevated)', padding: '8px 10px', borderRadius: 'var(--rm-radius-sharp)' }}>
                  <TeamLogo teamId={target.id} teamName={target.name} color={target.color} size={24} />
                  <span style={{ fontSize: '12px', color: 'var(--clr-text-secondary)' }}>
                    Target Protes: <strong style={{ color: 'var(--clr-heading)' }}>{target.name}</strong>
                  </span>
                </div>
              );
            })()}

            <button
              type="button"
              className="rm-btn rm-btn-primary"
              disabled={!chosenRivalId || protestCooldown > 0 || (activeTeam.budget ?? 0) < RIVAL_PROTEST_COST}
              onClick={handleProtestRival}
              style={{
                width: '100%',
                opacity: !chosenRivalId || protestCooldown > 0 || (activeTeam.budget ?? 0) < RIVAL_PROTEST_COST ? 0.5 : 1,
              }}
            >
              Ajukan Protes Teknis ({formatCompactCurrency(RIVAL_PROTEST_COST)})
            </button>
          </div>
        </div>

        {/* Regulation Protest / Lobbying */}
        <div className="rm-card">
          <div className="rm-section-head">
            <h3 className="rm-section-title">PROTES &amp; LOBI REGULASI FIA</h3>
            <span className={`rm-tag ${lobbyCooldown > 0 ? 'rm-tag-warning' : 'rm-tag-info'}`}>
              {lobbyCooldown > 0 ? `Cooldown ${lobbyCooldown} Seri` : `Biaya ${formatCompactCurrency(REGULATION_LOBBY_COST)}`}
            </span>
          </div>
          <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginBottom: '12px', lineHeight: 1.5 }}>
            Ajukan petisi ke Komite Teknis FIA untuk mengubah regulasi yang membatasi tim Anda (Cost Cap: ${regulations.budgetCapMillions ?? 135}M • Flexi-Wing: {regulations.flexiWingToleranceMm ?? 8}mm).
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {REGULATION_LOBBY_TOPICS.map((topic) => {
              const alreadySatisfied =
                (topic.id === 'lobby_radio_ban' && !regulations.radioCoachingBan) ||
                (topic.id === 'lobby_bop' &&
                  regulations.balanceOfPerformance === 'Tanpa BoP (Kebebasan Murni)');
              const disabled =
                alreadySatisfied ||
                lobbyCooldown > 0 ||
                (activeTeam.budget ?? 0) < REGULATION_LOBBY_COST;

              return (
                <div
                  key={topic.id}
                  style={{
                    background: 'var(--clr-bg-elevated)',
                    border: '1px solid var(--clr-border-subtle)',
                    borderRadius: 'var(--rm-radius-sharp)',
                    padding: '9px 11px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '10px',
                  }}
                >
                  <div style={{ flex: '1 1 180px', minWidth: 0 }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                      {topic.label}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
                      {alreadySatisfied ? 'Regulasi ini sudah longgar/tidak aktif.' : topic.desc}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="rm-btn rm-btn-outline"
                    disabled={disabled}
                    onClick={() => handleLobbyReg(topic.id)}
                    style={{ padding: '6px 10px', fontSize: '11px', whiteSpace: 'nowrap', opacity: disabled ? 0.5 : 1 }}
                  >
                    Lobi ({formatCompactCurrency(REGULATION_LOBBY_COST)})
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
