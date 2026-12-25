import React, { useState } from 'react';
import Icon from '../../../components/common/Icon.jsx';
import TeamLogo from '../../../components/common/TeamLogo.jsx';
import PressConferenceCard from './PressConferenceCard.jsx';
import { formatCompactCurrency } from '../../../utils/formatters.js';
import {
  RIVAL_PROTEST_COST,
  REGULATION_LOBBY_COST,
  POLITICS_COOLDOWN_RACES,
} from '../../../engine/teamPrincipalEngine.js';
import {
  ensureTeamCarDesign,
  evaluateCarDesign,
  formatSubsystemMetric,
  formatSubsystemDelta,
  RD_DETUNE_COST_PER_COMPONENT,
  RD_DETUNE_MAX_COST,
} from '../../../engine/rdDesignEngine.js';
import { getTeamPrincipalTeamState } from '../../../domain/teamPrincipalState.js';
import {
  TELEMETRY_SCOUT_COST,
  PROTEST_FOCUS_AREAS,
  INITIAL_POLITICAL_CAPITAL,
  COUNTER_PROTEST_HOSTILITY_THRESHOLD,
  LOBBY_BOOST_PC_COST,
  LOBBY_BOOST_EXTRA_FUNDS,
  LOBBY_REGULATION_CATEGORIES,
  LOBBY_REGULATION_FIELDS,
  formatLobbyOptionValue,
  getRivalPaddockIntel,
  forecastRegulationGridVote,
} from '../../../engine/politicsEngine.js';
import {
  GREY_AREA_HARDWARE_CATALOG,
  GREY_AREA_DETECTION_LAYERS,
  RIVAL_PROTEST_P1_THRESHOLD,
  TRIBUNAL_EVIDENCE_THRESHOLD,
  computeTeamDossierSummary,
  evaluateGreyAreaSynergies,
  isGreyAreaPartEngaged,
} from '../../../engine/greyAreaEngine.js';

const GA_DEPT_FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'system', label: 'Sistem ECU' },
  { id: 'engine', label: 'Mesin' },
  { id: 'chassis', label: 'Sasis' },
  { id: 'reliability', label: 'Reliabilitas' },
];

const GA_LAYER_BADGE_CLASS = {
  stealth_protest: 'rm-tag-purple',
  conditional_signature: 'rm-tag-warning',
  physical_parc_ferme: 'rm-tag-danger',
};

