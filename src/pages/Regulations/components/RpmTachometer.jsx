import React from 'react';

const STEP_META = [
  { short: '12k', rpmNum: 12000, needlePct: 0.42, leds: 4, tone: 'eco' },
  { short: '15k', rpmNum: 15000, needlePct: 0.56, leds: 6, tone: 'std' },
  { short: '18k', rpmNum: 18000, needlePct: 0.72, leds: 9, tone: 'high' },
  { short: '22k', rpmNum: 22000, needlePct: 0.89, leds: 11, tone: 'redline' },
  { short: '∞ Free', rpmNum: null, needlePct: 1.0, leds: 12, tone: 'unlimited' },
];

const START_ANGLE = -215; // degrees (left-bottom)
const SWEEP_ANGLE = 250; // degrees (sweeps clockwise to right-bottom)

function polar(cx, cy, r, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx, cy, r, startDeg, endDeg) {
  const start = polar(cx, cy, r, startDeg);
  const end = polar(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export default function RpmTachometer({
  value,
  options = [],
  onChange,
  disabled = false,
}) {
  if (!options.length) return null;

  const foundIdx = options.findIndex((o) => o.value === value);
  const currentIndex = foundIdx >= 0 ? foundIdx : 1;
  const activeOption = options[currentIndex];
  const meta = STEP_META[currentIndex] || STEP_META[1];

  const cx = 110;
  const cy = 92;
  const r = 74;

  const activeEndAngle = START_ANGLE + SWEEP_ANGLE * meta.needlePct;
  const needleAngle = activeEndAngle;
  const redlineStartAngle = START_ANGLE + SWEEP_ANGLE * 0.72; // 18k+

  const accentColor =
    meta.tone === 'unlimited' || meta.tone === 'redline'
      ? '#ef4444'
      : meta.tone === 'high'
        ? '#f59e0b'
        : meta.tone === 'eco'
          ? '#22c55e'
          : '#38bdf8';

  const ticks = [
    { pct: 0, label: '0' },
    { pct: 0.2, label: '6' },
    { pct: 0.42, label: '12' },
    { pct: 0.56, label: '15' },
    { pct: 0.72, label: '18' },
    { pct: 0.89, label: '22' },
    { pct: 1.0, label: '∞' },
  ];

  const totalLeds = 12;

  return (
    <div className="rm-tacho-card">
      <div className="rm-tacho-head">
        <span className="rm-carousel-label">Batas Putaran Mesin (RPM Limit)</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {activeOption.controversial && (
            <span className="rm-eff-badge warn">Kontroversial</span>
          )}
          <span
            className="rm-tacho-readout-pill"
            style={{ color: accentColor, borderColor: `${accentColor}55` }}
          >
            {meta.rpmNum ? `${meta.rpmNum.toLocaleString('en-US')} RPM` : 'UNLIMITED'}
          </span>
        </div>
      </div>

      <div className="rm-tacho-body">
        {/* Analog + Digital SVG Tachometer */}
        <div className="rm-tacho-gauge-wrap">
          <svg
            viewBox="0 0 220 158"
            className="rm-tacho-svg"
            role="img"
            aria-label={`Tachometer ${meta.rpmNum ? `${meta.rpmNum} RPM` : 'Unlimited RPM'}`}
          >
            {/* F1-style Shift LEDs across top (centered at cx=110) */}
            {Array.from({ length: totalLeds }).map((_, idx) => {
              const lit = !disabled && idx < meta.leds;
              const ledColor =
                idx < 4 ? '#22c55e' : idx < 8 ? '#f59e0b' : '#ef4444';
              const x = 40 + idx * 12;
              return (
                <rect
                  key={idx}
                  x={x}
                  y={6}
                  width="8"
                  height="5"
                  rx="2"
                  fill={lit ? ledColor : 'rgba(255,255,255,0.08)'}
                  opacity={lit ? 1 : 0.7}
                />
              );
            })}

            {/* Base background track */}
            <path
              d={describeArc(cx, cy, r, START_ANGLE, START_ANGLE + SWEEP_ANGLE)}
              fill="none"
              stroke="rgba(255, 255, 255, 0.1)"
              strokeWidth="11"
              strokeLinecap="round"
            />

            {/* Redline danger zone arc (18k+) */}
            <path
              d={describeArc(cx, cy, r, redlineStartAngle, START_ANGLE + SWEEP_ANGLE)}
              fill="none"
              stroke="rgba(239, 68, 68, 0.28)"
              strokeWidth="11"
              strokeLinecap="round"
            />

            {/* Active RPM sweep arc */}
            <path
              d={describeArc(cx, cy, r, START_ANGLE, activeEndAngle)}
              fill="none"
              stroke={accentColor}
              strokeWidth="11"
              strokeLinecap="round"
              style={{ transition: 'stroke 0.22s ease' }}
            />

            {/* Scale ticks & numbers */}
            {ticks.map((t) => {
              const angle = START_ANGLE + SWEEP_ANGLE * t.pct;
              const p1 = polar(cx, cy, r - 11, angle);
              const p2 = polar(cx, cy, r - 4, angle);
              const pLbl = polar(cx, cy, r - 21, angle);
              const isDanger = t.pct >= 0.72;
              return (
                <g key={t.label}>
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={isDanger ? '#f87171' : 'rgba(255,255,255,0.45)'}
                    strokeWidth="1.6"
                  />
                  <text
                    x={pLbl.x}
                    y={pLbl.y + 3}
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight="700"
                    fontFamily="var(--font-heading)"
                    fill={isDanger ? '#fca5a5' : '#94a3b8'}
                  >
                    {t.label}
                  </text>
                </g>
              );
            })}

            {/* Rotating Needle */}
            <g
              style={{
                transform: `rotate(${needleAngle}deg)`,
                transformOrigin: `${cx}px ${cy}px`,
                transition: 'transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <polygon
                points={`${cx},${cy - 3.5} ${cx + r - 10},${cy} ${cx},${cy + 3.5}`}
                fill={accentColor}
              />
            </g>

            {/* Center Hub */}
            <circle cx={cx} cy={cy} r="9" fill="#181822" stroke={accentColor} strokeWidth="2.2" />
            <circle cx={cx} cy={cy} r="3" fill="#ffffff" />

            {/* Digital Readout inside Dial */}
            <text
              x={cx}
              y={cy + 27}
              textAnchor="middle"
              fontSize="16"
              fontWeight="800"
              fontFamily="var(--font-heading)"
              style={{ fontFeatureSettings: "'tnum' 1" }}
              fill={disabled ? '#64748b' : '#ffffff'}
            >
              {disabled ? 'EV' : meta.rpmNum ? `${(meta.rpmNum / 1000).toFixed(0)},000` : '∞ FREE'}
            </text>
            <text
              x={cx}
              y={cy + 39}
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="700"
              letterSpacing="0.08em"
              fill="#94a3b8"
            >
              {disabled ? 'ALL-ELECTRIC' : meta.rpmNum ? 'RPM × 1000' : 'NO LIMITER'}
            </text>
          </svg>
        </div>

        {/* Stepped Rigid Slider + Info */}
        <div className="rm-tacho-controls">
          <div className="rm-tacho-title">{activeOption.title}</div>
          <div className="rm-tacho-desc">{activeOption.desc}</div>

          {Array.isArray(activeOption.badges) && activeOption.badges.length > 0 && (
            <div className="rm-opt-badges" style={{ marginTop: '8px' }}>
              {activeOption.badges.map((b, i) => (
                <span key={i} className={`rm-eff-badge ${b.tone || 'info'}`}>
                  {b.text}
                </span>
              ))}
            </div>
          )}

          <div className="rm-tacho-slider-wrap">
            <input
              type="range"
              min={0}
              max={options.length - 1}
              step={1}
              disabled={disabled}
              value={currentIndex}
              onChange={(e) => {
                const next = options[Number(e.target.value)];
                if (next) onChange(next.value);
              }}
              className="rm-range rm-tacho-range"
              aria-label="Slider batas putaran RPM"
            />

            <div className="rm-tacho-steps">
              {options.map((opt, idx) => {
                const sMeta = STEP_META[idx] || { short: `${idx + 1}` };
                const isSelected = idx === currentIndex;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={disabled}
                    onClick={() => onChange(opt.value)}
                    className={`rm-tacho-step-btn ${isSelected ? 'active' : ''} ${
                      opt.controversial ? 'controversial' : ''
                    }`}
                  >
                    {sMeta.short}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
