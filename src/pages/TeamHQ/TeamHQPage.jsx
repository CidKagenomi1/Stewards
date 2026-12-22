import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import Icon from '../../components/common/Icon.jsx';
import TeamLogo from '../../components/common/TeamLogo.jsx';
import ConfirmModal from '../../components/common/ConfirmModal.jsx';
import CarPerformanceSpiderChart from '../../components/common/CarPerformanceSpiderChart.jsx';
import DriversContractTab from './components/DriversContractTab.jsx';
import TeamAcademyTab from './components/TeamAcademyTab.jsx';
import TeamSponsorsTab from './components/TeamSponsorsTab.jsx';
import PoliticsGreyAreaTab from './components/PoliticsGreyAreaTab.jsx';
import RdWorkbenchTab from './components/RdWorkbenchTab.jsx';
import CarSetupCard from './components/CarSetupCard.jsx';
import PressConferencePopCard from './components/PressConferencePopCard.jsx';
import TeamWeekendStrip from '../Dashboard/components/TeamWeekendStrip.jsx';
import { formatCurrency, formatCompactCurrency } from '../../utils/formatters.js';
import { getTeamPrincipalTeamState } from '../../domain/teamPrincipalState.js';
import { downloadUpgradePoster } from '../../utils/upgradePosterGenerator.js';
import {
  buildTeamHqTabs,
  normalizeTeamHqTab,
  normalizeContractsSubTab,
} from '../../components/layout/teamHqTabs.js';
import {
  getTeamRdAllocationStatus,
  MAX_ACTIVE_TEAM_SPONSORS,
  MAX_PERFORMANCE_STAT,
  BAILOUT_AMOUNT,
  BAILOUT_SUSPICION_DELTA,
  BAILOUT_REPUTATION_DELTA,
  AUDIT_COST,
  AUDIT_SUSPICION_REDUCTION,
  getSuspicionTier,
  getBoardConfidenceTier,
  isFactoryTeam,
  evaluateFactoryUpgradeEligibility,
  FACTORY_UPGRADE_MIN_AVG_PERF,
  FACTORY_UPGRADE_MIN_BOARD,
  FACTORY_UPGRADE_MIN_RACES,
} from '../../engine/teamPrincipalEngine.js';
import {
  AUDIT_COOLDOWN_RACES,
  getDynamicAuditCost,
  getIntegrityModifiers,
} from '../../engine/governanceEngine.js';
import {
  AIRFLOW_MODES,
  SIDEPOD_DESIGNS,
  ENGINE_CONFIG_PARTS,
  ENGINE_TURBO_COUNT_PARTS,
  ensureTeamCarDesign,
  evaluateCarDesign,
  evaluateTrackMatch,
  computeCarTrackProfileRatings,
  formatSubsystemMetric,
} from '../../engine/rdDesignEngine.js';

const MODULE_HEADERS = {
  contracts: {
    eyebrow: 'Team Principal · Kontrak & Sponsor',
    title: 'Kontrak & Sponsor',
    desc: 'Kelola perpanjangan kursi pembalap, rekrutmen bursa, serta mitra sponsor tim.',
  },
  laboratory: {
    eyebrow: 'Team Principal · Laboratory',
    title: 'Laboratory',
    desc: 'Kembangkan paket R&D mobil lintas departemen dan pantau progres pengembangan aktif.',
  },
  academy: {
    eyebrow: 'Team Principal · Academy',
    title: 'Academy',
    desc: 'Bina dan promosikan pembalap muda menuju kursi balap utama.',
  },
  politics: {
    eyebrow: 'Team Principal · Politik',
    title: 'Politik & Kepatuhan',
    desc: 'Pantau regulasi teknis, komponen grey area, lobi, serta rivalitas paddock.',
  },
  finance: {
    eyebrow: 'Team Principal · Finance',
    title: 'Finance',
    desc: 'Ringkasan kas operasional tim dan buku besar transaksi musim berjalan.',
  },
};

const dismissedPressSessionKeys = new Set();

