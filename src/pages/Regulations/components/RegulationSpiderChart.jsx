import React, { useMemo, useState } from 'react';

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

/**
 * Normalizes regulation telemetry and paddock metrics into 6 balanced 0-100 radar axes.
 */
function buildAxes(telemetry = {}, paddock = {}) {
  const topSpeedScore = clamp(Math.round(((telemetry.topSpeedKmh ?? 335) - 295) / 1.15), 10, 100);
  const corneringScore = clamp(Math.round(((telemetry.corneringG ?? 4.5) - 3.0) * 32), 10, 100);
  const overtakeScore = clamp(Math.round(telemetry.overtakeIndex ?? 60), 10, 100);
  const reliabilityScore = clamp(Math.round(100 - (telemetry.dnfRiskPct ?? 8) * 2.8), 10, 100);
  const privateerScore = clamp(Math.round(paddock.privateerApproval ?? 60), 5, 100);
  const fanScore = clamp(Math.round(paddock.fansApproval ?? 65), 5, 100);

  return [
    {
      key: 'speed',
      label: 'Top Speed',
      score: topSpeedScore,
      raw: `${telemetry.topSpeedKmh ?? 0} km/h`,
    },
    {
      key: 'cornering',
      label: 'Cornering',
      score: corneringScore,
      raw: `${telemetry.corneringG ?? 0} G`,
    },
    {
      key: 'overtake',
      label: 'Overtake',
      score: overtakeScore,
      raw: `${telemetry.overtakeIndex ?? 0}/99`,
    },
    {
      key: 'reliability',
      label: 'Reliabilitas',
      score: reliabilityScore,
      raw: `DNF ${telemetry.dnfRiskPct ?? 0}%`,
    },
    {
      key: 'privateer',
      label: 'Privateer',
      score: privateerScore,
      raw: `${paddock.privateerApproval ?? 0}%`,
    },
    {
      key: 'fans',
      label: 'Daya Tarik',
      score: fanScore,
      raw: `${paddock.fansApproval ?? 0}%`,
    },
  ];
}

function polarToCartesian(cx, cy, radius, angleRad) {
  return {
    x: cx + radius * Math.cos(angleRad),
    y: cy + radius * Math.sin(angleRad),
  };
}

