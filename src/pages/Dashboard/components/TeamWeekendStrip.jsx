import React from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../../components/common/Icon.jsx';
import { getWeekendSessions, getSprintLapCount } from '../../../engine/weekendEngine.js';

/**
 * Strip peluncuran pekan balap ringkas di atas Team HQ saat bermain sebagai Team Principal.
 * Tidak menampilkan kontrol Commissioner (editor jadwal, pilih tuan rumah, atau protokol pengawas).
 */
export default function TeamWeekendStrip({
  season,
  calendar,
  currentRoundIndex,
  seasonFinished,
  startNextSeason,
  selectedCircuit,
  raceSetup,
  weekendState,
  isGridValid,
  startNextWeekendSession,
  skipCurrentSession,
  skipAllThisWeek,
}) {
  const totalRounds = calendar?.length || 10;
  const currentRoundNum = Math.min((currentRoundIndex ?? 0) + 1, totalRounds);
  const sessionMode = raceSetup?.sessionMode || 'season';
  const isSeasonMode = sessionMode === 'season';
  const isTestMode = sessionMode === 'test';
  const isSprintWeekend = Boolean(raceSetup?.sprintRace) && !isTestMode;

  const activeLayout =
    selectedCircuit?.layouts?.find((l) => l.name === raceSetup?.layoutName) ||
    selectedCircuit?.layouts?.[0] || { laps: 53 };
  const sprintLaps = getSprintLapCount(raceSetup?.totalLaps || activeLayout.laps || 53);

  const sessions =
    Array.isArray(weekendState?.sessions) && weekendState.sessions.length > 0
      ? weekendState.sessions
      : getWeekendSessions(isSprintWeekend);
  const currentStepIndex = Math.min(weekendState?.currentStepIndex ?? 0, sessions.length - 1);
  const currentSessionKey = isTestMode ? 'race' : sessions[currentStepIndex] || 'race';

  const primaryCtaLabel = isTestMode
    ? 'MULAI TEST SESSION'
    : currentSessionKey === 'sprint_qualifying'
    ? 'MULAI SPRINT SHOOTOUT'
    : currentSessionKey === 'sprint_race'
    ? `MULAI SPRINT RACE (${sprintLaps}L)`
    : currentSessionKey === 'qualifying'
    ? 'MULAI QUALIFYING (Q1–Q3)'
    : sessionMode === 'single'
    ? 'MULAI SINGLE RACE'
    : 'MULAI GRAND PRIX';

  if (isSeasonMode && seasonFinished) {
    return (
      <div className="rm-card-featured rm-tp-weekend-strip">
        <div className="rm-tp-weekend-info">
          <span className="rm-tag rm-tag-warning">
            MUSIM {season} SELESAI • {totalRounds}/{totalRounds} SERI
          </span>
          <div className="rm-tp-weekend-title">Kejuaraan Musim {season} Tuntas</div>
          <div className="rm-tp-weekend-meta">
            Arsipkan klasemen akhir untuk membuka kalender Musim {season + 1}.
          </div>
        </div>
        <div className="rm-tp-weekend-actions">
          <Link to="/standings" className="rm-btn rm-btn-outline">
            <Icon name="trophy" size={14} />
            <span>Lihat Klasemen</span>
          </Link>
          <button type="button" className="rm-btn rm-btn-primary" onClick={startNextSeason}>
            <Icon name="play" size={14} />
            <span>Mulai Musim {season + 1}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rm-card-featured rm-tp-weekend-strip">
      <div className="rm-tp-weekend-info">
        <span className="rm-tag rm-tag-warning">
          {isTestMode
            ? 'TEST SESSION'
            : isSeasonMode
            ? `MUSIM ${season} • SERI ${currentRoundNum}/${totalRounds}`
            : 'SINGLE RACE'}
        </span>
        <div className="rm-tp-weekend-title">
          {selectedCircuit?.flag} {selectedCircuit?.name}
        </div>
        <div className="rm-tp-weekend-meta">
          {raceSetup?.totalLaps || activeLayout.laps || 53} Laps • Cuaca: {raceSetup?.weather || 'Dry'}
        </div>
      </div>

      <div className="rm-tp-weekend-actions">
        <button
          type="button"
          className="rm-btn rm-btn-primary"
          onClick={() => startNextWeekendSession?.()}
          disabled={!isGridValid}
        >
          <Icon name="play" size={14} />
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
      </div>
    </div>
  );
}
