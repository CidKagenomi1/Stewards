import React from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../../components/common/Icon.jsx';
import { getWeekendSessions, getSprintLapCount } from '../../../engine/weekendEngine.js';

/**
 * Broadcast Pit-Wall Stage pada Overview Team Principal:
 * Panggung utama pekan balap dengan siluet mobil, tipografi display tegas,
 * dock telemetri 4 kolom, dan strip Fokus Minggu Ini (Next Action).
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
  carRating = null,
  teamName = '',
  nextActions = null,
}) {
  const totalRounds = calendar?.length || 10;
  const currentRoundNum = Math.min((currentRoundIndex ?? 0) + 1, totalRounds);
  const roundPad = String(currentRoundNum).padStart(2, '0');
  const totalPad = String(totalRounds).padStart(2, '0');
  const sessionMode = raceSetup?.sessionMode || 'season';
  const isSeasonMode = sessionMode === 'season';
  const isTestMode = sessionMode === 'test';
  const isSprintWeekend = Boolean(raceSetup?.sprintRace) && !isTestMode;

  const activeLayout =
    selectedCircuit?.layouts?.find((l) => l.name === raceSetup?.layoutName) ||
    selectedCircuit?.layouts?.[0] || { laps: 53 };
  const totalLaps = raceSetup?.totalLaps || activeLayout.laps || 53;
  const layoutKm = activeLayout?.lengthKm || selectedCircuit?.lengthKm || null;
  const circuitFlag = selectedCircuit?.flag || '';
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

  const renderCarVisual = () => (
    <div className="rm-tp-weekend-stage-visual" aria-hidden="true">
      <div className="rm-tp-weekend-spotlight" />
      {carRating !== null && carRating !== undefined && (
        <div className="rm-tp-weekend-watermark">
          <span className="rm-tp-weekend-watermark-num">{carRating}</span>
          <span className="rm-tp-weekend-watermark-unit">OVR</span>
        </div>
      )}
      <img
        src="/assets/f1-pre2021-side-left-transparent.webp"
        alt=""
        className="rm-tp-weekend-car"
        loading="eager"
        decoding="async"
      />
      <div className="rm-tp-weekend-floor-wrap">
        <div className="rm-tp-weekend-floor" />
        {teamName && <span className="rm-tp-weekend-team-anchor">{teamName}</span>}
      </div>
    </div>
  );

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

  const renderNextActions = () => {
    if (!Array.isArray(nextActions)) return null;
    return (
      <div className="rm-tp-next-actions" aria-label="Fokus minggu ini">
        <div className="rm-tp-next-actions-head">
          <span className="rm-tp-next-actions-label">Fokus Minggu Ini</span>
          {nextActions.length > 0 && (
            <span className="rm-tp-next-actions-count">{nextActions.length}</span>
          )}
        </div>
        {nextActions.length === 0 ? (
          <span className="rm-tp-next-actions-ready">
            <Icon name="check" size={13} />
            <span>Siap Balap</span>
          </span>
        ) : (
          <div className="rm-tp-next-actions-list">
            {nextActions.map((action) => (
              <button
                key={action.id}
                type="button"
                className={`rm-tp-next-action-btn rm-tp-next-action-btn--${action.tone || 'info'}`}
                onClick={action.onClick}
              >
                <span className="rm-tp-next-action-pip" aria-hidden="true" />
                <span className="rm-tp-next-action-text">{action.label}</span>
                {action.meta && <span className="rm-tp-next-action-meta">{action.meta}</span>}
                <Icon name="arrow-right" size={12} className="rm-tp-next-action-arrow" />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  if (isSeasonMode && seasonFinished) {
    return (
      <section className="rm-tp-weekend-strip rm-stage-panel rm-stage-surface" aria-label="Status akhir musim">
        <div className="rm-tp-weekend-stage">
          <div className="rm-tp-weekend-stage-left">
            <div className="rm-tp-weekend-kicker">
              <span className="rm-tp-weekend-kicker-pip" aria-hidden="true" />
              <span>{`SEASON ${season} COMPLETE`}</span>
            </div>
            <h1 className="rm-tp-weekend-title">
              Kejuaraan {totalRounds} Seri Tuntas
            </h1>
            <div className="rm-tp-weekend-specs">
              <span className="rm-tp-weekend-spec-cell">Semua seri selesai</span>
              <span className="rm-tp-weekend-spec-cell">Siap arsip &amp; lanjut Musim {season + 1}</span>
            </div>
            <div className="rm-tp-weekend-actions">
              <button type="button" className="rm-btn rm-btn-primary rm-tp-weekend-cta rm-stage-cta" onClick={startNextSeason}>
                <Icon name="play" size={14} />
                <span>Mulai Musim {season + 1}</span>
              </button>
              <Link to="/tp/standings-specs" className="rm-btn rm-btn-outline rm-tp-weekend-sub-btn">
                <Icon name="trophy" size={14} />
                <span>Lihat Klasemen</span>
              </Link>
            </div>
          </div>

          {renderCarVisual()}
        </div>
        {renderTelemetryDock()}
        {renderNextActions()}
      </section>
    );
  }

  return (
    <section className="rm-tp-weekend-strip rm-stage-panel rm-stage-surface" aria-label="Pekan balap aktif">
      <div className="rm-tp-weekend-stage">
        <div className="rm-tp-weekend-stage-left">
          <div className="rm-tp-weekend-kicker">
            <span className="rm-tp-weekend-kicker-pip" aria-hidden="true" />
            <span>
              {isTestMode
                ? 'TEST SESSION'
                : isSeasonMode
                ? `SEASON ${season} / ROUND ${roundPad} OF ${totalPad}`
                : 'SINGLE RACE'}
            </span>
            {circuitFlag && (
              <span className="rm-tp-weekend-flag" aria-hidden="true">{circuitFlag}</span>
            )}
          </div>
          <h1 className="rm-tp-weekend-title">
            {selectedCircuit?.name || 'Sirkuit Belum Dipilih'}
          </h1>
          <div className="rm-tp-weekend-specs">
            <span className="rm-tp-weekend-spec-cell">{totalLaps} Laps</span>
            {layoutKm && (
              <span className="rm-tp-weekend-spec-cell">{layoutKm} km</span>
            )}
            <span className="rm-tp-weekend-spec-cell">Cuaca {raceSetup?.weather || 'Dry'}</span>
            {isSprintWeekend && (
              <span className="rm-tp-weekend-spec-cell is-accent">Sprint Weekend</span>
            )}
          </div>

          <div className="rm-tp-weekend-actions">
            <button
              type="button"
              className="rm-btn rm-btn-primary rm-tp-weekend-cta rm-stage-cta"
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
                  className="rm-btn rm-btn-outline rm-tp-weekend-sub-btn"
                  onClick={skipCurrentSession}
                  disabled={!isGridValid}
                  title="Simulasikan cepat sesi aktif tanpa masuk layar live"
                >
                  <Icon name="fast-forward" size={14} />
                  <span>Skip Session</span>
                </button>
                <button
                  type="button"
                  className="rm-btn rm-btn-ghost rm-tp-weekend-sub-btn"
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

        {renderCarVisual()}
      </div>

      {renderTelemetryDock()}
      {renderNextActions()}
    </section>
  );
}
