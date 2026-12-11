import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getCircuitVisual } from '../../data/circuitVisuals.js';
import { formatTimeGap } from '../../utils/formatters.js';

function getLineColor(activeFlag) {
  if (activeFlag === 'Red Flag' || activeFlag === 'Safety Car') {
    return 'var(--clr-status-red)';
  }
  if (
    activeFlag === 'Virtual Safety Car' ||
    (typeof activeFlag === 'string' && activeFlag.includes('Yellow'))
  ) {
    return 'var(--clr-status-yellow)';
  }
  return 'var(--rm-red)';
}

function getSectorColor(secNum, activeFlag, debrisPct, debrisSector) {
  if (activeFlag === 'Red Flag' || activeFlag === 'Safety Car') {
    return 'var(--clr-status-red)';
  }
  if (
    activeFlag === 'Virtual Safety Car' ||
    (typeof activeFlag === 'string' && activeFlag.includes(`Sector ${secNum}`)) ||
    (debrisPct >= 20 && debrisSector === secNum)
  ) {
    return 'var(--clr-status-yellow)';
  }
  return 'var(--clr-status-green)';
}

function getDriverShortCode(name) {
  const parts = String(name || 'DRV').trim().split(/\s+/);
  const last = parts[parts.length - 1] || 'DRV';
  return last.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'DRV';
}

function parseViewBoxBounds(viewBox) {
  const parts = String(viewBox || '0 0 260 150')
    .trim()
    .split(/\s+/)
    .map(Number);
  if (parts.length === 4 && parts.every(Number.isFinite)) {
    return { minX: parts[0], minY: parts[1], width: parts[2], height: parts[3] };
  }
  return { minX: 0, minY: 0, width: 260, height: 150 };
}

/**
 * Peta telemetri balap live layar lebar bergaya Pit-Wall Broadcast.
 * Hanya dirender saat sesi balapan aktif untuk sirkuit resmi yang memiliki data SVG.
 */