export default function TeamHQPage({ weekendProps = null } = {}) {
  const {
    teams,
    freeAgents,
    managedTeamId,
    funds,
    reputation,
    regulations,
    season,
    racesCompleted,
    seasonFinished,
    constructorStandings,
    teamPrincipalState,
    characteristics,
    circuits,
    calendar,
    currentRoundIndex,
    raceSetup,
    setManagedTeam,
    applyDesignRdProject,
    cancelRdProject,
    updateTeamCarSetup,
    injectFiaBailout,
    orderIndependentAudit,
    setDriverRoleStatus,
    setDriverTrainingProgram,
    setDriverAcademyFocus,
    setAcademyDriverFocus,
    trainTeamAcademyDriver,
    promoteAcademyDriver,
    releaseAcademyDriver,
    recruitAcademyProspect,
    renewDriverContract,
    signFreeAgentToSeat,
    poachRivalDriver,
    transferDriverBetweenOwnedTeams,
    signTeamSponsor,
    terminateTeamSponsor,
    detuneCarDesignToLegal,
    installGreyArea,
    decommissionGreyArea,
    toggleGreyAreaForWeekend,
    lastTribunalResults,
    scoutRivalTelemetry,
    fileRivalProtest,
    lobbyRegulationChange,
    submitPressResponse,
    buyManufacturerSubsystem,
    upgradePrivateerToFactory,
  } = useRaceManagerStore(
    useShallow((state) => ({
      teams: state.teams || [],
      freeAgents: state.freeAgents || [],
      managedTeamId: state.managedTeamId,
      funds: state.funds ?? 0,
      reputation: state.reputation ?? 80,
      regulations: state.regulations || {},
      season: state.season || 1,
      racesCompleted: state.racesCompleted ?? 0,
      seasonFinished: Boolean(state.seasonFinished),
      constructorStandings: state.constructorStandings || [],
      teamPrincipalState: state.teamPrincipalState || {},
      characteristics: state.characteristics || {},
      circuits: state.circuits || [],
      calendar: state.calendar || [],
      currentRoundIndex: state.currentRoundIndex ?? 0,
      raceSetup: state.raceSetup || {},
      setManagedTeam: state.setManagedTeam,
      applyDesignRdProject: state.applyDesignRdProject,
      cancelRdProject: state.cancelRdProject,
      updateTeamCarSetup: state.updateTeamCarSetup,
      injectFiaBailout: state.injectFiaBailout,
      orderIndependentAudit: state.orderIndependentAudit,
      setDriverRoleStatus: state.setDriverRoleStatus,
      setDriverTrainingProgram: state.setDriverTrainingProgram,
      setDriverAcademyFocus: state.setDriverAcademyFocus,
      setAcademyDriverFocus: state.setAcademyDriverFocus,
      trainTeamAcademyDriver: state.trainTeamAcademyDriver,
      promoteAcademyDriver: state.promoteAcademyDriver,
      releaseAcademyDriver: state.releaseAcademyDriver,
      recruitAcademyProspect: state.recruitAcademyProspect,
      renewDriverContract: state.renewDriverContract,
      signFreeAgentToSeat: state.signFreeAgentToSeat,
      poachRivalDriver: state.poachRivalDriver,
      transferDriverBetweenOwnedTeams: state.transferDriverBetweenOwnedTeams,
      signTeamSponsor: state.signTeamSponsor,
      terminateTeamSponsor: state.terminateTeamSponsor,
      detuneCarDesignToLegal: state.detuneCarDesignToLegal,
      installGreyArea: state.installGreyArea,
      decommissionGreyArea: state.decommissionGreyArea,
      toggleGreyAreaForWeekend: state.toggleGreyAreaForWeekend,
      lastTribunalResults: state.lastTribunalResults || [],
      scoutRivalTelemetry: state.scoutRivalTelemetry,
      fileRivalProtest: state.fileRivalProtest,
      lobbyRegulationChange: state.lobbyRegulationChange,
      submitPressResponse: state.submitPressResponse,
      buyManufacturerSubsystem: state.buyManufacturerSubsystem,
      upgradePrivateerToFactory: state.upgradePrivateerToFactory,
    }))
  );

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTabParam = searchParams.get('tab');
  const activeTab = normalizeTeamHqTab(rawTabParam);
  const contractsSubTab = normalizeContractsSubTab(searchParams.get('sub'), rawTabParam);
  const setActiveTab = (tabId) => {
    if (tabId === 'standings-specs') {
      navigate('/tp/standings-specs');
      return;
    }
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('hq', 'team');
    nextParams.set('tab', normalizeTeamHqTab(tabId));
    nextParams.delete('sub');
    setSearchParams(nextParams, { replace: true });
  };
  const setContractsSubTab = (subId) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('hq', 'team');
    nextParams.set('tab', 'contracts');
    nextParams.set('sub', subId === 'sponsors' ? 'sponsors' : 'drivers');
    setSearchParams(nextParams, { replace: true });
  };
  const [feedback, setFeedback] = useState(null); // { ok, text }
  const [bailoutConfirmOpen, setBailoutConfirmOpen] = useState(false);
  const [, setPressDismissTick] = useState(0);

  const ownedTeams = teams.filter((t) => t.isOwnedByPlayer);
  const activeTeam =
    ownedTeams.find((t) => t.id === managedTeamId) || ownedTeams[0] || null;

  if (!activeTeam) {
    return (
      <div className="animate-fadeIn">
        <div className="rm-page-header">
          <div>
            <div className="rm-page-eyebrow">Team Principal · Markas Tim</div>
            <h1 className="rm-page-title">
              <Icon name="sliders" size={22} className="rm-text-red" />
              <span>MARKAS TEAM PRINCIPAL (TEAM HQ)</span>
            </h1>
            <p className="rm-page-desc">
              Pusat kendali internal tim balap, pengembangan mobil R&amp;D, keuangan tim, serta manajemen risiko konflik kepentingan.
            </p>
          </div>
        </div>

        <div className="rm-card-featured" style={{ maxWidth: '680px', padding: '28px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
            <Icon name="teams" size={24} className="rm-text-yellow" />
            <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--clr-heading)', margin: 0 }}>
              Belum Ada Tim yang Dimiliki
            </h2>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--clr-text-secondary)', lineHeight: 1.6, marginBottom: '18px' }}>
            Anda saat ini masih berperan penuh sebagai <strong>FIA Commissioner</strong>. Kumpulkan dana liga terlebih dahulu,
            lalu beli salah satu tim yang tersedia di bursa untuk mengambil alih kursi <strong>Team Principal</strong> dan membuka seluruh fasilitas Team HQ.
          </p>
          <Link to="/teams" className="rm-btn rm-btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <Icon name="teams" size={15} />
            <span>Buka Grid Tim &amp; Bursa Franchise</span>
          </Link>
        </div>
      </div>
    );
  }

  const teamScope = getTeamPrincipalTeamState(teamPrincipalState, activeTeam.id);
  const suspicion = teamPrincipalState.integritySuspicion ?? 0;
  const suspicionTier = getSuspicionTier(suspicion);
  const hadBiasedActionThisRace = Boolean(teamPrincipalState.hadBiasedActionThisRace);
  const suspicionLog = (teamPrincipalState.suspicionLog || []).slice(0, 3);
  const auditCooldownLeft = Math.max(
    0,
    AUDIT_COOLDOWN_RACES - ((racesCompleted || 0) - (teamPrincipalState.lastAuditRace ?? -10))
  );
  const dynamicAuditCost = getDynamicAuditCost(AUDIT_COST, suspicion);
  const integrityMods = getIntegrityModifiers(suspicion);
  const boardConfidence = teamScope.boardConfidence ?? 75;
  const boardTier = getBoardConfidenceTier(boardConfidence);
  const suspendedRaces = teamPrincipalState.raceControlSuspendedRaces ?? 0;
  const rdAlloc = getTeamRdAllocationStatus(activeTeam, regulations, teams, season, teamScope);
  const rdQueue = (teamPrincipalState.rdQueue || []).filter((p) => p.teamId === activeTeam.id);
  const rdHistory = (teamPrincipalState.rdHistory || []).filter((p) => p.teamId === activeTeam.id);
  const activeSponsors = teamPrincipalState.activeSponsors || [];
  const teamSponsorCount = activeSponsors.filter((s) => s.teamId === activeTeam.id).length;
  const teamTransactions = teamScope.teamTransactions || [];
  const lastRaceSummary = teamScope.lastRaceSummary || null;
  const pressPending = Boolean(
    lastRaceSummary && (teamScope.lastPressRound || 0) < lastRaceSummary.round
  );
  const pressRoundKey =
    pressPending && lastRaceSummary ? `${activeTeam.id}:${lastRaceSummary.round}` : null;
  const isPressDismissed = Boolean(pressRoundKey && dismissedPressSessionKeys.has(pressRoundKey));
  const isPressPopCardOpen = Boolean(
    activeTab === 'overview' && pressRoundKey && !isPressDismissed
  );
  const factoryEval = !isFactoryTeam(activeTeam)
    ? evaluateFactoryUpgradeEligibility(activeTeam, {
        racesCompleted,
        boardConfidence,
      })
    : null;

  const perf = activeTeam.performance || { engine: 0, aero: 0, reliability: 0, chassis: 0 };
  const avgPerf = Math.round((perf.engine + perf.aero + perf.reliability + perf.chassis) / 4);
  const activeDesign = ensureTeamCarDesign(activeTeam);
  const activeDesignEval = evaluateCarDesign(activeDesign, regulations);
  const carTrackRatings = computeCarTrackProfileRatings(activeDesignEval);
  const nextRoundCircuitId =
    calendar[currentRoundIndex]?.circuitId || raceSetup?.circuitId || circuits[0]?.id;
  const nextCircuit =
    circuits.find((c) => c.id === nextRoundCircuitId) || circuits[0] || null;
  const nextTrackMatch = evaluateTrackMatch(activeTeam, nextCircuit, regulations);
  const standingIdx = constructorStandings.findIndex((c) => c.teamId === activeTeam.id);
  const standingEntry = standingIdx >= 0 ? constructorStandings[standingIdx] : null;
  const standingLabel = standingIdx >= 0 ? `P${standingIdx + 1} (${standingEntry?.points ?? 0} pts)` : 'Bursa Cadangan';

  const suspicionTagClass =
    suspicionTier.tone === 'success'
      ? 'rm-tag-success'
      : suspicionTier.tone === 'warning'
      ? 'rm-tag-warning'
      : 'rm-tag-danger';

  const suspicionBarColor =
    suspicionTier.tone === 'success'
      ? 'var(--clr-status-green)'
      : suspicionTier.tone === 'warning'
      ? 'var(--clr-status-yellow)'
      : 'var(--clr-status-red)';

  const boardTagClass =
    boardTier.tone === 'success'
      ? 'rm-tag-success'
      : boardTier.tone === 'warning'
      ? 'rm-tag-warning'
      : 'rm-tag-danger';

  const boardBarColor =
    boardTier.tone === 'success'
      ? 'var(--clr-status-green)'
      : boardTier.tone === 'warning'
      ? 'var(--clr-status-yellow)'
      : 'var(--clr-status-red)';

  const boardPct = Math.max(0, Math.min(100, Number(boardConfidence) || 0));
  const boardGaugeRadius = 44;
  const boardGaugeCircumference = 2 * Math.PI * boardGaugeRadius;
  const boardGaugeOffset = boardGaugeCircumference * (1 - boardPct / 100);

  const handlePress = (choice) => {
    const res = submitPressResponse(choice);
    if (res.ok) {
      setFeedback({ ok: true, text: res.text });
    } else {
      setFeedback({ ok: false, text: res.reason });
    }
  };

  const handleAudit = () => {
    const res = orderIndependentAudit();
    if (res.ok) {
      setFeedback({
        ok: true,
        text: `Audit independen selesai. Kecurigaan paddock turun ke ${res.suspicion}%.`,
      });
    } else {
      setFeedback({ ok: false, text: res.reason });
    }
  };

  const handleConfirmBailout = () => {
    setBailoutConfirmOpen(false);
    const res = injectFiaBailout(BAILOUT_AMOUNT);
    if (res.ok) {
      setFeedback({
        ok: false,
        text: `Suntikan dana FIA ${formatCompactCurrency(BAILOUT_AMOUNT)} masuk ke kas tim! Kecurigaan naik ke ${res.suspicion}%.`,
      });
    } else {
      setFeedback({ ok: false, text: res.reason });
    }
  };

  const heroTelemetryItems = [
    { label: 'Rata-rata Mobil', value: `${avgPerf}/100` },
    { label: 'Efektif GP', value: nextTrackMatch.effectiveRating, valueClass: 'rm-text-blue' },
    { label: 'Konstruktor', value: standingLabel, valueStyle: { color: 'var(--clr-status-purple)' } },
    { label: 'R&D Aktif', value: `${rdQueue.length}/${rdAlloc.maxConcurrentSlots}` },
  ];
  const moduleHeader = MODULE_HEADERS[activeTab] || null;

  return (
    <div className="animate-fadeIn" style={{ '--thq-team-accent': activeTeam.color || 'var(--rm-red)' }}>
      {/* Mobile-only compact team bar (desktop shows Team Identity Crest in left sidebar) */}
      <div className="rm-thq-mobile-team-bar">
        <div className="rm-thq-identity">
          <TeamLogo
            teamId={activeTeam.id}
            teamName={activeTeam.name}
            color={activeTeam.color}
            size={32}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '14px', fontWeight: 800, color: '#ffffff', lineHeight: 1.15 }}>
              {activeTeam.name}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
              {activeTeam.country} · Tier {activeTeam.tier}
              {suspendedRaces > 0 ? ` · RC beku (${suspendedRaces}s)` : ''}
            </div>
          </div>
        </div>
        {ownedTeams.length > 1 && (
          <select
            className="rm-input rm-thq-team-select"
            aria-label="Pilih tim yang dikelola"
            value={activeTeam.id}
            onChange={(e) => {
              setManagedTeam(e.target.value);
              setFeedback(null);
            }}
          >
            {ownedTeams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Unified Overview Command Hero OR Compact Module Header (Laboratory owns its own header row) */}
      {activeTab === 'overview' && weekendProps ? (
        <TeamWeekendStrip {...weekendProps} telemetryItems={heroTelemetryItems} />
      ) : activeTab !== 'laboratory' && moduleHeader ? (
        <header className="rm-thq-module-head">
          <div className="rm-page-eyebrow">{moduleHeader.eyebrow}</div>
          <h1 className="rm-page-title">{moduleHeader.title}</h1>
          <p className="rm-page-desc">{moduleHeader.desc}</p>
        </header>
      ) : null}

      {/* Action Feedback Banner */}
      {feedback && (
        <div
          className="rm-card"
          aria-live="polite"
          style={{
            marginBottom: '16px',
            padding: '10px 14px',
            borderColor: feedback.ok ? 'var(--clr-status-green)' : 'var(--clr-status-red)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <span style={{ fontSize: '13px', fontWeight: 600, color: feedback.ok ? 'var(--clr-status-green)' : 'var(--clr-status-red)' }}>
            {feedback.text}
          </span>
          <button
            type="button"
            className="rm-btn rm-btn-ghost"
            onClick={() => setFeedback(null)}
            style={{ padding: '4px 8px', fontSize: '12px' }}
          >
            Tutup
          </button>
        </div>
      )}

      {/* Mobile Tabs */}
      <div id="rm-thq-tabs-anchor" className="rm-thq-tabs rm-thq-tabs--mobile-only" role="tablist" aria-label="Menu Markas Team Principal">
        {buildTeamHqTabs({
          academyDriverCount: (activeTeam.academy?.drivers || []).length,
          academyMaxSlots: activeTeam.academy?.maxSlots || 3,
          teamSponsorCount,
          maxSponsors: MAX_ACTIVE_TEAM_SPONSORS,
          rdQueueCount: rdQueue.length,
          rdMaxSlots: rdAlloc.maxConcurrentSlots,
          pressPending,
        }).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`rm-thq-tab-btn ${isActive ? 'active' : ''}`}
            >
              <Icon name={tab.icon} size={15} />
              <span className="rm-thq-tab-label-full">{tab.label}</span>
              <span className="rm-thq-tab-label-short">{tab.shortLabel}</span>
              {tab.badge !== null && (
                <span className="rm-thq-tab-badge">{tab.badge}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW (Balanced Pit-Wall Race Dossier) */}
      {activeTab === 'overview' && (
        <div className="rm-thq-overview-stack">
          {/* Band 1: Car Performance & Active Team Pulse */}
          <div className="rm-thq-band-primary">
            {/* Left: Car Performance */}
            <div className="rm-thq-col">
              <section className="rm-card rm-thq-car-card" aria-label="Performa teknis mobil">
              <div className="rm-section-head">
                <h2 className="rm-section-title">Performa Mobil</h2>
                <div className="rm-thq-head-actions">
                  <span className={`rm-tag ${activeDesignEval.isGreyAreaActive ? 'rm-tag-danger' : 'rm-tag-success'}`}>
                    {activeDesignEval.isGreyAreaActive
                      ? `${activeDesignEval.greyAreaViolations.length} Grey Area · Risiko ${Math.round(
                          activeDesignEval.estimatedDetectionProb * 100
                        )}%`
                      : 'Legal FIA'}
                  </span>
                  <button
                    type="button"
                    className="rm-btn rm-btn-ghost rm-btn-xs"
                    onClick={() => setActiveTab('laboratory')}
                  >
                    Buka Laboratory
                  </button>
                </div>
              </div>

              <div className="rm-thq-radar-wrap">
                <CarPerformanceSpiderChart
                  metrics={carTrackRatings}
                  teamColor={activeTeam.color}
                  maxValue={MAX_PERFORMANCE_STAT}
                />
              </div>

              <div className="rm-thq-spec-grid">
                <div className="rm-thq-spec-cell">
                  <span className="rm-thq-spec-label">Sayap Depan / Belakang</span>
                  <span className="rm-thq-spec-val">
                    {formatSubsystemMetric('frontWingAngle', activeDesign.aero.frontWingAngle)} /{' '}
                    {formatSubsystemMetric('rearWingAngle', activeDesign.aero.rearWingAngle)}
                  </span>
                  <span className="rm-thq-spec-sub">
                    {activeDesignEval.aeroBalance.status === 'optimal'
                      ? 'Balance Optimal'
                      : activeDesignEval.aeroBalance.status === 'front_heavy'
                      ? 'Front-Heavy'
                      : 'Rear-Heavy'}
                  </span>
                </div>

                <div className="rm-thq-spec-cell">
                  <span className="rm-thq-spec-label">Sasis &amp; Lantai</span>
                  <span className="rm-thq-spec-val">
                    {AIRFLOW_MODES[activeDesign.chassis.airflowMode]?.label?.split(' (')[0]} ·{' '}
                    {formatSubsystemMetric('rideHeight', activeDesign.chassis.rideHeight)}
                  </span>
                  <span className="rm-thq-spec-sub">
                    Sidepod {SIDEPOD_DESIGNS[activeDesign.chassis.sidepodDesign]?.label?.split(' (')[0]}
                  </span>
                </div>

                {activeDesignEval.physicsTelemetry && (
                  <div className="rm-thq-spec-cell">
                    <span className="rm-thq-spec-label">Fisika &amp; Bobot</span>
                    <span className="rm-thq-spec-val">
                      {activeDesignEval.physicsTelemetry.powerHp} HP ·{' '}
                      {activeDesignEval.physicsTelemetry.totalWeightKg} kg
                    </span>
                    <span className="rm-thq-spec-sub">
                      DF {activeDesignEval.physicsTelemetry.downforceKg} kg · P/W{' '}
                      <strong className="rm-text-yellow">{activeDesignEval.physicsTelemetry.powerToWeight}</strong> · L/D{' '}
                      <strong className="rm-text-blue">{activeDesignEval.physicsTelemetry.downforceToDrag}</strong>
                    </span>
                  </div>
                )}

                {activeDesignEval.engineTelemetry && (
                  <div className="rm-thq-spec-cell">
                    <span className="rm-thq-spec-label">Powertrain</span>
                    {activeDesignEval.engineTelemetry.isElectric ? (
                      <>
                        <span className="rm-thq-spec-val">Dual-Motor Listrik</span>
                        <span className="rm-thq-spec-sub">R&amp;D mesin ICE nonaktif</span>
                      </>
                    ) : (
                      <>
                        <span className="rm-thq-spec-val">
                          {activeDesignEval.engineTelemetry.isOpenFormula
                            ? `${ENGINE_CONFIG_PARTS[activeDesign.engine.engineConfig]?.shortLabel || 'V6'} · ${
                                ENGINE_TURBO_COUNT_PARTS[activeDesign.engine.turboCount]?.shortLabel || '1 Turbo'
                              }`
                            : activeDesignEval.engineTelemetry.turboEnabled
                            ? 'Turbocharged'
                            : 'Naturally Aspirated'}
                        </span>
                        <span className="rm-thq-spec-sub">
                          Suhu operasi {activeDesignEval.engineTelemetry.operatingTempC}°C
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
              </section>
            </div>

            {/* Right: Driver Lineup + Board Confidence + Last Race Report */}
            <div className="rm-thq-col">
              {/* Twin Cockpit Driver Lineup */}
              <section className="rm-card" aria-label="Garasi pembalap">
                <div className="rm-section-head">
                  <h2 className="rm-section-title">
                    Garasi Pembalap ({(activeTeam.drivers || []).length}/2)
                  </h2>
                  <button
                    type="button"
                    className="rm-btn rm-btn-ghost rm-btn-xs"
                    onClick={() => setActiveTab('contracts')}
                  >
                    Kelola Kontrak
                  </button>
                </div>

                {(activeTeam.drivers || []).length === 0 ? (
                  <p className="rm-thq-empty-copy">
                    Tim belum memiliki pembalap aktif. Buka menu Grid Tim untuk mengaktifkan lisensi atau rekrut dari Free Agents.
                  </p>
                ) : (
                  <div className="rm-thq-driver-grid">
                    {activeTeam.drivers.map((d, idx) => (
                      <div key={d.id} className="rm-thq-driver-card">
                        <div className="rm-thq-driver-top">
                          <div style={{ minWidth: 0 }}>
                            <span className="rm-thq-seat-label">Mobil #{idx + 1}</span>
                            <div className="rm-thq-driver-name">{d.name}</div>
                            <div className="rm-thq-driver-sub">
                              {d.nationality} · {d.trait || 'Calm'}
                            </div>
                          </div>
                          <span className="rm-thq-skill-badge">{d.skill}</span>
                        </div>

                        <div className="rm-thq-driver-metrics">
                          <div className="rm-thq-mini-stat">
                            <span className="rm-thq-mini-label">Kontrak</span>
                            <span className="rm-thq-mini-val">{d.contractSeasonsLeft ?? 1} mus</span>
                          </div>
                          <div className="rm-thq-mini-stat">
                            <span className="rm-thq-mini-label">Moral</span>
                            <span className="rm-thq-mini-val">
                              {typeof d.morale === 'number' ? d.morale : 75}%
                            </span>
                          </div>
                          <div className="rm-thq-mini-stat">
                            <span className="rm-thq-mini-label">Gaji</span>
                            <span className="rm-thq-mini-val">{formatCompactCurrency(d.salary ?? 0)}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Board Confidence */}
              <section className="rm-card" aria-label="Kepercayaan dewan direksi">
                <div className="rm-section-head">
                  <h2 className="rm-section-title">Kepercayaan Dewan</h2>
                  <span className={`rm-tag ${boardTagClass}`}>{boardTier.label}</span>
                </div>
                <div className="rm-thq-board-gauge-layout">
                  <div
                    className="rm-thq-board-gauge"
                    role="meter"
                    aria-label="Kepercayaan Dewan"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={boardPct}
                  >
                    <svg
                      className="rm-thq-board-gauge-svg"
                      viewBox="0 0 112 112"
                      aria-hidden="true"
                    >
                      <circle
                        cx="56"
                        cy="56"
                        r={boardGaugeRadius}
                        className="rm-thq-board-gauge-track"
                      />
                      <circle
                        cx="56"
                        cy="56"
                        r="35"
                        className="rm-thq-board-gauge-inner"
                      />
                      <circle
                        cx="56"
                        cy="56"
                        r={boardGaugeRadius}
                        className="rm-thq-board-gauge-arc"
                        stroke={boardBarColor}
                        strokeDasharray={boardGaugeCircumference}
                        strokeDashoffset={boardGaugeOffset}
                        transform="rotate(-90 56 56)"
                      />
                    </svg>
                    <div className="rm-thq-board-gauge-center">
                      <strong className="rm-thq-board-gauge-val" style={{ color: boardBarColor }}>
                        {boardPct}%
                      </strong>
                      <span className="rm-thq-board-gauge-unit">DEWAN</span>
                    </div>
                  </div>
                  <div className="rm-thq-board-info">
                    <div className="rm-thq-board-target">Target standar Tier {activeTeam.tier}</div>
                    <p className="rm-thq-empty-copy">
                      {boardConfidence < 20
                        ? 'Krisis: dewan meminta peningkatan hasil segera agar posisi Anda tetap aman.'
                        : 'Dewan menilai hasil finis balapan, keutuhan mobil, dan kesehatan kas tim.'}
                    </p>
                  </div>
                </div>
              </section>

              {/* Last Race Report */}
              <section className="rm-card" aria-label="Laporan GP terakhir">
                <div className="rm-section-head">
                  <h2 className="rm-section-title">Laporan GP Terakhir</h2>
                  {lastRaceSummary && (
                    <span className="rm-tag rm-tag-info">Seri #{lastRaceSummary.round}</span>
                  )}
                </div>
                {!lastRaceSummary ? (
                  <p className="rm-thq-empty-copy">
                    Belum ada balapan yang selesai sejak Anda memimpin tim ini. Mulai pekan balap dari panel di atas.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px' }}>
                    <div style={{ fontWeight: 700, color: 'var(--clr-heading)', marginBottom: '2px' }}>
                      {lastRaceSummary.raceName}
                    </div>
                    <div className="rm-thq-stat-row">
                      <span style={{ color: 'var(--clr-text-secondary)' }}>
                        Hadiah GP ({lastRaceSummary.prize?.totalPoints ?? 0} poin)
                      </span>
                      <strong className="rm-text-green">
                        +{formatCurrency(lastRaceSummary.prize?.totalPrize ?? 0)}
                      </strong>
                    </div>
                    {(lastRaceSummary.sponsorPayout ?? 0) > 0 && (
                      <div className="rm-thq-stat-row">
                        <span style={{ color: 'var(--clr-text-secondary)' }}>Pencairan Sponsor</span>
                        <strong className="rm-text-green">
                          +{formatCurrency(lastRaceSummary.sponsorPayout)}
                        </strong>
                      </div>
                    )}
                    <div className="rm-thq-stat-row">
                      <span style={{ color: 'var(--clr-text-secondary)' }}>
                        Kerusakan ({lastRaceSummary.crashBill?.incidents?.length ?? 0} insiden)
                      </span>
                      <strong className={lastRaceSummary.crashBill?.totalCost > 0 ? 'rm-text-red' : 'rm-text-green'}>
                        -{formatCurrency(lastRaceSummary.crashBill?.totalCost ?? 0)}
                      </strong>
                    </div>
                    {lastRaceSummary.crashBill?.incidents?.length > 0 && (
                      <div className="rm-thq-crash-list">
                        {lastRaceSummary.crashBill.incidents.map((inc) => (
                          <div key={inc.driverId}>
                            {inc.driverName}: {inc.reason} (-{formatCompactCurrency(inc.cost)})
                          </div>
                        ))}
                      </div>
                    )}
                    {lastRaceSummary.completedRd?.length > 0 && (
                      <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <strong>Hasil R&amp;D:</strong>
                        {lastRaceSummary.completedRd.map((r) => (
                          <div
                            key={r.id || `${r.department}_${r.nextStat}`}
                            className="rm-thq-stat-row"
                            style={{ flexWrap: 'wrap', fontSize: '12px' }}
                          >
                            <span>
                              {r.failedCorrelation
                                ? `${r.department} gagal korelasi (+0)`
                                : `${r.label || r.department}: +${r.actualGain} (${r.previousStat} → ${r.nextStat})`}
                            </span>
                            <button
                              type="button"
                              className="rm-btn rm-btn-outline rm-btn-xs"
                              onClick={() => {
                                const res = downloadUpgradePoster({
                                  team: activeTeam,
                                  report: { ...r, completedAtRace: lastRaceSummary.round },
                                  regulations,
                                  season,
                                });
                                if (res.ok) {
                                  setFeedback({
                                    ok: true,
                                    text: `Poster upgrade berhasil diunduh (${res.filename}).`,
                                  });
                                }
                              }}
                            >
                              Poster .PNG
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    {lastRaceSummary.caughtGreyReport && (
                      <div style={{ fontSize: '12px', color: 'var(--clr-status-red)', marginTop: '4px' }}>
                        <strong>Razia FIA:</strong> {lastRaceSummary.caughtGreyReport.name} (-{formatCompactCurrency(lastRaceSummary.caughtGreyReport.fineAmount)})
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
          </div>

          <CarSetupCard
            activeTeam={activeTeam}
            nextCircuit={nextCircuit}
            regulations={regulations}
            updateTeamCarSetup={updateTeamCarSetup}
            onFeedback={setFeedback}
          />

          {/* Band 2: Governance & Team Operations (Always Balanced 2-Column) */}
          <div className="rm-thq-band-secondary">
            {/* Left: Integrity & Paddock Oversight */}
            <section className="rm-card" aria-label="Integritas paddock">
              <div className="rm-section-head">
                <h2 className="rm-section-title">Integritas Paddock</h2>
                <span className={`rm-tag ${suspicionTagClass}`}>{suspicionTier.label}</span>
              </div>

              <div className="rm-gov-meter-wrap" style={{ marginBottom: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                  <span style={{ color: 'var(--clr-text-secondary)' }}>Tingkat kecurigaan</span>
                  <strong style={{ color: suspicionBarColor, fontFamily: 'var(--font-heading)', fontSize: '15px', fontVariantNumeric: 'tabular-nums' }}>
                    {suspicion}%
                  </strong>
                </div>
                <div className="rm-gov-meter-track">
                  <div
                    className="rm-gov-meter-fill"
                    style={{ width: `${suspicion}%`, background: suspicionBarColor }}
                  />
                  <div className="rm-gov-meter-ticks">
                    <span className="rm-gov-meter-tick" style={{ left: '30%' }} />
                    <span className="rm-gov-meter-tick" style={{ left: '60%' }} />
                    <span className="rm-gov-meter-tick" style={{ left: '85%' }} />
                  </div>
                </div>
                <div className="rm-gov-meter-legend">
                  <span>0% Bersih</span>
                  <span>30% Rumor</span>
                  <span>60% Etik</span>
                  <span>85% Skandal</span>
                </div>
              </div>

              <p className="rm-thq-empty-copy" style={{ marginBottom: '12px' }}>
                {suspicionTier.description} Setiap balapan bersih menurunkan kecurigaan sebesar -5%.
              </p>

              {hadBiasedActionThisRace && (
                <div className="rm-gov-notice rm-gov-notice--warning" style={{ marginBottom: '8px' }}>
                  <Icon name="clock" size={14} className="rm-text-yellow" style={{ marginTop: '1px' }} />
                  <span>Aksi bias tercatat pada seri ini. Decay -5% pasca-GP ditangguhkan.</span>
                </div>
              )}

              {integrityMods.lobbyApprovalPenalty > 0 && (
                <div className="rm-gov-notice rm-gov-notice--warning" style={{ marginBottom: '8px' }}>
                  <Icon name="warning" size={14} className="rm-text-yellow" style={{ marginTop: '1px' }} />
                  <span>
                    Tier <strong>{suspicionTier.label}</strong>: biaya audit {integrityMods.auditCostMultiplier}x, peluang lobi -{Math.round(integrityMods.lobbyApprovalPenalty * 100)}%.
                  </span>
                </div>
              )}

              {(activeDesignEval.isGreyAreaActive || (activeTeam.activeGreyAreas || []).length > 0) && (
                <div className="rm-gov-notice rm-gov-notice--danger" style={{ marginBottom: '8px' }}>
                  <Icon name="alert-triangle" size={14} className="rm-text-red" style={{ marginTop: '1px' }} />
                  <span>Komponen Grey Area aktif. Audit independen akan membongkarnya.</span>
                </div>
              )}

              {suspicionLog.length > 0 && (
                <div className="rm-gov-log" style={{ marginBottom: '12px' }}>
                  <div className="rm-gov-log-head">Pemicu terbaru</div>
                  {suspicionLog.map((entry) => (
                    <div key={entry.id} className="rm-gov-log-row">
                      <span className="rm-gov-log-round">R#{entry.round}</span>
                      <span className="rm-gov-log-label">{entry.label}</span>
                      <span className="rm-gov-log-delta">+{entry.delta}%</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="rm-thq-gov-actions">
                <button
                  type="button"
                  className="rm-btn rm-btn-outline rm-thq-action-tile"
                  onClick={handleAudit}
                  disabled={
                    suspicion <= 0 ||
                    auditCooldownLeft > 0 ||
                    (activeTeam.budget ?? 0) < dynamicAuditCost
                  }
                >
                  <span className="rm-thq-action-title">Audit Independen</span>
                  <span className="rm-thq-action-meta">
                    {auditCooldownLeft > 0
                      ? `Cooldown ${auditCooldownLeft} seri`
                      : `-${AUDIT_SUSPICION_REDUCTION}% kecurigaan · ${formatCompactCurrency(dynamicAuditCost)}`}
                  </span>
                </button>

                <button
                  type="button"
                  className="rm-btn rm-btn-danger rm-thq-action-tile"
                  onClick={() => setBailoutConfirmOpen(true)}
                  disabled={funds < BAILOUT_AMOUNT}
                >
                  <span className="rm-thq-action-title">Bailout FIA</span>
                  <span className="rm-thq-action-meta">
                    +{formatCompactCurrency(BAILOUT_AMOUNT)} kas · +{BAILOUT_SUSPICION_DELTA}% curiga
                  </span>
                </button>
              </div>
            </section>

            {/* Right: Factory Upgrade (Privateer) OR Operations Snapshot (Factory) */}
            {factoryEval ? (() => {
              const checkItems = [
                {
                  ok: factoryEval.checks.budget,
                  label: `Kas Tim ≥ ${formatCompactCurrency(factoryEval.cost)}`,
                  val: formatCompactCurrency(activeTeam.budget ?? 0),
                },
                {
                  ok: factoryEval.checks.avgPerf,
                  label: `Rata-rata Mobil ≥ ${FACTORY_UPGRADE_MIN_AVG_PERF}`,
                  val: `${factoryEval.avgPerf}/100`,
                },
                {
                  ok: factoryEval.checks.boardConfidence,
                  label: `Dewan ≥ ${FACTORY_UPGRADE_MIN_BOARD}%`,
                  val: `${boardConfidence}%`,
                },
                {
                  ok: factoryEval.checks.racesActive,
                  label: `Aktif ≥ ${FACTORY_UPGRADE_MIN_RACES} Seri`,
                  val: `${factoryEval.racesActive}/${FACTORY_UPGRADE_MIN_RACES}`,
                },
              ];
              const metCount = checkItems.filter((item) => item.ok).length;
              return (
                <section className="rm-card-featured rm-thq-factory-card" aria-label="Program pabrikan">
                  <div className="rm-section-head">
                    <h2 className="rm-section-title">Promosi ke Tim Pabrikan</h2>
                    <span className={`rm-tag ${factoryEval.eligible ? 'rm-tag-success' : 'rm-tag-warning'}`}>
                      {factoryEval.eligible ? 'Siap Promosi' : `${metCount}/4 Syarat`}
                    </span>
                  </div>
                  <p className="rm-thq-empty-copy" style={{ marginBottom: '12px' }}>
                    Bangun fasilitas in-house untuk membuka R&amp;D mesin &amp; paket Major, jual Customer Parts, +{formatCompactCurrency(factoryEval.valuationBonus)} valuasi, dan +8% dewan.
                  </p>
                  <div
                    className="rm-thq-progress-segs"
                    aria-label={`Progres syarat promosi: ${metCount} dari 4 terpenuhi`}
                  >
                    {checkItems.map((item, idx) => (
                      <div
                        key={idx}
                        className={`rm-thq-progress-seg ${item.ok ? 'is-met' : ''}`}
                      />
                    ))}
                  </div>
                  <div className="rm-thq-factory-checks">
                    {checkItems.map((item) => (
                      <div
                        key={item.label}
                        className={`rm-thq-check-cell ${item.ok ? 'is-met' : ''}`}
                      >
                        <span className="rm-thq-check-label">
                          {item.ok && <Icon name="check" size={12} className="rm-text-green" />}
                          <span>{item.label}</span>
                        </span>
                        <strong className={item.ok ? 'rm-text-green' : 'rm-text-yellow'} style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {item.val}
                        </strong>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="rm-btn rm-btn-primary"
                    disabled={!factoryEval.eligible}
                    style={{ width: '100%', marginTop: 'auto' }}
                    onClick={() => {
                      const res = upgradePrivateerToFactory();
                      if (res?.ok) {
                        setFeedback({
                          ok: true,
                          text: `${activeTeam.name} resmi promosi menjadi Tim Factory! Valuasi naik ke ${formatCompactCurrency(res.valuation)}.`,
                        });
                      } else {
                        setFeedback({
                          ok: false,
                          text: res?.reason || 'Syarat promosi ke Tim Pabrikan belum terpenuhi.',
                        });
                      }
                    }}
                  >
                    <Icon name="sliders" size={14} />
                    <span>Upgrade Pabrikan ({formatCompactCurrency(factoryEval.cost)})</span>
                  </button>
                </section>
              );
            })() : (
              <section className="rm-card" aria-label="Ringkasan operasional tim">
                <div className="rm-section-head">
                  <h2 className="rm-section-title">Operasional Tim</h2>
                  <span className="rm-tag rm-tag-success">Tim Pabrikan</span>
                </div>
                <p className="rm-thq-empty-copy" style={{ marginBottom: '12px' }}>
                  Status departemen aktif. Lompat langsung ke modul terkait untuk mengambil keputusan.
                </p>
                <div className="rm-thq-ops-list">
                  <div className="rm-thq-ops-row">
                    <div>
                      <div className="rm-thq-ops-title">Laboratory (R&amp;D)</div>
                      <div className="rm-thq-ops-meta">
                        {rdQueue.length}/{rdAlloc.maxConcurrentSlots} proyek berjalan
                      </div>
                    </div>
                    <button
                      type="button"
                      className="rm-btn rm-btn-outline rm-btn-xs"
                      onClick={() => setActiveTab('laboratory')}
                    >
                      Buka
                    </button>
                  </div>
                  <div className="rm-thq-ops-row">
                    <div>
                      <div className="rm-thq-ops-title">Sponsor Aktif</div>
                      <div className="rm-thq-ops-meta">
                        {teamSponsorCount}/{MAX_ACTIVE_TEAM_SPONSORS} slot kontrak terisi
                      </div>
                    </div>
                    <button
                      type="button"
                      className="rm-btn rm-btn-outline rm-btn-xs"
                      onClick={() => setContractsSubTab('sponsors')}
                    >
                      Buka
                    </button>
                  </div>
                  <div className="rm-thq-ops-row">
                    <div>
                      <div className="rm-thq-ops-title">Academy</div>
                      <div className="rm-thq-ops-meta">
                        {(activeTeam.academy?.drivers || []).length}/{activeTeam.academy?.maxSlots || 3} pembalap muda
                      </div>
                    </div>
                    <button
                      type="button"
                      className="rm-btn rm-btn-outline rm-btn-xs"
                      onClick={() => setActiveTab('academy')}
                    >
                      Buka
                    </button>
                  </div>
                  <div className="rm-thq-ops-row">
                    <div>
                      <div className="rm-thq-ops-title">Politik &amp; Kepatuhan</div>
                      <div className="rm-thq-ops-meta">
                        {pressPending ? 'Tanggapan pers menunggu' : 'Status regulasi terpantau'}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="rm-btn rm-btn-outline rm-btn-xs"
                      onClick={() => setActiveTab('politics')}
                    >
                      Buka
                    </button>
                  </div>
                </div>
              </section>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: KONTRAK & SPONSOR (Gabungan Pembalap + Sponsor) */}
      {activeTab === 'contracts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            className="rm-thq-tabs"
            role="tablist"
            aria-label="Sub-menu Kontrak dan Sponsor"
          >
            <button
              type="button"
              role="tab"
              aria-selected={contractsSubTab === 'drivers'}
              className={`rm-thq-tab-btn ${contractsSubTab === 'drivers' ? 'active' : ''}`}
              onClick={() => setContractsSubTab('drivers')}
            >
              <Icon name="teams" size={14} />
              <span>Kontrak Pembalap</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={contractsSubTab === 'sponsors'}
              className={`rm-thq-tab-btn ${contractsSubTab === 'sponsors' ? 'active' : ''}`}
              onClick={() => setContractsSubTab('sponsors')}
            >
              <Icon name="dollar" size={14} />
              <span>Sponsor Tim</span>
              <span className="rm-thq-tab-badge">{teamSponsorCount}/{MAX_ACTIVE_TEAM_SPONSORS}</span>
            </button>
          </div>

          {contractsSubTab === 'drivers' ? (
            <DriversContractTab
              activeTeam={activeTeam}
              teams={teams}
              freeAgents={freeAgents}
              setDriverRoleStatus={setDriverRoleStatus}
              setDriverTrainingProgram={setDriverTrainingProgram}
              setDriverAcademyFocus={setDriverAcademyFocus}
              renewDriverContract={renewDriverContract}
              signFreeAgentToSeat={signFreeAgentToSeat}
              poachRivalDriver={poachRivalDriver}
              transferDriverBetweenOwnedTeams={transferDriverBetweenOwnedTeams}
              onFeedback={setFeedback}
            />
          ) : (
            <TeamSponsorsTab
              activeTeam={activeTeam}
              activeSponsors={activeSponsors}
              constructorStandings={constructorStandings}
              signTeamSponsor={signTeamSponsor}
              terminateTeamSponsor={terminateTeamSponsor}
              onFeedback={setFeedback}
            />
          )}
        </div>
      )}

      {/* TAB 3: ACADEMY */}
      {activeTab === 'academy' && (
        <TeamAcademyTab
          activeTeam={activeTeam}
          minDriverAge={characteristics?.minDriverAge ?? 18}
          setAcademyDriverFocus={setAcademyDriverFocus}
          trainTeamAcademyDriver={trainTeamAcademyDriver}
          promoteAcademyDriver={promoteAcademyDriver}
          releaseAcademyDriver={releaseAcademyDriver}
          recruitAcademyProspect={recruitAcademyProspect}
          onFeedback={setFeedback}
        />
      )}

      {/* TAB 4: LABORATORY (R&D Workbench) */}
      {activeTab === 'laboratory' && (
        <RdWorkbenchTab
          activeTeam={activeTeam}
          teams={teams}
          regulations={regulations}
          season={season}
          racesCompleted={racesCompleted}
          seasonFinished={seasonFinished}
          currentRoundIndex={currentRoundIndex}
          calendar={calendar}
          teamState={teamScope}
          rdQueue={rdQueue}
          rdHistory={rdHistory}
          applyDesignRdProject={applyDesignRdProject}
          cancelRdProject={cancelRdProject}
          detuneCarDesignToLegal={detuneCarDesignToLegal}
          buyManufacturerSubsystem={buyManufacturerSubsystem}
          onFeedback={setFeedback}
        />
      )}

      {/* TAB 5: POLITIK & GREY AREA */}
      {activeTab === 'politics' && (
        <PoliticsGreyAreaTab
          activeTeam={activeTeam}
          teams={teams}
          regulations={regulations}
          racesCompleted={racesCompleted}
          teamPrincipalState={teamPrincipalState}
          detuneCarDesignToLegal={detuneCarDesignToLegal}
          installGreyArea={installGreyArea}
          decommissionGreyArea={decommissionGreyArea}
          toggleGreyAreaForWeekend={toggleGreyAreaForWeekend}
          lastTribunalResults={lastTribunalResults}
          onOpenRdTab={() => setActiveTab('laboratory')}
          scoutRivalTelemetry={scoutRivalTelemetry}
          fileRivalProtest={fileRivalProtest}
          lobbyRegulationChange={lobbyRegulationChange}
          onFeedback={setFeedback}
        />
      )}

      {/* TAB 3: KAS & MUTASI TIM */}
      {activeTab === 'finance' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '16px' }}>
            <div className="rm-card-featured">
              <div className="rm-section-head">
                <h2 className="rm-section-title">KAS OPERASIONAL TIM</h2>
                <span className="rm-tag rm-tag-success">{activeTeam.name}</span>
              </div>
              <div className="rm-text-green" style={{ fontSize: '26px', fontWeight: 800, fontFamily: 'var(--font-heading)', fontFeatureSettings: "'tnum' 1" }}>
                {formatCurrency(activeTeam.budget ?? 0)}
              </div>
              <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginTop: '6px', marginBottom: 0 }}>
                Dipakai untuk riset R&amp;D, audit independen, dan menanggung tagihan kerusakan DNF. Bertambah dari hadiah poin GP.
              </p>
            </div>

            <div className="rm-card">
              <div className="rm-section-head">
                <h2 className="rm-section-title">KAS LIGA FIA (COMMISSIONER)</h2>
                <span className="rm-tag rm-tag-info">Reputasi {reputation}%</span>
              </div>
              <div className="rm-text-blue" style={{ fontSize: '26px', fontWeight: 800, fontFamily: 'var(--font-heading)', fontFeatureSettings: "'tnum' 1" }}>
                {formatCurrency(funds)}
              </div>
              <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginTop: '6px', marginBottom: 0 }}>
                Terpisah dari kas tim. Memindahkan dana FIA ke tim memicu kenaikan tajam Kecurigaan Konflik Kepentingan.
              </p>
            </div>
          </div>

          <div className="rm-card">
            <div className="rm-section-head">
              <h2 className="rm-section-title">BUKU BESAR TRANSAKSI TIM</h2>
              <span className="rm-tag rm-tag-info">{teamTransactions.length} Mutasi</span>
            </div>
            {teamTransactions.length === 0 ? (
              <p style={{ fontSize: '13px', color: 'var(--clr-text-secondary)', margin: 0 }}>
                Belum ada mutasi transaksi operasional tim.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {teamTransactions.map((tx) => (
                  <div key={tx.id} className="rm-thq-tx-row">
                    <div>
                      <strong style={{ color: 'var(--clr-heading)' }}>{tx.label}</strong>
                      <span style={{ color: 'var(--clr-text-muted)', marginLeft: '8px' }}>Pekan #{tx.week}</span>
                    </div>
                    <strong
                      className={tx.type === 'income' ? 'rm-text-green' : 'rm-text-red'}
                      style={{ fontFeatureSettings: "'tnum' 1" }}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount ?? 0)}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <PressConferencePopCard
        isOpen={isPressPopCardOpen}
        pressPending={pressPending}
        lastRaceSummary={lastRaceSummary}
        onSelectChoice={handlePress}
        onClose={() => {
          if (pressRoundKey) dismissedPressSessionKeys.add(pressRoundKey);
          setPressDismissTick((n) => n + 1);
        }}
        onReopen={() => {
          if (pressRoundKey) dismissedPressSessionKeys.delete(pressRoundKey);
          setPressDismissTick((n) => n + 1);
        }}
      />

      <ConfirmModal
        isOpen={bailoutConfirmOpen}
        title="Konfirmasi Backdoor Bailout FIA"
        message={`Anda akan menyalurkan ${formatCurrency(BAILOUT_AMOUNT)} dari Kas Liga FIA ke ${activeTeam.name}. Tindakan ini menaikkan Kecurigaan Paddock sebesar +${BAILOUT_SUSPICION_DELTA}% dan menurunkan Reputasi FIA sebesar ${BAILOUT_REPUTATION_DELTA}%. Lanjutkan?`}
        confirmLabel="Salurkan Dana Ilegal"
        cancelLabel="Batal"
        variant="danger"
        onConfirm={handleConfirmBailout}
        onCancel={() => setBailoutConfirmOpen(false)}
      />
    </div>
  );
}
