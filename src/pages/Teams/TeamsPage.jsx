import React, { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import Icon from '../../components/common/Icon.jsx';
import { getTeamResaleInfo } from '../../engine/raceSimulationEngine.js';

export default function TeamsPage() {
  const {
    teams,
    funds,
    racesCompleted,
    constructorStandings,
    buyTeam,
    sellTeam,
    toggleTeamLicense,
  } = useRaceManagerStore(
    useShallow((state) => ({
      teams: state.teams,
      funds: state.funds,
      racesCompleted: state.racesCompleted,
      constructorStandings: state.constructorStandings,
      buyTeam: state.buyTeam,
      sellTeam: state.sellTeam,
      toggleTeamLicense: state.toggleTeamLicense,
    }))
  );
  const [selectedTeamId, setSelectedTeamId] = useState(null);

  const activeTeam = teams.find(t => t.id === selectedTeamId) || teams[0];
  const resaleInfo = activeTeam
    ? getTeamResaleInfo(activeTeam, racesCompleted, constructorStandings)
    : null;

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
        <div style={{ display: 'flex', gap: '8px' }}>
          <span className="rm-tag rm-tag-success">{teams.filter(t => t.licenseActive).length} Slot Berlisensi</span>
          <span className="rm-tag rm-tag-warning">{teams.filter(t => t.forSale).length} Tersedia di Bursa</span>
        </div>
      </div>

      <div className="rm-grid-split-teams">
        {/* Kolom Kiri: Daftar Tim */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {teams.map(team => {
            const isSelected = activeTeam.id === team.id;
            return (
              <div
                key={team.id}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                onClick={() => setSelectedTeamId(team.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedTeamId(team.id);
                  }
                }}
                className={`rm-card ${isSelected ? 'rm-selected-card' : ''}`}
                style={{
                  cursor: 'pointer',
                  padding: '14px 16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: '4px', height: '38px', background: team.color, borderRadius: '1px' }} />
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontWeight: 700, fontSize: '15px', color: 'var(--clr-heading)' }}>{team.name}</span>
                      {team.isOwnedByPlayer && (
                        <span className="rm-tag rm-tag-warning" style={{ fontSize: '9px' }}>MILIK ASOSIASI</span>
                      )}
                      {!team.licenseActive && (
                        <span className="rm-tag rm-tag-danger" style={{ fontSize: '9px' }}>LISENSI DIBEKUKAN</span>
                      )}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '2px' }}>
                      Asal: {team.country} • Anggaran: ${(team.budget / 1_000_000).toFixed(0)}M / musim
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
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

        {/* Kolom Kanan: Rincian & Aksi Tim */}
        {activeTeam && (
          <div className="rm-card-featured rm-sticky-panel">
            <div style={{ borderBottom: '1px solid var(--clr-border-subtle)', paddingBottom: '14px', marginBottom: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--clr-heading)' }}>{activeTeam.name}</h2>
                  <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginTop: '2px' }}>
                    Kepemilikan: <strong style={{ color: 'var(--clr-text-primary)' }}>{activeTeam.owner}</strong>
                  </div>
                </div>
                <div style={{ width: '16px', height: '6px', borderRadius: '1px', background: activeTeam.color, marginTop: '6px' }} />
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
            </div>

            {/* Pembalap */}
            <div style={{ marginBottom: '16px' }}>
              <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)', textTransform: 'uppercase', marginBottom: '6px', fontWeight: 700 }}>
                Susunan Pembalap
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {activeTeam.drivers.map((d, idx) => (
                  <div key={d.id} style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    background: 'var(--clr-bg-elevated)',
                    padding: '7px 10px',
                    borderRadius: 'var(--rm-radius-sharp)'
                  }}>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--clr-heading)' }}>#{idx + 1} {d.name} ({d.nationality})</span>
                    <span className="rm-text-yellow" style={{ fontSize: '12px', fontFeatureSettings: "'tnum' 1" }}>Rating: {d.skill}</span>
                  </div>
                ))}
              </div>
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

              <button
                className={`rm-btn ${activeTeam.licenseActive ? 'rm-btn-danger' : 'rm-btn-primary'}`}
                onClick={() => toggleTeamLicense(activeTeam.id)}
                style={{ width: '100%' }}
              >
                {activeTeam.licenseActive ? (
                  <>
                    <Icon name="x" size={14} />
                    <span>Bekukan Lisensi Partisipasi</span>
                  </>
                ) : (
                  <>
                    <Icon name="check" size={14} />
                    <span>Pulihkan Lisensi Partisipasi</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
