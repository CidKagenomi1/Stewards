import React from 'react';

/**
 * RMLogo — Official Motorsport Commission Emblem
 * Crisp Carbon (#15151E / #1F1F2B) + Chrome White (#FFFFFF / #D1D1DC) + Racing Red (#E10600)
 * styling without blurry drop-shadow glow.
 */
export default function RMLogo({ size = 42, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      style={{ display: 'inline-block', verticalAlign: 'middle' }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="rmRedGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FF1E17" />
          <stop offset="50%" stopColor="#E10600" />
          <stop offset="100%" stopColor="#B80500" />
        </linearGradient>

        <linearGradient id="rmCarbonGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#1F1F2B" />
          <stop offset="100%" stopColor="#15151E" />
        </linearGradient>

        <linearGradient id="rmChromeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#E2E2EC" />
          <stop offset="100%" stopColor="#B4B4C0" />
        </linearGradient>
      </defs>

      {/* Outer Shield Emblem */}
      <circle cx="60" cy="60" r="56" fill="url(#rmCarbonGrad)" stroke="url(#rmRedGrad)" strokeWidth="3" />
      <circle cx="60" cy="60" r="50.5" fill="none" stroke="#38383F" strokeWidth="1" strokeDasharray="3 3" />

      {/* Stylized Laurel Wreath Leaves (Left) */}
      <g fill="url(#rmChromeGrad)" opacity="0.9">
        <path d="M26 44 C22 48 24 54 28 52 C26 50 25 47 26 44 Z" />
        <path d="M22 56 C18 60 21 66 25 63 C23 61 22 58 22 56 Z" />
        <path d="M24 68 C21 73 25 78 29 74 C26 73 25 70 24 68 Z" />
        <path d="M30 79 C28 84 34 87 37 83 C34 82 32 80 30 79 Z" />
        <path d="M40 88 C38 92 45 94 47 89 C44 89 42 88 40 88 Z" />
      </g>

      {/* Stylized Laurel Wreath Leaves (Right) */}
      <g fill="url(#rmChromeGrad)" opacity="0.9">
        <path d="M94 44 C98 48 96 54 92 52 C94 50 95 47 94 44 Z" />
        <path d="M98 56 C102 60 99 66 95 63 C97 61 98 58 98 56 Z" />
        <path d="M96 68 C99 73 95 78 91 74 C94 73 95 70 96 68 Z" />
        <path d="M90 79 C92 84 86 87 83 83 C86 82 88 80 90 79 Z" />
        <path d="M80 88 C82 92 75 94 73 89 C76 89 78 88 80 88 Z" />
      </g>

      {/* Telemetry Horizon Arcs */}
      <path d="M30 38 Q60 30 90 38" stroke="#E10600" strokeWidth="1.4" fill="none" opacity="0.75" />
      <path d="M24 60 Q60 52 96 60" stroke="#52525C" strokeWidth="1" fill="none" opacity="0.45" />
      <path d="M30 82 Q60 90 90 82" stroke="#E10600" strokeWidth="1.4" fill="none" opacity="0.75" />

      {/* Top Banner Text */}
      <text
        x="60"
        y="26"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="7.5"
        fontWeight="800"
        letterSpacing="2.5"
        fontFamily="'Orbitron', sans-serif"
      >
        COMMISSION
      </text>

      {/* Central Typographic Monogram: 'R' and 'M' */}
      <g>
        <path d="M 36 40 L 45 40 L 45 74 L 36 74 Z" fill="url(#rmChromeGrad)" />
        <path
          d="M 44 40 L 56 40 C 62 40 65 43 65 49 C 65 54 62 57 56 57 L 44 57 Z"
          fill="url(#rmChromeGrad)"
        />
        <path
          d="M 45 46 L 53 46 C 56 46 57 47 57 49 C 57 51 56 52 53 52 L 45 52 Z"
          fill="#15151E"
        />
        <path d="M 52 55 L 61 74 L 52 74 L 46 57 L 54 57 Z" fill="url(#rmRedGrad)" />
      </g>

      <g>
        <path d="M 60 40 L 68 40 L 68 74 L 60 74 Z" fill="url(#rmChromeGrad)" />
        <path d="M 68 40 L 76 60 L 73 60 L 81 40 L 87 40 L 79 66 L 73 66 Z" fill="url(#rmRedGrad)" />
        <path d="M 82 40 L 90 40 L 90 74 L 82 74 Z" fill="url(#rmChromeGrad)" />
      </g>

      {/* Bottom Sub-text */}
      <text
        x="60"
        y="100"
        textAnchor="middle"
        fill="#B4B4C0"
        fontSize="6.5"
        fontWeight="700"
        letterSpacing="2.2"
        fontFamily="'Rajdhani', sans-serif"
      >
        MOTORSPORT
      </text>

      {/* Racing Red Crest Star */}
      <polygon
        points="60,91 61.5,95 65.5,95 62,97.5 63.5,101.5 60,99 56.5,101.5 58,97.5 54.5,95 58.5,95"
        fill="url(#rmRedGrad)"
        transform="scale(0.7) translate(25, 48)"
      />
    </svg>
  );
}
