import React from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../../components/common/Icon.jsx';
import TrackTelemetryGraphic from '../../../components/common/TrackTelemetryGraphic.jsx';
import { MIN_ACTIVE_GRID_TEAMS, MAX_ACTIVE_GRID_TEAMS } from '../../../store/initialState.js';
import { getGridHeatModifier } from '../../../engine/raceSimulationEngine.js';

const PROTOCOL_STEPS = [
  {
    num: '01',
    variant: 'green',
    title: 'Memulai Sesi:',
    body: 'Klik tombol mulai balapan untuk membuka konsol Race Control. Seluruh transponder mobil akan tersambung secara live.',
  },
  {
    num: '02',
    variant: 'yellow',
    title: 'Vonis Insiden & Penalti:',
    body: 'Bila pengawas teknis mendeteksi benturan, pemotongan chicane, atau unsafe release, kamu bertindak menjatuhkan vonis No Action, +5s, 10s Stop & Go, denda tim, atau Safety Car.',
  },
  {
    num: '03',
    variant: 'red',
    title: 'Intervensi Keselamatan:',
    body: 'Aktifkan Yellow Flag per sektor, Virtual Safety Car (VSC), Full Safety Car (SC), atau Red Flag saat terjadi bahaya serius di lintasan.',
  },
  {
    num: '04',
    variant: 'blue',
    title: 'Pendapatan Hak Siar & Tiket:',
    body: 'Begitu bendera finis dikibarkan, asosiasi mencairkan pendapatan izin sirkuit, penjualan tiket resmi, dan pajak kemewahan regulasi.',
  },
];

