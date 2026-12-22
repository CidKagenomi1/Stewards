import React from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../../components/common/Icon.jsx';
import { getWeekendSessions, getSprintLapCount } from '../../../engine/weekendEngine.js';

/**
 * Unified Command Hero pada Overview Team Principal:
 * Menggabungkan info pekan balap, CTA utama, serta dock telemetri tim dalam satu kartu.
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
  telemetryItems = [],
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
  const totalLaps = raceSetup?.totalLaps || activeLayout.laps || 53;
  const sprintLaps = getSprintLapCount(totalLaps);

  const sessions =
    Array.isArray(weekendState?.sessions) && weekendState.sessions.length > 0
      ? weekendState.sessions
      : getWeekendSessions(isSprintWeekend);
  const currentStepIndex = Math.min(weekendState?.currentStepIndex ?? 0, sessions.length - 1);
  const currentSessionKey = isTestMode ? 'race' : sessions[currentStepIndex] || 'race';

  const primaryCtaLabel = isTestMode
    ? 'Mulai Test Session'
    : currentSessionKey === 'sprint_qualifying'
    ? 'Mulai Sprint Shootout'
    : currentSessionKey === 'sprint_race'
    ? `Mulai Sprint Race (${sprintLaps}L)`
    : currentSessionKey === 'qualifying'
    ? 'Mulai Qualifying'
    : sessionMode === 'single'
    ? 'Mulai Single Race'
    : 'Mulai Grand Prix';

  const renderTelemetryDock = () => {
    if (!telemetryItems || telemetryItems.length === 0) return null;
    return (
      <div className="rm-tp-weekend-metrics" aria-label="Ringkasan performa tim">
        {telemetryItems.map((item) => (
          <div key={item.label} className="rm-tp-weekend-metric">
            <span className="rm-tp-weekend-metric-label">{item.label}</span>
            <span
              className={`rm-tp-weekend-metric-val ${item.valueClass || ''}`}
              style={item.valueStyle}
            >
              {item.value}
            </span>
          </div>
        ))}
      </div>
    );
  };

  if (isSeasonMode && seasonFinished) {
    return (
      <section className="rm-tp-weekend-strip" aria-label="Status akhir musim">
        <div className="rm-tp-weekend-top">
          <div className="rm-tp-weekend-info">
            <div className="rm-tp-weekend-kicker">
              Musim {season} selesai
            </div>
            <h1 className="rm-tp-weekend-title">
              Kejuaraan {totalRounds} seri tuntas
            </h1>
            <div className="rm-tp-weekend-chips">
              <span className="rm-tp-weekend-chip">Semua seri selesai</span>
              <span className="rm-tp-weekend-chip">Siap arsip &amp; lanjut Musim {season + 1}</span>
            </div>
          </div>

          <div className="rm-tp-weekend-actions">
            <Link to="/tp/standings-specs" className="rm-btn rm-btn-outline">
              <Icon name="trophy" size={14} />
              <span>Lihat Klasemen</span>
            </Link>
            <button type="button" className="rm-btn rm-btn-primary" onClick={startNextSeason}>
              <Icon name="play" size={14} />
              <span>Mulai Musim {season + 1}</span>
            </button>
          </div>
        </div>
        {renderTelemetryDock()}
      </section>
    );
  }

  return (
    <section className="rm-tp-weekend-strip" aria-label="Pekan balap aktif">
      <div className="rm-tp-weekend-top">
        <div className="rm-tp-weekend-info">
          <div className="rm-tp-weekend-kicker">
            {isTestMode
              ? 'Test Session'
              : isSeasonMode
              ? `Musim ${season} · Seri ${currentRoundNum} dari ${totalRounds}`
              : 'Single Race'}
          </div>
          <h1 className="rm-tp-weekend-title">
            {selectedCircuit?.name || 'Sirkuit Belum Dipilih'}
          </h1>
          <div className="rm-tp-weekend-chips">
            <span className="rm-tp-weekend-chip">
              <Icon name="lap" size={12} />
              <span>{totalLaps} Lap</span>
            </span>
            <span className="rm-tp-weekend-chip">
              <Icon name="globe" size={12} />
              <span>Cuaca {raceSetup?.weather || 'Dry'}</span>
            </span>
            {isSprintWeekend && (
              <span className="rm-tp-weekend-chip rm-tp-weekend-chip--accent">
                <Icon name="zap" size={12} />
                <span>Format Sprint</span>
              </span>
            )}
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
            <div className="rm-tp-weekend-secondary">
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
            </div>
          )}
        </div>
      </div>

      {renderTelemetryDock()}
    </section>
  );
}
