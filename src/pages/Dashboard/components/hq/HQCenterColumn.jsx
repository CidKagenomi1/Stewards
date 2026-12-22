import React from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../../../components/common/Icon.jsx';
import TeamLogo from '../../../../components/common/TeamLogo.jsx';
import { MIN_ACTIVE_GRID_TEAMS, MAX_ACTIVE_GRID_TEAMS } from '../../../../store/initialState.js';
import { formatPreciseLapTime } from '../../../../utils/formatters.js';

const SESSION_META = {
  sprint_qualifying: { title: 'Sprint Shootout (SQ1–SQ3)', pendingDesc: 'Menentukan Grid Sprint' },
  sprint_race: { title: 'Sprint Race', pendingDesc: 'Tunggu Hasil Shootout' },
  qualifying: { title: 'Qualifying (Q1–Q3)', pendingDesc: 'Menentukan Grid GP' },
  race: { title: 'Grand Prix Utama', pendingDesc: 'Tunggu Sesi Sebelumnya' },
};

/**
 * Full-Width Unified Broadcast Command Hero pada Race Control HQ:
 * Menggabungkan identitas sirkuit, telemetri mikro, CTA utama, dan dock alur pekan.
 */
export default function HQCenterColumn({
  isSeasonMode,
  isSingleMode,
  isTestMode,
  seasonFinished,
  season,
  totalRounds,
  currentRoundNum,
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
}) {
  const showCoronation = isSeasonMode && seasonFinished;

  if (showCoronation) {
    return (
      <section className="rm-rc-hero rm-rc-hero--coronation" aria-label="Penobatan juara dunia">
        <div className="rm-rc-hero-top">
          <div className="rm-rc-hero-info">
            <div className="rm-rc-hero-kicker">
              MUSIM {season} SELESAI · {totalRounds}/{totalRounds} SERI
            </div>
            <h1 className="rm-rc-hero-title">
              PENOBATAN JUARA DUNIA MUSIM {season}
            </h1>
            <p className="rm-rc-hero-loc">
              Resmikan arsip klasemen akhir dan mulai kalender Musim {season + 1}.
            </p>
          </div>

          <div className="rm-rc-hero-actions">
            <button
              type="button"
              className="rm-btn rm-btn-primary rm-rc-start-btn"
              onClick={startNextSeason}
            >
              <Icon name="play" size={15} />
              <span>Mulai Musim {season + 1}</span>
            </button>
            <div className="rm-rc-secondary-actions">
              <Link to="/standings" className="rm-btn rm-btn-outline">
                <Icon name="trophy" size={14} />
                <span>Klasemen Lengkap</span>
              </Link>
            </div>
          </div>
        </div>

        {(driverChamp || constructorChamp) && (
          <div className="rm-rc-hero-dock">
            <div className="rm-rc-champ-grid">
              {driverChamp && (
                <div className="rm-rc-champ-card">
                  <span className="rm-rc-champ-label">JUARA PEMBALAP</span>
                  <div className="rm-rc-champ-row">
                    <TeamLogo
                      teamId={driverChamp.teamId}
                      teamName={driverChamp.teamName}
                      color={driverChamp.teamColor}
                      size={32}
                    />
                    <div className="rm-rc-champ-meta-wrap">
                      <div className="rm-rc-champ-name">{driverChamp.name}</div>
                      <div className="rm-rc-champ-meta">
                        {driverChamp.teamName} · {driverChamp.points} PTS ({driverChamp.wins} Menang)
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {constructorChamp && (
                <div className="rm-rc-champ-card">
                  <span className="rm-rc-champ-label">JUARA KONSTRUKTOR</span>
                  <div className="rm-rc-champ-row">
                    <TeamLogo
                      teamId={constructorChamp.teamId}
                      teamName={constructorChamp.teamName}
                      color={constructorChamp.color}
                      size={32}
                    />
                    <div className="rm-rc-champ-meta-wrap">
                      <div className="rm-rc-champ-name">{constructorChamp.teamName}</div>
                      <div className="rm-rc-champ-meta">
                        {constructorChamp.country} · {constructorChamp.points} PTS ({constructorChamp.wins} Menang)
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="rm-rc-hero" aria-label="Pusat komando pekan balap">
      <div className="rm-rc-hero-top">
        <div className="rm-rc-hero-info">
          <div className="rm-rc-hero-kicker">
            {isTestMode
              ? 'TEST SESSION · SHAKEDOWN'
              : isSingleMode
              ? 'SINGLE RACE · EKSEBISI'
              : `MUSIM ${season} · SERI ${currentRoundNum} DARI ${totalRounds}`}
          </div>
          <div className="rm-rc-hero-title-row">
            <span className="rm-flag-chip">{selectedCircuit.flag}</span>
            <h1 className="rm-rc-hero-title">{selectedCircuit.name}</h1>
          </div>
          <div className="rm-rc-hero-loc">
            {selectedCircuit.location}, {selectedCircuit.country}
          </div>
          <div className="rm-rc-hero-chips">
            <span className="rm-rc-hero-chip">
              <span>{selectedCircuit.lengthKm} km</span>
            </span>
            <span className="rm-rc-hero-chip">
              <span>{selectedCircuit.turns} Tikungan</span>
            </span>
            <span className="rm-rc-hero-chip">
              <span>{selectedCircuit.grade}</span>
            </span>
            <span className="rm-rc-hero-chip">
              <span>
                {raceSetup.totalLaps} Lap · {totalRaceKm} km
              </span>
            </span>
            {isSprintWeekend && (
              <span className="rm-rc-hero-chip rm-rc-hero-chip--accent">
                <Icon name="zap" size={12} />
                <span>Format Sprint ({sprintLaps}L)</span>
              </span>
            )}
          </div>
        </div>

        <div className="rm-rc-hero-actions">
          <button
            type="button"
            className="rm-btn rm-btn-primary rm-rc-start-btn"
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

          <div className="rm-rc-secondary-actions">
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
                  className="rm-btn rm-btn-ghost"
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
              <Icon name="globe" size={14} />
              <span>Ganti Sirkuit ({circuitsCount})</span>
            </Link>
          </div>
        </div>
      </div>

      {!isTestMode && (
        <div className="rm-rc-hero-dock">
          <div className="rm-rc-dock-head">
            <span className="rm-rc-dock-title">
              ALUR PEKAN · {isSprintWeekend ? 'SPRINT WEEKEND' : 'STANDAR GP'}
            </span>
            {qualiResult?.poleSitter && (
              <span className="rm-rc-hero-chip rm-rc-hero-chip--accent">
                <span>
                  POLE: {qualiResult.poleSitter.name} (
                  {formatPreciseLapTime(qualiResult.poleSitter.lapTimeSec)})
                </span>
              </span>
            )}
          </div>

          <div className="rm-rc-steps-grid">
            {sessions.map((sessionKey, idx) => {
              const meta = SESSION_META[sessionKey] || SESSION_META.race;
              const isDone = idx < currentStepIndex;
              const isActive = idx === currentStepIndex;
              let title = meta.title;
              let note = meta.pendingDesc;

              if (sessionKey === 'sprint_qualifying') {
                if (isDone && sprintQualiResult?.poleSitter) {
                  note = `Selesai · P1 ${sprintQualiResult.poleSitter.name}`;
                }
              } else if (sessionKey === 'sprint_race') {
                title = `${meta.title} (${sprintLaps}L)`;
                if (isDone && sprintResult?.winnerName) {
                  note = `Juara: ${sprintResult.winnerName}`;
                } else if (isActive) {
                  note = regulations?.reverseGridSprints
                    ? 'Siap · Top 10 Reverse Grid'
                    : 'Siap · Top 8 Poin';
                }
              } else if (sessionKey === 'qualifying') {
                if (isDone && qualiResult?.poleSitter) {
                  note = `Selesai · Pole ${qualiResult.poleSitter.name}`;
                }
              } else if (sessionKey === 'race') {
                title = `${meta.title} (${raceSetup.totalLaps}L)`;
                if (isActive) note = 'Siap Balapan Utama';
              }

              return (
                <div
                  key={sessionKey}
                  className={`rm-rc-step ${isDone ? 'is-done' : isActive ? 'is-active' : ''}`}
                >
                  <div className="rm-rc-step-top">
                    <span className="rm-rc-step-num">SESI {idx + 1}</span>
                    {isDone && (
                      <span className="rm-rc-step-state is-done">Selesai</span>
                    )}
                    {isActive && (
                      <span className="rm-rc-step-state is-active">Berikutnya</span>
                    )}
                  </div>
                  <div className="rm-rc-step-name">{title}</div>
                  <div className="rm-rc-step-meta">{note}</div>
                </div>
              );
            })}
          </div>

          {previewGrid?.length > 0 && (
            <div className="rm-rc-grid-preview">
              <span className="rm-rc-grid-preview-label">
                {qualiResult ? 'TOP 5 GP GRID' : 'TOP 5 SPRINT GRID'}
              </span>
              <div className="rm-rc-grid-preview-list">
                {previewGrid.slice(0, 5).map((entry) => (
                  <span key={entry.driverId} className="rm-rc-grid-chip">
                    <strong>P{entry.gridPosition}</strong>
                    <span className="rm-rc-grid-bar" style={{ background: entry.teamColor }} />
                    <span>{entry.name.split(' ').slice(-1)[0]}</span>
                    <span className="rm-rc-grid-chip-time">
                      {entry.gridPosition === 1
                        ? formatPreciseLapTime(entry.bestTimeSec)
                        : `+${(entry.gapToPoleSec ?? 0).toFixed(3)}s`}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
