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
import TeamPortfolioTab from './components/TeamPortfolioTab.jsx';
import PoliticsGreyAreaTab from './components/PoliticsGreyAreaTab.jsx';
import FinancePage from '../Finance/FinancePage.jsx';
import RdWorkbenchTab from './components/RdWorkbenchTab.jsx';
import CarSetupCard from './components/CarSetupCard.jsx';
import TeamWeekendStrip from '../Dashboard/components/TeamWeekendStrip.jsx';
import { formatCurrency, formatCompactCurrency } from '../../utils/formatters.js';
import { getTeamPrincipalTeamState } from '../../domain/teamPrincipalState.js';
import { downloadUpgradePoster } from '../../utils/upgradePosterGenerator.js';
import {
  normalizeTeamHqTab,
  normalizeContractsSubTab,
  normalizeFinanceSubTab,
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
    eyebrow: 'Team Manager · Kontrak & Sponsor',
    title: 'Kontrak & Sponsor',
    desc: 'Kelola perpanjangan kursi pembalap, rekrutmen bursa, serta mitra sponsor tim.',
  },
  laboratory: {
    eyebrow: 'Team Manager · Laboratory',
    title: 'Laboratory',
    desc: 'Kembangkan paket R&D mobil lintas departemen dan pantau progres pengembangan aktif.',
  },
  academy: {
    eyebrow: 'Team Manager · Academy',
    title: 'Academy',
    desc: 'Bina dan promosikan pembalap muda menuju kursi balap utama.',
  },
  politics: {
    eyebrow: 'Team Manager · Politik',
    title: 'Politik & Kepatuhan',
    desc: 'Pantau regulasi teknis, komponen grey area, lobi, serta rivalitas paddock.',
  },
  finance: {
    eyebrow: 'Team Manager · Finansial',
    title: 'Finansial',
    desc: 'Ringkasan kas operasional tim dan buku besar transaksi musim berjalan.',
  },
};