export default function RaceControlHQ({
  leagueName,
  season,
  calendar,
  currentRoundIndex,
  seasonFinished,
  driverStandings,
  constructorStandings,
  startNextSeason,
  selectedCircuit,
  circuitsCount,
  raceSetup,
  setRaceSetup,
  startGrandPrix,
  teams,
  activeTeamsCount,
  newsFeed,
  regulations,
  characteristics,
}) {
  const totalRounds = calendar?.length || 10;
  const currentRoundNum = Math.min((currentRoundIndex ?? 0) + 1, totalRounds);
  const topDrivers = (driverStandings || []).slice(0, 3);
  const topConstructors = (constructorStandings || []).slice(0, 3);
  const driverChamp = topDrivers[0];
  const constructorChamp = topConstructors[0];
  const isGridValid =
    activeTeamsCount >= MIN_ACTIVE_GRID_TEAMS && activeTeamsCount <= MAX_ACTIVE_GRID_TEAMS;
  const gridHeat = getGridHeatModifier(activeTeamsCount);
  return (
    <div className="animate-fadeIn">
      {/* Page Header */}
      <div className="rm-page-header">
        <div>
          <h1 className="rm-page-title">
            <Icon name="race-control" size={22} className="text-accent" />
            <span>RACE CONTROL EXECUTIVE HQ</span>
          </h1>
          <p className="rm-page-desc">
            Pusat komando penyelenggara kejuaraan <strong>{leagueName}</strong>. Atur konfigurasi seri Grand Prix, verifikasi grid, dan pimpin jalannya balapan.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <span className={`rm-tag ${isGridValid ? 'rm-tag-success' : 'rm-tag-danger'}`}>
            {isGridValid
              ? `Grid Siap (${activeTeamsCount}/${MAX_ACTIVE_GRID_TEAMS} Tim)`
              : `Butuh ${MIN_ACTIVE_GRID_TEAMS}–${MAX_ACTIVE_GRID_TEAMS} Tim Aktif (${activeTeamsCount})`}
          </span>
          {isGridValid && (
            <span className="rm-tag rm-tag-purple" title="Semakin sedikit tim di grid, semakin panas balapannya">
              {gridHeat.label}
            </span>
          )}
        </div>
      </div>

      {/* Hero Grand Prix Setup Card or Season Finale Coronation */}
      {seasonFinished ? (
        <div className="rm-card-featured rm-coronation-card rm-hq-coronation">
          <div className="rm-coronation-top">
            <div>
              <span className="rm-tag rm-tag-warning">
                MUSIM {season} SELESAI • {totalRounds}/{totalRounds} SERI TUNTAS
              </span>
              <h2 className="rm-coronation-title">
                PENOBATAN JUARA DUNIA MUSIM {season}
              </h2>
              <p className="rm-coronation-sub">
                Seluruh seri kalender resmi musim ini telah diselesaikan. Resmikan arsip klasemen akhir dan mulai kalender Musim {season + 1}.
              </p>
            </div>
            <div className="rm-hq-hero-actions">
              <Link to="/standings" className="rm-btn rm-btn-outline">
                <Icon name="trophy" size={15} />
                <span>Lihat Klasemen Lengkap</span>
              </Link>
              <button
                type="button"
                className="rm-btn rm-btn-primary rm-hq-start-btn"
                onClick={startNextSeason}
              >
                <Icon name="play" size={15} />
                <span>Mulai Musim {season + 1}</span>
              </button>
            </div>
          </div>

          <div className="rm-coronation-champs">
            {driverChamp && (
              <div className="rm-coronation-champ-box">
                <span className="rm-tag rm-tag-warning">JUARA DUNIA PEMBALAP</span>
                <div className="rm-coronation-champ-row">
                  <div className="rm-livery-bar" style={{ background: driverChamp.teamColor }} />
                  <div>
                    <div className="rm-coronation-champ-name">{driverChamp.name}</div>
                    <div className="rm-coronation-champ-meta">
                      {driverChamp.teamName} • {driverChamp.points} Poin ({driverChamp.wins} Menang)
                    </div>
                  </div>
                </div>
              </div>
            )}
            {constructorChamp && (
              <div className="rm-coronation-champ-box">
                <span className="rm-tag rm-tag-info">JUARA DUNIA KONSTRUKTOR</span>
                <div className="rm-coronation-champ-row">
                  <div className="rm-livery-bar" style={{ background: constructorChamp.color }} />
                  <div>
                    <div className="rm-coronation-champ-name">{constructorChamp.teamName}</div>
                    <div className="rm-coronation-champ-meta">
                      {constructorChamp.country} • {constructorChamp.points} Poin ({constructorChamp.wins} Menang)
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="rm-card-featured rm-hq-hero">
          <div className="rm-hq-hero-top">
            <div>
              <span className="rm-tag rm-tag-warning">
                MUSIM {season} • SERI {currentRoundNum}/{totalRounds} — GRAND PRIX BERIKUTNYA
              </span>
              <div className="rm-hq-title-row">
                <span className="rm-flag-chip">{selectedCircuit.flag}</span>
                <h2 className="rm-hq-circuit-name">{selectedCircuit.name}</h2>
              </div>
              <div className="rm-hq-circuit-loc">
                {selectedCircuit.location}, {selectedCircuit.country}
              </div>
            </div>

            <div className="rm-hq-hero-right">
              <TrackTelemetryGraphic />

              <div className="rm-hq-hero-actions">
                <Link to="/circuits" className="rm-btn rm-btn-outline">
                  <Icon name="globe" size={15} />
                  <span>Ganti Sirkuit ({circuitsCount})</span>
                </Link>

                <button
                  className="rm-btn rm-btn-primary rm-hq-start-btn"
                  onClick={startGrandPrix}
                  disabled={!isGridValid}
                  title={
                    !isGridValid
                      ? `Harus ada ${MIN_ACTIVE_GRID_TEAMS}–${MAX_ACTIVE_GRID_TEAMS} tim aktif di grid (saat ini: ${activeTeamsCount})`
                      : 'Mulai sesi Grand Prix'
                  }
                >
                  <Icon name="play" size={15} />
                  <span>MULAI BALAPAN (START GRAND PRIX)</span>
                </button>
              </div>
            </div>
          </div>

          {/* 4-Metric Circuit Telemetry Strip */}
          <div className="rm-circuit-telemetry-strip">
            <div className="rm-telemetry-cell">
              <div className="rm-telemetry-cell-label">Panjang Sirkuit</div>
              <div className="rm-telemetry-cell-val">{selectedCircuit.lengthKm} km</div>
            </div>
            <div className="rm-telemetry-cell">
              <div className="rm-telemetry-cell-label">Jumlah Tikungan</div>
              <div className="rm-telemetry-cell-val">{selectedCircuit.turns} Tikungan</div>
            </div>
            <div className="rm-telemetry-cell">
              <div className="rm-telemetry-cell-label">Akreditasi</div>
              <div className="rm-telemetry-cell-val">{selectedCircuit.grade}</div>
            </div>
            <div className="rm-telemetry-cell">
              <div className="rm-telemetry-cell-label">Jarak Lomba</div>
              <div className="rm-telemetry-cell-val">{raceSetup.totalLaps} Laps</div>
            </div>
          </div>

          {/* Clickable Active Technical Regulations Bar */}
          <Link to="/regulations" className="rm-reg-summary-bar">
            <div className="rm-reg-summary-items">
              <span>
                Formula Mesin: <strong>{regulations.engineFormula}</strong>
              </span>
              <span>
                Disparitas Sasis: <strong>{characteristics.carDisparity}</strong>
              </span>
              <span>
                Penyetaraan: <strong>{regulations.balanceOfPerformance}</strong>
              </span>
            </div>
            <span className="rm-reg-summary-cta">
              <span>Ubah Regulasi</span>
              <Icon name="arrow-right" size={13} />
            </span>
          </Link>

          {/* Configuration Bars */}
          <div className="rm-grid-setup">
            <div>
              <label htmlFor="hq-layout-select" className="rm-field-label">
                Layout Sirkuit
              </label>
              <select
                id="hq-layout-select"
                value={raceSetup.layoutName}
                onChange={(e) => setRaceSetup({ layoutName: e.target.value })}
                className="rm-select"
              >
                {selectedCircuit.layouts.map((l, idx) => (
                  <option key={idx} value={l.name}>
                    {l.name} ({l.lengthKm} km)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="hq-weather-select" className="rm-field-label">
                Kondisi Cuaca
              </label>
              <select
                id="hq-weather-select"
                value={raceSetup.weather}
                onChange={(e) => setRaceSetup({ weather: e.target.value })}
                className="rm-select"
              >
                <option value="Dry">Kering (Dry / High Grip)</option>
                <option value="Wet">Basah (Wet / Licin)</option>
                <option value="Dynamic">Berubah-ubah (Variable)</option>
              </select>
            </div>

            <div>
              <label htmlFor="hq-laps-range" className="rm-field-label">
                Jarak Balapan: <span className="rm-field-label-accent">{raceSetup.totalLaps} Laps</span>
              </label>
              <input
                id="hq-laps-range"
                type="range"
                min="10"
                max="35"
                step="5"
                value={raceSetup.totalLaps}
                onChange={(e) => setRaceSetup({ totalLaps: Number(e.target.value) })}
                className="rm-range-input"
              />
              <div className="rm-range-ticks">
                <span>10 Laps (Sprint)</span>
                <span>20 Laps (Standard)</span>
                <span>35 Laps (Endurance)</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Championship Top 3 Snapshot Strip */}
      <div className="rm-card rm-hq-standings-snap">
        <div className="rm-section-head">
          <h2 className="rm-section-title">
            KLASEMEN KEJUARAAN MUSIM {season} (TOP 3)
          </h2>
          <Link to="/standings" className="rm-inline-link">
            <span>Lihat Klasemen &amp; Kalender</span>
            <Icon name="arrow-right" size={12} />
          </Link>
        </div>

        <div className="rm-grid-2">
          <div className="rm-snap-col">
            <div className="rm-snap-col-title">Klasemen Pembalap</div>
            <div className="rm-snap-list">
              {topDrivers.map((d, idx) => (
                <div key={d.driverId} className="rm-snap-row">
                  <div className="rm-snap-left">
                    <span className={`rm-standings-pos rm-standings-pos--p${idx + 1}`}>{idx + 1}</span>
                    <div className="rm-livery-bar" style={{ background: d.teamColor }} />
                    <div>
                      <div className="rm-snap-name">{d.name}</div>
                      <div className="rm-snap-sub">{d.teamName}</div>
                    </div>
                  </div>
                  <div className="rm-snap-pts">{d.points} PTS</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rm-snap-col">
            <div className="rm-snap-col-title">Klasemen Konstruktor</div>
            <div className="rm-snap-list">
              {topConstructors.map((c, idx) => (
                <div key={c.teamId} className="rm-snap-row">
                  <div className="rm-snap-left">
                    <span className={`rm-standings-pos rm-standings-pos--p${idx + 1}`}>{idx + 1}</span>
                    <div className="rm-livery-bar" style={{ background: c.color }} />
                    <div>
                      <div className="rm-snap-name">{c.teamName}</div>
                      <div className="rm-snap-sub">{c.wins} Menang • {c.podiums} Podium</div>
                    </div>
                  </div>
                  <div className="rm-snap-pts">{c.points} PTS</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Grid Tim Preview & Panduan Komisioner */}
      <div className="rm-grid-2">
        <div className="rm-card">
          <div className="rm-section-head">
            <h2 className="rm-section-title">
              GRID TIM TERDAFTAR ({activeTeamsCount} TIM AKTIF)
            </h2>
            <Link to="/teams" className="rm-inline-link">
              <span>Kelola Tim</span>
              <Icon name="arrow-right" size={12} />
            </Link>
          </div>

          <div className="rm-team-roster-list">
            {teams.map((team) => {
              const perfIndex = Math.round(
                (team.performance.engine + team.performance.aero + team.performance.chassis) / 3
              );
              return (
                <div key={team.id} className="rm-team-roster-row">
                  <div className="rm-team-roster-left">
                    <div className="rm-livery-bar" style={{ background: team.color }} />
                    <div>
                      <div className="rm-team-roster-name">{team.name}</div>
                      <div className="rm-team-roster-drivers">
                        Pembalap: {team.drivers.map((d) => d.name).join(' • ')}
                      </div>
                    </div>
                  </div>

                  <div className="rm-team-roster-right">
                    <div className="rm-perf-wrap" title={`Indeks Performa Teknis: ${perfIndex}/100`}>
                      <span className="rm-perf-val">SPEC {perfIndex}</span>
                      <div className="rm-perf-bar">
                        <div className="rm-perf-fill" style={{ width: `${perfIndex}%` }} />
                      </div>
                    </div>
                    <span className={`rm-tag ${team.licenseActive ? 'rm-tag-success' : 'rm-tag-danger'}`}>
                      {team.licenseActive ? 'Siap' : 'Dibekukan'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rm-card">
          <div className="rm-section-head">
            <h2 className="rm-section-title">
              PROTOKOL PENGAWAS BALAP (RACE DIRECTOR)
            </h2>
          </div>

          <div className="rm-protocol-list">
            {PROTOCOL_STEPS.map((step) => (
              <div key={step.num} className={`rm-protocol-item rm-protocol-item--${step.variant}`}>
                <span className="rm-protocol-num">{step.num}</span>
                <div>
                  <strong>{step.title}</strong> {step.body}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Paddock News Feed */}
      <div className="rm-card rm-news-section">
        <div className="rm-section-head">
          <h2 className="rm-section-title">
            BULETIN &amp; BERITA LIGA (PADDOCK NEWS FEED)
          </h2>
          <span className="rm-tag rm-tag-info">
            {newsFeed.length} Berita Resmi
          </span>
        </div>

        <div className="rm-news-grid">
          {newsFeed.slice(0, 6).map((item) => (
            <div key={item.id} className="rm-news-card">
              <div className="rm-news-meta">
                <span className="rm-tag rm-tag-warning">{item.category}</span>
                <span className="rm-news-week">Pekan {item.week}</span>
              </div>
              <div className="rm-news-headline">{item.headline}</div>
              <div className="rm-news-body">{item.content}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