function pointsToString(pts) {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

export default function RegulationSpiderChart({
  telemetry,
  baselineTelemetry,
  paddock,
  baselinePaddock,
  isDirty = false,
}) {
  const [hoveredKey, setHoveredKey] = useState(null);
  const [pinnedKey, setPinnedKey] = useState(null);
  const activeKey = hoveredKey || pinnedKey;

  const currentAxes = useMemo(
    () => buildAxes(telemetry, paddock),
    [telemetry, paddock]
  );
  const baselineAxes = useMemo(
    () => buildAxes(baselineTelemetry, baselinePaddock),
    [baselineTelemetry, baselinePaddock]
  );

  const cx = 170;
  const cy = 114;
  const maxRadius = 70;
  const rings = [0.25, 0.5, 0.75, 1];
  const count = currentAxes.length;

  const getAngle = (idx) => -Math.PI / 2 + (idx * 2 * Math.PI) / count;

  const currentPoints = currentAxes.map((axis, idx) =>
    polarToCartesian(cx, cy, (axis.score / 100) * maxRadius, getAngle(idx))
  );

  const baselinePoints = baselineAxes.map((axis, idx) =>
    polarToCartesian(cx, cy, (axis.score / 100) * maxRadius, getAngle(idx))
  );

  const isVeto = Boolean(paddock?.needsVeto);
  const hasControversy = (telemetry?.controversialFlags?.length ?? 0) > 0;

  const strokeColor = isVeto
    ? '#ef4444'
    : hasControversy
      ? '#f59e0b'
      : isDirty
        ? '#38bdf8'
        : '#22c55e';

  const fillColor = isVeto
    ? 'rgba(239, 68, 68, 0.24)'
    : hasControversy
      ? 'rgba(245, 158, 11, 0.22)'
      : isDirty
        ? 'rgba(56, 189, 248, 0.22)'
        : 'rgba(34, 197, 94, 0.2)';

  const activeAxis = activeKey
    ? currentAxes.find((a) => a.key === activeKey)
    : null;
  const activeBaseAxis = activeKey
    ? baselineAxes.find((a) => a.key === activeKey)
    : null;

  return (
    <div className="rm-spider-wrap">
      <div className="rm-spider-header">
        <span className="rm-spider-title">PROFIL ERA REGULASI</span>
        <div className="rm-spider-legend">
          {isDirty && (
            <span className="rm-spider-legend-item">
              <span className="rm-spider-swatch base" />
              <span>Aktif</span>
            </span>
          )}
          <span className="rm-spider-legend-item">
            <span
              className="rm-spider-swatch current"
              style={{ background: strokeColor }}
            />
            <span>{isDirty ? 'Draft' : 'Aktif'}</span>
          </span>
        </div>
      </div>

      <svg
        viewBox="0 0 340 228"
        className="rm-spider-svg"
        role="img"
        aria-label="Spider chart profil regulasi mobil"
      >
        {/* Concentric hexagon grid rings */}
        {rings.map((ratio) => {
          const ringPts = currentAxes.map((_, idx) =>
            polarToCartesian(cx, cy, maxRadius * ratio, getAngle(idx))
          );
          return (
            <polygon
              key={ratio}
              points={pointsToString(ringPts)}
              fill="none"
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth={ratio === 1 ? '1.2' : '1'}
            />
          );
        })}

        {/* Radial spoke lines */}
        {currentAxes.map((axis, idx) => {
          const outer = polarToCartesian(cx, cy, maxRadius, getAngle(idx));
          const isActive = activeKey === axis.key;
          return (
            <line
              key={axis.key}
              x1={cx}
              y1={cy}
              x2={outer.x}
              y2={outer.y}
              stroke={isActive ? 'rgba(255, 255, 255, 0.35)' : 'rgba(255, 255, 255, 0.09)'}
              strokeWidth={isActive ? '1.4' : '1'}
            />
          );
        })}

        {/* Subtle 50 & 100 ring calibration labels along top spoke */}
        <text
          x={cx + 4}
          y={cy - maxRadius * 0.5 + 3}
          fontSize="8"
          fontWeight="700"
          fill="rgba(148, 163, 184, 0.55)"
        >
          50
        </text>
        <text
          x={cx + 4}
          y={cy - maxRadius + 8}
          fontSize="8"
          fontWeight="700"
          fill="rgba(148, 163, 184, 0.55)"
        >
          100
        </text>

        {/* Baseline polygon (shown when draft differs from active regulations) */}
        {isDirty && (
          <polygon
            points={pointsToString(baselinePoints)}
            fill="rgba(148, 163, 184, 0.08)"
            stroke="rgba(148, 163, 184, 0.65)"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
        )}

        {/* Current / Draft polygon */}
        <polygon
          points={pointsToString(currentPoints)}
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinejoin="round"
          className="rm-spider-polygon"
        />

        {/* Vertex dots */}
        {currentPoints.map((pt, idx) => {
          const axis = currentAxes[idx];
          const isHovered = activeKey === axis.key;
          return (
            <g key={axis.key}>
              {isHovered && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={8}
                  fill={strokeColor}
                  opacity={0.22}
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 4.8 : 3.4}
                fill={strokeColor}
                stroke="#0e0e14"
                strokeWidth="1.4"
                className="rm-spider-dot"
                onMouseEnter={() => setHoveredKey(axis.key)}
                onMouseLeave={() => setHoveredKey(null)}
                onClick={() => setPinnedKey((prev) => (prev === axis.key ? null : axis.key))}
              />
            </g>
          );
        })}

        {/* Axis labels */}
        {currentAxes.map((axis, idx) => {
          const angle = getAngle(idx);
          const labelPos = polarToCartesian(cx, cy, maxRadius + 22, angle);
          const cos = Math.cos(angle);
          const textAnchor =
            Math.abs(cos) < 0.25 ? 'middle' : cos > 0 ? 'start' : 'end';
          const dy = Math.sin(angle) < -0.5 ? -2 : Math.sin(angle) > 0.5 ? 6 : 2;
          const isHovered = activeKey === axis.key;
          const diff = isDirty ? axis.score - baselineAxes[idx].score : 0;

          return (
            <g
              key={axis.key}
              className="rm-spider-label-group"
              onMouseEnter={() => setHoveredKey(axis.key)}
              onMouseLeave={() => setHoveredKey(null)}
              onClick={() => setPinnedKey((prev) => (prev === axis.key ? null : axis.key))}
            >
              <text
                x={labelPos.x}
                y={labelPos.y + dy}
                textAnchor={textAnchor}
                fill={isHovered ? '#ffffff' : '#cbd5e1'}
                fontSize="10.5"
                fontWeight="700"
                fontFamily="var(--font-heading)"
              >
                {axis.label}
              </text>
              <text
                x={labelPos.x}
                y={labelPos.y + dy + 12}
                textAnchor={textAnchor}
                fill={
                  diff > 2
                    ? '#4ade80'
                    : diff < -2
                      ? '#f87171'
                      : '#94a3b8'
                }
                fontSize="9.5"
                fontWeight="700"
              >
                {axis.score}
                {isDirty && Math.abs(diff) >= 1
                  ? ` (${diff > 0 ? `+${diff}` : diff})`
                  : ''}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="rm-spider-foot">
        {activeAxis ? (
          <span>
            <strong>{activeAxis.label}:</strong> {activeAxis.raw} (Skor{' '}
            {activeAxis.score}/100
            {isDirty && activeBaseAxis
              ? `, sebelumnya ${activeBaseAxis.score}/100`
              : ''}
            )
          </span>
        ) : (
          <span>Arahkan kursor ke sumbu untuk detail komparasi metrik.</span>
        )}
      </div>
    </div>
  );
}