export default function PoliticsGreyAreaTab({
  activeTeam,
  teams,
  regulations,
  racesCompleted,
  teamPrincipalState,
  pressPending = false,
  lastRaceSummary = null,
  onSubmitPress = null,
  boardProps = null,
  integrityProps = null,
  detuneCarDesignToLegal,
  installGreyArea,
  decommissionGreyArea,
  toggleGreyAreaForWeekend,
  lastTribunalResults = [],
  onOpenRdTab,
  scoutRivalTelemetry,
  fileRivalProtest,
  lobbyRegulationChange,
  onFeedback,
}) {
  const [selectedRivalId, setSelectedRivalId] = useState('');
  const [selectedFocusArea, setSelectedFocusArea] = useState('aero');
  const [lobbyBoostMode, setLobbyBoostMode] = useState('none');
  const [lobbyCategory, setLobbyCategory] = useState('all');
  const [selectedFieldKey, setSelectedFieldKey] = useState('budgetCapMillions');
  const [selectedTargetIndex, setSelectedTargetIndex] = useState(null);
  const [gaDeptFilter, setGaDeptFilter] = useState('all');

  const designEval = evaluateCarDesign(ensureTeamCarDesign(activeTeam), regulations);
  const violations = designEval.greyAreaViolations || [];
  const complianceRating = activeTeam.complianceRating ?? 85;
  const detectionPct = Math.round((designEval.estimatedDetectionProb || 0) * 100);
  const installedGaIds = Array.isArray(activeTeam.installedGreyAreaParts)
    ? activeTeam.installedGreyAreaParts
    : [];
  const bannedGaIds = Array.isArray(activeTeam.bannedGreyAreaParts)
    ? activeTeam.bannedGreyAreaParts
    : [];
  const dossierSummary = computeTeamDossierSummary(activeTeam, regulations);
  const gaSynergy = evaluateGreyAreaSynergies(activeTeam, designEval);
  const p1Streak = activeTeam.consecutiveP1Wins || 0;
  const filteredGaCatalog =
    gaDeptFilter === 'all'
      ? GREY_AREA_HARDWARE_CATALOG
      : GREY_AREA_HARDWARE_CATALOG.filter((p) => p.department === gaDeptFilter);
  const teamTribunal = (lastTribunalResults || []).find((v) => v.teamId === activeTeam.id) || null;
  const fullDetuneCost = Math.min(
    RD_DETUNE_MAX_COST,
    violations.length * RD_DETUNE_COST_PER_COMPONENT
  );

  const rivalTeams = (teams || []).filter(
    (t) => t.id !== activeTeam.id && t.licenseActive && !t.isOwnedByPlayer
  );
  const chosenRivalId = selectedRivalId || rivalTeams[0]?.id || '';
  const chosenRival = rivalTeams.find((t) => t.id === chosenRivalId) || null;

  const politicalCapital = teamPrincipalState.politicalCapital ?? INITIAL_POLITICAL_CAPITAL;
  const currentWeek = (racesCompleted || 0) + 1;
  const scoutEntry = chosenRivalId ? teamPrincipalState.scoutedRivals?.[chosenRivalId] : null;
  const isScoutedFresh = Boolean(scoutEntry && currentWeek - (scoutEntry.round || 0) <= 2);
  const chosenHostility = chosenRivalId
    ? teamPrincipalState.rivalHostility?.[chosenRivalId] || 0
    : 0;
  const rivalIntel = chosenRival
    ? getRivalPaddockIntel(chosenRival, { scouted: isScoutedFresh, hostility: chosenHostility })
    : null;

  const teamScope = getTeamPrincipalTeamState(teamPrincipalState, activeTeam.id);
  const protestCooldown = Math.max(
    0,
    POLITICS_COOLDOWN_RACES - ((racesCompleted || 0) - (teamScope.lastProtestRace ?? -10))
  );
  const lobbyCooldown = Math.max(
    0,
    POLITICS_COOLDOWN_RACES - ((racesCompleted || 0) - (teamScope.lastLobbyRace ?? -10))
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

  const handleScoutTelemetry = () => {
    if (!chosenRivalId || !scoutRivalTelemetry) return;
    const res = scoutRivalTelemetry(chosenRivalId);
    if (res.ok) {
      onFeedback({
        ok: true,
        text: `Analisis telemetri ${chosenRival?.name || 'rival'} selesai (${res.intel.confidenceLabel}).`,
      });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  const handleProtestRival = () => {
    if (!chosenRivalId) return;
    const res = fileRivalProtest(chosenRivalId, selectedFocusArea);
    if (res.ok) {
      onFeedback({
        ok: true,
        text: `Dossier protes terhadap ${chosenRival?.name || 'rival'} diajukan ke FIA AI untuk disidang (Hostilitas: ${res.hostility}/100).`,
      });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  const filteredLobbyFields =
    lobbyCategory === 'all'
      ? LOBBY_REGULATION_FIELDS
      : LOBBY_REGULATION_FIELDS.filter((f) => f.category === lobbyCategory);
  const activeField =
    filteredLobbyFields.find((f) => f.fieldKey === selectedFieldKey) ||
    filteredLobbyFields[0] ||
    LOBBY_REGULATION_FIELDS[0];
  const currentFieldVal = regulations?.[activeField.fieldKey];
  const defaultOptionIdx = Math.max(
    0,
    activeField.options.findIndex((o) => o.value !== currentFieldVal)
  );
  const resolvedOptionIdx =
    selectedTargetIndex !== null &&
    selectedTargetIndex >= 0 &&
    selectedTargetIndex < activeField.options.length
      ? selectedTargetIndex
      : defaultOptionIdx;
  const activeTargetOption =
    activeField.options[resolvedOptionIdx] || activeField.options[0];

  const handleLobbyReg = () => {
    const res = lobbyRegulationChange(
      { fieldKey: activeField.fieldKey, targetValue: activeTargetOption.value },
      { boostMode: lobbyBoostMode }
    );
    if (res.ok) {
      onFeedback({ ok: res.approved, text: res.detail });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  const pendingRegulationChanges = teamPrincipalState.pendingRegulationChanges || [];
  const totalLobbyCost =
    REGULATION_LOBBY_COST +
    (lobbyBoostMode === 'extra_funds' ? LOBBY_BOOST_EXTRA_FUNDS : 0);

  return (
    <div className="rm-u-flex-col-lg">
      {/* 1. Konferensi Pers (Fallback saat dilewati / Skip Week) */}
      {pressPending && lastRaceSummary && typeof onSubmitPress === 'function' && (
        <PressConferenceCard
          lastRaceSummary={lastRaceSummary}
          onSelectChoice={onSubmitPress}
          variant="workspace"
        />
      )}

      {/* 2. Kepercayaan Dewan Tim (Penjelasan & Target) */}
      {boardProps && (() => {
        const tierRules =
          activeTeam.tier === 'Factory'
            ? [
                { label: 'Finis terbaik P1–P3', delta: '+6%', pos: true },
                { label: 'Finis terbaik P4–P6', delta: '+1%', pos: true },
                { label: 'Di luar P6', delta: '-6%', pos: false },
              ]
            : activeTeam.tier === 'Midfield'
            ? [
                { label: 'Finis terbaik P1–P6', delta: '+6%', pos: true },
                { label: 'Finis terbaik P7–P10', delta: '+3%', pos: true },
                { label: 'Di luar P10', delta: '-3%', pos: false },
              ]
            : [
                { label: 'Finis terbaik P1–P10', delta: '+7%', pos: true },
                { label: 'Finis terbaik P11–P14', delta: '+2%', pos: true },
                { label: 'Di luar P14', delta: '-1%', pos: false },
              ];

        const statusTiers = [
          { key: 'full_backing', range: '70–100%', label: 'Dukungan Penuh' },
          { key: 'monitored', range: '40–69%', label: 'Dalam Pantauan' },
          { key: 'hot_seat', range: '20–39%', label: 'Kursi Panas (Ultimatum)' },
          { key: 'crisis', range: '0–19%', label: 'Krisis Dewan Direksi' },
        ];

        const hasDelta = typeof boardProps.lastBoardDelta === 'number';
        const deltaText = hasDelta
          ? boardProps.lastBoardDelta > 0
            ? `+${boardProps.lastBoardDelta}% GP terakhir`
            : `${boardProps.lastBoardDelta}% GP terakhir`
          : null;

        return (
          <section className="rm-card rm-work-panel" aria-label="Kepercayaan dewan tim">
            <div className="rm-ov-panel-head">
              <div className="rm-u-flex-row-sm-wrap">
                <h2 className="rm-section-title">KEPERCAYAAN DEWAN TIM</h2>
                <span className={`rm-tag ${boardProps.boardTagClass}`}>
                  {boardProps.boardTier.label}
                </span>
                {hasDelta && (
                  <span
                    className={`rm-tag rm-u-tnum ${
                      boardProps.lastBoardDelta > 0
                        ? 'rm-tag-success'
                        : boardProps.lastBoardDelta < 0
                        ? 'rm-tag-danger'
                        : 'rm-tag-info'
                    }`}
                  >
                    {deltaText}
                  </span>
                )}
              </div>
              <strong
                className="rm-thq-suspicion-val rm-u-tnum"
                style={{ color: boardProps.boardBarColor }}
              >
                {boardProps.boardConfidence}%
              </strong>
            </div>

            <div className="rm-gov-meter-track rm-ov-meter-slim rm-u-mb-8">
              <div
                className="rm-gov-meter-fill"
                style={{
                  width: `${boardProps.boardConfidence}%`,
                  background: boardProps.boardBarColor,
                }}
              />
              <div className="rm-gov-meter-ticks">
                <span className="rm-gov-meter-tick" style={{ left: '20%' }} />
                <span className="rm-gov-meter-tick" style={{ left: '40%' }} />
                <span className="rm-gov-meter-tick" style={{ left: '70%' }} />
              </div>
            </div>

            <p className="rm-pol-desc rm-u-mb-12">
              <strong>Dewan Tim</strong> mengukur dukungan manajemen puncak terhadap kepemimpinan Anda sebagai Team Manager. Nilainya berubah setiap selesai GP berdasarkan target posisi finis tim, dan minimal <strong>{boardProps.factoryMinBoard}%</strong> menjadi salah satu syarat promosi dari <em>Privateer</em> ke <em>Factory</em>.
            </p>

            <div className="rm-pol-board-grid">
              <div className="rm-pol-board-box">
                <div className="rm-pol-board-subhead">
                  Target Finis GP · Tier {activeTeam.tier}
                </div>
                <div className="rm-pol-board-list">
                  {tierRules.map((rule) => (
                    <div key={rule.label} className="rm-pol-board-row">
                      <span>{rule.label}</span>
                      <strong className={`rm-u-tnum ${rule.pos ? 'rm-text-green' : 'rm-text-red'}`}>
                        {rule.delta}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rm-pol-board-box">
                <div className="rm-pol-board-subhead">
                  Faktor Tambahan
                </div>
                <div className="rm-pol-board-list">
                  <div className="rm-pol-board-row">
                    <span>Pers: Komitmen Fair Play</span>
                    <strong className="rm-text-green rm-u-tnum">+3%</strong>
                  </div>
                  <div className="rm-pol-board-row">
                    <span>2× DNF dalam 1 GP</span>
                    <strong className="rm-text-red rm-u-tnum">-5%</strong>
                  </div>
                  <div className="rm-pol-board-row">
                    <span>Kas Tim &lt; $10M saat GP</span>
                    <strong className="rm-text-red rm-u-tnum">-4%</strong>
                  </div>
                  <div className="rm-pol-board-row">
                    <span>Kecurigaan Paddock ≥ 85%</span>
                    <strong className="rm-text-red rm-u-tnum">-5%</strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="rm-pol-board-tiers">
              {statusTiers.map((t) => {
                const isActive = boardProps.boardTier.level === t.key;
                return (
                  <div
                    key={t.key}
                    className={`rm-pol-board-tier-row ${isActive ? 'is-active' : ''}`}
                  >
                    <span className="rm-pol-board-tier-range rm-u-tnum">{t.range}</span>
                    <span className="rm-pol-board-tier-label">{t.label}</span>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* 3. Integritas Paddock & Bailout FIA */}
      {integrityProps && (
        <section className="rm-card rm-work-panel" aria-label="Integritas paddock dan bailout FIA">
          <div className="rm-ov-panel-head">
            <div className="rm-u-flex-row-sm-wrap">
              <h2 className="rm-section-title">INTEGRITAS PADDOCK &amp; BAILOUT FIA</h2>
              <span className={`rm-tag ${integrityProps.suspicionTagClass}`}>
                {integrityProps.suspicionTier.label}
              </span>
            </div>
            <strong
              className="rm-thq-suspicion-val"
              style={{ color: integrityProps.suspicionBarColor }}
            >
              {integrityProps.suspicion}%
            </strong>
          </div>

          <div className="rm-gov-meter-track rm-ov-meter-slim rm-u-mb-8">
            <div
              className="rm-gov-meter-fill"
              style={{
                width: `${integrityProps.suspicion}%`,
                background: integrityProps.suspicionBarColor,
              }}
            />
            <div className="rm-gov-meter-ticks">
              <span className="rm-gov-meter-tick" style={{ left: '30%' }} />
              <span className="rm-gov-meter-tick" style={{ left: '60%' }} />
              <span className="rm-gov-meter-tick" style={{ left: '85%' }} />
            </div>
          </div>

          <p className="rm-ov-pulse-note rm-u-mb-10">
            {integrityProps.suspicionTier.description} Balapan bersih: -5%/seri.
          </p>

          {(integrityProps.hadBiasedActionThisRace ||
            integrityProps.integrityMods.lobbyApprovalPenalty > 0 ||
            integrityProps.isGreyAreaActive) && (
            <div className="rm-ov-alerts-stack rm-u-mb-10">
              {integrityProps.hadBiasedActionThisRace && (
                <div className="rm-ov-notice-line rm-text-yellow">
                  <Icon name="clock" size={13} />
                  <span>Aksi bias tercatat — decay -5% ditangguhkan.</span>
                </div>
              )}
              {integrityProps.integrityMods.lobbyApprovalPenalty > 0 && (
                <div className="rm-ov-notice-line rm-text-yellow">
                  <Icon name="warning" size={13} />
                  <span>
                    Audit {integrityProps.integrityMods.auditCostMultiplier}x · Lobi -
                    {Math.round(integrityProps.integrityMods.lobbyApprovalPenalty * 100)}%.
                  </span>
                </div>
              )}
              {integrityProps.isGreyAreaActive && (
                <div className="rm-ov-notice-line rm-text-red">
                  <Icon name="alert-triangle" size={13} />
                  <span>Grey Area aktif — audit akan membongkarnya.</span>
                </div>
              )}
            </div>
          )}

          {integrityProps.suspicionLog.length > 0 && (
            <details className="rm-thq-details rm-u-mb-10">
              <summary className="rm-thq-details-summary">
                Pemicu terbaru ({integrityProps.suspicionLog.length})
              </summary>
              <div className="rm-gov-log rm-thq-details-body">
                {integrityProps.suspicionLog.map((entry) => (
                  <div key={entry.id} className="rm-gov-log-row">
                    <span className="rm-gov-log-round">R#{entry.round}</span>
                    <span className="rm-gov-log-label">{entry.label}</span>
                    <span className="rm-gov-log-delta">+{entry.delta}%</span>
                  </div>
                ))}
              </div>
            </details>
          )}

          <div className="rm-ov-inline-actions">
            <button
              type="button"
              className="rm-btn rm-btn-outline rm-u-btn-sm rm-u-tnum"
              onClick={integrityProps.onOrderAudit}
              disabled={
                integrityProps.suspicion <= 0 ||
                integrityProps.auditCooldownLeft > 0 ||
                (activeTeam.budget ?? 0) < integrityProps.dynamicAuditCost
              }
            >
              {integrityProps.auditCooldownLeft > 0
                ? `Audit (Cooldown ${integrityProps.auditCooldownLeft}s)`
                : `Audit Independen (-${integrityProps.auditSuspicionReduction}% · ${formatCompactCurrency(integrityProps.dynamicAuditCost)})`}
            </button>

            <button
              type="button"
              className="rm-btn rm-btn-danger rm-u-btn-sm rm-u-tnum"
              onClick={integrityProps.onOpenBailout}
              disabled={integrityProps.funds < integrityProps.bailoutAmount}
            >
              Bailout FIA (+{formatCompactCurrency(integrityProps.bailoutAmount)})
            </button>
          </div>
        </section>
      )}

      {/* 3. R&D Design Compliance Monitor */}
      <div className="rm-card rm-work-panel">
        <div className="rm-section-head">
          <h2 className="rm-section-title">MONITOR KEPATUHAN DESAIN R&amp;D (GREY AREA FIA)</h2>
          <div className="rm-u-flex-row-sm-wrap rm-u-tnum">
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

        <p className="rm-pol-desc">
          Zona <strong>Grey Area</strong> kini terintegrasi langsung ke sistem riset R&amp;D: mendorong desain sub-komponen melewati batas <strong>Allowance FIA</strong> memberikan dorongan performa ekstra, tetapi memicu risiko razia Scrutineering pasca-GP (denda &amp; <em>forced rollback</em> ke spek legal).
        </p>

        {violations.length === 0 ? (
          <div className="rm-pol-legal-box">
            <div>
              <div className="rm-pol-legal-title">
                100% Spek Legal FIA — Tidak Ada Komponen Over-Allowance
              </div>
              <div className="rm-u-text-meta">
                Seluruh sub-komponen Aero, Sasis, Mesin, dan Pendinginan berada dalam batas toleransi regulasi saat ini.
              </div>
            </div>
            {onOpenRdTab && (
              <button
                type="button"
                className="rm-btn rm-btn-outline rm-u-btn-md rm-pol-nowrap"
                onClick={onOpenRdTab}
              >
                Buka Pengembangan R&amp;D
              </button>
            )}
          </div>
        ) : (
          <div className="rm-u-flex-col-md">
            <div className="rm-pol-grid-sm">
              {violations.map((v) => {
                const canAffordOne = (activeTeam.budget ?? 0) >= RD_DETUNE_COST_PER_COMPONENT;
                return (
                  <div key={v.subId} className="rm-pol-violation-card">
                    <div>
                      <div className="rm-pol-row-head rm-u-mb-6">
                        <strong className="rm-pol-card-title">{v.label}</strong>
                        <span className="rm-tag rm-tag-danger rm-u-tnum">
                          {formatSubsystemDelta(v.subId, v.allowance, v.currentLevel)} Over-Allowance
                        </span>
                      </div>
                      <div className="rm-pol-meta-line rm-u-tnum">
                        Spek Saat Ini:{' '}
                        <strong className="rm-u-heading">
                          {formatSubsystemMetric(v.subId, v.currentLevel)}
                        </strong>{' '}
                        • Batas Legal FIA:{' '}
                        <strong>{formatSubsystemMetric(v.subId, v.allowance)}</strong>
                      </div>
                      <div className="rm-pol-loophole">
                        Celah: {v.loopholeLabel} (-{v.compliancePenalty} Kepatuhan Teknis)
                      </div>
                    </div>

                    <button
                      type="button"
                      className={`rm-btn rm-btn-outline rm-u-w-full rm-u-btn-sm${canAffordOne ? '' : ' is-dim'}`}
                      disabled={!canAffordOne}
                      onClick={() => handleDetune(v.subId, v.label)}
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
                className={`rm-btn rm-btn-primary rm-u-w-full rm-u-btn-md${(activeTeam.budget ?? 0) >= fullDetuneCost ? '' : ' is-dim'}`}
                disabled={(activeTeam.budget ?? 0) < fullDetuneCost}
                onClick={() => handleDetune(null, 'Seluruh komponen')}
              >
                Detune Semua ke Spek Legal FIA ({formatCompactCurrency(fullDetuneCost)})
              </button>
            )}
          </div>
        )}
      </div>

      {/* Black-Ops Hardware (Grey Area R&D) */}
      <div className="rm-card rm-work-panel">
        <div className="rm-section-head">
          <h2 className="rm-section-title">BLACK-OPS HARDWARE (GREY AREA R&amp;D)</h2>
          <div className="rm-u-flex-row-sm-wrap rm-u-tnum">
            <span className="rm-tag rm-tag-info">
              Terpasang: {installedGaIds.length}/{GREY_AREA_HARDWARE_CATALOG.length}
            </span>
            <span
              className={`rm-tag ${
                p1Streak >= RIVAL_PROTEST_P1_THRESHOLD
                  ? 'rm-tag-danger'
                  : p1Streak >= 2
                  ? 'rm-tag-warning'
                  : 'rm-tag-success'
              }`}
            >
              P1 Streak: {p1Streak}/{RIVAL_PROTEST_P1_THRESHOLD} (Rival Protest)
            </span>
            <span
              className={`rm-tag ${
                dossierSummary.totalEvidence >= 80
                  ? 'rm-tag-danger'
                  : dossierSummary.totalEvidence >= TRIBUNAL_EVIDENCE_THRESHOLD
                  ? 'rm-tag-warning'
                  : 'rm-tag-info'
              }`}
            >
              Dossier Sidang: {dossierSummary.totalEvidence}/{TRIBUNAL_EVIDENCE_THRESHOLD} pt
            </span>
            {bannedGaIds.length > 0 && (
              <span className="rm-tag rm-tag-danger">
                Ban FIA: {bannedGaIds.length} Part
              </span>
            )}
          </div>
        </div>

        <p className="rm-pol-desc">
          Pasang komponen ilegal eksperimental untuk lonjakan performa ekstrem per fase balap, lengkap dengan risiko fisik nyata (<em>heavy crash</em>, kegagalan mesin, start Lap 1 berat, atau DSQ Parc Fermé). Sistem menggunakan <strong>3 Lapisan Deteksi</strong> (<em>Stealth / Rival Protest</em>, <em>Conditional Signature</em>, dan <em>Physical Check</em>) serta <strong>Sidang Post-Season Tribunal</strong>.
        </p>

        {teamTribunal && (
          <div className="rm-pol-tribunal-banner">
            <strong className="rm-text-red">Putusan Sidang Post-Season Musim {teamTribunal.season}:</strong>{' '}
            {teamTribunal.primaryPartName} — vonis <strong>{teamTribunal.verdict}</strong>
            {teamTribunal.fineAmount > 0 ? `, denda ${formatCompactCurrency(teamTribunal.fineAmount)}` : ''}
            {teamTribunal.pointsDeduction > 0 ? `, -${teamTribunal.pointsDeduction} pts konstruktor` : ''}
            {teamTribunal.bannedPartName ? `, ban ${teamTribunal.bannedPartName} musim depan` : ''}.
          </div>
        )}

        <div className="rm-u-flex-row-sm-wrap rm-u-mb-12">
          {GA_DEPT_FILTERS.map((df) => (
            <button
              key={df.id}
              type="button"
              className={`rm-btn ${gaDeptFilter === df.id ? 'rm-btn-primary' : 'rm-btn-outline'} rm-u-btn-xs`}
              onClick={() => setGaDeptFilter(df.id)}
            >
              {df.label}
            </button>
          ))}
        </div>

        <div className="rm-pol-grid-lg">
          {filteredGaCatalog.map((part) => {
            const isInstalled = installedGaIds.includes(part.id);
            const isBanned = bannedGaIds.includes(part.id);
            const isEngaged = isInstalled && isGreyAreaPartEngaged(activeTeam, part);
            const layerMeta = GREY_AREA_DETECTION_LAYERS[part.detectionLayer] || {
              shortLabel: part.detectionLayer,
              label: part.detectionLayer,
            };
            const mitInfo = gaSynergy.partMitigationMap[part.id];
            const canAffordInstall = (activeTeam.budget ?? 0) >= part.installCost;
            const canAffordStrip = (activeTeam.budget ?? 0) >= part.stripCost;
            const fx = part.raceEffects || {};
            const risk = part.riskModifiers || {};
            const deptLabel =
              GA_DEPT_FILTERS.find((d) => d.id === part.department)?.label || part.department;
            const cardStateClass = isBanned
              ? 'is-banned'
              : isInstalled
              ? isEngaged
                ? 'is-engaged'
                : 'is-installed'
              : '';

            return (
              <div key={part.id} className={`rm-pol-ga-card ${cardStateClass}`}>
                <div className="rm-u-flex-col-sm">
                  <div className="rm-pol-row-head rm-u-flex-wrap-xs">
                    <div>
                      <strong className="rm-pol-card-title">{part.name}</strong>
                      <div className="rm-u-text-meta">
                        Dept: {deptLabel} • {part.toggleable ? 'Toggleable' : 'Mekanis Permanen'}
                      </div>
                    </div>
                    <span
                      className={`rm-tag ${GA_LAYER_BADGE_CLASS[part.detectionLayer] || 'rm-tag-info'}`}
                      title={layerMeta.desc}
                    >
                      {layerMeta.shortLabel}
                    </span>
                  </div>

                  <p className="rm-pol-ga-desc">
                    {part.description}
                  </p>

                  {/* Efek Performa */}
                  <div className="rm-pol-tag-row rm-u-tnum">
                    {fx.slowCornerExitDelta < 0 && (
                      <span className="rm-tag rm-tag-success">Exit Pelan {fx.slowCornerExitDelta}s</span>
                    )}
                    {fx.straightAccelDelta < 0 && (
                      <span className="rm-tag rm-tag-success">Lurusan {fx.straightAccelDelta}s</span>
                    )}
                    {fx.highSpeedCornerDelta < 0 && (
                      <span className="rm-tag rm-tag-success">Cornering {fx.highSpeedCornerDelta}s</span>
                    )}
                    {fx.qualiBoostDelta < 0 && (
                      <span className="rm-tag rm-tag-info">Quali {fx.qualiBoostDelta}s</span>
                    )}
                    {fx.tyreDegMultiplier < 1 && (
                      <span className="rm-tag rm-tag-success">Ban -{Math.round((1 - fx.tyreDegMultiplier) * 100)}%</span>
                    )}
                    {fx.overheatPenaltyMultiplier < 1 && (
                      <span className="rm-tag rm-tag-success">Panas -{Math.round((1 - fx.overheatPenaltyMultiplier) * 100)}%</span>
                    )}
                  </div>

                  {/* Risiko Fisik */}
                  <div className="rm-pol-tag-row rm-u-tnum">
                    {risk.heavyCrashProbDelta > 0 && (
                      <span className="rm-tag rm-tag-danger">
                        Heavy Crash +{(risk.heavyCrashProbDelta * 100).toFixed(1)}%/lap
                      </span>
                    )}
                    {risk.mechDnfProbDelta > 0 && (
                      <span className="rm-tag rm-tag-warning">
                        Mech DNF +{(risk.mechDnfProbDelta * 100).toFixed(1)}%/lap
                      </span>
                    )}
                    {fx.lap1StartPenaltySec > 0 && (
                      <span className="rm-tag rm-tag-warning">Start Lap 1 +{fx.lap1StartPenaltySec}s</span>
                    )}
                    {fx.topSpeedDragPenalty > 0 && (
                      <span className="rm-tag rm-tag-warning">Drag Lurus +{fx.topSpeedDragPenalty}s</span>
                    )}
                    {risk.dsqOnFail && (
                      <span className="rm-tag rm-tag-danger">Gagal Timbang = DSQ</span>
                    )}
                  </div>

                  {/* Sinergi Lintas Departemen */}
                  {(part.synergyMitigations || []).length > 0 && (
                    <div className="rm-pol-synergy-row">
                      <span>Sinergi:</span>
                      {(mitInfo?.mitigations || part.synergyMitigations.map((m) => ({ ...m, active: false }))).map((m) => (
                        <span
                          key={m.source}
                          className={`rm-tag rm-pol-synergy-tag ${m.active ? 'rm-tag-success is-active' : ''}`}
                        >
                          {m.active && <Icon name="check" size={11} />}
                          <span>{m.label} (-{Math.round(m.factor * 100)}%)</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tombol Aksi */}
                <div className="rm-pol-ga-actions">
                  {isBanned ? (
                    <span className="rm-tag rm-tag-danger rm-u-w-full rm-pol-banned-tag">
                      DILARANG FIA (MUSIM INI)
                    </span>
                  ) : !isInstalled ? (
                    <button
                      type="button"
                      className={`rm-btn rm-btn-primary rm-u-w-full rm-u-btn-sm${canAffordInstall ? '' : ' is-dim'}`}
                      disabled={!canAffordInstall || !installGreyArea}
                      onClick={() => {
                        const res = installGreyArea?.(part.id);
                        if (res?.ok) {
                          onFeedback?.({
                            ok: true,
                            text: `${part.name} terpasang (-${formatCompactCurrency(part.installCost)}).`,
                          });
                        } else if (res) {
                          onFeedback?.({ ok: false, text: res.reason });
                        }
                      }}
                    >
                      Pasang Hardware ({formatCompactCurrency(part.installCost)})
                    </button>
                  ) : (
                    <>
                      {part.toggleable && (
                        <button
                          type="button"
                          className={`rm-btn ${isEngaged ? 'rm-btn-primary' : 'rm-btn-outline'} rm-u-flex-1 rm-u-btn-xs`}
                          onClick={() => {
                            const res = toggleGreyAreaForWeekend?.(part.id, !isEngaged);
                            if (res?.ok) {
                              onFeedback?.({
                                ok: true,
                                text: `${part.name}: ${!isEngaged ? 'DIAKTIFKAN' : 'MODE STAND-BY (aman)'} untuk akhir pekan.`,
                              });
                            } else if (res) {
                              onFeedback?.({ ok: false, text: res.reason });
                            }
                          }}
                        >
                          {isEngaged ? 'Aktif (Matikan)' : 'Stand-by (Aktifkan)'}
                        </button>
                      )}
                      <button
                        type="button"
                        className={`rm-btn rm-btn-outline rm-u-btn-xs ${part.toggleable ? 'rm-u-flex-1' : 'rm-u-w-full'}${canAffordStrip ? '' : ' is-dim'}`}
                        disabled={!canAffordStrip || !decommissionGreyArea}
                        title="Mencopot part memberi diskon 40% bobot bukti pada Sidang Post-Season."
                        onClick={() => {
                          const res = decommissionGreyArea?.(part.id);
                          if (res?.ok) {
                            onFeedback?.({
                              ok: true,
                              text: `${part.name} dicopot (-${formatCompactCurrency(part.stripCost)}). Bukti dossier mendapat diskon sidang.`,
                            });
                          } else if (res) {
                            onFeedback?.({ ok: false, text: res.reason });
                          }
                        }}
                      >
                        Copot / Strip ({formatCompactCurrency(part.stripCost)})
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3 & 4. Two-Column Politics: Regulation Lobby then Rival Protest */}
      <div className="rm-sp-grid">
        {/* 3. Regulation Protest / Lobbying */}
        <div className="rm-card rm-work-panel">
          <div className="rm-section-head">
            <h3 className="rm-section-title">PROTES &amp; LOBI REGULASI FIA</h3>
            <span className={`rm-tag ${lobbyCooldown > 0 ? 'rm-tag-warning' : 'rm-tag-info'} rm-u-tnum`}>
              {lobbyCooldown > 0 ? `Cooldown ${lobbyCooldown} Seri` : `Biaya ${formatCompactCurrency(totalLobbyCost)}`}
            </span>
          </div>
          <p className="rm-pol-desc rm-u-mb-10">
            Pilih poin regulasi apa saja dan ajukan target perubahan untuk divoting oleh tim grid &amp; komite FIA. Semua poin dapat dipilih ulang sesuai strategi tim.
          </p>

          <div className="rm-u-flex-row-sm-wrap rm-u-mb-10">
            {LOBBY_REGULATION_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setLobbyCategory(cat.id);
                  setSelectedTargetIndex(null);
                }}
                className={`rm-btn ${lobbyCategory === cat.id ? 'rm-btn-primary' : 'rm-btn-outline'} rm-u-btn-xs`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="rm-u-flex-col-md rm-u-mb-10">
            <div>
              <div className="rm-pol-micro-label">
                Poin Regulasi ({filteredLobbyFields.length} Opsi)
              </div>
              <select
                className="rm-input"
                aria-label="Pilih poin regulasi untuk dilobi"
                value={activeField.fieldKey}
                onChange={(e) => {
                  setSelectedFieldKey(e.target.value);
                  setSelectedTargetIndex(null);
                }}
              >
                {filteredLobbyFields.map((field) => (
                  <option key={field.fieldKey} value={field.fieldKey}>
                    {field.label} (Aktif: {formatLobbyOptionValue(field.fieldKey, regulations?.[field.fieldKey])})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="rm-pol-micro-label">
                Target Perubahan Usulan
              </div>
              <select
                className="rm-input"
                aria-label="Pilih target nilai regulasi"
                value={resolvedOptionIdx}
                onChange={(e) => setSelectedTargetIndex(Number(e.target.value))}
              >
                {activeField.options.map((opt, idx) => {
                  const isCurrent = opt.value === currentFieldVal;
                  return (
                    <option key={`${activeField.fieldKey}_${idx}`} value={idx}>
                      {opt.label}{isCurrent ? ' (Aktif Saat Ini)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="rm-u-mb-10">
            <div className="rm-pol-micro-label rm-u-mb-6">
              Boost Lobi Tim Netral (Opsional)
            </div>
            <div className="rm-pol-boost-group" role="group" aria-label="Pilih mode boost lobi">
              {[
                { id: 'none', title: 'Tanpa Boost', sub: 'Standar', disabled: false },
                {
                  id: 'political_capital',
                  title: 'Modal Politik',
                  sub: `-${LOBBY_BOOST_PC_COST} PC`,
                  disabled: politicalCapital < LOBBY_BOOST_PC_COST,
                },
                {
                  id: 'extra_funds',
                  title: 'Dana Ekstra',
                  sub: `+${formatCompactCurrency(LOBBY_BOOST_EXTRA_FUNDS)}`,
                  disabled: (activeTeam.budget ?? 0) < REGULATION_LOBBY_COST + LOBBY_BOOST_EXTRA_FUNDS,
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={lobbyBoostMode === opt.id}
                  disabled={opt.disabled}
                  onClick={() => setLobbyBoostMode(opt.id)}
                  className={`rm-pol-boost-btn ${lobbyBoostMode === opt.id ? 'active' : ''}`}
                >
                  <span className="rm-pol-boost-title">{opt.title}</span>
                  <span className="rm-pol-boost-sub">{opt.sub}</span>
                </button>
              ))}
            </div>
          </div>

          {pendingRegulationChanges.length > 0 && (
            <div className="rm-gov-notice rm-gov-notice--info rm-u-mb-10">
              <Icon name="calendar" size={14} className="rm-text-blue" />
              <div>
                <strong className="rm-u-heading">
                  Dijadwalkan Berlaku Musim Depan:
                </strong>
                <div className="rm-u-text-meta">
                  {pendingRegulationChanges
                    .map((item) => `${item.label} (Musim ${item.effectiveSeason})`)
                    .join(' • ')}
                </div>
              </div>
            </div>
          )}

          {(() => {
            const forecast = forecastRegulationGridVote({
              fieldKey: activeField.fieldKey,
              targetValue: activeTargetOption.value,
              teams,
              regulations,
              suspicion: teamPrincipalState.integritySuspicion || 0,
              managedTeamId: activeTeam.id,
              pendingChanges: pendingRegulationChanges,
            });
            const isEligible = forecast.preflight.eligible;
            const disabled =
              !isEligible ||
              lobbyCooldown > 0 ||
              (activeTeam.budget ?? 0) < totalLobbyCost ||
              (lobbyBoostMode === 'political_capital' &&
                politicalCapital < LOBBY_BOOST_PC_COST);
            const timingLabel =
              (activeField.timing || 'technical_directive') === 'major_rule_change'
                ? 'Musim Depan'
                : 'Directif Segera';
            const fiaLabel =
              forecast.fiaStance === 'yes'
                ? 'Setuju'
                : forecast.fiaStance === 'no'
                ? 'Tolak'
                : 'Netral';
            const totalVoters = Math.max(1, forecast.totalVoters);
            const yesPct = (forecast.yesCount / totalVoters) * 100;
            const neutralPct = (forecast.neutralCount / totalVoters) * 100;
            const noPct = (forecast.noCount / totalVoters) * 100;

            return (
              <div className="rm-u-flex-col-md">
                <div className={`rm-pol-topic-card ${!isEligible ? 'rm-pol-topic-card--locked' : ''}`}>
                  <div className="rm-pol-topic-body">
                    <div className="rm-u-flex-row-sm-wrap rm-u-mb-6">
                      <span className="rm-pol-topic-title">
                        {activeField.label}: {activeTargetOption.label}
                      </span>
                      <span
                        className={`rm-tag ${timingLabel === 'Musim Depan' ? 'rm-tag-purple' : 'rm-tag-info'}`}
                      >
                        {timingLabel}
                      </span>
                    </div>
                    <div className={`rm-pol-topic-sub ${isEligible ? '' : 'rm-text-yellow'}`}>
                      {isEligible
                        ? `Saat ini: ${formatLobbyOptionValue(activeField.fieldKey, currentFieldVal)} -> Usulan: ${activeTargetOption.label}`
                        : forecast.preflight.reason}
                    </div>
                    {isEligible && (
                      <>
                        <div className="rm-pol-vote-bar" aria-hidden="true">
                          <div className="rm-pol-vote-seg--yes" style={{ width: `${yesPct}%` }} />
                          <div className="rm-pol-vote-seg--neutral" style={{ width: `${neutralPct}%` }} />
                          <div className="rm-pol-vote-seg--no" style={{ width: `${noPct}%` }} />
                        </div>
                        <div className="rm-pol-vote-meta rm-u-tnum">
                          <span className="rm-text-green">Setuju {forecast.yesCount}</span>
                          <span className="rm-text-yellow">Netral {forecast.neutralCount}</span>
                          <span className="rm-text-red">Tolak {forecast.noCount}</span>
                          <span>• Kuorum {forecast.neededVotes}</span>
                          <span>• FIA: {fiaLabel}</span>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  className={`rm-btn rm-btn-primary rm-u-w-full${disabled ? ' is-dim' : ''}`}
                  disabled={disabled}
                  onClick={handleLobbyReg}
                >
                  <Icon name="regulations" size={14} />
                  <span>Ajukan Voting Lobi ({formatCompactCurrency(totalLobbyCost)})</span>
                </button>
              </div>
            );
          })()}
        </div>

        {/* 4. Rival Protest & Scouting */}
        <div className="rm-card rm-work-panel">
          <div className="rm-section-head">
            <h3 className="rm-section-title">PROTES RESMI TIM RIVAL</h3>
            <div className="rm-u-flex-row-sm-wrap rm-u-tnum">
              <span className="rm-tag rm-tag-purple">Modal Politik: {politicalCapital}/100</span>
              <span className={`rm-tag ${protestCooldown > 0 ? 'rm-tag-warning' : 'rm-tag-info'}`}>
                {protestCooldown > 0 ? `Cooldown ${protestCooldown} Seri` : `Biaya ${formatCompactCurrency(RIVAL_PROTEST_COST)}`}
              </span>
            </div>
          </div>
          <p className="rm-pol-desc">
            Pilih rival dan sektor dugaan pelanggaran untuk disidang oleh Scrutineering FIA AI. Protes tanpa bukti kuat berisiko frivolous dan memicu protes balik rival.
          </p>

          <div className="rm-u-flex-col-md">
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

            {chosenRival && rivalIntel && (
              <div className="rm-pol-dossier">
                <div className="rm-u-flex-between rm-u-flex-wrap-sm">
                  <div className="rm-u-flex-row-sm">
                    <TeamLogo teamId={chosenRival.id} teamName={chosenRival.name} color={chosenRival.color} size={24} />
                    <span className="rm-u-text-meta">
                      Target: <strong className="rm-u-heading">{chosenRival.name}</strong>
                    </span>
                  </div>
                  <span
                    className={`rm-tag rm-u-tnum ${
                      rivalIntel.hostilityTier.tone === 'danger'
                        ? 'rm-tag-danger'
                        : rivalIntel.hostilityTier.tone === 'warning'
                        ? 'rm-tag-warning'
                        : 'rm-tag-info'
                    }`}
                  >
                    Hostilitas {rivalIntel.hostility}/100 ({rivalIntel.hostilityTier.label})
                  </span>
                </div>

                <div className="rm-pol-hostility-bar" title={`Ambang Protes Balik Rival: ${COUNTER_PROTEST_HOSTILITY_THRESHOLD}/100`}>
                  <div
                    className={`rm-pol-hostility-fill ${
                      rivalIntel.hostility >= COUNTER_PROTEST_HOSTILITY_THRESHOLD
                        ? 'is-danger'
                        : rivalIntel.hostility >= 20
                        ? 'is-warn'
                        : 'is-info'
                    }`}
                    style={{ width: `${rivalIntel.hostility}%` }}
                  />
                  <span
                    className="rm-gov-meter-tick"
                    style={{ left: `${COUNTER_PROTEST_HOSTILITY_THRESHOLD}%` }}
                  />
                </div>

                <div className="rm-pol-divider" />

                <div>
                  <div className="rm-pol-micro-label">
                    Rumor Paddock
                  </div>
                  <div className="rm-pol-rumor-list">
                    {rivalIntel.rumors.map((r) => (
                      <div key={r} className="rm-pol-rumor-item">
                        <span className="rm-pol-rumor-dot" />
                        <span>{r}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {rivalIntel.hostility >= COUNTER_PROTEST_HOSTILITY_THRESHOLD && violations.length > 0 && (
                  <div className="rm-gov-notice rm-gov-notice--danger">
                    <Icon name="alert-triangle" size={14} className="rm-text-red" />
                    <span>
                      Siaga Protes Balik: <strong>{chosenRival.name}</strong> berpeluang melaporkan Grey Area tim Anda pasca-GP!
                    </span>
                  </div>
                )}

                {rivalIntel.scouted ? (
                  <div className="rm-gov-notice rm-gov-notice--info">
                    <Icon name="scrutineering" size={14} className="rm-text-blue" />
                    <div>
                      <div className="rm-pol-intel-title">
                        Intel Telemetri (Keyakinan: {rivalIntel.confidenceLabel})
                      </div>
                      <div className="rm-u-text-secondary">{rivalIntel.telemetrySummary}</div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={`rm-btn rm-btn-outline rm-u-w-full rm-u-btn-sm${(activeTeam.budget ?? 0) < TELEMETRY_SCOUT_COST ? ' is-dim' : ''}`}
                    disabled={(activeTeam.budget ?? 0) < TELEMETRY_SCOUT_COST}
                    onClick={handleScoutTelemetry}
                  >
                    <Icon name="search" size={13} />
                    <span>Analisis Telemetri ({formatCompactCurrency(TELEMETRY_SCOUT_COST)})</span>
                  </button>
                )}
              </div>
            )}

            <div>
              <div className="rm-pol-micro-label rm-u-mb-6">
                Pilih Sektor Dugaan Pelanggaran
              </div>
              <div className="rm-pol-area-grid" role="group" aria-label="Pilih area fokus protes">
                {PROTEST_FOCUS_AREAS.map((area) => {
                  const isSelected = selectedFocusArea === area.id;
                  const isSuspected =
                    Boolean(rivalIntel?.scouted && rivalIntel?.suspectedArea === area.id);
                  return (
                    <button
                      key={area.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedFocusArea(area.id)}
                      className={`rm-pol-area-btn ${isSelected ? 'active' : ''}`}
                    >
                      <span>{area.label}</span>
                      {isSuspected && (
                        <span className="rm-pol-area-badge">Terindikasi Telemetri</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              className={`rm-btn rm-btn-primary rm-u-w-full${!chosenRivalId || protestCooldown > 0 || (activeTeam.budget ?? 0) < RIVAL_PROTEST_COST ? ' is-dim' : ''}`}
              disabled={!chosenRivalId || protestCooldown > 0 || (activeTeam.budget ?? 0) < RIVAL_PROTEST_COST}
              onClick={handleProtestRival}
            >
              <Icon name="flag" size={14} />
              <span>Ajukan Dossier Protes ({formatCompactCurrency(RIVAL_PROTEST_COST)})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
