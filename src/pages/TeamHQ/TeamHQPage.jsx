import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
import { formatCurrency, formatCompactCurrency } from '../../utils/formatters.js';
import { getTeamPrincipalTeamState } from '../../domain/teamPrincipalState.js';
import { downloadUpgradePoster } from '../../utils/upgradePosterGenerator.js';
import { buildTeamHqTabs, normalizeTeamHqTab } from '../../components/layout/teamHqTabs.js';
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

export default function TeamHQPage() {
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
      scoutRivalTelemetry: state.scoutRivalTelemetry,
      fileRivalProtest: state.fileRivalProtest,
      lobbyRegulationChange: state.lobbyRegulationChange,
      submitPressResponse: state.submitPressResponse,
      buyManufacturerSubsystem: state.buyManufacturerSubsystem,
      upgradePrivateerToFactory: state.upgradePrivateerToFactory,
    }))
  );

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = normalizeTeamHqTab(searchParams.get('tab'));
  const setActiveTab = (tabId) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('hq', 'team');
    nextParams.set('tab', normalizeTeamHqTab(tabId));
    setSearchParams(nextParams, { replace: true });
  };
  const [feedback, setFeedback] = useState(null); // { ok, text }
  const [bailoutConfirmOpen, setBailoutConfirmOpen] = useState(false);

  const ownedTeams = teams.filter((t) => t.isOwnedByPlayer);
  const activeTeam =
    ownedTeams.find((t) => t.id === managedTeamId) || ownedTeams[0] || null;

  if (!activeTeam) {
    return (
      <div className="animate-fadeIn">
        <div className="rm-page-header">
          <div>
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

  return (
    <div className="animate-fadeIn" style={{ '--thq-team-accent': activeTeam.color || 'var(--rm-red)' }}>
      {/* Header */}
      <div className="rm-page-header rm-thq-header">
        <div className="rm-thq-identity">
          <TeamLogo
            teamId={activeTeam.id}
            teamName={activeTeam.name}
            color={activeTeam.color}
            size={42}
          />
          <div style={{ minWidth: 0 }}>
            <h1 className="rm-page-title">
              <span>TEAM HQ — {activeTeam.name.toUpperCase()}</span>
            </h1>
            <p className="rm-page-desc">
              {activeTeam.country} • Tier: <strong>{activeTeam.tier}</strong> •{' '}
              <strong>{activeTeam.licenseActive ? 'Aktif di Grid' : 'Cadangan'}</strong>
              {suspendedRaces > 0 && (
                <span className="rm-text-red" style={{ marginLeft: '8px', fontWeight: 700 }}>
                  • Race Control Dibekukan ({suspendedRaces} seri)
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="rm-thq-header-right">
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
          <div className="rm-thq-kpi-strip">
            <div className="rm-thq-kpi-item">
              <span className="rm-thq-kpi-label">Mobil</span>
              <span className="rm-thq-kpi-val rm-text-blue">{avgPerf}/100</span>
            </div>
            <div className="rm-thq-kpi-item" title={`Board: ${boardTier.label}`}>
              <span className="rm-thq-kpi-label">Board</span>
              <span className={`rm-thq-kpi-val ${boardConfidence >= 70 ? 'rm-text-green' : boardConfidence >= 45 ? 'rm-text-yellow' : 'rm-text-red'}`}>
                {boardConfidence}%
              </span>
            </div>
            <div className="rm-thq-kpi-item" title={`Kecurigaan: ${suspicionTier.label}`}>
              <span className="rm-thq-kpi-label">Kecurigaan</span>
              <span className={`rm-thq-kpi-val ${suspicionTier.tone === 'success' ? 'rm-text-green' : suspicionTier.tone === 'warning' ? 'rm-text-yellow' : 'rm-text-red'}`}>
                {suspicion}%
              </span>
            </div>
            <div className="rm-thq-kpi-item">
              <span className="rm-thq-kpi-label">Konstruktor</span>
              <span className="rm-thq-kpi-val" style={{ color: 'var(--clr-status-purple)' }}>
                {standingLabel}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Action Feedback Banner */}
      {feedback && (
        <div
          className="rm-card"
          style={{
            marginBottom: '14px',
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
            style={{ padding: '4px 8px', fontSize: '11px' }}
          >
            Tutup
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="rm-thq-tabs" role="tablist" aria-label="Menu Markas Team Principal">
        {[
          {
            id: 'overview',
            icon: 'shield',
            label: 'Overview & Integritas',
            shortLabel: 'Overview',
            badge: null,
          },
          {
            id: 'drivers',
            icon: 'teams',
            label: 'Pembalap & Kontrak',
            shortLabel: 'Pembalap',
            badge: null,
          },
          {
            id: 'academy',
            icon: 'user',
            label: 'Akademi Tim',
            shortLabel: 'Akademi',
            badge: `${(activeTeam.academy?.drivers || []).length}/${activeTeam.academy?.maxSlots || 3}`,
          },
          {
            id: 'sponsors',
            icon: 'dollar',
            label: 'Sponsor Tim',
            shortLabel: 'Sponsor',
            badge: `${teamSponsorCount}/${MAX_ACTIVE_TEAM_SPONSORS}`,
          },
          {
            id: 'rd',
            icon: 'car',
            label: 'Pengembangan R&D',
            shortLabel: 'R&D',
            badge: `${rdQueue.length}/${rdAlloc.maxConcurrentSlots}`,
          },
          {
            id: 'politics',
            icon: 'scrutineering',
            label: 'Politik & Kepatuhan',
            shortLabel: 'Politik',
            badge: pressPending ? '!' : null,
          },
          {
            id: 'finance',
            icon: 'finance',
            label: 'Kas & Mutasi Tim',
            shortLabel: 'Kas Tim',
            badge: null,
          },
        ].map((tab) => {
      <div id="rm-thq-tabs-anchor" className="rm-thq-tabs" role="tablist" aria-label="Menu Markas Team Principal">
        {buildTeamHqTabs({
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

      {/* TAB 1: OVERVIEW & INTEGRITAS */}
      {activeTab === 'overview' && (
        <div className="rm-thq-overview-grid">
          <div className="rm-thq-col">
            {/* Technical Specs Gauges */}
            <div className="rm-card">
              <div className="rm-section-head">
                <h2 className="rm-section-title">PERFORMA TEKNIS MOBIL</h2>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <span className="rm-tag rm-tag-info">Avg {avgPerf}/100</span>
                  <span className="rm-tag rm-tag-purple">Efektif GP: {nextTrackMatch.effectiveRating}</span>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', padding: '4px 0' }}>
                <CarPerformanceSpiderChart
                  metrics={carTrackRatings}
                  teamColor={activeTeam.color}
                  maxValue={MAX_PERFORMANCE_STAT}
                />
              </div>

              <div
                style={{
                  marginTop: '14px',
                  paddingTop: '14px',
                  borderTop: '1px solid var(--clr-border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong style={{ color: 'var(--clr-heading)', textTransform: 'uppercase', fontSize: '11px', letterSpacing: '0.04em' }}>
                    Ringkasan Konfigurasi Desain
                  </strong>
                  <span className={`rm-tag ${activeDesignEval.isGreyAreaActive ? 'rm-tag-danger' : 'rm-tag-success'}`}>
                    {activeDesignEval.isGreyAreaActive
                      ? `${activeDesignEval.greyAreaViolations.length} Over-Allowance • Risiko Razia ${Math.round(
                          activeDesignEval.estimatedDetectionProb * 100
                        )}%`
                      : '100% Legal FIA'}
                  </span>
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
                      {AIRFLOW_MODES[activeDesign.chassis.airflowMode]?.label?.split(' (')[0]} •{' '}
                      {formatSubsystemMetric('rideHeight', activeDesign.chassis.rideHeight)}
                    </span>
                    <span className="rm-thq-spec-sub">
                      Sidepod: {SIDEPOD_DESIGNS[activeDesign.chassis.sidepodDesign]?.label?.split(' (')[0]}
                    </span>
                  </div>

                  {activeDesignEval.physicsTelemetry && (
                    <div className="rm-thq-spec-cell">
                      <span className="rm-thq-spec-label">Fisika &amp; Bobot</span>
                      <span className="rm-thq-spec-val">
                        {activeDesignEval.physicsTelemetry.powerHp} HP •{' '}
                        {activeDesignEval.physicsTelemetry.totalWeightKg} kg
                      </span>
                      <span className="rm-thq-spec-sub">
                        DF {activeDesignEval.physicsTelemetry.downforceKg} kg • P/W{' '}
                        <strong className="rm-text-yellow">{activeDesignEval.physicsTelemetry.powerToWeight}</strong> • L/D{' '}
                        <strong className="rm-text-blue">{activeDesignEval.physicsTelemetry.downforceToDrag}</strong>
                      </span>
                    </div>
                  )}

                  {activeDesignEval.engineTelemetry && (
                    <div className="rm-thq-spec-cell">
                      <span className="rm-thq-spec-label">Powertrain</span>
                      {activeDesignEval.engineTelemetry.isElectric ? (
                        <>
                          <span className="rm-thq-spec-val">All-Electric Dual-Motor</span>
                          <span className="rm-thq-spec-sub">R&amp;D Mesin ICE Nonaktif</span>
                        </>
                      ) : (
                        <>
                          <span className="rm-thq-spec-val">
                            {activeDesignEval.engineTelemetry.isOpenFormula
                              ? `${ENGINE_CONFIG_PARTS[activeDesign.engine.engineConfig]?.shortLabel || 'V6'} • ${
                                  ENGINE_TURBO_COUNT_PARTS[activeDesign.engine.turboCount]?.shortLabel || '1 Turbo'
                                }`
                              : activeDesignEval.engineTelemetry.turboEnabled
                              ? 'Turbocharged'
                              : 'Naturally Aspirated'}
                          </span>
                          <span className="rm-thq-spec-sub">
                            Suhu Operasi {activeDesignEval.engineTelemetry.operatingTempC}°C
                          </span>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Setup Mobil (Instan Tanpa R&D) */}
            <CarSetupCard
              activeTeam={activeTeam}
              nextCircuit={nextCircuit}
              regulations={regulations}
              updateTeamCarSetup={updateTeamCarSetup}
              onFeedback={setFeedback}
            />

            {/* Driver Lineup */}
            <div className="rm-card">
              <div className="rm-section-head">
                <h2 className="rm-section-title">SUSUNAN PEMBALAP ({(activeTeam.drivers || []).length}/2)</h2>
                <span className="rm-tag rm-tag-info">Garasi Tim</span>
              </div>
              {(activeTeam.drivers || []).length === 0 ? (
                <p style={{ fontSize: '13px', color: 'var(--clr-text-secondary)', margin: 0 }}>
                  Tim belum memiliki pembalap aktif (aktifkan lisensi tim di halaman Grid Tim untuk merekrut otomatis dari Free Agents).
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {activeTeam.drivers.map((d, idx) => (
                    <div key={d.id} className="rm-thq-driver-row">
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                          Mobil #{idx + 1} — {d.name} ({d.nationality})
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '3px' }}>
                          Karakter: <strong>{d.trait || 'Calm'}</strong> • Agresi: {d.aggression ?? 78} • Kontrak:{' '}
                          <strong>{d.contractSeasonsLeft ?? 1} Musim</strong> • Moral:{' '}
                          <strong>{typeof d.morale === 'number' ? d.morale : 75}%</strong> • Gaji: {formatCompactCurrency(d.salary ?? 0)}
                        </div>
                      </div>
                      <span className="rm-tag rm-tag-warning" style={{ fontFeatureSettings: "'tnum' 1", flexShrink: 0 }}>
                        Skill {d.skill}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="rm-thq-col">
            {/* Conflict of Interest & Integrity */}
            <div className="rm-card-featured">
              <div className="rm-section-head">
                <h2 className="rm-section-title">KONFLIK KEPENTINGAN &amp; INTEGRITAS</h2>
                <span className={`rm-tag ${suspicionTagClass}`}>{suspicionTier.label}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '12px' }}>
                <div className="rm-gov-meter-wrap">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                    <span style={{ color: 'var(--clr-text-secondary)' }}>Tingkat Kecurigaan Paddock</span>
                    <strong style={{ color: suspicionBarColor, fontFamily: 'var(--font-heading)', fontSize: '14px', fontFeatureSettings: "'tnum' 1" }}>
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

                <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', margin: 0, lineHeight: 1.5 }}>
                  {suspicionTier.description} Setiap balapan bersih menurunkan kecurigaan sebesar -5%.
                </p>

                {hadBiasedActionThisRace && (
                  <div className="rm-gov-notice rm-gov-notice--warning">
                    <Icon name="clock" size={14} className="rm-text-yellow" style={{ marginTop: '1px' }} />
                    <span>Aksi bias tercatat pada seri ini — decay -5% pasca-GP ditangguhkan.</span>
                  </div>
                )}

                {integrityMods.lobbyApprovalPenalty > 0 && (
                  <div className="rm-gov-notice rm-gov-notice--warning">
                    <Icon name="warning" size={14} className="rm-text-yellow" style={{ marginTop: '1px' }} />
                    <span>
                      Penalti tier <strong>{suspicionTier.label}</strong>: biaya audit {integrityMods.auditCostMultiplier}x • peluang lobi FIA -{Math.round(integrityMods.lobbyApprovalPenalty * 100)}%.
                    </span>
                  </div>
                )}

                {(activeDesignEval.isGreyAreaActive || (activeTeam.activeGreyAreas || []).length > 0) && (
                  <div className="rm-gov-notice rm-gov-notice--danger">
                    <Icon name="alert-triangle" size={14} className="rm-text-red" style={{ marginTop: '1px' }} />
                    <span>
                      Peringatan Audit Balik: mobil memiliki komponen Grey Area aktif — audit independen akan membongkarnya!
                    </span>
                  </div>
                )}

                {suspicionLog.length > 0 && (
                  <div className="rm-gov-log">
                    <div className="rm-gov-log-head">Riwayat Pemicu Terbaru</div>
                    {suspicionLog.map((entry) => (
                      <div key={entry.id} className="rm-gov-log-row">
                        <span className="rm-gov-log-round">R#{entry.round}</span>
                        <span className="rm-gov-log-label">{entry.label}</span>
                        <span className="rm-gov-log-delta">+{entry.delta}%</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  type="button"
                  className="rm-btn rm-btn-outline"
                  onClick={handleAudit}
                  disabled={
                    suspicion <= 0 ||
                    auditCooldownLeft > 0 ||
                    (activeTeam.budget ?? 0) < dynamicAuditCost
                  }
                  style={{
                    width: '100%',
                    justifyContent: 'flex-start',
                    opacity:
                      suspicion <= 0 ||
                      auditCooldownLeft > 0 ||
                      (activeTeam.budget ?? 0) < dynamicAuditCost
                        ? 0.55
                        : 1,
                  }}
                >
                  <Icon name="shield" size={14} />
                  <span>
                    {auditCooldownLeft > 0
                      ? `Audit Independen (Cooldown ${auditCooldownLeft} Seri)`
                      : `Audit Independen (-${AUDIT_SUSPICION_REDUCTION}% Kecurigaan • Biaya ${formatCompactCurrency(dynamicAuditCost)} Kas Tim)`}
                  </span>
                </button>

                <button
                  type="button"
                  className="rm-btn rm-btn-danger"
                  onClick={() => setBailoutConfirmOpen(true)}
                  disabled={funds < BAILOUT_AMOUNT}
                  style={{ width: '100%', justifyContent: 'flex-start', opacity: funds < BAILOUT_AMOUNT ? 0.55 : 1 }}
                >
                  <Icon name="alert-triangle" size={14} />
                  <span>
                    Backdoor Bailout FIA (+{formatCompactCurrency(BAILOUT_AMOUNT)} ke Tim • +{BAILOUT_SUSPICION_DELTA}% Kecurigaan)
                  </span>
                </button>
              </div>
            </div>

            {/* Board Confidence Card */}
            <div className="rm-card">
              <div className="rm-section-head">
                <h2 className="rm-section-title">KEPERCAYAAN DEWAN DIREKSI (BOARD)</h2>
                <span className={`rm-tag ${boardTagClass}`}>{boardTier.label}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '6px' }}>
                <span style={{ color: 'var(--clr-text-secondary)' }}>Ekspektasi Tier {activeTeam.tier}</span>
                <strong style={{ color: boardBarColor, fontFeatureSettings: "'tnum' 1" }}>{boardConfidence}%</strong>
              </div>
              <div className="rm-thq-meter-track rm-thq-meter-track--lg" style={{ marginBottom: '8px' }}>
                <div
                  className="rm-thq-meter-fill"
                  style={{ width: `${boardConfidence}%`, background: boardBarColor }}
                />
              </div>
              <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', margin: 0, lineHeight: 1.5 }}>
                {boardConfidence < 20
                  ? 'KRISIS: Dewan direksi mengultimatum kinerja tim segera membaik agar posisi Anda tidak dicopot.'
                  : 'Board menilai hasil finis per balapan sesuai standar tier tim, keutuhan mobil, serta kesehatan kas tim.'}
              </p>
            </div>

            {/* Privateer -> Factory Upgrade Card */}
            {factoryEval && (() => {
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
                  val: `${factoryEval.racesActive}/${FACTORY_UPGRADE_MIN_RACES} seri`,
                },
              ];
              const metCount = checkItems.filter((item) => item.ok).length;
              return (
              <div className="rm-card-featured">
                <div className="rm-section-head">
                  <h2 className="rm-section-title">PROGRAM PABRIKAN (PRIVATEER → FACTORY)</h2>
                  <span className={`rm-tag ${factoryEval.eligible ? 'rm-tag-success' : 'rm-tag-warning'}`}>
                    {factoryEval.eligible ? 'Siap Promosi' : `${metCount}/4 Syarat Terpenuhi`}
                  </span>
                </div>
                <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginTop: 0, marginBottom: '10px', lineHeight: 1.5 }}>
                  Bangun fasilitas Power Unit &amp; terowongan angin in-house untuk naik menjadi <strong>Tim Factory (Works)</strong>: buka R&amp;D mesin &amp; paket Major/Radikal, jual Customer Parts ke tim lain, +{formatCompactCurrency(factoryEval.valuationBonus)} valuasi, dan +8% Dewan.
                </p>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: '6px',
                    marginBottom: '10px',
                  }}
                  aria-label={`Progres syarat promosi: ${metCount} dari 4 terpenuhi`}
                >
                  {checkItems.map((item, idx) => (
                    <div
                      key={idx}
                      style={{
                        height: '5px',
                        borderRadius: 'var(--rm-radius-sharp)',
                        background: item.ok ? 'var(--clr-status-green)' : 'var(--clr-border-subtle)',
                        transition: 'background 0.25s ease',
                      }}
                    />
                  ))}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '8px', marginBottom: '12px' }}>
                  {checkItems.map((item) => (
                    <div
                      key={item.label}
                      style={{
                        padding: '8px 10px',
                        background: 'var(--clr-bg-elevated)',
                        border: `1px solid ${item.ok ? 'var(--clr-status-green)' : 'var(--clr-border-subtle)'}`,
                        borderRadius: 'var(--rm-radius-sharp)',
                        fontSize: '11px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: 'var(--clr-text-secondary)' }}>
                          {item.ok && <Icon name="check" size={12} className="rm-text-green" />}
                          <span>{item.label}</span>
                        </span>
                        <strong
                          className={item.ok ? 'rm-text-green' : 'rm-text-yellow'}
                          style={{ fontFeatureSettings: "'tnum' 1" }}
                        >
                          {item.val}
                        </strong>
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="rm-btn rm-btn-primary"
                  disabled={!factoryEval.eligible}
                  style={{ width: '100%', opacity: factoryEval.eligible ? 1 : 0.6 }}
                  onClick={() => {
                    const res = upgradePrivateerToFactory();
                    if (res?.ok) {
                      setFeedback({
                        ok: true,
                        text: `${activeTeam.name} resmi promosi menjadi Tim Factory! Valuasi naik ke ${formatCompactCurrency(res.valuation)} dan R&D Pabrikan terbuka.`,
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
                  <span>Upgrade ke Tim Pabrikan ({formatCompactCurrency(factoryEval.cost)})</span>
                </button>
              </div>
              );
            })()}

            {/* Last Race Summary */}
            <div className="rm-card">
              <div className="rm-section-head">
                <h2 className="rm-section-title">LAPORAN GP TERAKHIR</h2>
                {lastRaceSummary && <span className="rm-tag rm-tag-info">Seri #{lastRaceSummary.round}</span>}
              </div>
              {!lastRaceSummary ? (
                <p style={{ fontSize: '13px', color: 'var(--clr-text-secondary)', margin: 0 }}>
                  Belum ada balapan yang diselesaikan sejak Anda mengambil alih kursi Team Principal.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px' }}>
                  <div style={{ fontWeight: 700, color: 'var(--clr-heading)', marginBottom: '2px' }}>
                    {lastRaceSummary.raceName}
                  </div>
                  <div className="rm-thq-stat-row">
                    <span style={{ color: 'var(--clr-text-secondary)' }}>
                      Pemasukan GP ({lastRaceSummary.prize?.totalPoints ?? 0} Poin)
                    </span>
                    <strong className="rm-text-green">+{formatCurrency(lastRaceSummary.prize?.totalPrize ?? 0)}</strong>
                  </div>
                  {(lastRaceSummary.sponsorPayout ?? 0) > 0 && (
                    <div className="rm-thq-stat-row">
                      <span style={{ color: 'var(--clr-text-secondary)' }}>Pencairan Sponsor GP</span>
                      <strong className="rm-text-green">+{formatCurrency(lastRaceSummary.sponsorPayout)}</strong>
                    </div>
                  )}
                  <div className="rm-thq-stat-row">
                    <span style={{ color: 'var(--clr-text-secondary)' }}>
                      Tagihan Kerusakan / DNF ({lastRaceSummary.crashBill?.incidents?.length ?? 0} insiden)
                    </span>
                    <strong className={lastRaceSummary.crashBill?.totalCost > 0 ? 'rm-text-red' : 'rm-text-green'}>
                      -{formatCurrency(lastRaceSummary.crashBill?.totalCost ?? 0)}
                    </strong>
                  </div>
                  {lastRaceSummary.crashBill?.incidents?.length > 0 && (
                    <div style={{ fontSize: '11px', color: 'var(--clr-status-red)', background: 'var(--clr-bg-elevated)', padding: '8px 10px', borderRadius: 'var(--rm-radius-sharp)' }}>
                      {lastRaceSummary.crashBill.incidents.map((inc) => (
                        <div key={inc.driverId}>
                          • {inc.driverName}: {inc.reason} (-{formatCompactCurrency(inc.cost)})
                        </div>
                      ))}
                    </div>
                  )}
                  {lastRaceSummary.completedRd?.length > 0 && (
                    <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <strong>Hasil R&amp;D:</strong>
                      {lastRaceSummary.completedRd.map((r) => (
                        <div
                          key={r.id || `${r.department}_${r.nextStat}`}
                          className="rm-thq-stat-row"
                          style={{ flexWrap: 'wrap', fontSize: '11px' }}
                        >
                          <span>
                            {r.failedCorrelation
                              ? `${r.department} gagal korelasi (+0)`
                              : `${r.label || r.department}: +${r.actualGain} (${r.previousStat} → ${r.nextStat})`}
                          </span>
                          <button
                            type="button"
                            className="rm-btn rm-btn-outline"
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
                            style={{ padding: '3px 8px', fontSize: '10px', whiteSpace: 'nowrap' }}
                          >
                            Poster .PNG
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {lastRaceSummary.caughtGreyReport && (
                    <div style={{ fontSize: '11px', color: 'var(--clr-status-red)', marginTop: '4px' }}>
                      <strong>Razia FIA:</strong> Terciduk {lastRaceSummary.caughtGreyReport.name} (-{formatCompactCurrency(lastRaceSummary.caughtGreyReport.fineAmount)})
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Optional Post-Race Press Conference */}
            {pressPending && (
              <div className="rm-card-featured">
                <div className="rm-section-head">
                  <h2 className="rm-section-title">KONFERENSI PERS PASCA-GP (OPSIONAL)</h2>
                  <span className="rm-tag rm-tag-info">Seri #{lastRaceSummary.round}</span>
                </div>
                <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginBottom: '10px', lineHeight: 1.5 }}>
                  Wartawan paddock menunggu tanggapan Anda setelah {lastRaceSummary.raceName}. Anda bebas memilih pernyataan atau langsung bungkam.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                  <button
                    type="button"
                    className="rm-btn rm-btn-outline"
                    onClick={() => handlePress('praise')}
                    style={{ width: '100%', justifyContent: 'flex-start', fontSize: '12px' }}
                  >
                    Puji Pembalap &amp; Kru (+4% Moral Pembalap, +15K Fans)
                  </button>
                  <button
                    type="button"
                    className="rm-btn rm-btn-outline"
                    onClick={() => handlePress('mind_games')}
                    style={{ width: '100%', justifyContent: 'flex-start', fontSize: '12px' }}
                  >
                    Serang Rival / Mind Games (+35K Fans, Panaskan Paddock)
                  </button>
                  <button
                    type="button"
                    className="rm-btn rm-btn-outline"
                    onClick={() => handlePress('fair_play')}
                    style={{ width: '100%', justifyContent: 'flex-start', fontSize: '12px' }}
                  >
                    Komitmen Fair Play (-4% Kecurigaan, +3% Board Confidence)
                  </button>
                  <button
                    type="button"
                    className="rm-btn rm-btn-ghost"
                    onClick={() => handlePress('no_comment')}
                    style={{ width: '100%', fontSize: '12px', border: '1px solid var(--clr-border-subtle)' }}
                  >
                    Bungkam / No Comment (Skip Pers — Aman &amp; Netral)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PEMBALAP & KONTRAK */}
      {activeTab === 'drivers' && (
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
      )}

      {/* TAB 2B: AKADEMI TIM */}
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

      {/* TAB 3: SPONSOR TIM */}
      {activeTab === 'sponsors' && (
        <TeamSponsorsTab
          activeTeam={activeTeam}
          activeSponsors={activeSponsors}
          constructorStandings={constructorStandings}
          signTeamSponsor={signTeamSponsor}
          terminateTeamSponsor={terminateTeamSponsor}
          onFeedback={setFeedback}
        />
      )}

      {/* TAB 4: PENGEMBANGAN R&D */}
      {activeTab === 'rd' && (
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
          onOpenRdTab={() => setActiveTab('rd')}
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