export default function TeamHQPage({ weekendProps = null } = {}) {
  const {
    teams,
    freeAgents,
    managedTeamId,
    funds,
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
  const financeSubTab = normalizeFinanceSubTab(searchParams.get('sub'));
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
  const setFinanceSubTab = (subId) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('hq', 'team');
    nextParams.set('tab', 'finance');
    nextParams.set('sub', subId === 'portfolio' ? 'portfolio' : 'budget');
    setSearchParams(nextParams, { replace: true });
  };
  const [feedback, setFeedback] = useState(null); // { ok, text }
  const [bailoutConfirmOpen, setBailoutConfirmOpen] = useState(false);
  const [setupExpanded, setSetupExpanded] = useState(false);

  const ownedTeams = teams.filter((t) => t.isOwnedByPlayer);
  const activeTeam =
    ownedTeams.find((t) => t.id === managedTeamId) || ownedTeams[0] || null;

  if (!activeTeam) {
    return (
      <div className="animate-fadeIn">
        <div className="rm-page-header">
          <div>
            <div className="rm-page-eyebrow">Team Manager · Markas Tim</div>
            <h1 className="rm-page-title">
              <Icon name="sliders" size={22} className="rm-text-red" />
              <span>MARKAS TEAM MANAGER (TEAM HQ)</span>
            </h1>
            <p className="rm-page-desc">
              Pusat kendali internal tim balap, pengembangan mobil R&amp;D, keuangan tim, serta manajemen risiko konflik kepentingan.
            </p>
          </div>
        </div>

        <div className="rm-card rm-hairline-panel rm-thq-empty-card">
          <div className="rm-thq-empty-head">
            <Icon name="teams" size={24} className="rm-text-yellow" />
            <h2 className="rm-thq-empty-title">
              Belum Ada Tim yang Dimiliki
            </h2>
          </div>
          <p className="rm-thq-empty-desc">
            Anda saat ini masih berperan penuh sebagai <strong>FIA Commissioner</strong>. Kumpulkan dana liga terlebih dahulu,
            lalu beli salah satu tim yang tersedia di bursa untuk mengambil alih kursi <strong>Team Manager</strong> dan membuka seluruh fasilitas Team HQ.
          </p>
          <Link to="/teams" className="rm-btn rm-btn-primary rm-thq-empty-cta">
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
  const lastRaceSummary = teamScope.lastRaceSummary || null;
  const pressPending = Boolean(
    lastRaceSummary && (teamScope.lastPressRound || 0) < lastRaceSummary.round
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

  const effectiveGpClass =
    nextTrackMatch.effectiveRating > avgPerf
      ? 'rm-text-green'
      : nextTrackMatch.effectiveRating < avgPerf
      ? 'rm-text-yellow'
      : 'rm-text-blue';
  const heroTelemetryItems = [
    { label: 'Rata-rata Mobil', value: `${avgPerf}/100` },
    { label: 'Efektif GP', value: nextTrackMatch.effectiveRating, valueClass: effectiveGpClass },
    { label: 'Konstruktor', value: standingLabel },
    { label: 'R&D Aktif', value: `${rdQueue.length}/${rdAlloc.maxConcurrentSlots}` },
  ];
  const isSetupDefault = (() => {
    const setup = activeTeam.carSetup;
    if (!setup) return true;
    return (
      (Number(setup.wingTrim) || 0) === 0 &&
      (Number(setup.rideHeightTrim) || 0) === 0 &&
      (Number(setup.coolingTrim) || 0) === 0
    );
  })();
  const overviewNextActions = [
    rdQueue.length < rdAlloc.maxConcurrentSlots
      ? {
          id: 'rd-slot',
          label: 'Slot R&D Kosong',
          meta: `${rdQueue.length}/${rdAlloc.maxConcurrentSlots}`,
          tone: 'info',
          onClick: () => setActiveTab('laboratory'),
        }
      : null,
    isSetupDefault
      ? {
          id: 'car-setup',
          label: 'Setup Mobil',
          meta: 'Default',
          tone: 'warn',
          onClick: () => {
            setSetupExpanded(true);
            requestAnimationFrame(() => {
              const el = document.getElementById('rm-car-setup');
              if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
          },
        }
      : null,
    pressPending
      ? {
          id: 'press',
          label: 'Konferensi Pers',
          meta: 'Menunggu',
          tone: 'danger',
          onClick: () => setActiveTab('politics'),
        }
      : null,
    teamSponsorCount < MAX_ACTIVE_TEAM_SPONSORS
      ? {
          id: 'sponsor',
          label: 'Slot Sponsor',
          meta: `${teamSponsorCount}/${MAX_ACTIVE_TEAM_SPONSORS}`,
          tone: 'warn',
          onClick: () => setContractsSubTab('sponsors'),
        }
      : null,
    (activeTeam.drivers || []).length < 2
      ? {
          id: 'driver',
          label: 'Kursi Pembalap Kosong',
          meta: `${(activeTeam.drivers || []).length}/2`,
          tone: 'danger',
          onClick: () => setActiveTab('contracts'),
        }
      : null,
  ].filter(Boolean);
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
          <div className="rm-u-min-w-0">
            <div className="rm-thq-mobile-team-name">
              {activeTeam.name}
            </div>
            <div className="rm-thq-mobile-team-sub">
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
        <TeamWeekendStrip
          {...weekendProps}
          telemetryItems={heroTelemetryItems}
          carRating={avgPerf}
          teamName={activeTeam.name}
          nextActions={overviewNextActions}
        />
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
          className={`rm-work-panel rm-thq-feedback-banner ${feedback.ok ? 'is-ok' : 'is-err'}`}
          aria-live="polite"
        >
          <span className="rm-thq-feedback-text">
            {feedback.text}
          </span>
          <button
            type="button"
            className="rm-btn rm-btn-ghost rm-u-btn-sm"
            onClick={() => setFeedback(null)}
          >
            Tutup
          </button>
        </div>
      )}

      {/* TAB 1: OVERVIEW (Layar Panggung di atas, Ruang Kerja datar tanpa kotak bersarang di bawah) */}
      {activeTab === 'overview' && (
        <div className="rm-thq-overview-stack rm-work-surface">
          <div className="rm-work-divider" aria-hidden="true">
            <span className="rm-work-divider-label">Ruang Kerja Tim</span>
            <span className="rm-work-divider-line" />
          </div>

          {ownedTeams.length > 1 && (
            <section
              className="rm-work-panel rm-pf-multi-strip"
              aria-label="Pilih cepat tim milik sendiri"
            >
              <div className="rm-pf-multi-head">
                <span className="rm-pf-multi-label">
                  Multi-Tim ({ownedTeams.length} Waralaba) — Klik untuk cek setup &amp; data tim
                </span>
                <button
                  type="button"
                  className="rm-btn rm-btn-ghost rm-u-btn-xs"
                  onClick={() => setFinanceSubTab('portfolio')}
                >
                  Portofolio &amp; Bursa
                </button>
              </div>
              <div className="rm-pf-multi-grid">
                {ownedTeams.map((t) => {
                  const isCurrent = t.id === activeTeam.id;
                  const sIdx = constructorStandings.findIndex((c) => c.teamId === t.id);
                  const sPts = sIdx >= 0 ? constructorStandings[sIdx]?.points ?? 0 : 0;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className={`rm-pf-multi-chip ${isCurrent ? 'is-active' : ''}`}
                      onClick={() => {
                        if (!isCurrent) {
                          setManagedTeam(t.id);
                          setFeedback({
                            ok: true,
                            text: `Beralih mengelola ${t.name}.`,
                          });
                        }
                      }}
                    >
                      <TeamLogo teamId={t.id} teamName={t.name} color={t.color} size={24} />
                      <div className="rm-u-min-w-0 rm-pf-multi-info">
                        <span className="rm-pf-multi-name">{t.name}</span>
                        <span className="rm-pf-multi-meta rm-u-tnum">
                          {sIdx >= 0 ? `P${sIdx + 1} · ${sPts} pts` : 'Cadangan'} ·{' '}
                          {formatCompactCurrency(t.budget ?? 0)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Band 1: Car Performance (left) + Unified Team Garage & Pulse (right) */}
          <div className="rm-ov-band-main">
            <section className="rm-ov-panel rm-ov-car-panel" aria-label="Performa teknis mobil">
              <div className="rm-ov-panel-head">
                <div className="rm-u-flex-row-sm-wrap">
                  <h2 className="rm-ov-panel-title">Performa Mobil</h2>
                  <span
                    className={`rm-ov-status-inline ${
                      activeDesignEval.isGreyAreaActive ? 'rm-text-red' : 'rm-text-green'
                    }`}
                  >
                    <i className="rm-ov-status-dot" aria-hidden="true" />
                    {activeDesignEval.isGreyAreaActive
                      ? `${activeDesignEval.greyAreaViolations.length} Grey Area · Risiko ${Math.round(
                          activeDesignEval.estimatedDetectionProb * 100
                        )}%`
                      : 'Legal FIA'}
                  </span>
                </div>
                <button
                  type="button"
                  className="rm-btn rm-btn-ghost rm-btn-xs"
                  onClick={() => setActiveTab('laboratory')}
                >
                  Buka Laboratory
                </button>
              </div>

              <div className="rm-ov-radar-wrap">
                <CarPerformanceSpiderChart
                  metrics={carTrackRatings}
                  teamColor={activeTeam.color}
                  maxValue={MAX_PERFORMANCE_STAT}
                />
              </div>

              <div className="rm-ov-spec-strip rm-u-tnum">
                <div className="rm-ov-spec-cell">
                  <span className="rm-ov-spec-label">Sayap F/R</span>
                  <span className="rm-ov-spec-val">
                    {formatSubsystemMetric('frontWingAngle', activeDesign.aero.frontWingAngle)} /{' '}
                    {formatSubsystemMetric('rearWingAngle', activeDesign.aero.rearWingAngle)}
                  </span>
                </div>

                <div className="rm-ov-spec-cell">
                  <span className="rm-ov-spec-label">Sasis</span>
                  <span className="rm-ov-spec-val">
                    {AIRFLOW_MODES[activeDesign.chassis.airflowMode]?.label?.split(' (')[0]} ·{' '}
                    {formatSubsystemMetric('rideHeight', activeDesign.chassis.rideHeight)}
                  </span>
                </div>

                {activeDesignEval.physicsTelemetry && (
                  <div className="rm-ov-spec-cell">
                    <span className="rm-ov-spec-label">Tenaga / Bobot</span>
                    <span className="rm-ov-spec-val">
                      {activeDesignEval.physicsTelemetry.powerHp} HP ·{' '}
                      {activeDesignEval.physicsTelemetry.totalWeightKg} kg
                    </span>
                  </div>
                )}

                {activeDesignEval.engineTelemetry && (
                  <div className="rm-ov-spec-cell">
                    <span className="rm-ov-spec-label">Powertrain</span>
                    <span className="rm-ov-spec-val">
                      {activeDesignEval.engineTelemetry.isElectric
                        ? 'Dual-Motor EV'
                        : activeDesignEval.engineTelemetry.isOpenFormula
                        ? `${ENGINE_CONFIG_PARTS[activeDesign.engine.engineConfig]?.shortLabel || 'V6'} · ${
                            ENGINE_TURBO_COUNT_PARTS[activeDesign.engine.turboCount]?.shortLabel || '1 Turbo'
                          }`
                        : activeDesignEval.engineTelemetry.turboEnabled
                        ? `Turbo · ${activeDesignEval.engineTelemetry.operatingTempC}°C`
                        : `NA · ${activeDesignEval.engineTelemetry.operatingTempC}°C`}
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* Right: 1 Unified Panel — Driver Lineup + Board & Last Race Pulse */}
            <section className="rm-ov-panel rm-ov-team-panel" aria-label="Garasi pembalap dan status tim">
              <div>
                <div className="rm-ov-panel-head">
                  <h2 className="rm-ov-panel-title">
                    Garasi Pembalap ({(activeTeam.drivers || []).length}/2)
                  </h2>
                  <button
                    type="button"
                    className="rm-btn rm-btn-ghost rm-btn-xs"
                    onClick={() => setActiveTab('contracts')}
                  >
                    Kontrak
                  </button>
                </div>

                {(activeTeam.drivers || []).length === 0 ? (
                  <p className="rm-thq-empty-copy">
                    Belum ada pembalap aktif. Rekrut dari menu Kontrak atau Grid Tim.
                  </p>
                ) : (
                  <div className="rm-ov-driver-list">
                    {activeTeam.drivers.map((d, idx) => (
                      <div key={d.id} className="rm-ov-driver-row">
                        <span className="rm-ov-driver-num rm-u-tnum">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="rm-ov-driver-id">
                          <div className="rm-ov-driver-name">{d.name}</div>
                          <div className="rm-ov-driver-sub">
                            {d.nationality} · {d.trait || 'Calm'}
                          </div>
                        </div>
                        <div className="rm-ov-driver-meta rm-u-tnum">
                          <span>{d.contractSeasonsLeft ?? 1} mus</span>
                          <span>{typeof d.morale === 'number' ? d.morale : 75}% moral</span>
                          <span>{formatCompactCurrency(d.salary ?? 0)}</span>
                        </div>
                        <span className="rm-ov-driver-skill rm-u-tnum">{d.skill}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rm-ov-pulse-row">
                {/* Board Confidence (Tappable → Politics tab) */}
                <button
                  type="button"
                  className="rm-ov-pulse-col rm-ov-pulse-col--btn"
                  onClick={() => setActiveTab('politics')}
                  aria-label={`Kepercayaan Dewan ${boardPct}% (${boardTier.label}) — buka Politik`}
                >
                  <div className="rm-ov-pulse-head">
                    <span className="rm-ov-micro-title">Kepercayaan Dewan</span>
                    <Icon name="arrow-right" size={12} className="rm-ov-pulse-arrow" />
                  </div>
                  <div className="rm-ov-pulse-val-row">
                    <div className="rm-ov-pulse-num rm-u-tnum" style={{ color: boardBarColor }}>
                      {boardPct}%
                    </div>
                    <span className={`rm-tag ${boardTagClass} rm-ov-tier-pill`}>
                      {boardTier.label}
                    </span>
                  </div>
                  <div className="rm-ov-bar-track">
                    <div
                      className="rm-ov-bar-fill"
                      style={{ width: `${boardPct}%`, background: boardBarColor }}
                    />
                  </div>
                  <div className="rm-ov-pulse-note">
                    {boardConfidence < 20
                      ? 'Krisis: tingkatkan hasil GP segera.'
                      : `Target standar Tier ${activeTeam.tier}.`}
                  </div>
                </button>

                {/* Last Race Summary */}
                <div className="rm-ov-pulse-col rm-ov-pulse-col--split">
                  <div className="rm-ov-pulse-head">
                    <span className="rm-ov-micro-title">Laporan GP Terakhir</span>
                    {lastRaceSummary && (
                      <span className="rm-ov-round-tag rm-u-tnum">R#{lastRaceSummary.round}</span>
                    )}
                  </div>
                  {!lastRaceSummary ? (
                    <p className="rm-ov-pulse-note">
                      Belum ada hasil GP. Mulai pekan balap dari panggung di atas.
                    </p>
                  ) : (
                    <div className="rm-ov-report-list">
                      <div className="rm-thq-report-race">{lastRaceSummary.raceName}</div>
                      <div className="rm-ov-report-row">
                        <span className="rm-ov-report-label">
                          Hadiah ({lastRaceSummary.prize?.totalPoints ?? 0} pts)
                        </span>
                        <strong
                          className="rm-ov-report-val rm-text-green rm-u-tnum"
                          title={formatCurrency(lastRaceSummary.prize?.totalPrize ?? 0)}
                        >
                          +{formatCompactCurrency(lastRaceSummary.prize?.totalPrize ?? 0)}
                        </strong>
                      </div>
                      {(lastRaceSummary.sponsorPayout ?? 0) > 0 && (
                        <div className="rm-ov-report-row">
                          <span className="rm-ov-report-label">Sponsor</span>
                          <strong
                            className="rm-ov-report-val rm-text-green rm-u-tnum"
                            title={formatCurrency(lastRaceSummary.sponsorPayout)}
                          >
                            +{formatCompactCurrency(lastRaceSummary.sponsorPayout)}
                          </strong>
                        </div>
                      )}
                      <div className="rm-ov-report-row">
                        <span className="rm-ov-report-label">
                          Kerusakan ({lastRaceSummary.crashBill?.incidents?.length ?? 0})
                        </span>
                        <strong
                          className={`rm-ov-report-val ${lastRaceSummary.crashBill?.totalCost > 0 ? 'rm-text-red' : 'rm-text-green'} rm-u-tnum`}
                          title={formatCurrency(lastRaceSummary.crashBill?.totalCost ?? 0)}
                        >
                          -{formatCompactCurrency(lastRaceSummary.crashBill?.totalCost ?? 0)}
                        </strong>
                      </div>
                      {(lastRaceSummary.crashBill?.incidents?.length > 0 || lastRaceSummary.completedRd?.length > 0) && (
                        <details className="rm-thq-details">
                          <summary className="rm-thq-details-summary">
                            Rincian (
                            {(lastRaceSummary.crashBill?.incidents?.length ?? 0) +
                              (lastRaceSummary.completedRd?.length ?? 0)}
                            )
                          </summary>
                          <div className="rm-thq-details-body">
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
                              <div className="rm-thq-rd-summary">
                                <strong>Hasil R&amp;D:</strong>
                                {lastRaceSummary.completedRd.map((r) => (
                                  <div
                                    key={r.id || `${r.department}_${r.nextStat}`}
                                    className="rm-thq-stat-row rm-u-flex-wrap-xs"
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
                          </div>
                        </details>
                      )}
                      {lastRaceSummary.caughtGreyReport && (
                        <div className="rm-thq-grey-alert">
                          <strong>Razia FIA:</strong> {lastRaceSummary.caughtGreyReport.name} (-{formatCompactCurrency(lastRaceSummary.caughtGreyReport.fineAmount)})
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>

          <CarSetupCard
            activeTeam={activeTeam}
            nextCircuit={nextCircuit}
            regulations={regulations}
            updateTeamCarSetup={updateTeamCarSetup}
            onFeedback={setFeedback}
            collapsible
            expanded={setupExpanded}
            onToggleExpand={() => setSetupExpanded((v) => !v)}
          />

          {/* Band 2: Team Status */}
          {factoryEval ? (() => {
              const checkItems = [
                {
                  ok: factoryEval.checks.budget,
                  label: `Kas ≥ ${formatCompactCurrency(factoryEval.cost)}`,
                  val: formatCompactCurrency(activeTeam.budget ?? 0),
                },
                {
                  ok: factoryEval.checks.avgPerf,
                  label: `Mobil ≥ ${FACTORY_UPGRADE_MIN_AVG_PERF}`,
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
                <section className="rm-ov-panel rm-thq-factory-card" aria-label="Program pabrikan">
                  <div className="rm-ov-panel-head">
                    <h2 className="rm-ov-panel-title">Promosi ke Tim Pabrikan</h2>
                    <span className={`rm-tag ${factoryEval.eligible ? 'rm-tag-success' : 'rm-tag-warning'}`}>
                      {factoryEval.eligible ? 'Siap Promosi' : `${metCount}/4 Syarat`}
                    </span>
                  </div>
                  <p className="rm-ov-pulse-note rm-u-mb-10">
                    Buka R&amp;D mesin, jual Customer Parts &amp; +{formatCompactCurrency(factoryEval.valuationBonus)} valuasi.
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
                  <div className="rm-ov-check-list rm-u-mb-12">
                    {checkItems.map((item) => (
                      <div key={item.label} className="rm-ov-check-row">
                        <span className="rm-ov-check-label">
                          {item.ok && <Icon name="check" size={12} className="rm-text-green" />}
                          <span>{item.label}</span>
                        </span>
                        <strong className={`${item.ok ? 'rm-text-green' : 'rm-text-yellow'} rm-u-tnum`}>
                          {item.val}
                        </strong>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="rm-btn rm-btn-primary rm-u-w-full rm-u-mt-auto"
                    disabled={!factoryEval.eligible}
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
              <section className="rm-ov-panel" aria-label="Ringkasan markas tim">
                <div className="rm-ov-panel-head">
                  <h2 className="rm-ov-panel-title">Ringkasan Markas</h2>
                  <span className="rm-tag rm-tag-success">Tim Pabrikan</span>
                </div>
                <div className="rm-ov-hq-strip">
                  <button
                    type="button"
                    className="rm-ov-hq-stat"
                    onClick={() => setActiveTab('finance')}
                  >
                    <span className="rm-ov-spec-label">Kas Tim</span>
                    <span className="rm-ov-hq-val rm-text-green rm-u-tnum">
                      {formatCompactCurrency(activeTeam.budget ?? 0)}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="rm-ov-hq-stat"
                    onClick={() => setContractsSubTab('sponsors')}
                  >
                    <span className="rm-ov-spec-label">Sponsor</span>
                    <span className="rm-ov-hq-val rm-u-tnum">
                      {teamSponsorCount}/{MAX_ACTIVE_TEAM_SPONSORS}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="rm-ov-hq-stat"
                    onClick={() => setActiveTab('academy')}
                  >
                    <span className="rm-ov-spec-label">Academy</span>
                    <span className="rm-ov-hq-val rm-u-tnum">
                      {(activeTeam.academy?.drivers || []).length}/{activeTeam.academy?.maxSlots || 3}
                    </span>
                  </button>
                </div>
                <p className="rm-ov-pulse-note">
                  {pressPending
                    ? 'Tanggapan konferensi pers menunggu di tab Politik.'
                    : 'Seluruh departemen utama berjalan normal.'}
                </p>
              </section>
            )}
        </div>
      )}

      {/* TAB 2: KONTRAK & SPONSOR (Gabungan Pembalap + Sponsor) */}
      {activeTab === 'contracts' && (
        <div className="rm-u-flex-col-lg">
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
          pressPending={pressPending}
          lastRaceSummary={lastRaceSummary}
          onSubmitPress={handlePress}
          boardProps={{
            boardConfidence: boardPct,
            boardTier,
            boardTagClass,
            boardBarColor,
            lastBoardDelta: lastRaceSummary?.boardDelta ?? null,
            factoryMinBoard: FACTORY_UPGRADE_MIN_BOARD,
          }}
          integrityProps={{
            suspicion,
            suspicionTier,
            suspicionTagClass,
            suspicionBarColor,
            hadBiasedActionThisRace,
            integrityMods,
            isGreyAreaActive:
              activeDesignEval.isGreyAreaActive ||
              (activeTeam.activeGreyAreas || []).length > 0,
            suspicionLog,
            auditCooldownLeft,
            dynamicAuditCost,
            auditSuspicionReduction: AUDIT_SUSPICION_REDUCTION,
            bailoutAmount: BAILOUT_AMOUNT,
            funds,
            onOrderAudit: handleAudit,
            onOpenBailout: () => setBailoutConfirmOpen(true),
          }}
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

      {/* TAB 6: FINANSIAL */}
      {activeTab === 'finance' && (
        <div className="rm-u-flex-col-lg">
          <div
            className="rm-thq-tabs"
            role="tablist"
            aria-label="Sub-menu Finansial dan Portofolio Tim"
          >
            <button
              type="button"
              role="tab"
              aria-selected={financeSubTab === 'budget'}
              className={`rm-thq-tab-btn ${financeSubTab === 'budget' ? 'active' : ''}`}
              onClick={() => setFinanceSubTab('budget')}
            >
              <Icon name="finance" size={14} />
              <span>Keuangan Tim</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={financeSubTab === 'portfolio'}
              className={`rm-thq-tab-btn ${financeSubTab === 'portfolio' ? 'active' : ''}`}
              onClick={() => setFinanceSubTab('portfolio')}
            >
              <Icon name="teams" size={14} />
              <span className="rm-thq-tab-label-full">Portofolio &amp; Bursa Tim</span>
              <span className="rm-thq-tab-label-short">Portofolio</span>
              <span className="rm-thq-tab-badge rm-u-tnum">{ownedTeams.length} Tim</span>
            </button>
          </div>

          {financeSubTab === 'budget' ? (
            <FinancePage embedded />
          ) : (
            <TeamPortfolioTab />
          )}
        </div>
      )}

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
