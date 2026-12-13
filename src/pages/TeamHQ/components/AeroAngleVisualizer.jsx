import React, { useId } from 'react';

function polarPoint(cx, cy, radius, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy - radius * Math.sin(rad),
  };
}

function buildAnnularWedgePath(cx, cy, rInner, rOuter, angleDeg) {
  const safeAngle = Math.max(2, Math.min(35, angleDeg));
  const pOuterStart = polarPoint(cx, cy, rOuter, 0);
  const pOuterEnd = polarPoint(cx, cy, rOuter, safeAngle);
  const pInnerEnd = polarPoint(cx, cy, rInner, safeAngle);
  const pInnerStart = polarPoint(cx, cy, rInner, 0);

  return [
    `M ${pOuterStart.x.toFixed(2)} ${pOuterStart.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 0 0 ${pOuterEnd.x.toFixed(2)} ${pOuterEnd.y.toFixed(2)}`,
    `L ${pInnerEnd.x.toFixed(2)} ${pInnerEnd.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 0 1 ${pInnerStart.x.toFixed(2)} ${pInnerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export default function AeroAngleVisualizer({
  angleDeg = 15,
  allowanceDeg = 17.5,
  committedDeg = null,
  isGreyArea = false,
  variant = 'front',
}) {
  const uid = useId().replace(/:/g, '');
  const cx = 42;
  const cy = 90;
  const chordLen = 134;
  const rInner = 96;
  const rOuter = 148;

  const clampedAngle = Math.max(4, Math.min(25, Number(angleDeg) || 15));
  const clampedAllowance = Math.max(4, Math.min(25, Number(allowanceDeg) || 17.5));
  const wedgePath = buildAnnularWedgePath(cx, cy, rInner, rOuter, clampedAngle);
  const labelPos = polarPoint(cx, cy, (rInner + rOuter) / 2, clampedAngle * 0.5);
  const rayEnd = polarPoint(cx, cy, rOuter + 6, clampedAngle);
  const allowanceEnd = polarPoint(cx, cy, rOuter + 14, clampedAllowance);
  const committedEnd =
    committedDeg !== null && Math.abs(committedDeg - clampedAngle) >= 0.1
      ? polarPoint(cx, cy, rOuter, Math.max(4, Math.min(25, committedDeg)))
      : null;

  const stallIntensity = Math.max(0, Math.min(1, (clampedAngle - 13) / 7));
  const wakeOpacity = 0.25 + stallIntensity * 0.72;
  const variantLabel =
    variant === 'rear'
      ? 'REAR WING AoA'
      : variant === 'airflow'
      ? 'OUTWASH / DEFLECTION'
      : 'FRONT WING AoA';

  return (
    <div
      style={{
        borderRadius: 'var(--rm-radius-sharp)',
        overflow: 'hidden',
        border: `1px solid ${isGreyArea ? 'var(--clr-status-red)' : 'rgba(56, 189, 248, 0.35)'}`,
        background: '#05223e',
      }}
    >
      <svg
        viewBox="0 0 320 116"
        role="img"
        aria-label={`Visualisasi sudut aerodinamika ${clampedAngle.toFixed(1)} derajat`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        <defs>
          <linearGradient id={`cfdBg_${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#041c36" />
            <stop offset="55%" stopColor="#073b68" />
            <stop offset="100%" stopColor="#0a4f86" />
          </linearGradient>
          <linearGradient id={`wedge_${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={isGreyArea ? '#ef4444' : '#f59e0b'} stopOpacity="0.88" />
            <stop offset="100%" stopColor={isGreyArea ? '#f97316' : '#fde047'} stopOpacity="0.72" />
          </linearGradient>
          <linearGradient id={`foil_${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#e2e8f0" />
            <stop offset="55%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>
        </defs>

        {/* CFD Tunnel Bands */}
        <rect x="0" y="0" width="320" height="116" fill={`url(#cfdBg_${uid})`} />
        <path
          d="M 0 22 Q 95 16 190 22 T 320 19 L 320 46 Q 210 50 110 43 T 0 47 Z"
          fill="#0d63a5"
          opacity="0.32"
        />
        <path
          d="M 0 54 Q 105 46 210 55 T 320 50 L 320 84 Q 215 88 115 81 T 0 85 Z"
          fill="#0284c7"
          opacity="0.22"
        />

        {/* Laminar Airflow Streamlines */}
        <path
          d={`M 10 34 Q 100 ${34 - stallIntensity * 6} 195 28 T 310 26`}
          fill="none"
          stroke="#7dd3fc"
          strokeWidth="1.2"
          strokeOpacity="0.65"
        />
        <path
          d={`M 10 58 Q 92 ${56 - stallIntensity * 12} 175 ${46 - stallIntensity * 10} T 310 ${44 - stallIntensity * 6}`}
          fill="none"
          stroke="#bae6fd"
          strokeWidth="1.35"
          strokeOpacity="0.78"
        />
        <path
          d="M 10 100 Q 120 104 220 101 T 310 102"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="1.1"
          strokeOpacity="0.5"
        />

        {/* Turbulent Wake Swirls (increases with angle & Grey Area push) */}
        <g opacity={wakeOpacity} stroke={isGreyArea ? '#fca5a5' : '#e0f2fe'} fill="none" strokeWidth="1.3" strokeLinecap="round">
          <path d={`M ${rayEnd.x - 16} ${rayEnd.y - 4} c 10 -12, 24 -4, 18 7 c -5 8, -17 4, -12 -5 c 4 -6, 15 -4, 22 2`} />
          {clampedAngle >= 14.5 && (
            <path d={`M ${rayEnd.x + 8} ${rayEnd.y - 10} c 12 -14, 30 -3, 21 9 c -7 9, -20 4, -14 -6 c 5 -7, 19 -3, 28 3`} />
          )}
          {isGreyArea && (
            <path d={`M ${rayEnd.x + 34} ${rayEnd.y - 14} c 14 -14, 32 -2, 23 11 c -7 10, -21 4, -15 -6 c 5 -8, 22 -3, 32 4`} />
          )}
        </g>

        {/* Horizontal Reference Baseline */}
        <line
          x1={cx - 10}
          y1={cy}
          x2={cx + rOuter + 14}
          y2={cy}
          stroke="#ef4444"
          strokeWidth="1.3"
          strokeOpacity="0.9"
        />

        {/* FIA Allowance Limit Ray */}
        <line
          x1={cx}
          y1={cy}
          x2={allowanceEnd.x}
          y2={allowanceEnd.y}
          stroke="#facc15"
          strokeWidth="1.3"
          strokeDasharray="4 3"
          strokeOpacity="0.9"
        />
        <text
          x={Math.min(286, allowanceEnd.x + 4)}
          y={Math.max(13, allowanceEnd.y - 2)}
          fill="#fde047"
          fontSize="8.5"
          fontWeight="700"
        >
          FIA {clampedAllowance.toFixed(1)}°
        </text>

        {/* Committed Angle Ghost Ray (when editing draft) */}
        {committedEnd && (
          <line
            x1={cx}
            y1={cy}
            x2={committedEnd.x}
            y2={committedEnd.y}
            stroke="#94a3b8"
            strokeWidth="1.1"
            strokeDasharray="2 2"
          />
        )}

        {/* Angle of Attack Wedge Sector */}
        <path d={wedgePath} fill={`url(#wedge_${uid})`} />

        {/* Active Angle Ray */}
        <line
          x1={cx}
          y1={cy}
          x2={rayEnd.x}
          y2={rayEnd.y}
          stroke={isGreyArea ? '#f87171' : '#ef4444'}
          strokeWidth="1.4"
        />

        {/* Rotating Airfoil Profile */}
        <g transform={`translate(${cx}, ${cy}) rotate(${-clampedAngle})`}>
          <path
            d={`M 0 0 C 26 -14, 86 -15, ${chordLen} -2 C 92 4, 32 4, 0 0 Z`}
            fill={`url(#foil_${uid})`}
            stroke="#94a3b8"
            strokeWidth="0.9"
          />
          <line x1="0" y1="0" x2={chordLen} y2="-1" stroke="#ef4444" strokeWidth="1" strokeOpacity="0.65" />
        </g>

        {/* Degree Label Inside Wedge */}
        <text
          x={labelPos.x}
          y={labelPos.y + 3}
          textAnchor="middle"
          fill="#0f172a"
          fontSize="10.5"
          fontWeight="800"
          style={{ fontFeatureSettings: "'tnum' 1" }}
        >
          {clampedAngle.toFixed(1)}°
        </text>

        {/* Top-Left Telemetry Tag */}
        <text x="10" y="14" fill="#bae6fd" fontSize="8.5" fontWeight="700" letterSpacing="0.06em">
          {variantLabel}
        </text>
        <text
          x="310"
          y="14"
          textAnchor="end"
          fill={isGreyArea ? '#fca5a5' : '#86efac'}
          fontSize="8.5"
          fontWeight="700"
        >
          {isGreyArea ? 'STALL / OVER-ALLOWANCE' : 'ALIRAN STABIL'}
        </text>
      </svg>
    </div>
  );
}
