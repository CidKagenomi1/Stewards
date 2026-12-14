import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import Icon from '../../components/common/Icon.jsx';
import TeamLogo from '../../components/common/TeamLogo.jsx';
import ConfirmModal from '../../components/common/ConfirmModal.jsx';
import DriversContractTab from './components/DriversContractTab.jsx';
import TeamSponsorsTab from './components/TeamSponsorsTab.jsx';
import PoliticsGreyAreaTab from './components/PoliticsGreyAreaTab.jsx';
import RdWorkbenchTab from './components/RdWorkbenchTab.jsx';
import CarSetupCard from './components/CarSetupCard.jsx';
import { formatCurrency, formatCompactCurrency } from '../../utils/formatters.js';
import { downloadUpgradePoster } from '../../utils/upgradePosterGenerator.js';
import {
  MAX_CONCURRENT_RD,
  MAX_ACTIVE_TEAM_SPONSORS,
  MAX_PERFORMANCE_STAT,
  RD_DEPARTMENTS,
  BAILOUT_AMOUNT,
  BAILOUT_SUSPICION_DELTA,
  BAILOUT_REPUTATION_DELTA,
  AUDIT_COST,
  AUDIT_SUSPICION_REDUCTION,
  getSuspicionTier,
  getBoardConfidenceTier,
} from '../../engine/teamPrincipalEngine.js';
import {
  AIRFLOW_MODES,
  SIDEPOD_DESIGNS,
  ensureTeamCarDesign,
  evaluateCarDesign,
  evaluateTrackMatch,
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
    constructorStandings,
    teamPrincipalState,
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
    renewDriverContract,
    signFreeAgentToSeat,
    poachRivalDriver,
    signTeamSponsor,
    terminateTeamSponsor,
    detuneCarDesignToLegal,
    fileRivalProtest,
    lobbyRegulationChange,
    submitPressResponse,
    buyManufacturerSubsystem,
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
      constructorStandings: state.constructorStandings || [],
      teamPrincipalState: state.teamPrincipalState || {},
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
      renewDriverContract: state.renewDriverContract,
      signFreeAgentToSeat: state.signFreeAgentToSeat,
      poachRivalDriver: state.poachRivalDriver,
      signTeamSponsor: state.signTeamSponsor,
      terminateTeamSponsor: state.terminateTeamSponsor,
      detuneCarDesignToLegal: state.detuneCarDesignToLegal,
      fileRivalProtest: state.fileRivalProtest,
      lobbyRegulationChange: state.lobbyRegulationChange,
      submitPressResponse: state.submitPressResponse,
      buyManufacturerSubsystem: state.buyManufacturerSubsystem,
    }))
  );

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'rd' | 'finance'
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

  const suspicion = teamPrincipalState.integritySuspicion ?? 0;
  const suspicionTier = getSuspicionTier(suspicion);
  const boardConfidence = teamPrincipalState.boardConfidence ?? 75;
  const boardTier = getBoardConfidenceTier(boardConfidence);
  const suspendedRaces = teamPrincipalState.raceControlSuspendedRaces ?? 0;
  const rdQueue = (teamPrincipalState.rdQueue || []).filter((p) => p.teamId === activeTeam.id);
  const rdHistory = (teamPrincipalState.rdHistory || []).filter((p) => p.teamId === activeTeam.id);
  const activeSponsors = teamPrincipalState.activeSponsors || [];
  const teamSponsorCount = activeSponsors.filter((s) => s.teamId === activeTeam.id).length;
  const teamTransactions = teamPrincipalState.teamTransactions || [];
  const lastRaceSummary = teamPrincipalState.lastRaceSummary || null;
  const pressPending = Boolean(
    lastRaceSummary && (teamPrincipalState.lastPressRound || 0) < lastRaceSummary.round
  );

  const perf = activeTeam.performance || { engine: 0, aero: 0, reliability: 0, chassis: 0 };
  const avgPerf = Math.round((perf.engine + perf.aero + perf.reliability + perf.chassis) / 4);
  const activeDesign = ensureTeamCarDesign(activeTeam);
  const activeDesignEval = evaluateCarDesign(activeDesign, regulations);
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
    <div className="animate-fadeIn">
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
            badge: `${rdQueue.length}/${MAX_CONCURRENT_RD}`,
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
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '16px' }}>
          {/* Technical Specs Gauges */}
          <div className="rm-card">
            <div className="rm-section-head">
              <h2 className="rm-section-title">PERFORMA TEKNIS MOBIL</h2>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <span className="rm-tag rm-tag-info">Avg {avgPerf}/100</span>
                <span className="rm-tag rm-tag-purple">Efektif GP: {nextTrackMatch.effectiveRating}</span>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {RD_DEPARTMENTS.map((dept) => {
                const val = Number(perf[dept.id] ?? 0);
                return (
                  <div key={dept.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 600, color: 'var(--clr-heading)' }}>{dept.label}</span>
                      <span className={dept.colorClass} style={{ fontWeight: 700, fontFeatureSettings: "'tnum' 1" }}>
                        {val} / {MAX_PERFORMANCE_STAT}
                      </span>
                    </div>
                    <div style={{ height: '7px', background: 'var(--clr-bg-elevated)', borderRadius: '999px', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.min(100, val)}%`,
                          height: '100%',
                          background:
                            dept.id === 'engine'
                              ? 'var(--clr-status-yellow)'
                              : dept.id === 'aero'
                              ? 'var(--clr-status-blue)'
                              : dept.id === 'reliability'
                              ? 'var(--clr-status-green)'
                              : '#a855f7',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              style={{
                marginTop: '14px',
                paddingTop: '12px',
                borderTop: '1px solid var(--clr-border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                fontSize: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <strong style={{ color: 'var(--clr-heading)', textTransform: 'uppercase', fontSize: '11px' }}>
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
              <div style={{ color: 'var(--clr-text-secondary)', lineHeight: 1.5 }}>
                Sayap Depan/Belakang:{' '}
                <strong style={{ color: 'var(--clr-heading)' }}>
                  {formatSubsystemMetric('frontWingAngle', activeDesign.aero.frontWingAngle)} /{' '}
                  {formatSubsystemMetric('rearWingAngle', activeDesign.aero.rearWingAngle)}
                </strong>{' '}
                (
                {activeDesignEval.aeroBalance.status === 'optimal'
                  ? 'Balance Optimal'
                  : activeDesignEval.aeroBalance.status === 'front_heavy'
                  ? 'Front-Heavy'
                  : 'Rear-Heavy'}
                )
              </div>
              <div style={{ color: 'var(--clr-text-secondary)', lineHeight: 1.5 }}>
                Airflow:{' '}
                <strong style={{ color: 'var(--clr-heading)' }}>
                  {AIRFLOW_MODES[activeDesign.chassis.airflowMode]?.label}
                </strong>{' '}
                • Ride Height:{' '}
                <strong style={{ color: 'var(--clr-heading)' }}>
                  {formatSubsystemMetric('rideHeight', activeDesign.chassis.rideHeight)}
                </strong>{' '}
                • Sidepod:{' '}
                <strong style={{ color: 'var(--clr-heading)' }}>
                  {SIDEPOD_DESIGNS[activeDesign.chassis.sidepodDesign]?.label?.split(' (')[0]}
                </strong>
              </div>
              {activeDesignEval.engineTelemetry && (
                <div style={{ color: 'var(--clr-text-secondary)', lineHeight: 1.5 }}>
                  Unit Tenaga:{' '}
                  <strong style={{ color: 'var(--clr-heading)' }}>
                    {activeDesignEval.engineTelemetry.horsepower} HP
                  </strong>{' '}
                  • Bobot:{' '}
                  <strong style={{ color: 'var(--clr-heading)' }}>
                    {activeDesignEval.engineTelemetry.engineWeightKg} kg
                  </strong>{' '}
                  • Suhu:{' '}
                  <strong style={{ color: 'var(--clr-heading)' }}>
                    {activeDesignEval.engineTelemetry.operatingTempC}°C
                  </strong>{' '}
                  ({activeDesignEval.engineTelemetry.turboEnabled ? 'Turbo' : 'NA/EV'})
                </div>
              )}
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

          {/* Conflict of Interest & Integrity */}
          <div className="rm-card-featured">
            <div className="rm-section-head">
              <h2 className="rm-section-title">KONFLIK KEPENTINGAN &amp; INTEGRITAS</h2>
              <span className={`rm-tag ${suspicionTagClass}`}>{suspicionTier.label}</span>
            </div>
            <div style={{ marginBottom: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '6px' }}>
                <span style={{ color: 'var(--clr-text-secondary)' }}>Tingkat Kecurigaan Paddock</span>
                <strong style={{ color: suspicionBarColor, fontFeatureSettings: "'tnum' 1" }}>{suspicion}%</strong>
              </div>
              <div style={{ height: '10px', background: 'var(--clr-bg-elevated)', borderRadius: '999px', overflow: 'hidden', border: '1px solid var(--clr-border-subtle)' }}>
                <div
                  style={{
                    width: `${suspicion}%`,
                    height: '100%',
                    background: suspicionBarColor,
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
              <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginTop: '8px', lineHeight: 1.5 }}>
                {suspicionTier.description} Setiap balapan bersih menurunkan kecurigaan sebesar -5%.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button
                type="button"
                className="rm-btn rm-btn-outline"
                onClick={handleAudit}
                disabled={suspicion <= 0 || (activeTeam.budget ?? 0) < AUDIT_COST}
                style={{
                  width: '100%',
                  opacity: suspicion <= 0 || (activeTeam.budget ?? 0) < AUDIT_COST ? 0.55 : 1,
                }}
              >
                <Icon name="shield" size={14} />
                <span>
                  Audit Independen (-{AUDIT_SUSPICION_REDUCTION}% Kecurigaan • Biaya {formatCompactCurrency(AUDIT_COST)} Kas Tim)
                </span>
              </button>

              <button
                type="button"
                className="rm-btn rm-btn-danger"
                onClick={() => setBailoutConfirmOpen(true)}
                disabled={funds < BAILOUT_AMOUNT}
                style={{ width: '100%', opacity: funds < BAILOUT_AMOUNT ? 0.55 : 1 }}
              >
                <Icon name="alert-triangle" size={14} />
                <span>
                  Backdoor Bailout FIA (+{formatCompactCurrency(BAILOUT_AMOUNT)} ke Tim • +{BAILOUT_SUSPICION_DELTA}% Kecurigaan)
                </span>
              </button>
            </div>
          </div>

          {/* Driver Lineup */}
          <div className="rm-card">
            <div className="rm-section-head">
              <h2 className="rm-section-title">SUSUNAN PEMBALAP ({(activeTeam.drivers || []).length}/2)</h2>
              <span className="rm-tag rm-tag-info">Garasi Tim</span>
            </div>
            {(activeTeam.drivers || []).length === 0 ? (
              <p style={{ fontSize: '13px', color: 'var(--clr-text-secondary)' }}>
                Tim belum memiliki pembalap aktif (aktifkan lisensi tim di halaman Grid Tim untuk merekrut otomatis dari Free Agents).
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {activeTeam.drivers.map((d, idx) => (
                  <div
                    key={d.id}
                    style={{
                      background: 'var(--clr-bg-elevated)',
                      border: '1px solid var(--clr-border-subtle)',
                      borderRadius: 'var(--rm-radius-sharp)',
                      padding: '10px 12px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                        Mobil #{idx + 1} — {d.name} ({d.nationality})
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '3px' }}>
                        Karakter: <strong>{d.trait || 'Calm'}</strong> • Agresi: {d.aggression ?? 78} • Kontrak:{' '}
                        <strong>{d.contractSeasonsLeft ?? 1} Musim</strong> • Moral:{' '}
                        <strong>{typeof d.morale === 'number' ? d.morale : 75}%</strong> • Gaji: {formatCompactCurrency(d.salary ?? 0)}
                      </div>
                    </div>
                    <span className="rm-tag rm-tag-warning" style={{ fontFeatureSettings: "'tnum' 1" }}>
                      Skill {d.skill}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Last Race Summary */}
          <div className="rm-card">
            <div className="rm-section-head">
              <h2 className="rm-section-title">LAPORAN GP TERAKHIR</h2>
              {lastRaceSummary && <span className="rm-tag rm-tag-info">Seri #{lastRaceSummary.round}</span>}
            </div>
            {!lastRaceSummary ? (
              <p style={{ fontSize: '13px', color: 'var(--clr-text-secondary)' }}>
                Belum ada balapan yang diselesaikan sejak Anda mengambil alih kursi Team Principal.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                <div style={{ fontWeight: 700, color: 'var(--clr-heading)' }}>{lastRaceSummary.raceName}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--clr-text-secondary)' }}>
                    Pemasukan GP ({lastRaceSummary.prize?.totalPoints ?? 0} Poin)
                  </span>
                  <strong className="rm-text-green">+{formatCurrency(lastRaceSummary.prize?.totalPrize ?? 0)}</strong>
                </div>
                {(lastRaceSummary.sponsorPayout ?? 0) > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--clr-text-secondary)' }}>Pencairan Sponsor GP</span>
                    <strong className="rm-text-green">+{formatCurrency(lastRaceSummary.sponsorPayout)}</strong>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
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
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '8px',
                          background: 'var(--clr-bg-elevated)',
                          padding: '6px 9px',
                          borderRadius: 'var(--rm-radius-sharp)',
                        }}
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
            <div style={{ height: '10px', background: 'var(--clr-bg-elevated)', borderRadius: '999px', overflow: 'hidden', border: '1px solid var(--clr-border-subtle)', marginBottom: '8px' }}>
              <div style={{ width: `${boardConfidence}%`, height: '100%', background: boardBarColor, transition: 'width 0.3s ease' }} />
            </div>
            <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', margin: 0, lineHeight: 1.5 }}>
              {boardConfidence < 20
                ? 'KRISIS: Dewan direksi mengultimatum kinerja tim segera membaik agar posisi Anda tidak dicopot.'
                : 'Board menilai hasil finis per balapan sesuai standar tier tim, keutuhan mobil, serta kesehatan kas tim.'}
            </p>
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
      )}

      {/* TAB 2: PEMBALAP & KONTRAK */}
      {activeTab === 'drivers' && (
        <DriversContractTab
          activeTeam={activeTeam}
          teams={teams}
          freeAgents={freeAgents}
          setDriverRoleStatus={setDriverRoleStatus}
          renewDriverContract={renewDriverContract}
          signFreeAgentToSeat={signFreeAgentToSeat}
          poachRivalDriver={poachRivalDriver}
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
                  <div
                    key={tx.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      background: 'var(--clr-bg-elevated)',
                      padding: '9px 12px',
                      borderRadius: 'var(--rm-radius-sharp)',
                      fontSize: '12px',
                    }}
                  >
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
