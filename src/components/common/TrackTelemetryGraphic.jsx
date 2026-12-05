import React from 'react';

function getSectorColor(sectorNum, activeFlag) {
  if (activeFlag === 'Red Flag' || activeFlag === 'Safety Car') {
    return 'var(--clr-status-red)';
  }
  if (activeFlag === 'Virtual Safety Car') {
    return 'var(--clr-status-yellow)';
  }
  if (typeof activeFlag === 'string' && activeFlag.includes(`Sector ${sectorNum}`)) {
    return 'var(--clr-status-yellow)';
  }
  return 'var(--rm-red)';
}

/**
 * Stylized Motorsport Circuit Telemetry Loop Graphic.
 * Displays 3 telemetry sectors, apex nodes, start/finish line,
 * and an animated telemetry tracer pulse.
 */
export default function TrackTelemetryGraphic({
  activeFlag = 'Green Flag',
  compact = false,
}) {
  const s1Color = getSectorColor(1, activeFlag);
  const s2Color = getSectorColor(2, activeFlag);
  const s3Color = getSectorColor(3, activeFlag);

  return (
    <div
      className={`rm-track-graphic ${compact ? 'rm-track-graphic--compact' : ''}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 260 118" fill="none" className="rm-track-graphic-svg">
        {/* Carbon Base Track Shadow */}
        <path
          d="M 42 86 L 154 86 C 176 86 186 72 194 56 L 204 38 C 212 22 232 22 236 38 C 240 54 226 94 198 94 L 54 94 C 24 94 18 68 28 48 C 36 32 54 24 84 24 L 146 24 C 166 24 176 38 164 52 C 154 62 126 60 104 60 L 62 60 C 46 60 36 72 42 86 Z"
          stroke="var(--rm-carbon-deep)"
          strokeWidth="12"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Hairline Outer Guide */}
        <path
          d="M 42 86 L 154 86 C 176 86 186 72 194 56 L 204 38 C 212 22 232 22 236 38 C 240 54 226 94 198 94 L 54 94 C 24 94 18 68 28 48 C 36 32 54 24 84 24 L 146 24 C 166 24 176 38 164 52 C 154 62 126 60 104 60 L 62 60 C 46 60 36 72 42 86 Z"
          stroke="var(--rm-border-hairline)"
          strokeWidth="6"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Sector 1 Arc */}
        <path
          d="M 42 86 L 154 86 C 176 86 186 72 194 56"
          stroke={s1Color}
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {/* Sector 2 Arc */}
        <path
          d="M 194 56 L 204 38 C 212 22 232 22 236 38 C 240 54 226 94 198 94 L 96 94"
          stroke={s2Color}
          strokeWidth="3.2"
          strokeLinecap="round"
          opacity="0.85"
        />

        {/* Sector 3 Arc */}
        <path
          d="M 96 94 L 54 94 C 24 94 18 68 28 48 C 36 32 54 24 84 24 L 146 24 C 166 24 176 38 164 52 C 154 62 126 60 104 60 L 62 60 C 46 60 36 72 42 86"
          stroke={s3Color}
          strokeWidth="3.2"
          strokeLinecap="round"
          opacity="0.72"
        />

        {/* Animated Telemetry Flow Tracer */}
        <path
          d="M 42 86 L 154 86 C 176 86 186 72 194 56 L 204 38 C 212 22 232 22 236 38 C 240 54 226 94 198 94 L 54 94 C 24 94 18 68 28 48 C 36 32 54 24 84 24 L 146 24 C 166 24 176 38 164 52 C 154 62 126 60 104 60 L 62 60 C 46 60 36 72 42 86 Z"
          stroke="#ffffff"
          strokeWidth="2.4"
          strokeDasharray="18 402"
          strokeLinecap="round"
          className="rm-track-tracer"
        />

        {/* Start / Finish Checkered Line */}
        <line x1="88" y1="79" x2="88" y2="93" stroke="#ffffff" strokeWidth="2.5" />
        <rect x="85" y="75" width="6" height="3" fill="var(--rm-red)" />

        {/* Sector Markers */}
        <circle cx="194" cy="56" r="3.5" fill="var(--rm-carbon-deep)" stroke={s1Color} strokeWidth="2" />
        <circle cx="96" cy="94" r="3.5" fill="var(--rm-carbon-deep)" stroke={s2Color} strokeWidth="2" />
        <circle cx="146" cy="24" r="3.5" fill="var(--rm-carbon-deep)" stroke={s3Color} strokeWidth="2" />

        <text x="148" y="76" fill="var(--clr-text-muted)" fontSize="8" fontFamily="Rajdhani, sans-serif" fontWeight="700">
          S1
        </text>
        <text x="214" y="58" fill="var(--clr-text-muted)" fontSize="8" fontFamily="Rajdhani, sans-serif" fontWeight="700">
          S2
        </text>
        <text x="86" y="16" fill="var(--clr-text-muted)" fontSize="8" fontFamily="Rajdhani, sans-serif" fontWeight="700">
          S3
        </text>
      </svg>
      <div className="rm-track-graphic-caption">
        <span className="rm-live-dot" />
        <span>TELEMETRY LOOP • 3 SECTORS</span>
      </div>
    </div>
  );
}
