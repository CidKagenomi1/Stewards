import React, { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import Icon from '../../components/common/Icon.jsx';
import TeamLogo from '../../components/common/TeamLogo.jsx';
import ConfirmModal from '../../components/common/ConfirmModal.jsx';
import DriversContractTab from './components/DriversContractTab.jsx';
import TeamSponsorsTab from './components/TeamSponsorsTab.jsx';
import PoliticsGreyAreaTab from './components/PoliticsGreyAreaTab.jsx';
import CustomerPartsPanel from './components/CustomerPartsPanel.jsx';
import { formatCurrency, formatCompactCurrency } from '../../utils/formatters.js';
import {
  MAX_CONCURRENT_RD,
  MAX_ACTIVE_TEAM_SPONSORS,
  MAX_PERFORMANCE_STAT,
  RD_DEPARTMENTS,
  RD_PACKAGES,
  BAILOUT_AMOUNT,
  BAILOUT_SUSPICION_DELTA,
  BAILOUT_REPUTATION_DELTA,
  AUDIT_COST,
  AUDIT_SUSPICION_REDUCTION,
  getRdProjectQuote,
  getSuspicionTier,
  getBoardConfidenceTier,
  isFactoryTeam,
} from '../../engine/teamPrincipalEngine.js';

const PACKAGE_ORDER = ['minor', 'major', 'radical'];

export default function TeamHQPage() {
  const location = useLocation();
  const {
    teams,
    freeAgents,
    managedTeamId,
    funds,
    reputation,
    regulations,
    racesCompleted,
    constructorStandings,
    teamPrincipalState,
    setManagedTeam,
    startRdProject,
    cancelRdProject,
    injectFiaBailout,
    orderIndependentAudit,
    setDriverRoleStatus,
    renewDriverContract,
    signFreeAgentToSeat,
    poachRivalDriver,
    signTeamSponsor,
    terminateTeamSponsor,
    installGreyArea,
    decommissionGreyArea,
    fileRivalProtest,
    lobbyRegulationChange,
    submitPressResponse,
    buyManufacturerPart,
  } = useRaceManagerStore(
    useShallow((state) => ({
      teams: state.teams || [],
      freeAgents: state.freeAgents || [],
      managedTeamId: state.managedTeamId,
      funds: state.funds ?? 0,
      reputation: state.reputation ?? 80,
      regulations: state.regulations || {},
      racesCompleted: state.racesCompleted ?? 0,
      constructorStandings: state.constructorStandings || [],
      teamPrincipalState: state.teamPrincipalState || {},
      setManagedTeam: state.setManagedTeam,
      startRdProject: state.startRdProject,
      cancelRdProject: state.cancelRdProject,
      injectFiaBailout: state.injectFiaBailout,
      orderIndependentAudit: state.orderIndependentAudit,
      setDriverRoleStatus: state.setDriverRoleStatus,
      renewDriverContract: state.renewDriverContract,
      signFreeAgentToSeat: state.signFreeAgentToSeat,
      poachRivalDriver: state.poachRivalDriver,
      signTeamSponsor: state.signTeamSponsor,
      terminateTeamSponsor: state.terminateTeamSponsor,
      installGreyArea: state.installGreyArea,
      decommissionGreyArea: state.decommissionGreyArea,
      fileRivalProtest: state.fileRivalProtest,
      lobbyRegulationChange: state.lobbyRegulationChange,
      submitPressResponse: state.submitPressResponse,
      buyManufacturerPart: state.buyManufacturerPart,
    }))
  );

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'rd' | 'finance'
  const [feedback, setFeedback] = useState(null); // { ok, text }
  const [bailoutConfirmOpen, setBailoutConfirmOpen] = useState(false);

  const ownedTeams = teams.filter((t) => t.isOwnedByPlayer);
  const activeTeam =
    ownedTeams.find((t) => t.id === managedTeamId) || ownedTeams[0] || null;

  if (activeTeam && location.pathname === '/team-hq') {
    return <Navigate to="/" replace />;
  }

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

  const handleStartRd = (department, packageId) => {
    const res = startRdProject(department, packageId);
    if (res.ok) {
      setFeedback({
        ok: true,
        text: `Proyek ${res.project.label} dimulai (${res.project.totalRaces} seri, biaya ${formatCompactCurrency(res.project.cost)}).`,
      });
    } else {
      setFeedback({ ok: false, text: res.reason });
    }
  };

  const handleCancelRd = (projectId) => {
    const res = cancelRdProject(projectId);
    if (res.ok) {
      setFeedback({
        ok: true,
        text: `Proyek dibatalkan. Refund 50% (${formatCompactCurrency(res.refund)}) dikembalikan ke kas tim.`,
      });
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
      <div className="rm-page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
          <TeamLogo
            teamId={activeTeam.id}
            teamName={activeTeam.name}
            color={activeTeam.color}
            size={48}
          />
          <div>
            <h1 className="rm-page-title">
              <span>TEAM HQ — {activeTeam.name.toUpperCase()}</span>
            </h1>
            <p className="rm-page-desc">
              {activeTeam.country} • Tier: <strong>{activeTeam.tier}</strong> • Status Grid:{' '}
              <strong>{activeTeam.licenseActive ? 'Aktif di Grid' : 'Cadangan'}</strong>
              {suspendedRaces > 0 && (
                <span className="rm-text-red" style={{ marginLeft: '10px', fontWeight: 700 }}>
                  • Race Control Dibekukan ({suspendedRaces} seri)
                </span>
              )}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          {ownedTeams.length > 1 && (
            <select
              className="rm-input"
              aria-label="Pilih tim yang dikelola"
              value={activeTeam.id}
              onChange={(e) => {
                setManagedTeam(e.target.value);
                setFeedback(null);
              }}
              style={{ flex: '1 1 200px', minWidth: 0, maxWidth: '100%' }}
            >
              {ownedTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
          <span className="rm-tag rm-tag-success">
            Budget Tim: {formatCompactCurrency(activeTeam.budget ?? 0)}
          </span>
          <span className="rm-tag rm-tag-info">Rata-rata Mobil: {avgPerf}/100</span>
          <span className={`rm-tag ${boardTagClass}`}>
            Board: {boardConfidence}% ({boardTier.label})
          </span>
          <span className={`rm-tag ${suspicionTagClass}`}>
            Kecurigaan: {suspicion}% ({suspicionTier.label})
          </span>
          <span className="rm-tag rm-tag-purple">Konstruktor: {standingLabel}</span>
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
      <div className="rm-tabs-bar" role="tablist" aria-label="Menu Markas Team Principal" style={{ marginBottom: '16px' }}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          onClick={() => setActiveTab('overview')}
          className={`rm-tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
        >
          <Icon name="shield" size={15} />
          <span>Overview &amp; Integritas</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'drivers'}
          onClick={() => setActiveTab('drivers')}
          className={`rm-tab-btn ${activeTab === 'drivers' ? 'active' : ''}`}
        >
          <Icon name="teams" size={15} />
          <span>Pembalap &amp; Kontrak</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'sponsors'}
          onClick={() => setActiveTab('sponsors')}
          className={`rm-tab-btn ${activeTab === 'sponsors' ? 'active' : ''}`}
        >
          <Icon name="dollar" size={15} />
          <span>Sponsor Tim ({teamSponsorCount}/{MAX_ACTIVE_TEAM_SPONSORS})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'rd'}
          onClick={() => setActiveTab('rd')}
          className={`rm-tab-btn ${activeTab === 'rd' ? 'active' : ''}`}
        >
          <Icon name="car" size={15} />
          <span>Pengembangan R&amp;D ({rdQueue.length}/{MAX_CONCURRENT_RD})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'politics'}
          onClick={() => setActiveTab('politics')}
          className={`rm-tab-btn ${activeTab === 'politics' ? 'active' : ''}`}
        >
          <Icon name="scrutineering" size={15} />
          <span>Politik &amp; Grey Area</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'finance'}
          onClick={() => setActiveTab('finance')}
          className={`rm-tab-btn ${activeTab === 'finance' ? 'active' : ''}`}
        >
          <Icon name="finance" size={15} />
          <span>Kas &amp; Mutasi Tim</span>
        </button>
      </div>

      {/* TAB 1: OVERVIEW & INTEGRITAS */}
      {activeTab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '16px' }}>
          {/* Technical Specs Gauges */}
          <div className="rm-card">
            <div className="rm-section-head">
              <h2 className="rm-section-title">PERFORMA TEKNIS MOBIL</h2>
              <span className="rm-tag rm-tag-info">Avg {avgPerf}/100</span>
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
          </div>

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
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '4px' }}>
                    <strong>Hasil R&amp;D:</strong>{' '}
                    {lastRaceSummary.completedRd
                      .map((r) =>
                        r.failedCorrelation
                          ? `${r.department} gagal korelasi (+0)`
                          : `${r.department} +${r.actualGain} (${r.nextStat})`
                      )
                      .join(' • ')}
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {!isFactoryTeam(activeTeam) && (
            <CustomerPartsPanel
              activeTeam={activeTeam}
              teams={teams}
              buyManufacturerPart={buyManufacturerPart}
              onFeedback={setFeedback}
            />
          )}

          {/* Active R&D Queue */}
          <div className="rm-card-featured">
            <div className="rm-section-head">
              <h2 className="rm-section-title">PROYEK R&amp;D AKTIF ({rdQueue.length}/{MAX_CONCURRENT_RD} SLOT)</h2>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <span className={`rm-tag ${isFactoryTeam(activeTeam) ? 'rm-tag-purple' : 'rm-tag-warning'}`}>
                  {isFactoryTeam(activeTeam)
                    ? 'Pabrikan (In-House R&D Penuh)'
                    : 'Privateer (Minor R&D + Customer Parts)'}
                </span>
                <span className="rm-tag rm-tag-info">Budget: {formatCompactCurrency(activeTeam.budget ?? 0)}</span>
              </div>
            </div>
            {rdQueue.length === 0 ? (
              <p style={{ fontSize: '13px', color: 'var(--clr-text-secondary)', margin: 0 }}>
                Tidak ada proyek R&amp;D berjalan. Pilih paket pengembangan di bawah untuk meningkatkan performa mobil.
              </p>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '10px' }}>
                {rdQueue.map((proj) => {
                  const deptInfo = RD_DEPARTMENTS.find((d) => d.id === proj.department);
                  const pctDone = Math.round(((proj.totalRaces - proj.racesRemaining) / proj.totalRaces) * 100);
                  return (
                    <div
                      key={proj.id}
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
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '13px', color: 'var(--clr-heading)' }}>
                          {deptInfo?.label || proj.department}
                        </strong>
                        <span className="rm-tag rm-tag-warning">Sisa {proj.racesRemaining} Seri</span>
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)' }}>
                        {proj.label} • Target +{proj.gainMin}–{proj.gainMax} pts • Korelasi {Math.round(proj.correlationSuccessRate * 100)}%
                      </div>
                      <div style={{ height: '6px', background: 'var(--clr-bg-primary)', borderRadius: '999px', overflow: 'hidden' }}>
                        <div style={{ width: `${Math.max(12, pctDone)}%`, height: '100%', background: 'var(--clr-status-blue)' }} />
                      </div>
                      <button
                        type="button"
                        className="rm-btn rm-btn-outline"
                        onClick={() => handleCancelRd(proj.id)}
                        style={{ padding: '6px 10px', fontSize: '11px' }}
                      >
                        Batalkan Proyek (Refund 50%: {formatCompactCurrency(Math.round(proj.cost * 0.5))})
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4 Department Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '16px' }}>
            {RD_DEPARTMENTS.map((dept) => {
              const currentStat = Number(perf[dept.id] ?? 0);
              const isDeptBusy = rdQueue.some((p) => p.department === dept.id);
              const isQueueFull = rdQueue.length >= MAX_CONCURRENT_RD;

              return (
                <div key={dept.id} className="rm-card">
                  <div className="rm-section-head">
                    <h3 className="rm-section-title">{dept.label.toUpperCase()}</h3>
                    <span className={`rm-tag ${currentStat >= MAX_PERFORMANCE_STAT ? 'rm-tag-success' : 'rm-tag-info'}`}>
                      {currentStat} / {MAX_PERFORMANCE_STAT}
                    </span>
                  </div>
                  <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginBottom: '12px' }}>
                    {dept.description}
                  </p>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {PACKAGE_ORDER.map((pkgKey) => {
                      const quote = getRdProjectQuote(activeTeam, dept.id, pkgKey);
                      const pkg = RD_PACKAGES[pkgKey];
                      const canAfford = quote.ok && (activeTeam.budget ?? 0) >= quote.cost;
                      const disabled = !quote.ok || isDeptBusy || isQueueFull || !canAfford;

                      let disabledReason = '';
                      if (!quote.ok) disabledReason = quote.reason;
                      else if (isDeptBusy) disabledReason = 'Departemen ini sedang riset.';
                      else if (isQueueFull) disabledReason = 'Slot R&D penuh (2/2).';
                      else if (!canAfford) disabledReason = 'Budget tim tidak cukup.';

                      return (
                        <div
                          key={pkgKey}
                          style={{
                            background: 'var(--clr-bg-elevated)',
                            border: '1px solid var(--clr-border-subtle)',
                            borderRadius: 'var(--rm-radius-sharp)',
                            padding: '10px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '10px',
                          }}
                        >
                          <div>
                            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                              {pkg.label} ({pkg.durationRaces} Seri)
                            </div>
                            <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
                              Gain +{pkg.gainMin}–{pkg.gainMax} • Sukses {Math.round(pkg.correlationSuccessRate * 100)}%
                            </div>
                            {disabledReason && (
                              <div style={{ fontSize: '10px', color: 'var(--clr-status-yellow)', marginTop: '2px' }}>
                                {disabledReason}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            className="rm-btn rm-btn-primary"
                            disabled={disabled}
                            onClick={() => handleStartRd(dept.id, pkgKey)}
                            style={{
                              padding: '7px 11px',
                              fontSize: '11px',
                              whiteSpace: 'nowrap',
                              opacity: disabled ? 0.5 : 1,
                            }}
                          >
                            Riset ({quote.ok ? formatCompactCurrency(quote.cost) : 'Maks'})
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* R&D History */}
          <div className="rm-card">
            <div className="rm-section-head">
              <h2 className="rm-section-title">RIWAYAT PENGEMBANGAN R&amp;D</h2>
              <span className="rm-tag rm-tag-info">{rdHistory.length} Catatan</span>
            </div>
            {rdHistory.length === 0 ? (
              <p style={{ fontSize: '13px', color: 'var(--clr-text-secondary)', margin: 0 }}>
                Belum ada proyek R&amp;D yang selesai.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {rdHistory.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      background: 'var(--clr-bg-elevated)',
                      padding: '8px 12px',
                      borderRadius: 'var(--rm-radius-sharp)',
                      fontSize: '12px',
                    }}
                  >
                    <div>
                      <strong>{RD_DEPARTMENTS.find((d) => d.id === item.department)?.label || item.department}</strong> — {item.label}{' '}
                      <span style={{ color: 'var(--clr-text-muted)' }}>(Seri #{item.completedAtRace})</span>
                    </div>
                    {item.failedCorrelation ? (
                      <span className="rm-tag rm-tag-danger">Gagal Korelasi (+0)</span>
                    ) : (
                      <span className="rm-tag rm-tag-success">
                        +{item.actualGain} ({item.previousStat} → {item.nextStat})
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: POLITIK & GREY AREA */}
      {activeTab === 'politics' && (
        <PoliticsGreyAreaTab
          activeTeam={activeTeam}
          teams={teams}
          regulations={regulations}
          racesCompleted={racesCompleted}
          teamPrincipalState={teamPrincipalState}
          installGreyArea={installGreyArea}
          decommissionGreyArea={decommissionGreyArea}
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
