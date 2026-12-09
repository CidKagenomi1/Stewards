import React, { useEffect, useId, useState } from 'react';
import Icon from './Icon.jsx';
import TeamLogo from './TeamLogo.jsx';
import { formatPreciseLapTime, formatTimeGap } from '../../utils/formatters.js';

/**
 * Reusable modal displaying full archived race classification, grid deltas, gaps,
 * podium, fastest lap, sprint results, drama highlights, and scrutineering findings.
 */
export default function RaceResultModal({
  isOpen,
  roundEntry,
  seasonNumber,
  highlightTeamId = null,
  onClose,
  onBack = null,
  backLabel = null,
}) {
  const titleId = useId();
  const [sessionView, setSessionView] = useState('gp');

  useEffect(() => {
    setSessionView('gp');
  }, [roundEntry]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !roundEntry) return null;

  const summary = roundEntry.raceSummary || null;
  const gpClassification = Array.isArray(summary?.classification) ? summary.classification : [];
  const sprintClassification = Array.isArray(summary?.sprintClassification)
    ? summary.sprintClassification
    : [];
  const hasSprint = sprintClassification.length > 0;
  const isSprintView = hasSprint && sessionView === 'sprint';
  const activeClassification = isSprintView ? sprintClassification : gpClassification;
  const showGridColumn = !isSprintView && activeClassification.some((r) => r.gridPosition != null);

  const podium = activeClassification.filter((r) => !r.dnf).slice(0, 3);
  const fastestLap = !isSprintView ? summary?.fastestLap : null;
  const weekendRecap = !isSprintView ? summary?.weekendRecap : null;
  const effectiveSeason = summary?.season ?? seasonNumber ?? 1;
  const lapsDisplay = summary
    ? `${summary.completedInLaps ?? roundEntry.completedInLaps ?? roundEntry.defaultLaps}/${summary.totalLaps ?? roundEntry.defaultLaps ?? 53} Laps`
    : `${roundEntry.completedInLaps ?? roundEntry.defaultLaps ?? 53} Laps`;

  return (
    <div className="rm-modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="rm-modal-dialog rm-modal-dialog--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rm-modal-header">
          <div className="rm-modal-header-main">
            <div className="rm-modal-meta-row">
              {onBack && (
                <button
                  type="button"
                  className="rm-btn rm-btn-ghost rm-btn-xs"
                  onClick={onBack}
                >
                  ← {backLabel || 'Kembali'}
                </button>
              )}
              <span className="rm-tag rm-tag-warning">
                MUSIM {effectiveSeason} • SERI {roundEntry.round}
              </span>
              {summary?.trackCondition && (
                <span
                  className={`rm-tag ${
                    summary.trackCondition === 'Wet'
                      ? 'rm-tag-info'
                      : summary.trackCondition === 'Damp'
                      ? 'rm-tag-purple'
                      : 'rm-tag-success'
                  }`}
                >
                  {summary.trackCondition}
                </span>
              )}
              <span className="rm-tag rm-tag-info">{lapsDisplay}</span>
              {summary?.redFlagRule && (
                <span
                  className={`rm-tag ${
                    summary.redFlagRule.pointsMultiplier === 0
                      ? 'rm-tag-danger'
                      : 'rm-tag-warning'
                  }`}
                >
                  {summary.redFlagRule.label}
                </span>
              )}
            </div>

            <h2 id={titleId} className="rm-modal-title">
              <span>{roundEntry.flag}</span>{' '}
              <span>{roundEntry.circuitName}</span>
            </h2>
            <div className="rm-modal-subtitle">
              {roundEntry.location}, {roundEntry.country}
              {roundEntry.lengthKm ? ` • ${roundEntry.lengthKm} km` : ''}
              {summary?.raceExcitement != null
                ? ` • Antusiasme ${summary.raceExcitement}%`
                : ''}
            </div>
          </div>

          <button
            type="button"
            className="rm-modal-close-btn"
            onClick={onClose}
            aria-label="Tutup modal hasil balapan"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="rm-modal-body">
          {gpClassification.length === 0 ? (
            <div className="rm-archive-legacy-box">
              <div className="rm-calendar-winner-line" style={{ marginBottom: '6px' }}>
                <span
                  className="rm-calendar-team-dot"
                  style={{ background: roundEntry.winnerTeamColor || 'var(--rm-red)' }}
                />
                <strong>P1: {roundEntry.winnerName || '-'}</strong>
                <span>({roundEntry.winnerTeam || '-'})</span>
              </div>
              {roundEntry.fastestLapDriverName && (
                <div className="rm-calendar-fl-line" style={{ marginBottom: '10px' }}>
                  Fastest Lap:{' '}
                  <span className="rm-text-purple">{roundEntry.fastestLapDriverName}</span>
                </div>
              )}
              <div className="rm-report-box">
                Detail klasifikasi lengkap seluruh pembalap untuk seri ini belum terekam karena
                diselesaikan sebelum pembaruan arsip hasil balapan. Seri berikutnya yang
                diselesaikan akan menyimpan klasifikasi grid lengkap secara otomatis.
              </div>
            </div>
          ) : (
            <>
              {hasSprint && (
                <div className="rm-tabs-bar" style={{ marginBottom: '12px' }}>
                  <button
                    type="button"
                    className={`rm-tab-btn ${!isSprintView ? 'active' : ''}`}
                    onClick={() => setSessionView('gp')}
                  >
                    <Icon name="flag" size={14} />
                    <span>Grand Prix Utama</span>
                  </button>
                  <button
                    type="button"
                    className={`rm-tab-btn ${isSprintView ? 'active' : ''}`}
                    onClick={() => setSessionView('sprint')}
                  >
                    <Icon name="zap" size={14} />
                    <span>Sprint Race</span>
                  </button>
                </div>
              )}

              {podium.length > 0 && (
                <div className="rm-archive-podium-strip">
                  {podium.map((drv, idx) => (
                    <div
                      key={drv.driverId}
                      className={`rm-archive-podium-chip ${
                        highlightTeamId && drv.teamId === highlightTeamId
                          ? 'is-highlighted'
                          : ''
                      }`}
                    >
                      <span
                        className={`rm-standings-pos rm-standings-pos--p${idx + 1}`}
                      >
                        P{idx + 1}
                      </span>
                      <TeamLogo
                        teamId={drv.teamId}
                        teamName={drv.teamName}
                        color={drv.teamColor}
                        size={22}
                      />
                      <div className="rm-archive-podium-info">
                        <div className="rm-archive-podium-name">{drv.name}</div>
                        <div className="rm-archive-podium-team">{drv.teamName}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {(fastestLap || weekendRecap?.poleSitter || weekendRecap?.sprintWinner) && (
                <div className="rm-archive-recap-bar">
                  {fastestLap && (
                    <div className="rm-archive-recap-pill">
                      <Icon name="zap" size={13} className="rm-text-purple" />
                      <span>Fastest Lap:</span>
                      <strong>{fastestLap.driverName}</strong>
                      <span className="rm-text-muted">
                        ({fastestLap.teamName}
                        {fastestLap.bestLapTimeSec
                          ? ` • ${formatPreciseLapTime(fastestLap.bestLapTimeSec)}`
                          : ''}
                        )
                      </span>
                    </div>
                  )}
                  {weekendRecap?.poleSitter && (
                    <div className="rm-archive-recap-pill">
                      <span className="rm-tag rm-tag-purple">POLE</span>
                      <strong>{weekendRecap.poleSitter.name}</strong>
                      <span className="rm-text-muted">
                        ({formatPreciseLapTime(weekendRecap.poleSitter.lapTimeSec)})
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="rm-table-scroll">
                <table className="rm-standings-table rm-standings-table--compact">
                  <thead>
                    <tr>
                      <th>POS</th>
                      {showGridColumn && <th className="rm-col-num rm-col-hide-xs">GRID</th>}
                      <th>PEMBALAP</th>
                      <th className="rm-col-hide-mobile">TIM</th>
                      <th>GAP / STATUS</th>
                      <th className="rm-col-num rm-col-hide-xs">BEST LAP</th>
                      <th className="rm-col-num">POIN</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeClassification.map((entry) => {
                      const isHighlighted =
                        Boolean(highlightTeamId) && entry.teamId === highlightTeamId;
                      const delta =
                        !entry.dnf &&
                        entry.gridPosition != null &&
                        entry.position != null
                          ? entry.gridPosition - entry.position
                          : null;

                      return (
                        <tr
                          key={entry.driverId}
                          className={isHighlighted ? 'rm-row-highlight-team' : ''}
                        >
                          <td>
                            <span
                              className={`rm-standings-pos ${
                                !entry.dnf && entry.position <= 3
                                  ? `rm-standings-pos--p${entry.position}`
                                  : ''
                              }`}
                            >
                              {entry.dnf ? 'DNF' : `P${entry.position}`}
                            </span>
                          </td>
                          {showGridColumn && (
                            <td className="rm-col-num rm-col-hide-xs">
                              <div className="rm-grid-cell">
                                <span className="rm-grid-start">
                                  {entry.gridPosition != null ? `P${entry.gridPosition}` : '—'}
                                </span>
                                {delta !== null && (
                                  <span
                                    className={`rm-grid-delta ${
                                      delta > 0
                                        ? 'rm-grid-delta--up'
                                        : delta < 0
                                        ? 'rm-grid-delta--down'
                                        : 'rm-grid-delta--flat'
                                    }`}
                                  >
                                    {delta > 0 ? `+${delta}` : delta < 0 ? `${delta}` : '='}
                                  </span>
                                )}
                              </div>
                            </td>
                          )}
                          <td>
                            <div className="rm-standings-name-cell">
                              <TeamLogo
                                teamId={entry.teamId}
                                teamName={entry.teamName}
                                color={entry.teamColor}
                                size={20}
                              />
                              <div>
                                <div className="rm-standings-primary">
                                  {entry.name}
                                  {entry.isFastestLap && (
                                    <span className="rm-fl-pill" style={{ marginLeft: '6px' }}>
                                      FL{entry.fastestLapBonus > 0 ? ' +1' : ''}
                                    </span>
                                  )}
                                </div>
                                <div className="rm-standings-secondary rm-standings-mobile-team">
                                  {entry.teamName}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="rm-standings-team rm-col-hide-mobile">
                            {entry.teamName}
                          </td>
                          <td className="rm-archive-status-cell">
                            {entry.dnf ? (
                              <span className="rm-text-red">
                                DNF{entry.dnfReason ? ` (${entry.dnfReason})` : ''}
                              </span>
                            ) : entry.position === 1 ? (
                              <span className="rm-text-green" style={{ fontWeight: 700 }}>
                                Winner
                                {entry.penaltySeconds > 0
                                  ? ` (+${entry.penaltySeconds}s Pen)`
                                  : ''}
                              </span>
                            ) : (
                              <span>
                                {entry.gapToLeader != null
                                  ? formatTimeGap(entry.gapToLeader)
                                  : 'Finis'}
                                {entry.penaltySeconds > 0 && (
                                  <span className="rm-text-yellow">
                                    {' '}
                                    (+{entry.penaltySeconds}s Pen)
                                  </span>
                                )}
                              </span>
                            )}
                          </td>
                          <td className="rm-col-num rm-lap-time-cell rm-col-hide-xs">
                            {entry.dnf ? '—' : formatPreciseLapTime(entry.bestLapTimeSec)}
                          </td>
                          <td className="rm-col-num rm-standings-pts">
                            {entry.dnf
                              ? '0'
                              : entry.totalPoints > 0
                              ? `+${entry.totalPoints}`
                              : '0'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {!isSprintView && summary?.dramaHighlights?.length > 0 && (
                <div className="rm-drama-summary-box" style={{ marginTop: '14px', marginBottom: 0 }}>
                  <div className="rm-drama-summary-head">
                    <span>SOROTAN DRAMA &amp; INSIDEN BALAPAN</span>
                    <span className="rm-tag rm-tag-purple">
                      {summary.dramaHighlights.length} Momen
                    </span>
                  </div>
                  <div className="rm-drama-summary-list">
                    {summary.dramaHighlights.map((item) => (
                      <div key={item.id} className="rm-drama-summary-item">
                        <span
                          className={`rm-tag ${
                            item.category === 'CRASH' || item.category === 'DSQ'
                              ? 'rm-tag-danger'
                              : 'rm-tag-purple'
                          }`}
                        >
                          Lap {item.lap} • {item.category}
                        </span>
                        <span>
                          <strong>{item.title}</strong> — {item.detail}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!isSprintView && summary?.scrutineeringFindings?.length > 0 && (
                <div className="rm-archive-scrut-box">
                  <div className="rm-archive-scrut-head">
                    <Icon name="scrutineering" size={14} className="rm-text-red" />
                    <span>TEMUAN SCRUTINEERING PASCA-BALAP</span>
                  </div>
                  <div className="rm-archive-scrut-list">
                    {summary.scrutineeringFindings.map((finding) => (
                      <div key={finding.id} className="rm-archive-scrut-item">
                        <span
                          className={`rm-tag ${
                            finding.severity === 'Critical' ? 'rm-tag-danger' : 'rm-tag-warning'
                          }`}
                        >
                          {finding.severity}
                        </span>
                        <strong>{finding.teamName}:</strong>
                        <span>{finding.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
