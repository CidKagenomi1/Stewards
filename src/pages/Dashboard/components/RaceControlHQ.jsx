import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../../components/common/Icon.jsx';
import TeamLogo from '../../../components/common/TeamLogo.jsx';
import TrackTelemetryGraphic from '../../../components/common/TrackTelemetryGraphic.jsx';
import { MIN_ACTIVE_GRID_TEAMS, MAX_ACTIVE_GRID_TEAMS } from '../../../store/initialState.js';
import { getGridHeatModifier } from '../../../engine/raceSimulationEngine.js';
import { SEASON_CALENDAR_PRESETS } from '../../../engine/championshipEngine.js';
import { getWeekendSessions, getSprintLapCount } from '../../../engine/weekendEngine.js';
import { formatPreciseLapTime } from '../../../utils/formatters.js';

const SESSION_META = {
  sprint_qualifying: {
    title: 'Sprint Shootout (SQ1–SQ3)',
    cta: 'MULAI SPRINT SHOOTOUT',
    pendingDesc: 'Menentukan Starting Grid Sprint',
  },
  sprint_race: {
    title: 'Sprint Race',
    cta: 'MULAI SPRINT RACE',
    pendingDesc: 'Tunggu Hasil Shootout',
  },
  qualifying: {
    title: 'Qualifying (Q1–Q3)',
    cta: 'MULAI QUALIFYING (Q1–Q3)',
    pendingDesc: 'Menentukan Starting Grid GP',
  },
  race: {
    title: 'Grand Prix Utama',
    cta: 'MULAI BALAPAN (START GRAND PRIX)',
    pendingDesc: 'Tunggu Sesi Sebelumnya',
  },
};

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
  circuits = [],
  selectedCircuit,
  circuitsCount,
  selectCircuit,
  raceSetup,
  weekendState,
  setRaceSetup,
  setSessionMode,
  toggleSprintWeekend,
  applyCalendarPreset,
  reorderCalendarRound,
  setCalendarRoundCircuit,
  addCalendarRound,
  removeCalendarRound,
  shuffleUpcomingCalendar,
  startNextWeekendSession,
  skipCurrentSession,
  skipAllThisWeek,
  teams,
  activeTeamsCount,
  newsFeed,
  regulations,
  characteristics,
}) {
  const [showScheduleEditor, setShowScheduleEditor] = useState(false);

  const sessionMode = raceSetup?.sessionMode || 'season';
  const isSeasonMode = sessionMode === 'season';
  const isSingleMode = sessionMode === 'single';
  const isTestMode = sessionMode === 'test';

  const totalRounds = calendar?.length || 10;
  const currentRoundNum = Math.min((currentRoundIndex ?? 0) + 1, totalRounds);
  const topDrivers = (driverStandings || []).slice(0, 3);
  const topConstructors = (constructorStandings || []).slice(0, 3);
  const driverChamp = topDrivers[0];
  const constructorChamp = topConstructors[0];
  const isGridValid =
    activeTeamsCount >= MIN_ACTIVE_GRID_TEAMS && activeTeamsCount <= MAX_ACTIVE_GRID_TEAMS;
  const gridHeat = getGridHeatModifier(activeTeamsCount);

  const activeLayout =
    selectedCircuit?.layouts?.find((l) => l.name === raceSetup.layoutName) ||
    selectedCircuit?.layouts?.[0] ||
    { name: 'Grand Prix Circuit', lengthKm: selectedCircuit?.lengthKm || 5.5, laps: 53 };
  const fullLayoutLaps = activeLayout?.laps || 53;
  const layoutKm = activeLayout?.lengthKm || selectedCircuit?.lengthKm || 5.5;
  const totalRaceKm = (layoutKm * (raceSetup.totalLaps || fullLayoutLaps)).toFixed(1);
  const raceDistancePct = raceSetup.raceDistancePct ?? 100;
  const calendarPresetId = raceSetup.calendarPreset || 'classic_10';
  const activePreset =
    SEASON_CALENDAR_PRESETS.find((p) => p.id === calendarPresetId) || SEASON_CALENDAR_PRESETS[0];

  const isSprintWeekend = Boolean(raceSetup.sprintRace) && !isTestMode;
  const sprintLaps = getSprintLapCount(raceSetup?.totalLaps || fullLayoutLaps);
  const sessions =
    Array.isArray(weekendState?.sessions) && weekendState.sessions.length > 0
      ? weekendState.sessions
      : getWeekendSessions(isSprintWeekend);
  const currentStepIndex = Math.min(weekendState?.currentStepIndex ?? 0, sessions.length - 1);
  const currentSessionKey = isTestMode ? 'race' : sessions[currentStepIndex] || 'race';
  const weekendInProgress =
    !isTestMode && (currentStepIndex > 0 || Boolean(weekendState?.activeQualifying));

  const qualiResult = weekendState?.qualifyingResult || null;
  const sprintQualiResult = weekendState?.sprintQualifyingResult || null;
  const sprintResult = weekendState?.sprintResult || null;
  const previewGrid = qualiResult?.finalGrid || sprintQualiResult?.finalGrid || null;

  const handlePrimarySessionStart = () => {
    startNextWeekendSession?.();
  };

  const primaryCtaLabel = isTestMode
    ? 'MULAI TEST SESSION'
    : currentSessionKey === 'sprint_qualifying'
    ? 'MULAI SPRINT SHOOTOUT (SQ1–SQ3)'
    : currentSessionKey === 'sprint_race'
    ? `MULAI SPRINT RACE (${sprintLaps} LAPS)`
    : currentSessionKey === 'qualifying'
    ? 'MULAI QUALIFYING (Q1–Q3)'
    : isSingleMode
    ? 'MULAI SINGLE RACE'
    : 'MULAI BALAPAN (START GRAND PRIX)';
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

      {/* Session Mode Switcher: Season Race vs Single Race vs Test Session */}
      <div className="rm-mode-switcher" role="tablist" aria-label="Pilih mode sesi balap">
        <button
          type="button"
          role="tab"
          aria-selected={isSeasonMode}
          onClick={() => setSessionMode?.('season')}
          className={`rm-mode-tab ${isSeasonMode ? 'active' : ''}`}
        >
          <span className="rm-mode-tab-title">
            <Icon name="trophy" size={14} />
            <span>Season Race (1 Musim)</span>
          </span>
          <span className="rm-mode-tab-sub">
            Klasemen resmi, jadwal berurutan &amp; pemasukan liga
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={isSingleMode}
          onClick={() => setSessionMode?.('single')}
          className={`rm-mode-tab ${isSingleMode ? 'active' : ''}`}
        >
          <span className="rm-mode-tab-title">
            <Icon name="flag" size={14} />
            <span>Single Race (Bebas)</span>
          </span>
          <span className="rm-mode-tab-sub">
            Balapan tunggal di sirkuit mana saja tanpa ubah klasemen
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={isTestMode}
          onClick={() => setSessionMode?.('test')}
          className={`rm-mode-tab ${isTestMode ? 'active' : ''}`}
        >
          <span className="rm-mode-tab-title">
            <Icon name="sliders" size={14} />
            <span>Test Session (Uji Coba)</span>
          </span>
          <span className="rm-mode-tab-sub">
            Sesi pendek (5–25 lap) untuk uji cuaca, ban &amp; regulasi
          </span>
        </button>
      </div>

      {/* Hero Grand Prix Setup Card or Season Finale Coronation */}
      {isSeasonMode && seasonFinished ? (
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
                  <TeamLogo teamId={driverChamp.teamId} teamName={driverChamp.teamName} color={driverChamp.teamColor} size={36} />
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
                  <TeamLogo teamId={constructorChamp.teamId} teamName={constructorChamp.teamName} color={constructorChamp.color} size={36} />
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
              <span className={`rm-tag ${isTestMode ? 'rm-tag-info' : isSingleMode ? 'rm-tag-purple' : 'rm-tag-warning'}`}>
                {isTestMode
                  ? 'TEST SESSION • SHAKEDOWN & TELEMETRI'
                  : isSingleMode
                  ? 'SINGLE RACE • EKSEBISI BEBAS'
                  : `MUSIM ${season} • SERI ${currentRoundNum}/${totalRounds} — GRAND PRIX BERIKUTNYA`}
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

                {!isTestMode && (
                  <>
                    <button
                      type="button"
                      className="rm-btn rm-btn-outline"
                      onClick={skipCurrentSession}
                      disabled={!isGridValid}
                      title="Simulasikan cepat sesi aktif (Qualifying / Sprint / GP) tanpa masuk layar live"
                    >
                      <Icon name="fast-forward" size={14} />
                      <span>Skip Session</span>
                    </button>
                    <button
                      type="button"
                      className="rm-btn rm-btn-outline"
                      onClick={skipAllThisWeek}
                      disabled={!isGridValid}
                      title="Simulasikan cepat seluruh sisa sesi pekan balap minggu ini sampai GP finis"
                    >
                      <Icon name="zap" size={14} />
                      <span>Skip All This Week</span>
                    </button>
                  </>
                )}

                <button
                  className="rm-btn rm-btn-primary rm-hq-start-btn"
                  onClick={handlePrimarySessionStart}
                  disabled={!isGridValid}
                  title={
                    !isGridValid
                      ? `Harus ada ${MIN_ACTIVE_GRID_TEAMS}–${MAX_ACTIVE_GRID_TEAMS} tim aktif di grid (saat ini: ${activeTeamsCount})`
                      : 'Mulai sesi balap berikutnya'
                  }
                >
                  <Icon name="play" size={15} />
                  <span>{primaryCtaLabel}</span>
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
              <div className="rm-telemetry-cell-val">
                {raceSetup.totalLaps} Laps ({totalRaceKm} km)
              </div>
            </div>
          </div>

          {/* Weekend Format Stepper (Qualifying / Sprint Shootout -> Sprint -> Grand Prix) */}
          {!isTestMode && (
            <div className="rm-weekend-stepper">
              <div className="rm-weekend-stepper-head">
                <span className="rm-weekend-stepper-title">
                  ALUR PEKAN BALAP ({isSprintWeekend ? 'SPRINT WEEKEND' : 'STANDAR GRAND PRIX'})
                </span>
                {qualiResult?.poleSitter && (
                  <span className="rm-tag rm-tag-purple">
                    POLE: {qualiResult.poleSitter.name} ({formatPreciseLapTime(qualiResult.poleSitter.lapTimeSec)})
                  </span>
                )}
              </div>

              <div className="rm-weekend-steps-grid">
                {sessions.map((sessionKey, idx) => {
                  const meta = SESSION_META[sessionKey] || SESSION_META.race;
                  const isDone = idx < currentStepIndex;
                  const isActive = idx === currentStepIndex;
                  let title = meta.title;
                  let note = meta.pendingDesc;

                  if (sessionKey === 'sprint_qualifying') {
                    if (isDone && sprintQualiResult?.poleSitter) {
                      note = `Selesai • P1 ${sprintQualiResult.poleSitter.name}`;
                    }
                  } else if (sessionKey === 'sprint_race') {
                    title = `${meta.title} (${sprintLaps} Laps)`;
                    if (isDone && sprintResult?.winnerName) {
                      note = `Juara: ${sprintResult.winnerName}`;
                    } else if (isActive) {
                      note = regulations?.reverseGridSprints
                        ? 'Siap • Top 10 Reverse Grid'
                        : 'Siap • Top 8 Poin';
                    }
                  } else if (sessionKey === 'qualifying') {
                    if (isDone && qualiResult?.poleSitter) {
                      note = `Selesai • Pole ${qualiResult.poleSitter.name}`;
                    }
                  } else if (sessionKey === 'race') {
                    title = `${meta.title} (${raceSetup.totalLaps} Laps)`;
                    if (isActive) {
                      note = 'Siap Balapan Utama';
                    }
                  }

                  return (
                    <div
                      key={sessionKey}
                      className={`rm-weekend-step ${isDone ? 'is-done' : isActive ? 'is-active' : ''}`}
                    >
                      <span className="rm-weekend-step-num">SESI {idx + 1}</span>
                      <div className="rm-weekend-step-name">{title}</div>
                      <div className="rm-weekend-step-meta">{note}</div>
                    </div>
                  );
                })}
              </div>

              {previewGrid?.length > 0 && (
                <div className="rm-quali-preview-strip">
                  <span className="rm-quali-preview-label">
                    {qualiResult ? 'TOP 5 GP GRID:' : 'TOP 5 SPRINT GRID:'}
                  </span>
                  {previewGrid.slice(0, 5).map((entry) => (
                    <span key={entry.driverId} className="rm-quali-chip">
                      <strong>P{entry.gridPosition}</strong>
                      <span className="rm-livery-bar" style={{ background: entry.teamColor }} />
                      <span>{entry.name.split(' ').slice(-1)[0]}</span>
                      <span className="rm-quali-chip-time">
                        {entry.gridPosition === 1
                          ? formatPreciseLapTime(entry.bestTimeSec)
                          : `+${(entry.gapToPoleSec ?? 0).toFixed(3)}s`}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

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
            {!isSeasonMode && (
              <div>
                <label htmlFor="hq-circuit-select" className="rm-field-label">
                  Pilih Sirkuit ({circuitsCount})
                </label>
                <select
                  id="hq-circuit-select"
                  value={selectedCircuit.id}
                  onChange={(e) => selectCircuit?.(e.target.value)}
                  className="rm-select"
                >
                  {circuits.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.flag} {c.name} ({c.layouts?.[0]?.laps || 53} Laps)
                    </option>
                  ))}
                </select>
              </div>
            )}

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
                    {l.name} ({l.lengthKm} km • {l.laps} Laps)
                  </option>
                ))}
              </select>
            </div>

            {!isTestMode && (
              <div>
                <label htmlFor="hq-weekend-format" className="rm-field-label">
                  Format Pekan Balap
                </label>
                <select
                  id="hq-weekend-format"
                  value={raceSetup.sprintRace ? 'sprint' : 'standard'}
                  disabled={weekendInProgress}
                  onChange={(e) => toggleSprintWeekend?.(e.target.value === 'sprint')}
                  className="rm-select"
                  title={
                    weekendInProgress
                      ? 'Format tidak dapat diubah setelah sesi pekan balap dimulai'
                      : 'Pilih format akhir pekan'
                  }
                >
                  <option value="standard">Standar (Quali Q1–Q3 → Grand Prix)</option>
                  <option value="sprint">Sprint Weekend (SQ1–SQ3 → Sprint {sprintLaps}L → Q1–Q3 → GP)</option>
                </select>
              </div>
            )}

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
                <option value="Wet">Basah (Wet / Hujan Deras)</option>
                <option value="Dynamic">Berubah-ubah (Variable)</option>
              </select>
            </div>

            <div>
              <label htmlFor="hq-laps-range" className="rm-field-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span>
                  {isTestMode ? 'Sesi Uji Coba (Pendek): ' : 'Jarak Balapan: '}
                  <span className="rm-field-label-accent">
                    {raceSetup.totalLaps} Laps ({totalRaceKm} km)
                  </span>
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px' }}>
                  <span>Custom Lap:</span>
                  <input
                    type="number"
                    aria-label="Jumlah lap kustom"
                    min={isTestMode ? 3 : 5}
                    max={isTestMode ? 50 : 120}
                    value={raceSetup.totalLaps}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        setRaceSetup({
                          totalLaps: val,
                          raceDistancePct: Math.round((val / Math.max(1, fullLayoutLaps)) * 100),
                        });
                      }
                    }}
                    className="rm-select"
                    style={{ width: '72px', padding: '4px 8px', textAlign: 'center' }}
                  />
                </span>
              </label>

              {isTestMode ? (
                <>
                  <input
                    id="hq-laps-range"
                    type="range"
                    min="5"
                    max="25"
                    step="1"
                    value={Math.min(25, Math.max(5, Number(raceSetup.totalLaps) || 10))}
                    onChange={(e) => setRaceSetup({ totalLaps: Number(e.target.value) })}
                    className="rm-range-input"
                  />
                  <div className="rm-range-ticks">
                    <span>5 Laps (Shakedown)</span>
                    <span>15 Laps</span>
                    <span>25 Laps (Long Run)</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="rm-distance-pills" role="group" aria-label="Pilih persentase jarak balapan">
                    {[25, 50, 75, 100].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setRaceSetup({ raceDistancePct: pct })}
                        className={`rm-distance-pill ${raceDistancePct === pct ? 'active' : ''}`}
                      >
                        {pct === 100 ? '100% Full GP' : `${pct}%`}
                      </button>
                    ))}
                  </div>
                  <input
                    id="hq-laps-range"
                    type="range"
                    min="5"
                    max={Math.max(25, fullLayoutLaps)}
                    step="1"
                    value={Math.min(Math.max(25, fullLayoutLaps), Math.max(5, Number(raceSetup.totalLaps) || 15))}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setRaceSetup({
                        totalLaps: val,
                        raceDistancePct: Math.round((val / Math.max(1, fullLayoutLaps)) * 100),
                      });
                    }}
                    className="rm-range-input"
                  />
                  <div className="rm-range-ticks">
                    <span>5 Laps (Min)</span>
                    <span>{Math.round(fullLayoutLaps * 0.5)} Laps (50%)</span>
                    <span>{fullLayoutLaps} Laps (100% Asli)</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Season Mode: Full Season Schedule Strip & Format/Order Editor */}
          {isSeasonMode && (
            <div className="rm-season-schedule-box">
              <div className="rm-season-schedule-head">
                <div>
                  <div className="rm-season-schedule-title">
                    JADWAL URUTAN MUSIM {season} ({totalRounds} SERI) — {activePreset.label}
                  </div>
                  <div className="rm-season-schedule-sub">
                    {activePreset.desc}
                  </div>
                </div>
                <button
                  type="button"
                  className={`rm-btn ${showScheduleEditor ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                  onClick={() => setShowScheduleEditor((prev) => !prev)}
                >
                  <Icon name="calendar" size={14} />
                  <span>{showScheduleEditor ? 'Tutup Pengaturan Jadwal' : 'Atur Format & Urutan Sirkuit'}</span>
                </button>
              </div>

              <div className="rm-season-track-pills">
                {calendar.map((entry, idx) => {
                  const isDone = entry.status === 'completed';
                  const isCurrent = !seasonFinished && idx === currentRoundIndex && !isDone;
                  return (
                    <div
                      key={`${entry.round}-${entry.circuitId}`}
                      className={`rm-track-order-pill ${isCurrent ? 'is-current' : ''} ${isDone ? 'is-done' : ''}`}
                      title={`Seri ${entry.round}: ${entry.circuitName} (${entry.defaultLaps || 53} Laps)`}
                    >
                      <span className="rm-track-order-num">R{entry.round}</span>
                      <span>{entry.flag}</span>
                      <span className="rm-track-order-name">
                        {entry.circuitName.replace(/^(Autodromo Nazionale |Autódromo |Circuit de )/i, '')}
                      </span>
                      <span className="rm-track-order-laps">{entry.defaultLaps || 53}L</span>
                    </div>
                  );
                })}
              </div>

              {showScheduleEditor && (
                <div className="rm-schedule-editor">
                  <div className="rm-schedule-editor-bar">
                    <div className="rm-schedule-preset-wrap">
                      <label htmlFor="hq-calendar-preset" className="rm-field-label">
                        Format Urutan Musim
                      </label>
                      <select
                        id="hq-calendar-preset"
                        value={calendarPresetId}
                        onChange={(e) => applyCalendarPreset?.(e.target.value)}
                        className="rm-select"
                      >
                        {SEASON_CALENDAR_PRESETS.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="rm-schedule-editor-actions">
                      <button
                        type="button"
                        className="rm-btn rm-btn-outline"
                        onClick={() => shuffleUpcomingCalendar?.()}
                        title="Acak urutan seri yang belum digelar"
                      >
                        <Icon name="sliders" size={13} />
                        <span>Acak Urutan Tersisa</span>
                      </button>
                      <button
                        type="button"
                        className="rm-btn rm-btn-outline"
                        onClick={() => addCalendarRound?.()}
                        disabled={calendar.length >= circuits.length}
                        title="Tambah 1 seri sirkuit baru ke kalender musim"
                      >
                        <Icon name="play" size={13} />
                        <span>+ Tambah Seri ({calendar.length}/{circuits.length})</span>
                      </button>
                    </div>
                  </div>

                  <div className="rm-schedule-rows">
                    {calendar.map((entry, idx) => {
                      const isDone = entry.status === 'completed';
                      const isCurrent = !seasonFinished && idx === currentRoundIndex && !isDone;
                      const prevDone = idx > 0 && calendar[idx - 1]?.status === 'completed';
                      return (
                        <div
                          key={`${entry.round}-${entry.circuitId}`}
                          className={`rm-schedule-row ${isCurrent ? 'is-current' : ''} ${isDone ? 'is-done' : ''}`}
                        >
                          <span className="rm-schedule-round-badge">SERI {entry.round}</span>

                          <select
                            aria-label={`Pilih sirkuit untuk seri ${entry.round}`}
                            value={entry.circuitId}
                            disabled={isDone}
                            onChange={(e) => setCalendarRoundCircuit?.(idx, e.target.value)}
                            className="rm-select rm-schedule-circuit-select"
                          >
                            {circuits.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.flag} {c.name} ({c.layouts?.[0]?.laps || 53} Laps)
                              </option>
                            ))}
                          </select>

                          <span className="rm-schedule-laps-tag">
                            {entry.defaultLaps || 53} Laps
                          </span>

                          <div className="rm-schedule-row-btns">
                            {isDone ? (
                              <span className="rm-tag rm-tag-success">Selesai</span>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="rm-btn rm-btn-outline rm-icon-btn"
                                  disabled={idx === 0 || prevDone}
                                  onClick={() => reorderCalendarRound?.(idx, idx - 1)}
                                  title="Naikkan urutan seri"
                                >
                                  ▲
                                </button>
                                <button
                                  type="button"
                                  className="rm-btn rm-btn-outline rm-icon-btn"
                                  disabled={idx >= calendar.length - 1}
                                  onClick={() => reorderCalendarRound?.(idx, idx + 1)}
                                  title="Turunkan urutan seri"
                                >
                                  ▼
                                </button>
                                <button
                                  type="button"
                                  className="rm-btn rm-btn-danger rm-icon-btn"
                                  disabled={calendar.length <= 1}
                                  onClick={() => removeCalendarRound?.(idx)}
                                  title="Hapus seri ini dari kalender"
                                >
                                  ✕
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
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
                    <TeamLogo teamId={d.teamId} teamName={d.teamName} color={d.teamColor} size={24} />
                    <div style={{ minWidth: 0 }}>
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
                    <TeamLogo teamId={c.teamId} teamName={c.teamName} color={c.color} size={24} />
                    <div style={{ minWidth: 0 }}>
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
                    <TeamLogo teamId={team.id} teamName={team.name} color={team.color} size={30} />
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
