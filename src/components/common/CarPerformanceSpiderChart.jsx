import React from 'react';

function polarToCartesian(cx, cy, radius, angleRad) {
  return {
    x: cx + radius * Math.cos(angleRad),
    y: cy + radius * Math.sin(angleRad),
  };
}

function buildPolygonPoints(values, cx, cy, maxRadius, maxValue = 100) {
  const count = values.length;
  return values
    .map((val, idx) => {
      const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / count;
      const ratio = Math.max(0, Math.min(1, (Number(val) || 0) / maxValue));
      const pt = polarToCartesian(cx, cy, maxRadius * ratio, angle);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');
}

/**
 * Reusable 5-axis Motorsport Telemetry Spider / Radar Chart for car track ratings.
 */
export default function CarPerformanceSpiderChart({
  metrics = [],
  compareMetrics = null,
  teamColor = '#e10600',
  maxValue = 100,
}) {
  if (!Array.isArray(metrics) || metrics.length === 0) return null;

  const vw = 300;
  const vh = 246;
  const cx = vw / 2;
  const cy = 128;
  const maxRadius = 78;
  const rings = [25, 50, 75, 100];
  const count = metrics.length;

  const baseColor = teamColor || '#e10600';
  const currentPoints = buildPolygonPoints(
    metrics.map((m) => m.value),
    cx,
    cy,
    maxRadius,
    maxValue
  );
  const projectedPoints =
    Array.isArray(compareMetrics) && compareMetrics.length === count
      ? buildPolygonPoints(
          compareMetrics.map((m) => m.value),
          cx,
          cy,
          maxRadius,
          maxValue
        )
      : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center' }}>
      <svg
        viewBox={`0 0 ${vw} ${vh}`}
        role="img"
        aria-label="Spider chart performa teknis mobil"
        style={{ width: '100%', maxWidth: '320px', height: 'auto', display: 'block' }}
      >
        {/* Concentric pentagon grid rings */}
        {rings.map((ringVal) => {
          const pts = buildPolygonPoints(
            Array.from({ length: count }, () => ringVal),
            cx,
            cy,
            maxRadius,
            maxValue
          );
          return (
            <polygon
              key={ringVal}
              points={pts}
              fill="none"
              stroke="var(--clr-border-subtle)"
              strokeWidth={ringVal === 100 ? 1.25 : 0.85}
              strokeDasharray={ringVal < 100 ? '3 3' : undefined}
            />
          );
        })}

        {/* Radial axis spokes & vertex labels */}
        {metrics.map((metric, idx) => {
          const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / count;
          const outer = polarToCartesian(cx, cy, maxRadius, angle);
          const labelPt = polarToCartesian(cx, cy, maxRadius + 22, angle);
          const compareVal = compareMetrics?.[idx]?.value;
          const displayVal = compareVal !== undefined ? compareVal : metric.value;
          const cos = Math.cos(angle);
          const anchor = Math.abs(cos) < 0.2 ? 'middle' : cos > 0 ? 'start' : 'end';

          return (
            <g key={metric.id}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="var(--clr-border-subtle)"
                strokeWidth={0.9}
              />
              <text
                x={labelPt.x}
                y={labelPt.y - 3}
                textAnchor={anchor}
                fill="var(--clr-text-secondary)"
                fontSize="10"
                fontWeight="700"
                fontFamily="var(--font-heading)"
              >
                {metric.label}
              </text>
              <text
                x={labelPt.x}
                y={labelPt.y + 9}
                textAnchor={anchor}
                fill="var(--clr-heading)"
                fontSize="11"
                fontWeight="800"
                fontFamily="var(--font-heading)"
                style={{ fontFeatureSettings: "'tnum' 1" }}
              >
                {displayVal}
              </text>
            </g>
          );
        })}

        {/* Current baseline polygon */}
        <polygon
          points={currentPoints}
          fill={projectedPoints ? 'rgba(148, 163, 184, 0.16)' : `${baseColor}38`}
          stroke={projectedPoints ? 'var(--clr-text-secondary)' : baseColor}
          strokeWidth={projectedPoints ? 1.5 : 2.2}
          strokeDasharray={projectedPoints ? '4 3' : undefined}
          strokeLinejoin="round"
        />

        {/* Projected polygon overlay (when comparing in R&D Workbench) */}
        {projectedPoints && (
          <polygon
            points={projectedPoints}
            fill="rgba(0, 210, 106, 0.20)"
            stroke="var(--clr-status-green)"
            strokeWidth={2.2}
            strokeLinejoin="round"
          />
        )}

        {/* Vertex dots */}
        {(compareMetrics || metrics).map((m, idx) => {
          const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / count;
          const ratio = Math.max(0, Math.min(1, (Number(m.value) || 0) / maxValue));
          const pt = polarToCartesian(cx, cy, maxRadius * ratio, angle);
          return (
            <circle
              key={`${m.id}_dot`}
              cx={pt.x}
              cy={pt.y}
              r={3.2}
              fill={projectedPoints ? 'var(--clr-status-green)' : baseColor}
              stroke="var(--clr-bg-primary)"
              strokeWidth={1.2}
            />
          );
        })}
      </svg>

      {projectedPoints && (
        <div
          style={{
            display: 'flex',
            gap: '14px',
            justifyContent: 'center',
            fontSize: '10px',
            color: 'var(--clr-text-secondary)',
            fontFamily: 'var(--font-heading)',
            fontWeight: 700,
          }}
        >
          <span>--- Saat Ini</span>
          <span className="rm-text-green">▬ Proyeksi R&amp;D</span>
        </div>
      )}
    </div>
  );
}
