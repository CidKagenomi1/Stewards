import React from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../../../components/common/Icon.jsx';
import TeamLogo from '../../../../components/common/TeamLogo.jsx';
import TrackTelemetryGraphic from '../../../../components/common/TrackTelemetryGraphic.jsx';
import { MIN_ACTIVE_GRID_TEAMS, MAX_ACTIVE_GRID_TEAMS } from '../../../../store/initialState.js';
import { formatPreciseLapTime } from '../../../../utils/formatters.js';

const SESSION_META = {
  sprint_qualifying: { title: 'Sprint Shootout (SQ1–SQ3)', pendingDesc: 'Menentukan Grid Sprint' },
  sprint_race: { title: 'Sprint Race', pendingDesc: 'Tunggu Hasil Shootout' },
  qualifying: { title: 'Qualifying (Q1–Q3)', pendingDesc: 'Menentukan Grid GP' },
  race: { title: 'Grand Prix Utama', pendingDesc: 'Tunggu Sesi Sebelumnya' },
};

/**
 * Kolom Tengah — Pusat Komando GP: Hero/Coronation, Alur Pekan, Jadwal Musim.
 */
export default function HQCenterColumn({
  isSeasonMode,
  isSingleMode,
  isTestMode,
  seasonFinished,
  season,
  totalRounds,
  currentRoundNum,
  currentRoundIndex,
  calendar = [],
  activePreset,
  driverChamp,
  constructorChamp,
  startNextSeason,
  selectedCircuit,
  circuitsCount,
  raceSetup,
  totalRaceKm,
  isGridValid,
  activeTeamsCount,
  primaryCtaLabel,
  onPrimaryStart,
  skipCurrentSession,
  skipAllThisWeek,
  isSprintWeekend,
  sprintLaps,
  sessions = [],
  currentStepIndex,
  regulations,
  qualiResult,
  sprintQualiResult,
  sprintResult,
  previewGrid,
  onOpenScheduleEditor,
}) {
  const showCoronation = isSeasonMode && seasonFinished;

  return (
    <div className="rm-hq-col rm-hq-col-center">
      {/* Hero Next GP / Coronation */}
      {showCoronation ? (
        <section className="rm-card-featured rm-coronation-card rm-hq-card rm-hq-coronation">
          <span className="rm-tag rm-tag-warning">
            MUSIM {season} SELESAI • {totalRounds}/{totalRounds} SERI
          </span>
          <h2 className="rm-coronation-title">PENOBATAN JUARA DUNIA MUSIM {season}</h2>
          <p className="rm-coronation-sub">
            Resmikan arsip klasemen akhir dan mulai kalender Musim {season + 1}.
          </p>

          <div className="rm-coronation-champs">
            {driverChamp && (
              <div className="rm-coronation-champ-box">
                <span className="rm-tag rm-tag-warning">JUARA PEMBALAP</span>
                <div className="rm-coronation-champ-row">
                  <TeamLogo
                    teamId={driverChamp.teamId}
                    teamName={driverChamp.teamName}
                    color={driverChamp.teamColor}
                    size={30}
                  />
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
                <span className="rm-tag rm-tag-info">JUARA KONSTRUKTOR</span>
                <div className="rm-coronation-champ-row">
                  <TeamLogo
                    teamId={constructorChamp.teamId}
                    teamName={constructorChamp.teamName}
                    color={constructorChamp.color}
                    size={30}
                  />
                  <div>
                    <div className="rm-coronation-champ-name">{constructorChamp.teamName}</div>
                    <div className="rm-coronation-champ-meta">
                      {constructorChamp.country} • {constructorChamp.points} Poin (
                      {constructorChamp.wins} Menang)
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="rm-hq-hero-actions">
            <Link to="/standings" className="rm-btn rm-btn-outline">
              <Icon name="trophy" size={15} />
              <span>Klasemen Lengkap</span>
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
        </section>
      ) : (
        <section className="rm-card-featured rm-hq-hero rm-hq-card rm-hq-hero--compact">
          <div className="rm-hq-hero-top">
            <div className="rm-hq-hero-info">
              <span
                className={`rm-tag ${
                  isTestMode ? 'rm-tag-info' : isSingleMode ? 'rm-tag-purple' : 'rm-tag-warning'
                }`}
              >
                {isTestMode
                  ? 'TEST SESSION • SHAKEDOWN'
                  : isSingleMode
                  ? 'SINGLE RACE • EKSEBISI'
                  : `MUSIM ${season} • SERI ${currentRoundNum}/${totalRounds}`}
              </span>
              <div className="rm-hq-title-row">
                <span className="rm-flag-chip">{selectedCircuit.flag}</span>
                <h2 className="rm-hq-circuit-name">{selectedCircuit.name}</h2>
              </div>
              <div className="rm-hq-circuit-loc">
                {selectedCircuit.location}, {selectedCircuit.country}
              </div>
            </div>
            <TrackTelemetryGraphic />
          </div>

          {/* Telemetri mikro 1 baris */}
          <div className="rm-circuit-telemetry-strip rm-hq-telemetry-strip">
            <div className="rm-telemetry-cell">
              <div className="rm-telemetry-cell-label">Panjang</div>
              <div className="rm-telemetry-cell-val">{selectedCircuit.lengthKm} km</div>
            </div>
            <div className="rm-telemetry-cell">
              <div className="rm-telemetry-cell-label">Tikungan</div>
              <div className="rm-telemetry-cell-val">{selectedCircuit.turns}</div>
            </div>
            <div className="rm-telemetry-cell">
              <div className="rm-telemetry-cell-label">Grade</div>
              <div className="rm-telemetry-cell-val">{selectedCircuit.grade}</div>
            </div>
            <div className="rm-telemetry-cell">
              <div className="rm-telemetry-cell-label">Jarak</div>
              <div className="rm-telemetry-cell-val">
                {raceSetup.totalLaps}L ({totalRaceKm} km)
              </div>
            </div>
          </div>

          {/* Action bar */}
          <div className="rm-hq-hero-actions rm-hq-action-bar">
            <button
              type="button"
              className="rm-btn rm-btn-primary rm-hq-start-btn"
              onClick={onPrimaryStart}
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

            {!isTestMode && (
              <>
                <button
                  type="button"
                  className="rm-btn rm-btn-outline"
                  onClick={skipCurrentSession}
                  disabled={!isGridValid}
                  title="Simulasikan cepat sesi aktif tanpa masuk layar live"
                >
                  <Icon name="fast-forward" size={14} />
                  <span>Skip Session</span>
                </button>
                <button
                  type="button"
                  className="rm-btn rm-btn-outline"
                  onClick={skipAllThisWeek}
                  disabled={!isGridValid}
                  title="Simulasikan cepat seluruh sisa sesi pekan ini sampai GP finis"
                >
                  <Icon name="zap" size={14} />
                  <span>Skip Week</span>
                </button>
              </>
            )}

            <Link to="/circuits" className="rm-btn rm-btn-outline">
              <Icon name="globe" size={15} />
              <span>Ganti Sirkuit ({circuitsCount})</span>
            </Link>
          </div>
        </section>
      )}

      {/* Alur Pekan Balap */}
      {!isTestMode && !showCoronation && (
        <section className="rm-card rm-hq-card">
          <div className="rm-hq-card-head">
            <h2 className="rm-hq-card-title">
              Alur Pekan ({isSprintWeekend ? 'Sprint Weekend' : 'Standar GP'})
            </h2>
            {qualiResult?.poleSitter && (
              <span className="rm-tag rm-tag-purple">
                POLE: {qualiResult.poleSitter.name} (
                {formatPreciseLapTime(qualiResult.poleSitter.lapTimeSec)})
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
                title = `${meta.title} (${sprintLaps}L)`;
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
                title = `${meta.title} (${raceSetup.totalLaps}L)`;
                if (isActive) note = 'Siap Balapan Utama';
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
        </section>
      )}

      {/* Jadwal Musim (hanya mode Season) */}
      {isSeasonMode && (
        <section className="rm-card rm-hq-card">
          <div className="rm-hq-card-head">
            <div>
              <h2 className="rm-hq-card-title">
                Jadwal Musim {season} ({totalRounds} Seri)
              </h2>
              {activePreset?.label && (
                <div className="rm-season-schedule-sub">{activePreset.label}</div>
              )}
            </div>
            <button
              type="button"
              className="rm-btn rm-btn-outline rm-btn-sm"
              onClick={onOpenScheduleEditor}
            >
              <Icon name="calendar" size={14} />
              <span>Atur Jadwal</span>
            </button>
          </div>

          <div className="rm-season-track-pills">
            {calendar.map((entry, idx) => {
              const isDone = entry.status === 'completed';
              const isCurrent = !seasonFinished && idx === currentRoundIndex && !isDone;
              return (
                <div
                  key={`${entry.round}-${entry.circuitId}`}
                  className={`rm-track-order-pill ${isCurrent ? 'is-current' : ''} ${
                    isDone ? 'is-done' : ''
                  }`}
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
        </section>
      )}
    </div>
  );
}
