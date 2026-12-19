import React from 'react';
import TeamLogo from '../../../../components/common/TeamLogo.jsx';
import { formatPreciseLapTime, formatTimeGap } from '../../../../utils/formatters.js';
import { getTyreCode, getWearLevel } from './liveRaceHelpers.js';

export default function LiveTimingTower({
  drivers = [],
  timingView = 'time',
  setTimingView,
  managedTeam = null,
}) {
  return (
    <div className="rm-lr-col-timing">
      <div className="rm-table-wrapper rm-live-timing-col">
        <div className="rm-timing-header">
          <div className="rm-timing-title">
            TELEMETRI GRID ({drivers.length})
          </div>
          <div className="rm-timing-view-switch" role="tablist" aria-label="Mode kolom live timing">
            <button
              type="button"
              role="tab"
              aria-selected={timingView === 'time'}
              onClick={() => setTimingView('time')}
              className={`rm-timing-view-btn ${timingView === 'time' ? 'active' : ''}`}
            >
              Time
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={timingView === 'tyre'}
              onClick={() => setTimingView('tyre')}
              className={`rm-timing-view-btn ${timingView === 'tyre' ? 'active' : ''}`}
            >
              Ban
            </button>
          </div>
        </div>

        <div className="rm-table-scroll">
          <table className="rm-table rm-table--compact-timing">
            <thead>
              <tr>
                <th className="rm-timing-col-pos">Pos</th>
                <th className="rm-timing-col-drv">Pembalap</th>
                {timingView === 'time' ? (
                  <>
                    <th className="rm-timing-col-num">Last</th>
                    <th className="rm-timing-col-gap">Gap</th>
                  </>
                ) : (
                  <>
                    <th className="rm-timing-col-tyre">Ban</th>
                    <th className="rm-timing-col-wear">Kondisi</th>
                    <th className="rm-timing-col-pit">Pit</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {drivers.map((d) => {
                const tyre = getTyreCode(d.tyre);
                const wearLevel = getWearLevel(d.tyreWear);
                const posModifier =
                  d.position === 1
                    ? 'rm-pos-badge--p1'
                    : d.position === 2
                    ? 'rm-pos-badge--p2'
                    : d.position === 3
                    ? 'rm-pos-badge--p3'
                    : '';

                const isManagedRow = managedTeam && d.teamId === managedTeam.id;
                const driverTooltip = `${d.name} • ${d.teamName}${d.trait ? ` • ${d.trait}` : ''}`;

                return (
                  <tr
                    key={d.id}
                    className={`${d.dnf ? 'rm-dnf-row' : ''} ${!d.dnf && d.position === 1 ? 'rm-leader-row' : ''} ${!d.dnf && d.position === 10 ? 'rm-points-cutoff-row' : ''}`.trim()}
                    style={
                      isManagedRow
                        ? {
                            boxShadow: `inset 3px 0 0 ${managedTeam.color || 'var(--rm-red)'}`,
                            background: 'rgba(225, 6, 0, 0.06)',
                          }
                        : undefined
                    }
                  >
                    <td className="rm-timing-col-pos">
                      <div className="rm-pos-cell-wrap">
                        <span className={`rm-pos-badge ${!d.dnf ? posModifier : ''}`}>
                          {d.dnf ? 'OUT' : `P${d.position}`}
                        </span>
                        {!d.dnf && (d.positionDelta || 0) !== 0 && (
                          <span
                            className={`rm-pos-delta ${
                              d.positionDelta > 0 ? 'rm-pos-delta--up' : 'rm-pos-delta--down'
                            }`}
                            title={
                              d.positionDelta > 0
                                ? `Naik ${d.positionDelta} posisi di lap ini`
                                : `Turun ${Math.abs(d.positionDelta)} posisi di lap ini`
                            }
                          >
                            {d.positionDelta > 0 ? `▲${d.positionDelta}` : `▼${Math.abs(d.positionDelta)}`}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="rm-timing-col-drv">
                      <div className="rm-driver-cell" title={driverTooltip}>
                        <TeamLogo teamId={d.teamId} teamName={d.teamName} color={d.teamColor} size={18} />
                        <div className="rm-driver-name">{d.name}</div>
                      </div>
                    </td>
                    {timingView === 'time' ? (
                      <>
                        <td className="rm-lap-time-cell rm-timing-col-num">
                          {d.dnf ? '-' : formatPreciseLapTime(d.lastLapTimeSec)}
                        </td>
                        <td className="rm-gap-cell rm-timing-col-gap">
                          {d.dnf ? (
                            <span className="rm-tag rm-tag-danger" title={d.dnfReason || 'Retired'}>
                              DNF
                            </span>
                          ) : d.position === 1 ? (
                            <span className="rm-gap-leader">LEADER</span>
                          ) : (
                            <span>{formatTimeGap(d.gapToLeader)}</span>
                          )}
                          {d.penaltySeconds > 0 && (
                            <span className="rm-pen-mini" title={`Penalti waktu +${d.penaltySeconds}s`}>
                              +{d.penaltySeconds}s
                            </span>
                          )}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="rm-timing-col-tyre">
                          <span
                            className={`rm-tyre-pill rm-tyre-pill--compact rm-tyre-pill--${tyre.modifier}`}
                            title={d.tyre}
                          >
                            <span className="rm-tyre-ring">{tyre.letter}</span>
                          </span>
                        </td>
                        <td className="rm-timing-col-wear">
                          <div className="rm-tyre-wear-wrap">
                            <div className="rm-tyre-wear-bar">
                              <div
                                className={`rm-tyre-wear-fill rm-tyre-wear-fill--${wearLevel}`}
                                style={{ width: `${d.tyreWear}%` }}
                              />
                            </div>
                            <span className={`rm-tyre-wear-pct rm-tyre-wear-pct--${wearLevel}`}>
                              {d.tyreWear}%
                            </span>
                          </div>
                        </td>
                        <td className="rm-timing-col-pit">
                          {d.justPitted ? (
                            <span className="rm-pit-pill rm-pit-pill--live">PIT</span>
                          ) : (d.pitStops || 0) > 0 ? (
                            <span className="rm-pit-pill">{d.pitStops}x</span>
                          ) : (
                            <span className="rm-muted-dash">-</span>
                          )}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
