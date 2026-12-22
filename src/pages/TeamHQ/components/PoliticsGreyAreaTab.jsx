import React, { useState } from 'react';
import Icon from '../../../components/common/Icon.jsx';
import TeamLogo from '../../../components/common/TeamLogo.jsx';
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

      {/* Black-Ops Hardware (Grey Area R&D) */}
      <div className="rm-card-featured">
        <div className="rm-section-head">
          <h2 className="rm-section-title">BLACK-OPS HARDWARE (GREY AREA R&amp;D)</h2>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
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

        <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginBottom: '12px', lineHeight: 1.5 }}>
          Pasang komponen ilegal eksperimental untuk lonjakan performa ekstrem per fase balap, lengkap dengan risiko fisik nyata (<em>heavy crash</em>, kegagalan mesin, start Lap 1 berat, atau DSQ Parc Fermé). Sistem menggunakan <strong>3 Lapisan Deteksi</strong> (<em>Stealth / Rival Protest</em>, <em>Conditional Signature</em>, dan <em>Physical Check</em>) serta <strong>Sidang Post-Season Tribunal</strong>.
        </p>

        {teamTribunal && (
          <div
            style={{
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid var(--clr-status-red)',
              borderRadius: 'var(--rm-radius-sharp)',
              padding: '10px 12px',
              marginBottom: '12px',
              fontSize: '12px',
            }}
          >
            <strong className="rm-text-red">Putusan Sidang Post-Season Musim {teamTribunal.season}:</strong>{' '}
            {teamTribunal.primaryPartName} — vonis <strong>{teamTribunal.verdict}</strong>
            {teamTribunal.fineAmount > 0 ? `, denda ${formatCompactCurrency(teamTribunal.fineAmount)}` : ''}
            {teamTribunal.pointsDeduction > 0 ? `, -${teamTribunal.pointsDeduction} pts konstruktor` : ''}
            {teamTribunal.bannedPartName ? `, ban ${teamTribunal.bannedPartName} musim depan` : ''}.
          </div>
        )}

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
          {GA_DEPT_FILTERS.map((df) => (
            <button
              key={df.id}
              type="button"
              className={`rm-btn ${gaDeptFilter === df.id ? 'rm-btn-primary' : 'rm-btn-outline'}`}
              style={{ padding: '5px 10px', fontSize: '11px' }}
              onClick={() => setGaDeptFilter(df.id)}
            >
              {df.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '12px' }}>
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

            return (
              <div
                key={part.id}
                style={{
                  background: 'var(--clr-bg-elevated)',
                  border: `1px solid ${
                    isBanned
                      ? 'var(--clr-status-red)'
                      : isInstalled
                      ? isEngaged
                        ? 'var(--clr-status-yellow)'
                        : 'var(--clr-status-blue)'
                      : 'var(--clr-border-subtle)'
                  }`,
                  borderRadius: 'var(--rm-radius-sharp)',
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '6px', flexWrap: 'wrap' }}>
                    <div>
                      <strong style={{ fontSize: '13px', color: 'var(--clr-heading)' }}>{part.name}</strong>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                        Dept: {deptLabel} • {part.toggleable ? 'Toggleable' : 'Mekanis Permanen'}
                      </div>
                    </div>
                    <span
                      className={`rm-tag ${GA_LAYER_BADGE_CLASS[part.detectionLayer] || 'rm-tag-info'}`}
                      title={layerMeta.desc}
                      style={{ fontSize: '10px' }}
                    >
                      {layerMeta.shortLabel}
                    </span>
                  </div>

                  <p style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', lineHeight: 1.45, margin: 0 }}>
                    {part.description}
                  </p>

                  {/* Efek Performa */}
                  <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', fontSize: '10px' }}>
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
                  <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', fontSize: '10px' }}>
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
                    <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', display: 'flex', gap: '4px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span>Sinergi:</span>
                      {(mitInfo?.mitigations || part.synergyMitigations.map((m) => ({ ...m, active: false }))).map((m) => (
                        <span
                          key={m.source}
                          className={`rm-tag ${m.active ? 'rm-tag-success' : ''}`}
                          style={{
                            fontSize: '9px',
                            opacity: m.active ? 1 : 0.65,
                            border: m.active ? undefined : '1px solid var(--clr-border-subtle)',
                          }}
                        >
                          {m.active ? '✓ ' : ''}{m.label} (-{Math.round(m.factor * 100)}%)
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tombol Aksi */}
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', marginTop: '4px' }}>
                  {isBanned ? (
                    <span className="rm-tag rm-tag-danger" style={{ width: '100%', textAlign: 'center', padding: '6px' }}>
                      DILARANG FIA (MUSIM INI)
                    </span>
                  ) : !isInstalled ? (
                    <button
                      type="button"
                      className="rm-btn rm-btn-primary"
                      disabled={!canAffordInstall || !installGreyArea}
                      style={{
                        width: '100%',
                        padding: '7px 10px',
                        fontSize: '11px',
                        opacity: canAffordInstall ? 1 : 0.5,
                      }}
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
                          className={`rm-btn ${isEngaged ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                          style={{ flex: 1, padding: '6px 8px', fontSize: '11px' }}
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
                        className="rm-btn rm-btn-outline"
                        disabled={!canAffordStrip || !decommissionGreyArea}
                        title="Mencopot part memberi diskon 40% bobot bukti pada Sidang Post-Season."
                        style={{
                          flex: part.toggleable ? 1 : undefined,
                          width: part.toggleable ? undefined : '100%',
                          padding: '6px 8px',
                          fontSize: '11px',
                          opacity: canAffordStrip ? 1 : 0.5,
                        }}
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

      {/* Two-Column Politics: Rival Protest vs Regulation Lobby */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '16px' }}>
        {/* Rival Protest */}
        <div className="rm-card">
          <div className="rm-section-head">
            <h3 className="rm-section-title">PROTES RESMI TIM RIVAL</h3>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <span className="rm-tag rm-tag-purple">Modal Politik: {politicalCapital}/100</span>
              <span className={`rm-tag ${protestCooldown > 0 ? 'rm-tag-warning' : 'rm-tag-info'}`}>
                {protestCooldown > 0 ? `Cooldown ${protestCooldown} Seri` : `Biaya ${formatCompactCurrency(RIVAL_PROTEST_COST)}`}
              </span>
            </div>
          </div>
          <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginBottom: '12px', lineHeight: 1.5 }}>
            Pilih rival dan sektor dugaan pelanggaran untuk disidang oleh Scrutineering FIA AI. Protes tanpa bukti kuat berisiko frivolous dan memicu protes balik rival.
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

            {chosenRival && rivalIntel && (
              <div className="rm-pol-dossier">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <TeamLogo teamId={chosenRival.id} teamName={chosenRival.name} color={chosenRival.color} size={24} />
                    <span style={{ fontSize: '12px', color: 'var(--clr-text-secondary)' }}>
                      Target: <strong style={{ color: 'var(--clr-heading)' }}>{chosenRival.name}</strong>
                    </span>
                  </div>
                  <span
                    className={`rm-tag ${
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
                    style={{
                      width: `${rivalIntel.hostility}%`,
                      height: '100%',
                      background:
                        rivalIntel.hostility >= COUNTER_PROTEST_HOSTILITY_THRESHOLD
                          ? 'var(--clr-status-red)'
                          : rivalIntel.hostility >= 20
                          ? 'var(--clr-status-yellow)'
                          : 'var(--clr-status-blue)',
                      transition: 'width 0.25s var(--ease-out)',
                    }}
                  />
                  <span
                    className="rm-gov-meter-tick"
                    style={{ left: `${COUNTER_PROTEST_HOSTILITY_THRESHOLD}%` }}
                  />
                </div>

                <div className="rm-pol-divider" />

                <div>
                  <div style={{ fontFamily: 'var(--font-heading)', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--clr-text-muted)', marginBottom: '4px' }}>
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
                    <Icon name="alert-triangle" size={14} className="rm-text-red" style={{ marginTop: '1px' }} />
                    <span>
                      Siaga Protes Balik: <strong>{chosenRival.name}</strong> berpeluang melaporkan Grey Area tim Anda pasca-GP!
                    </span>
                  </div>
                )}

                {rivalIntel.scouted ? (
                  <div className="rm-gov-notice rm-gov-notice--info">
                    <Icon name="scrutineering" size={14} className="rm-text-blue" style={{ marginTop: '1px' }} />
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--clr-heading)', marginBottom: '2px' }}>
                        Intel Telemetri (Keyakinan: {rivalIntel.confidenceLabel})
                      </div>
                      <div style={{ color: 'var(--clr-text-secondary)' }}>{rivalIntel.telemetrySummary}</div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="rm-btn rm-btn-outline"
                    disabled={(activeTeam.budget ?? 0) < TELEMETRY_SCOUT_COST}
                    onClick={handleScoutTelemetry}
                    style={{
                      width: '100%',
                      padding: '6px 10px',
                      fontSize: '11px',
                      opacity: (activeTeam.budget ?? 0) < TELEMETRY_SCOUT_COST ? 0.5 : 1,
                    }}
                  >
                    <Icon name="search" size={13} />
                    <span>Analisis Telemetri ({formatCompactCurrency(TELEMETRY_SCOUT_COST)})</span>
                  </button>
                )}
              </div>
            )}

            <div>
              <div style={{ fontFamily: 'var(--font-heading)', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--clr-text-muted)', marginBottom: '6px' }}>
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
              className="rm-btn rm-btn-primary"
              disabled={!chosenRivalId || protestCooldown > 0 || (activeTeam.budget ?? 0) < RIVAL_PROTEST_COST}
              onClick={handleProtestRival}
              style={{
                width: '100%',
                opacity: !chosenRivalId || protestCooldown > 0 || (activeTeam.budget ?? 0) < RIVAL_PROTEST_COST ? 0.5 : 1,
              }}
            >
              <Icon name="flag" size={14} />
              <span>Ajukan Dossier Protes ({formatCompactCurrency(RIVAL_PROTEST_COST)})</span>
            </button>
          </div>
        </div>

        {/* Regulation Protest / Lobbying */}
        <div className="rm-card">
          <div className="rm-section-head">
            <h3 className="rm-section-title">PROTES &amp; LOBI REGULASI FIA</h3>
            <span className={`rm-tag ${lobbyCooldown > 0 ? 'rm-tag-warning' : 'rm-tag-info'}`}>
              {lobbyCooldown > 0 ? `Cooldown ${lobbyCooldown} Seri` : `Biaya ${formatCompactCurrency(totalLobbyCost)}`}
            </span>
          </div>
          <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginBottom: '10px', lineHeight: 1.5 }}>
            Pilih poin regulasi apa saja dan ajukan target perubahan untuk divoting oleh tim grid &amp; komite FIA. Semua poin dapat dipilih ulang sesuai strategi tim.
          </p>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
            {LOBBY_REGULATION_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setLobbyCategory(cat.id);
                  setSelectedTargetIndex(null);
                }}
                className={`rm-btn ${lobbyCategory === cat.id ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                style={{ padding: '4px 9px', fontSize: '11px' }}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '10px' }}>
            <div>
              <div style={{ fontFamily: 'var(--font-heading)', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--clr-text-muted)', marginBottom: '4px' }}>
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
              <div style={{ fontFamily: 'var(--font-heading)', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--clr-text-muted)', marginBottom: '4px' }}>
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

          <div style={{ marginBottom: '10px' }}>
            <div style={{ fontFamily: 'var(--font-heading)', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--clr-text-muted)', marginBottom: '6px' }}>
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
                  <span style={{ fontWeight: 700 }}>{opt.title}</span>
                  <span className="rm-pol-boost-sub">{opt.sub}</span>
                </button>
              ))}
            </div>
          </div>

          {pendingRegulationChanges.length > 0 && (
            <div className="rm-gov-notice rm-gov-notice--info" style={{ marginBottom: '10px' }}>
              <Icon name="calendar" size={14} className="rm-text-blue" style={{ marginTop: '1px' }} />
              <div>
                <strong style={{ color: 'var(--clr-heading)' }}>
                  Dijadwalkan Berlaku Musim Depan:
                </strong>
                <div style={{ color: 'var(--clr-text-secondary)', marginTop: '2px' }}>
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
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div className={`rm-pol-topic-card ${!isEligible ? 'rm-pol-topic-card--locked' : ''}`}>
                  <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '3px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                        {activeField.label}: {activeTargetOption.label}
                      </span>
                      <span
                        className={`rm-tag ${timingLabel === 'Musim Depan' ? 'rm-tag-purple' : 'rm-tag-info'}`}
                        style={{ fontSize: '10px', padding: '1px 6px' }}
                      >
                        {timingLabel}
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: isEligible ? 'var(--clr-text-secondary)' : 'var(--clr-status-yellow)' }}>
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
                        <div className="rm-pol-vote-meta">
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
                  className="rm-btn rm-btn-primary"
                  disabled={disabled}
                  onClick={handleLobbyReg}
                  style={{ width: '100%', opacity: disabled ? 0.5 : 1 }}
                >
                  <Icon name="regulations" size={14} />
                  <span>Ajukan Voting Lobi ({formatCompactCurrency(totalLobbyCost)})</span>
                </button>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