export default function RaceCircuitVisual({
  circuit,
  activeFlag = 'Green Flag',
  drivers = [],
  lap = 1,
  progressPct = 0,
  lapDuration = 72,
  leader = null,
  debrisPct = 0,
  debrisSector = null,
  variant = 'card',
}) {
  const visual = getCircuitVisual(circuit);
  const trackPathRef = useRef(null);
  const [isCompact, setIsCompact] = useState(false);
  const [geometry, setGeometry] = useState({
    totalLen: 0,
    s2Point: null,
    s3Point: null,
  });

  useEffect(() => {
    const pathEl = trackPathRef.current;
    if (!visual?.pathD || typeof pathEl?.getTotalLength !== 'function') {
      setGeometry({ totalLen: 0, s2Point: null, s3Point: null });
      return;
    }
    const totalLen = pathEl.getTotalLength();
    if (!Number.isFinite(totalLen) || totalLen <= 0) {
      setGeometry({ totalLen: 0, s2Point: null, s3Point: null });
      return;
    }
    const p2 = pathEl.getPointAtLength(totalLen * 0.3333);
    const p3 = pathEl.getPointAtLength(totalLen * 0.6667);
    setGeometry({
      totalLen,
      s2Point: { x: p2.x, y: p2.y },
      s3Point: { x: p3.x, y: p3.y },
    });
  }, [visual?.pathD]);

  const driverDots = useMemo(() => {
    const pathEl = trackPathRef.current;
    if (!geometry.totalLen || typeof pathEl?.getPointAtLength !== 'function') {
      return [];
    }
    const safeDur = Math.max(20, lapDuration || 72);
    return [...drivers]
      .reverse()
      .map((d) => {
        const continuousLap = (lap - 1) + progressPct / 100 - (d.gapToLeader || 0) / safeDur;
        const trackRatio = ((continuousLap % 1) + 1) % 1;
        const pt = pathEl.getPointAtLength(trackRatio * geometry.totalLen);
        return {
          driver: d,
          x: pt.x,
          y: pt.y,
          sectorNum: trackRatio < 0.3334 ? 1 : trackRatio < 0.6667 ? 2 : 3,
        };
      });
  }, [drivers, geometry.totalLen, lap, progressPct, lapDuration]);

  if (!visual) return null;

  const isHero = variant === 'hero';
  const vb = parseViewBoxBounds(visual.viewBox);
  const lineColor = getLineColor(activeFlag);
  const s1Color = getSectorColor(1, activeFlag, debrisPct, debrisSector);
  const s2Color = getSectorColor(2, activeFlag, debrisPct, debrisSector);
  const s3Color = getSectorColor(3, activeFlag, debrisPct, debrisSector);

  return (
    <section
      className={`rm-telemetry-map-card ${isHero ? 'rm-telemetry-map-card--hero' : ''}`.trim()}
      aria-label="Peta Telemetri Balap Live"
    >
      {!isHero && (
        <div className="rm-telemetry-map-header">
          <div className="rm-telemetry-map-title-group">
            <span className="rm-live-dot" />
            <span className="rm-telemetry-map-kicker">LIVE RACE TELEMETRY MAP</span>
            <span className="rm-telemetry-map-circuit">
              {circuit.flag} {circuit.name}
            </span>
            {(circuit.lengthKm || circuit.turns) && (
              <span className="rm-telemetry-map-meta">
                {circuit.lengthKm ? `${circuit.lengthKm} km` : ''}
                {circuit.lengthKm && circuit.turns ? ' • ' : ''}
                {circuit.turns ? `${circuit.turns} Tikungan` : ''}
              </span>
            )}
          </div>

          <div className="rm-telemetry-map-hud-right">
            {leader && (
              <span className="rm-telemetry-map-leader">
                LEADER: <strong>P1 {getDriverShortCode(leader.name)}</strong> ({Math.round(progressPct)}%)
              </span>
            )}
            <button
              type="button"
              className="rm-btn rm-btn-outline rm-telemetry-map-toggle"
              onClick={() => setIsCompact((v) => !v)}
            >
              {isCompact ? 'Perluas' : 'Perkecil'}
            </button>
          </div>
        </div>
      )}

      <div className={`rm-telemetry-map-stage ${isCompact ? 'is-compact' : ''}`}>
        {isHero && (
          <div className="rm-telemetry-hero-overlay">
            <div className="rm-telemetry-hero-pill">
              <span className="rm-live-dot" />
              <span className="rm-telemetry-map-kicker">LIVE TELEMETRY</span>
              <span className="rm-telemetry-hero-circuit">
                {circuit.flag} {circuit.name}
              </span>
              {(circuit.lengthKm || circuit.turns) && (
                <span className="rm-telemetry-map-meta">
                  {circuit.lengthKm ? `${circuit.lengthKm} km` : ''}
                  {circuit.lengthKm && circuit.turns ? ' • ' : ''}
                  {circuit.turns ? `${circuit.turns}T` : ''}
                </span>
              )}
            </div>
            <button
              type="button"
              className="rm-btn rm-btn-outline rm-telemetry-map-toggle rm-telemetry-hero-toggle"
              onClick={() => setIsCompact((v) => !v)}
            >
              {isCompact ? 'Perluas' : 'Perkecil'}
            </button>
          </div>
        )}

        <svg
          viewBox={visual.viewBox}
          preserveAspectRatio="xMidYMid meet"
          fill="none"
          className="rm-telemetry-map-svg"
        >
          <defs>
            <filter id="rm-track-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle ambient racing glow */}
          <path
            d={visual.pathD}
            stroke={lineColor}
            strokeWidth="8.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            opacity="0.18"
            filter="url(#rm-track-glow)"
          />

          {/* Base shadow & track border */}
          <path
            d={visual.pathD}
            stroke="var(--rm-carbon-deep)"
            strokeWidth="7.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path
            d={visual.pathD}
            stroke="rgba(255, 255, 255, 0.16)"
            strokeWidth="4.2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {/* Main flag-reactive racing line */}
          <path
            ref={trackPathRef}
            d={visual.pathD}
            stroke={lineColor}
            strokeWidth="2.3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {/* Subtle telemetry tracer */}
          <path
            d={visual.pathD}
            stroke="#ffffff"
            strokeWidth="1.6"
            strokeDasharray="12 520"
            strokeLinecap="round"
            opacity="0.7"
            className="rm-track-tracer"
          />

          {/* Start / Finish (S1 start) */}
          {visual.startPoint && (
            <g>
              <circle
                cx={visual.startPoint.x}
                cy={visual.startPoint.y}
                r="3.6"
                fill="#ffffff"
                stroke={s1Color}
                strokeWidth="1.8"
              />
              <text
                x={visual.startPoint.x + 5.5}
                y={visual.startPoint.y - 4.5}
                fill="#ffffff"
                fontSize="6.5"
                fontFamily="Rajdhani, sans-serif"
                fontWeight="800"
              >
                S/F
              </text>
            </g>
          )}

          {/* Sector 2 & 3 markers */}
          {geometry.s2Point && (
            <g>
              <circle
                cx={geometry.s2Point.x}
                cy={geometry.s2Point.y}
                r="2.8"
                fill="var(--rm-carbon-deep)"
                stroke={s2Color}
                strokeWidth="1.6"
              />
              <text
                x={geometry.s2Point.x + 4.5}
                y={geometry.s2Point.y + 2}
                fill={s2Color}
                fontSize="6"
                fontFamily="Rajdhani, sans-serif"
                fontWeight="700"
              >
                S2
              </text>
            </g>
          )}
          {geometry.s3Point && (
            <g>
              <circle
                cx={geometry.s3Point.x}
                cy={geometry.s3Point.y}
                r="2.8"
                fill="var(--rm-carbon-deep)"
                stroke={s3Color}
                strokeWidth="1.6"
              />
              <text
                x={geometry.s3Point.x + 4.5}
                y={geometry.s3Point.y + 2}
                fill={s3Color}
                fontSize="6"
                fontFamily="Rajdhani, sans-serif"
                fontWeight="700"
              >
                S3
              </text>
            </g>
          )}

          {/* Live Driver Markers */}
          {driverDots.map(({ driver: d, x, y, sectorNum }) => {
            const isTop4 = d.position <= 4;
            const code = getDriverShortCode(d.name);
            const gapLabel = d.position === 1 ? 'LEADER' : formatTimeGap(d.gapToLeader);
            const teamColor = d.teamColor || '#38BDF8';
            const delta = d.positionDelta || 0;
            const hasDelta = delta !== 0;
            const badgeWidth = hasDelta ? 35 : 29;
            const badgeHeight = 10.6;
            const midX = vb.minX + vb.width * 0.5;
            const rawBadgeX = x < midX ? x + 5 : x - badgeWidth - 5;
            const badgeX = Math.min(
              Math.max(vb.minX + 2, rawBadgeX),
              vb.minX + vb.width - badgeWidth - 2
            );
            const badgeY = Math.min(
              Math.max(vb.minY + 2, y - badgeHeight / 2),
              vb.minY + vb.height - badgeHeight - 2
            );

            return (
              <g key={d.id} className="rm-telemetry-driver-node">
                <title>{`P${d.position} ${d.name} (${d.teamName}) • ${gapLabel} • Sektor ${sectorNum}`}</title>
                {d.justPitted && (
                  <circle
                    cx={x}
                    cy={y}
                    r={isTop4 ? 5.2 : 4.2}
                    fill="none"
                    stroke="var(--clr-status-yellow)"
                    strokeWidth="1.1"
                  />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={isTop4 ? 3.5 : 2.5}
                  fill={teamColor}
                  stroke="#ffffff"
                  strokeWidth={isTop4 ? 0.95 : 0.7}
                />
                {isTop4 && (
                  <g pointerEvents="none">
                    <rect
                      x={badgeX}
                      y={badgeY}
                      width={badgeWidth}
                      height={badgeHeight}
                      rx="2.5"
                      fill="rgba(14, 14, 20, 0.92)"
                      stroke={teamColor}
                      strokeWidth="0.75"
                    />
                    <rect
                      x={badgeX}
                      y={badgeY}
                      width="2.2"
                      height={badgeHeight}
                      rx="1"
                      fill={teamColor}
                    />
                    <text
                      x={badgeX + (hasDelta ? 15.5 : badgeWidth / 2 + 0.8)}
                      y={badgeY + 7.2}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="5.6"
                      fontFamily="Rajdhani, sans-serif"
                      fontWeight="800"
                    >
                      {`P${d.position} ${code}`}
                    </text>
                    {hasDelta && (
                      <text
                        x={badgeX + badgeWidth - 4.5}
                        y={badgeY + 7.1}
                        textAnchor="middle"
                        fill={delta > 0 ? '#00D26A' : '#FF3B30'}
                        fontSize="5.2"
                        fontFamily="Rajdhani, sans-serif"
                        fontWeight="800"
                      >
                        {delta > 0 ? '▲' : '▼'}
                      </text>
                    )}
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="rm-telemetry-map-footer">
        <div className="rm-telemetry-map-legend">
          <span className="rm-telemetry-legend-item">
            <span className="rm-telemetry-legend-dot rm-telemetry-legend-dot--sf" /> S/F Start/Finish
          </span>
          <span className="rm-telemetry-legend-item">
            <span className="rm-telemetry-legend-dot rm-telemetry-legend-dot--sector" /> S1–S3 Sektor
          </span>
          <span className="rm-telemetry-legend-item">
            <span className="rm-telemetry-legend-dot rm-telemetry-legend-dot--top3" /> Top 4 Callout
          </span>
          <span className="rm-telemetry-legend-item">
            <span className="rm-telemetry-legend-dot rm-telemetry-legend-dot--pit" /> Pit Ring
          </span>
        </div>
        <span className="rm-telemetry-map-cars">{drivers.length} MOBIL AKTIF DI LINTASAN</span>
      </div>
    </section>
  );
}
