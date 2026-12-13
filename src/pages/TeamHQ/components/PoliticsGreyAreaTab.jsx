import React, { useState } from 'react';
import TeamLogo from '../../../components/common/TeamLogo.jsx';
import { formatCompactCurrency } from '../../../utils/formatters.js';
import {
  RIVAL_PROTEST_COST,
  REGULATION_LOBBY_COST,
  POLITICS_COOLDOWN_RACES,
  REGULATION_LOBBY_TOPICS,
} from '../../../engine/teamPrincipalEngine.js';
import {
  ensureTeamCarDesign,
  evaluateCarDesign,
  formatSubsystemMetric,
  formatSubsystemDelta,
  RD_DETUNE_COST_PER_COMPONENT,
  RD_DETUNE_MAX_COST,
} from '../../../engine/rdDesignEngine.js';

export default function PoliticsGreyAreaTab({
  activeTeam,
  teams,
  regulations,
  racesCompleted,
  teamPrincipalState,
  detuneCarDesignToLegal,
  onOpenRdTab,
  fileRivalProtest,
  lobbyRegulationChange,
  onFeedback,
}) {
  const [selectedRivalId, setSelectedRivalId] = useState('');

  const designEval = evaluateCarDesign(ensureTeamCarDesign(activeTeam), regulations);
  const violations = designEval.greyAreaViolations || [];
  const complianceRating = activeTeam.complianceRating ?? 85;
  const detectionPct = Math.round((designEval.estimatedDetectionProb || 0) * 100);
  const fullDetuneCost = Math.min(
    RD_DETUNE_MAX_COST,
    violations.length * RD_DETUNE_COST_PER_COMPONENT
  );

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

  const handleDetune = (subId = null, label = 'Semua komponen') => {
    const res = detuneCarDesignToLegal(subId);
    if (res.ok) {
      onFeedback({
        ok: true,
        text: `${label} berhasil diturunkan ke batas allowance legal FIA (-${formatCompactCurrency(
          res.cost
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
      {/* R&D Design Compliance Monitor */}
      <div className="rm-card-featured">
        <div className="rm-section-head">
          <h2 className="rm-section-title">MONITOR KEPATUHAN DESAIN R&amp;D (GREY AREA FIA)</h2>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <span
              className={`rm-tag ${
                complianceRating >= 75
                  ? 'rm-tag-success'
                  : complianceRating >= 55
                  ? 'rm-tag-warning'
                  : 'rm-tag-danger'
              }`}
            >
              Kepatuhan Teknis: {complianceRating}/100
            </span>
            <span className={`rm-tag ${violations.length > 0 ? 'rm-tag-danger' : 'rm-tag-success'}`}>
              Over-Allowance: {violations.length}
            </span>
            <span className={`rm-tag ${detectionPct > 0 ? 'rm-tag-warning' : 'rm-tag-info'}`}>
              Risiko Razia Pasca-GP: {detectionPct}%
            </span>
          </div>
        </div>

        <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginBottom: '12px', lineHeight: 1.5 }}>
          Zona <strong>Grey Area</strong> kini terintegrasi langsung ke sistem riset R&amp;D: mendorong desain sub-komponen melewati batas <strong>Allowance FIA</strong> memberikan dorongan performa ekstra, tetapi memicu risiko razia Scrutineering pasca-GP (denda &amp; <em>forced rollback</em> ke spek legal).
        </p>

        {violations.length === 0 ? (
          <div
            style={{
              background: 'var(--clr-bg-elevated)',
              border: '1px solid var(--clr-status-green)',
              borderRadius: 'var(--rm-radius-sharp)',
              padding: '14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--clr-status-green)', marginBottom: '4px' }}>
                100% Spek Legal FIA — Tidak Ada Komponen Over-Allowance
              </div>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)' }}>
                Seluruh sub-komponen Aero, Sasis, Mesin, dan Pendinginan berada dalam batas toleransi regulasi saat ini.
              </div>
            </div>
            {onOpenRdTab && (
              <button
                type="button"
                className="rm-btn rm-btn-outline"
                onClick={onOpenRdTab}
                style={{ padding: '7px 12px', fontSize: '12px', whiteSpace: 'nowrap' }}
              >
                Buka Pengembangan R&amp;D
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 290px), 1fr))', gap: '10px' }}>
              {violations.map((v) => {
                const canAffordOne = (activeTeam.budget ?? 0) >= RD_DETUNE_COST_PER_COMPONENT;
                return (
                  <div
                    key={v.subId}
                    style={{
                      background: 'var(--clr-bg-elevated)',
                      border: '1px solid var(--clr-status-red)',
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
                        <strong style={{ fontSize: '13px', color: 'var(--clr-heading)' }}>{v.label}</strong>
                        <span className="rm-tag rm-tag-danger">
                          {formatSubsystemDelta(v.subId, v.allowance, v.currentLevel)} Over-Allowance
                        </span>
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginBottom: '4px' }}>
                        Spek Saat Ini:{' '}
                        <strong style={{ color: 'var(--clr-heading)' }}>
                          {formatSubsystemMetric(v.subId, v.currentLevel)}
                        </strong>{' '}
                        • Batas Legal FIA:{' '}
                        <strong>{formatSubsystemMetric(v.subId, v.allowance)}</strong>
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-status-yellow)' }}>
                        Celah: {v.loopholeLabel} (-{v.compliancePenalty} Kepatuhan Teknis)
                      </div>
                    </div>

                    <button
                      type="button"
                      className="rm-btn rm-btn-outline"
                      disabled={!canAffordOne}
                      onClick={() => handleDetune(v.subId, v.label)}
                      style={{ width: '100%', padding: '7px 10px', fontSize: '12px', opacity: canAffordOne ? 1 : 0.5 }}
                    >
                      Detune ke Legal ({formatCompactCurrency(RD_DETUNE_COST_PER_COMPONENT)})
                    </button>
                  </div>
                );
              })}
            </div>

            {violations.length > 1 && (
              <button
                type="button"
                className="rm-btn rm-btn-primary"
                disabled={(activeTeam.budget ?? 0) < fullDetuneCost}
                onClick={() => handleDetune(null, 'Seluruh komponen')}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  fontSize: '12px',
                  opacity: (activeTeam.budget ?? 0) >= fullDetuneCost ? 1 : 0.5,
                }}
              >
                Detune Semua ke Spek Legal FIA ({formatCompactCurrency(fullDetuneCost)})
              </button>
            )}
          </div>
        )}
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
