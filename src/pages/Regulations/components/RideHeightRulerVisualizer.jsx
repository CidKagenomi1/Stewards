import React from 'react';

const STEPS = [15, 25, 35, 45, 55];

export default function RideHeightRulerVisualizer({ value = 35, onChange }) {
  const mm = Math.max(15, Math.min(55, Number(value) || 35));
  const isExtremeLow = mm <= 20;
  const isHighSafe = mm >= 45;

  const toneColor = isExtremeLow
    ? '#ef4444'
    : isHighSafe
      ? '#22c55e'
      : '#f59e0b';

  const statusLabel = isExtremeLow
    ? 'Low-Rake Ekstrem (Porpoising)'
    : isHighSafe
      ? 'High-Clearance (Aman)'
      : 'Standar Kompetisi';

  // Map 15..55 mm to SVG ground clearance gap in px (8px..44px)
  const gapPx = 8 + ((mm - 15) / 40) * 36;
  const asphaltY = 104;
  const floorY = asphaltY - gapPx;

  return (
    <div className="rm-ruler-card">
      <div className="rm-ruler-head">
        <span className="rm-carousel-label">
          Batas Ride Height Minimum (Ground Clearance)
        </span>
        <span
          className="rm-tacho-readout-pill"
          style={{ color: toneColor, borderColor: `${toneColor}55` }}
        >
          {mm} mm — {statusLabel}
        </span>
      </div>

      <div className="rm-ruler-body">
        {/* Left: Slider + Step Chips + Effect Summary */}
        <div className="rm-ruler-controls">
          <div className="rm-ruler-desc">
            {isExtremeLow
              ? 'Lantai nyaris menyentuh aspal: downforce & cornering maksimal, rawan porpoising & gesekan plank.'
              : isHighSafe
                ? 'Jarak kolong tinggi: stabil melibas kerb & bebas porpoising, downforce lantai berkurang.'
                : 'Keseimbangan antara hisapan lantai Venturi dan stabilitas suspensi di kerb.'}
          </div>

          <input
            type="range"
            min={15}
            max={55}
            step={5}
            value={mm}
            onChange={(e) => onChange(Number(e.target.value))}
            className="rm-range"
            aria-label="Batas Ride Height Minimum dalam milimeter"
          />

          <div className="rm-tacho-steps">
            {STEPS.map((stepMm) => {
              const isSelected = mm === stepMm;
              const isWarn = stepMm <= 20;
              return (
                <button
                  key={stepMm}
                  type="button"
                  onClick={() => onChange(stepMm)}
                  className={`rm-tacho-step-btn ${isSelected ? 'active' : ''} ${
                    isWarn ? 'controversial' : ''
                  }`}
                >
                  {stepMm}mm
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Precision Millimeter Ruler & Floor Clearance SVG */}
        <div className="rm-ruler-viz" aria-hidden="true">
          <svg viewBox="0 0 156 122" className="rm-ruler-svg">
            {/* Vertical Ruler Scale (15..55 mm) */}
            <line
              x1="126"
              y1={asphaltY - 44}
              x2="126"
              y2={asphaltY}
              stroke="rgba(148, 163, 184, 0.45)"
              strokeWidth="1.5"
            />
            {[15, 25, 35, 45, 55].map((tickMm) => {
              const tickGap = 8 + ((tickMm - 15) / 40) * 36;
              const y = asphaltY - tickGap;
              const isCurrent = tickMm === mm;
              return (
                <g key={tickMm}>
                  <line
                    x1={isCurrent ? 116 : 120}
                    y1={y}
                    x2="126"
                    y2={y}
                    stroke={isCurrent ? toneColor : 'rgba(148, 163, 184, 0.5)'}
                    strokeWidth={isCurrent ? '2' : '1'}
                  />
                  <text
                    x="130"
                    y={y + 3}
                    fontSize="8"
                    fontWeight={isCurrent ? '800' : '600'}
                    fontFamily="var(--font-heading)"
                    fill={isCurrent ? toneColor : '#64748b'}
                  >
                    {tickMm}
                  </text>
                </g>
              );
            })}

            {/* Moving Car Floor / Diffuser Cross-section */}
            <g
              className="rm-ruler-floor-group"
              style={{ transform: `translateY(${floorY - 60}px)` }}
            >
              {/* Chassis body silhouette */}
              <path
                d="M 10 38 L 36 38 L 52 48 L 96 48 L 106 34 L 112 34 L 112 56 L 10 56 Z"
                fill="#1e222d"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1.2"
              />
              {/* Skid Plank */}
              <rect
                x="14"
                y="56"
                width="92"
                height="4"
                rx="1"
                fill={toneColor}
              />
              {/* Wheel silhouette hint */}
              <circle cx="30" cy="48" r="11" fill="#0d0e13" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" />
              <circle cx="92" cy="48" r="11" fill="#0d0e13" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" />
            </g>

            {/* Clearance Dimension Guide Line */}
            <line
              x1="62"
              y1={floorY}
              x2="62"
              y2={asphaltY}
              stroke={toneColor}
              strokeWidth="1.5"
              strokeDasharray="2.5 2"
            />
            <rect
              x="40"
              y={floorY + gapPx / 2 - 7}
              width="44"
              height="14"
              rx="3"
              fill="#0b0c10"
              stroke={`${toneColor}88`}
              strokeWidth="1"
            />
            <text
              x="62"
              y={floorY + gapPx / 2 + 3}
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="800"
              fontFamily="var(--font-heading)"
              fill={toneColor}
            >
              {mm} mm
            </text>

            {/* Asphalt Surface Line */}
            <line
              x1="6"
              y1={asphaltY}
              x2="148"
              y2={asphaltY}
              stroke="rgba(255, 255, 255, 0.35)"
              strokeWidth="2"
            />
            <text
              x="8"
              y={asphaltY + 12}
              fontSize="7.5"
              fontWeight="700"
              letterSpacing="0.06em"
              fill="#64748b"
            >
              ASPAL SIRKUIT (0 mm)
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
}
