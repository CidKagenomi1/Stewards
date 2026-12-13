import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import { MIN_ACTIVE_GRID_TEAMS, MAX_ACTIVE_GRID_TEAMS } from '../../store/initialState.js';
import Icon from '../../components/common/Icon.jsx';
import TeamLogo from '../../components/common/TeamLogo.jsx';
import { getTeamResaleInfo, getGridHeatModifier } from '../../engine/raceSimulationEngine.js';
import {
  AIRFLOW_MODES,
  SIDEPOD_DESIGNS,
  ensureTeamCarDesign,
  formatSubsystemMetric,
} from '../../engine/rdDesignEngine.js';

export default function TeamsPage() {
  const {
    teams,
    freeAgents,
    transferHistory,
    seasonCivilWars,
    funds,
    racesCompleted,
    constructorStandings,
    buyTeam,
    sellTeam,
    setManagedTeam,
    toggleTeamLicense,
    banTeam,
    unbanTeam,
    renameTeam,
  } = useRaceManagerStore(
    useShallow((state) => ({
      teams: state.teams,
      freeAgents: state.freeAgents || [],
      transferHistory: state.transferHistory || [],
      seasonCivilWars: state.seasonCivilWars || {},
      funds: state.funds,
      racesCompleted: state.racesCompleted,
      constructorStandings: state.constructorStandings,
      buyTeam: state.buyTeam,
      sellTeam: state.sellTeam,
      setManagedTeam: state.setManagedTeam,
      toggleTeamLicense: state.toggleTeamLicense,
      banTeam: state.banTeam,
      unbanTeam: state.unbanTeam,
      renameTeam: state.renameTeam,
    }))
  );
  const navigate = useNavigate();
  const [pageView, setPageView] = useState('teams'); // 'teams' | 'freeAgents' | 'transfers'
  const [selectedTeamId, setSelectedTeamId] = useState(null);
  const [tierFilter, setTierFilter] = useState('all'); // 'all' | 'active' | 'reserve' | 'forSale'
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');
  const listTopRef = useRef(null);
  const detailPanelRef = useRef(null);

  const activeTeamsList = teams.filter((t) => t.licenseActive);
  const activeCount = activeTeamsList.length;
  const reserveCount = teams.length - activeCount;
  const isGridValid = activeCount >= MIN_ACTIVE_GRID_TEAMS && activeCount <= MAX_ACTIVE_GRID_TEAMS;
  const gridHeat = getGridHeatModifier(activeCount);

  const filteredTeams = teams.filter((t) => {
    if (tierFilter === 'active') return t.licenseActive;
    if (tierFilter === 'reserve') return !t.licenseActive;
    if (tierFilter === 'forSale') return t.forSale && !t.isOwnedByPlayer;
    return true;
  });

  const activeTeam = filteredTeams.find((t) => t.id === selectedTeamId) || filteredTeams[0] || teams[0];
  const driverNameById = new Map([
    ...teams.flatMap((t) => (t.drivers || []).map((d) => [d.id, d.name])),
    ...freeAgents.map((d) => [d.id, d.name]),
  ]);
  const resaleInfo = activeTeam
    ? getTeamResaleInfo(activeTeam, racesCompleted, constructorStandings)
    : null;

  const selectTeam = (id) => {
    setSelectedTeamId(id);
    setIsEditingName(false);
    setDraftName('');
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 960px)').matches) {
      window.requestAnimationFrame(() => {
        detailPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  const handleTierFilterChange = (nextFilter) => {
    setTierFilter(nextFilter);
    setIsEditingName(false);
    setDraftName('');
  };

  const startEditingName = () => {
    if (!activeTeam) return;
    setDraftName(activeTeam.name);
    setIsEditingName(true);
  };

  const commitRename = () => {
    if (!activeTeam) return;
    if (renameTeam(activeTeam.id, draftName)) {
      setIsEditingName(false);
    }
  };

  return (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="rm-page-header">
        <div>
          <h1 className="rm-page-title">
            <Icon name="teams" size={22} className="rm-text-red" />
            <span>GRID TIM BALAP &amp; BURSA FRANCHISE</span>
          </h1>
          <p className="rm-page-desc">
            Manajemen izin slot waralaba (<em>franchise license</em>), valuasi tim kompetitor, serta transaksi kepemilikan tim balap di grid.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <span className={`rm-tag ${isGridValid ? 'rm-tag-success' : 'rm-tag-danger'}`}>
            Grid Aktif: {activeCount}/{MAX_ACTIVE_GRID_TEAMS}
          </span>
          <span className="rm-tag rm-tag-purple" title="Semakin sedikit tim di grid, semakin panas & penuh drama balapannya">
            {gridHeat.label}
          </span>
          <span className="rm-tag rm-tag-warning">Bursa &amp; Cadangan: {reserveCount}</span>
          <span className="rm-tag rm-tag-info">Free Agents: {freeAgents.length}</span>
        </div>
      </div>

      {/* Top-Level Page View Tabs */}
      <div className="rm-tabs-bar" role="tablist" aria-label="Tampilan halaman tim dan bursa pembalap" style={{ marginBottom: '16px' }}>
        <button
          type="button"
          role="tab"
          aria-selected={pageView === 'teams'}
          onClick={() => setPageView('teams')}
          className={`rm-tab-btn ${pageView === 'teams' ? 'active' : ''}`}
        >
          <Icon name="teams" size={15} />
          <span>Grid &amp; Bursa Tim ({teams.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={pageView === 'freeAgents'}
          onClick={() => setPageView('freeAgents')}
          className={`rm-tab-btn ${pageView === 'freeAgents' ? 'active' : ''}`}
        >
          <Icon name="user" size={15} />
          <span>Bursa Pembalap / Free Agents ({freeAgents.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={pageView === 'transfers'}
          onClick={() => setPageView('transfers')}
          className={`rm-tab-btn ${pageView === 'transfers' ? 'active' : ''}`}
        >
          <Icon name="zap" size={15} />
          <span>Silly Season &amp; Transfer ({transferHistory.length})</span>
        </button>
      </div>

      {pageView === 'freeAgents' && (
        <div className="rm-card">
          <div className="rm-section-head">
            <h2 className="rm-section-title">BURSA PEMBALAP BEBAS KONTRAK (FREE AGENTS)</h2>
            <span className="rm-tag rm-tag-info">{freeAgents.length} Pembalap Siap Direkrut</span>
          </div>
          <p className="rm-page-desc" style={{ marginBottom: '14px' }}>
            Para pembalap di bawah ini tidak terikat kontrak dan otomatis dibidik tim saat pergantian musim (<em>Silly Season</em>) atau saat tim baru dari bursa diaktifkan ke grid.
          </p>
          {freeAgents.length === 0 ? (
            <div className="rm-track-clear-sub">Seluruh pembalap saat ini telah terikat kontrak dengan tim aktif.</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '10px' }}>
              {[...freeAgents]
                .sort((a, b) => (b.skill || 75) - (a.skill || 75))
                .map((drv) => (
                  <div
                    key={drv.id}
                    style={{
                      background: 'var(--clr-bg-elevated)',
                      border: '1px solid var(--clr-border-subtle)',
                      borderRadius: 'var(--rm-radius-sharp)',
                      padding: '12px 14px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                        {drv.name} ({drv.nationality})
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '3px' }}>
                        Karakter: <strong>{drv.trait || 'Calm'}</strong> • Agresi: {drv.aggression ?? 78} • Wet: {drv.wetSkill ?? 80}
                      </div>
                      <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', marginTop: '2px' }}>
                        {drv.formerTeamName ? `Eks Tim: ${drv.formerTeamName}` : 'Lulusan & Pembalap Independen'}
                        {drv.rivalId && driverNameById.get(drv.rivalId) ? ` • Rival: ${driverNameById.get(drv.rivalId)}` : ''}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', textTransform: 'uppercase' }}>Rating</div>
                      <div className="rm-text-yellow" style={{ fontSize: '18px', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>
                        {drv.skill}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {pageView === 'transfers' && (
        <div className="rm-card">
          <div className="rm-section-head">
            <h2 className="rm-section-title">RIWAYAT SILLY SEASON &amp; TRANSFER PEMBALAP</h2>
            <span className="rm-tag rm-tag-purple">{transferHistory.length} Pergerakan Kontrak</span>
          </div>
          <p className="rm-page-desc" style={{ marginBottom: '14px' }}>
            Setiap akhir musim, kontrak pembalap berjalan otomatis — tim yang mengalami <strong>Perang Saudara</strong>, kontrak habis, atau performa buruk akan memicu perombakan kursi secara mandiri.
          </p>
          {transferHistory.length === 0 ? (
            <div className="rm-track-clear-sub">
              Belum ada transfer antar musim tercatat. Selesaikan 1 musim kejuaraan (atau tukar tim bursa ke grid) untuk menyaksikan drama Silly Season!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {transferHistory.map((tr) => (
                <div
                  key={tr.id}
                  style={{
                    background: 'var(--clr-bg-elevated)',
                    border: '1px solid var(--clr-border-subtle)',
                    borderLeft: `3px solid ${tr.toTeamColor || 'var(--rm-red)'}`,
                    borderRadius: 'var(--rm-radius-sharp)',
                    padding: '10px 14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span className="rm-tag rm-tag-info">Musim {tr.season}</span>
                      <span
                        className={`rm-tag ${
                          tr.reason?.includes('Perang Saudara')
                            ? 'rm-tag-danger'
                            : tr.reason === 'Perpanjangan Kontrak'
                            ? 'rm-tag-success'
                            : 'rm-tag-purple'
                        }`}
                      >
                        {tr.reason}
                      </span>
                      <strong style={{ fontSize: '13px', color: 'var(--clr-heading)' }}>{tr.driverName}</strong>
                      <span style={{ fontSize: '12px', color: 'var(--clr-text-secondary)' }}>
                        ({tr.fromTeamName} → <strong>{tr.toTeamName}</strong>)
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)', marginTop: '4px' }}>
                      {tr.headline}
                    </div>
                  </div>
                  <div className="rm-text-yellow" style={{ fontSize: '12px', fontWeight: 700 }}>
                    Rating {tr.driverSkill} • {tr.contractSeasons} Musim
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {pageView === 'teams' && (
      <div className="rm-grid-split-teams">
        {/* Kolom Kiri: Daftar Tim */}
        <div ref={listTopRef} className="rm-detail-scroll-target">
          <div className="rm-team-filter-bar" role="tablist" aria-label="Filter kategori tim">
            {[
              { id: 'all', label: `Semua (${teams.length})` },
              { id: 'active', label: `Grid Aktif (${activeCount}/${MAX_ACTIVE_GRID_TEAMS})` },
              { id: 'reserve', label: `Bursa & Cadangan (${reserveCount})` },
              { id: 'forSale', label: `Dijual (${teams.filter((t) => t.forSale && !t.isOwnedByPlayer).length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={tierFilter === tab.id}
                onClick={() => handleTierFilterChange(tab.id)}
                className={`rm-team-filter-btn ${tierFilter === tab.id ? 'active' : ''}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {filteredTeams.map(team => {
              const isSelected = activeTeam?.id === team.id;
              const teamTier = team.tier || (team.drivers.length > 1 ? 'Factory' : 'Privateer');
              return (
                <div
                  key={team.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  onClick={() => selectTeam(team.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectTeam(team.id);
                    }
                  }}
                  className={`rm-card rm-team-market-card ${isSelected ? 'rm-selected-card' : ''}`}
                >
                  <div className="rm-team-market-left">
                    <TeamLogo teamId={team.id} teamName={team.name} color={team.color} size={38} />
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: '15px', color: 'var(--clr-heading)' }}>{team.name}</span>
                        <span className={`rm-tag ${teamTier === 'Factory' ? 'rm-tag-info' : 'rm-tag-purple'}`} style={{ fontSize: '9px' }}>
                          {teamTier === 'Factory' ? 'PABRIKAN' : 'PRIVATEER'}
                        </span>
                        {team.isOwnedByPlayer && (
                          <span className="rm-tag rm-tag-warning" style={{ fontSize: '9px' }}>MILIK ASOSIASI</span>
                        )}
                        {team.bannedFromGrid && (
                          <span className="rm-tag rm-tag-danger" style={{ fontSize: '9px' }}>DI-BAN</span>
                        )}
                        {!team.licenseActive && !team.bannedFromGrid && (
                          <span className="rm-tag rm-tag-warning" style={{ fontSize: '9px' }}>DI BURSA / CADANGAN</span>
                        )}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '2px' }}>
                        Asal: {team.country} • {team.drivers.length} Mobil • Anggaran: ${(team.budget / 1_000_000).toFixed(0)}M / musim
                      </div>
                    </div>
                  </div>

                  <div className="rm-team-market-right">
                    <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', textTransform: 'uppercase' }}>Valuasi Waralaba</div>
                    <div className="rm-text-green" style={{ fontSize: '16px', fontWeight: 700, fontFamily: 'var(--font-heading)', fontFeatureSettings: "'tnum' 1" }}>
                      ${(team.valuation / 1_000_000).toFixed(0)}M
                    </div>
                    {team.forSale && !team.isOwnedByPlayer && (
                      <span className="rm-text-yellow" style={{ fontSize: '11px', fontWeight: 600, fontFeatureSettings: "'tnum' 1" }}>
                        Bursa: ${(team.askingPrice / 1_000_000).toFixed(0)}M
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Kolom Kanan: Rincian & Aksi Tim */}
        {activeTeam && (
          <div ref={detailPanelRef} className="rm-card-featured rm-sticky-panel rm-detail-scroll-target">
            <button
              type="button"
              className="rm-btn rm-btn-ghost rm-mobile-back-to-list"
              onClick={() => listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              ↑ Kembali ke Daftar Tim
            </button>
            <div style={{ borderBottom: '1px solid var(--clr-border-subtle)', paddingBottom: '14px', marginBottom: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                <div style={{ flex: 1 }}>
                  {isEditingName ? (
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '4px' }}>
                      <input
                        type="text"
                        value={draftName}
                        maxLength={40}
                        aria-label="Edit nama tim"
                        onChange={(e) => setDraftName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitRename();
                          if (e.key === 'Escape') setIsEditingName(false);
                        }}
                        className="rm-input"
                        style={{
                          flex: '1 1 180px',
                          fontWeight: 700,
                        }}
                      />
                      <button type="button" className="rm-btn rm-btn-primary" onClick={commitRename} style={{ padding: '8px 12px', fontSize: '12px' }}>
                        Simpan
                      </button>
                      <button type="button" className="rm-btn rm-btn-outline" onClick={() => setIsEditingName(false)} style={{ padding: '8px 12px', fontSize: '12px' }}>
                        Batal
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--clr-heading)' }}>{activeTeam.name}</h2>
                      <button
                        type="button"
                        className="rm-btn rm-btn-outline"
                        onClick={startEditingName}
                        style={{ padding: '3px 8px', fontSize: '10px' }}
                        title="Ubah nama tim ini"
                      >
                        <Icon name="settings" size={11} />
                        <span>Edit Nama</span>
                      </button>
                    </div>
                  )}
                  <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginTop: '2px' }}>
                    Kepemilikan: <strong style={{ color: 'var(--clr-text-primary)' }}>{activeTeam.owner}</strong>
                  </div>
                </div>
                <TeamLogo teamId={activeTeam.id} teamName={activeTeam.name} color={activeTeam.color} size={46} />
              </div>
            </div>

            {/* Metrik Performa */}
            <div style={{ marginBottom: '16px' }}>
              <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)', textTransform: 'uppercase', marginBottom: '8px', fontWeight: 700 }}>
                Indeks Performa Teknis
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                <div style={{ background: 'var(--clr-bg-elevated)', padding: '8px 10px', borderRadius: 'var(--rm-radius-sharp)' }}>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>Mesin</div>
                  <div className="rm-text-yellow" style={{ fontSize: '15px', fontWeight: 700, fontFeatureSettings: "'tnum' 1" }}>{activeTeam.performance.engine} / 100</div>
                </div>
                <div style={{ background: 'var(--clr-bg-elevated)', padding: '8px 10px', borderRadius: 'var(--rm-radius-sharp)' }}>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>Aerodinamika</div>
                  <div className="rm-text-blue" style={{ fontSize: '15px', fontWeight: 700, fontFeatureSettings: "'tnum' 1" }}>{activeTeam.performance.aero} / 100</div>
                </div>
                <div style={{ background: 'var(--clr-bg-elevated)', padding: '8px 10px', borderRadius: 'var(--rm-radius-sharp)' }}>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>Reliability</div>
                  <div className="rm-text-green" style={{ fontSize: '15px', fontWeight: 700, fontFeatureSettings: "'tnum' 1" }}>{activeTeam.performance.reliability} / 100</div>
                </div>
                <div style={{ background: 'var(--clr-bg-elevated)', padding: '8px 10px', borderRadius: 'var(--rm-radius-sharp)' }}>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>Sasis</div>
                  <div className="rm-text-purple" style={{ fontSize: '15px', fontWeight: 700, fontFeatureSettings: "'tnum' 1" }}>{activeTeam.performance.chassis} / 100</div>
                </div>
              </div>
              {(() => {
                const design = ensureTeamCarDesign(activeTeam);
                const airflowLabel = AIRFLOW_MODES[design.chassis.airflowMode]?.id === 'outwash' ? 'Outwash' : 'Inwash';
                const sidepodLabel = SIDEPOD_DESIGNS[design.chassis.sidepodDesign]?.label?.split(' (')[0] || design.chassis.sidepodDesign;
                return (
                  <div
                    style={{
                      marginTop: '8px',
                      background: 'var(--clr-bg-elevated)',
                      padding: '8px 10px',
                      borderRadius: 'var(--rm-radius-sharp)',
                      fontSize: '11px',
                      color: 'var(--clr-text-secondary)',
                      lineHeight: 1.5,
                    }}
                  >
                    Sayap F/R:{' '}
                    <strong style={{ color: 'var(--clr-heading)' }}>
                      {formatSubsystemMetric('frontWingAngle', design.aero.frontWingAngle)} /{' '}
                      {formatSubsystemMetric('rearWingAngle', design.aero.rearWingAngle)}
                    </strong>{' '}
                    • Airflow: <strong style={{ color: 'var(--clr-heading)' }}>{airflowLabel}</strong> • Ride Height:{' '}
                    <strong style={{ color: 'var(--clr-heading)' }}>
                      {formatSubsystemMetric('rideHeight', design.chassis.rideHeight)}
                    </strong>{' '}
                    • Sidepod: <strong style={{ color: 'var(--clr-heading)' }}>{sidepodLabel}</strong>
                  </div>
                );
              })()}
            </div>

            {/* Pembalap */}
            <div style={{ marginBottom: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                  Susunan Pembalap ({activeTeam.drivers.length}/2)
                </div>
                {(seasonCivilWars[activeTeam.id] || 0) > 0 && (
                  <span className="rm-tag rm-tag-danger" style={{ fontSize: '9px' }}>
                    ⚠️ Konflik Internal ({seasonCivilWars[activeTeam.id]}x)
                  </span>
                )}
              </div>
              {activeTeam.drivers.length === 0 ? (
                <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', background: 'var(--clr-bg-elevated)', padding: '10px 12px', borderRadius: 'var(--rm-radius-sharp)', border: '1px dashed var(--clr-border-subtle)' }}>
                  Slot 2 kursi kosong di bursa cadangan — otomatis merekrut 2 pembalap terbaik dari Bursa Free Agent saat tim ini diaktifkan ke grid balap.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {activeTeam.drivers.map((d, idx) => (
                    <div key={d.id} style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                      background: 'var(--clr-bg-elevated)',
                      padding: '8px 10px',
                      borderRadius: 'var(--rm-radius-sharp)'
                    }}>
                      <div>
                        <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--clr-heading)' }}>
                          #{idx + 1} {d.name} ({d.nationality})
                        </div>
                        <div style={{ fontSize: '10px', color: 'var(--clr-text-secondary)', marginTop: '2px' }}>
                          Karakter: <strong>{d.trait || 'Calm'}</strong> • Agresi: {d.aggression ?? 78} • Kontrak: <strong>{d.contractSeasonsLeft ?? 1} Musim</strong>
                          {d.rivalId && driverNameById.get(d.rivalId) ? ` • Rival: ${driverNameById.get(d.rivalId)}` : ''}
                        </div>
                      </div>
                      <span className="rm-text-yellow" style={{ fontSize: '12px', fontWeight: 700, fontFeatureSettings: "'tnum' 1" }}>
                        Rating: {d.skill}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Tombol Aksi */}
            <div style={{ borderTop: '1px solid var(--clr-border-subtle)', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {activeTeam.forSale && !activeTeam.isOwnedByPlayer && (
                <button
                  className="rm-btn rm-btn-primary"
                  onClick={() => buyTeam(activeTeam.id)}
                  disabled={funds < activeTeam.askingPrice}
                  style={{ width: '100%', opacity: funds < activeTeam.askingPrice ? 0.6 : 1 }}
                >
                  <Icon name="dollar" size={14} />
                  <span>Akuisisi Tim Ini (${(activeTeam.askingPrice / 1_000_000).toFixed(0)}M)</span>
                </button>
              )}

              {activeTeam.isOwnedByPlayer && resaleInfo && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <button
                    type="button"
                    className="rm-btn rm-btn-primary"
                    onClick={() => {
                      setManagedTeam(activeTeam.id);
                      navigate('/team-hq');
                    }}
                    style={{ width: '100%' }}
                  >
                    <Icon name="sliders" size={14} />
                    <span>Masuk Markas Team Principal (Team HQ)</span>
                  </button>
                  <div
                    style={{
                      fontSize: '11px',
                      color: resaleInfo.canSell ? 'var(--clr-status-green)' : 'var(--clr-status-yellow)',
                      background: 'var(--clr-bg-elevated)',
                      border: '1px solid var(--clr-border-subtle)',
                      borderRadius: 'var(--rm-radius-sharp)',
                      padding: '8px 10px',
                    }}
                  >
                    {resaleInfo.canSell
                      ? `Valuasi Divestasi Pasar: $${(resaleInfo.resalePrice / 1_000_000).toFixed(1)}M${resaleInfo.standingBonusPct > 0 ? ` (+${resaleInfo.standingBonusPct}% Bonus Klasemen)` : ''}`
                      : `Kunci Kepemilikan Aktif: Sisa ${resaleInfo.cooldownRemaining} Seri Balapan sebelum dapat didivestasi (Estimasi Nilai Jual: $${(resaleInfo.resalePrice / 1_000_000).toFixed(1)}M)`}
                  </div>
                  <button
                    className="rm-btn rm-btn-outline rm-text-green"
                    onClick={() => sellTeam(activeTeam.id)}
                    disabled={!resaleInfo.canSell}
                    style={{
                      width: '100%',
                      borderColor: resaleInfo.canSell ? 'var(--clr-status-green)' : 'var(--clr-border-subtle)',
                      opacity: resaleInfo.canSell ? 1 : 0.55,
                      cursor: resaleInfo.canSell ? 'pointer' : 'not-allowed',
                    }}
                  >
                    <span>
                      {resaleInfo.canSell
                        ? `Divestasi Tim ($${(resaleInfo.resalePrice / 1_000_000).toFixed(1)}M)`
                        : `Divestasi Terkunci (Sisa ${resaleInfo.cooldownRemaining} Seri)`}
                    </span>
                  </button>
                </div>
              )}

              {activeTeam.bannedFromGrid && (
                <div style={{ fontSize: '11px', color: 'var(--clr-status-red)', background: 'var(--clr-bg-elevated)', padding: '8px 10px', borderRadius: 'var(--rm-radius-sharp)', border: '1px solid var(--clr-status-red)' }}>
                  Tim ini sedang dalam status <strong>BAN KOMISIONER</strong>. Cabut status ban terlebih dahulu sebelum mengaktifkan kembali ke grid balap.
                </div>
              )}

              {!activeTeam.licenseActive && !activeTeam.bannedFromGrid && activeCount >= MAX_ACTIVE_GRID_TEAMS && (
                <div style={{ fontSize: '11px', color: 'var(--clr-status-yellow)', background: 'var(--clr-bg-elevated)', padding: '8px 10px', borderRadius: 'var(--rm-radius-sharp)', border: '1px solid var(--clr-border-subtle)' }}>
                  Slot grid penuh ({activeCount}/{MAX_ACTIVE_GRID_TEAMS}). Pindahkan 1 tim aktif ke bursa terlebih dahulu untuk memasukkan tim ini ke grid.
                </div>
              )}

              {activeTeam.bannedFromGrid ? (
                <button
                  className="rm-btn rm-btn-primary"
                  onClick={() => unbanTeam(activeTeam.id)}
                  style={{ width: '100%' }}
                >
                  <Icon name="check" size={14} />
                  <span>Cabut Status Ban Tim</span>
                </button>
              ) : (
                <>
                  <button
                    className={`rm-btn ${activeTeam.licenseActive ? 'rm-btn-outline' : 'rm-btn-primary'}`}
                    onClick={() => toggleTeamLicense(activeTeam.id)}
                    disabled={!activeTeam.licenseActive && activeCount >= MAX_ACTIVE_GRID_TEAMS}
                    style={{
                      width: '100%',
                      opacity: !activeTeam.licenseActive && activeCount >= MAX_ACTIVE_GRID_TEAMS ? 0.55 : 1,
                    }}
                  >
                    {activeTeam.licenseActive ? (
                      <>
                        <Icon name="x" size={14} />
                        <span>Pindahkan ke Bursa / Cadangan</span>
                      </>
                    ) : (
                      <>
                        <Icon name="check" size={14} />
                        <span>Aktifkan ke Grid Balap ({activeCount}/{MAX_ACTIVE_GRID_TEAMS})</span>
                      </>
                    )}
                  </button>

                  <button
                    className="rm-btn rm-btn-danger"
                    onClick={() => banTeam(activeTeam.id)}
                    disabled={activeTeam.licenseActive && activeCount <= 1}
                    style={{
                      width: '100%',
                      opacity: activeTeam.licenseActive && activeCount <= 1 ? 0.55 : 1,
                    }}
                  >
                    <Icon name="alert-triangle" size={14} />
                    <span>Ban / Skors Tim dari Grid</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
