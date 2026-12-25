import React from 'react';

export default function MainMenuHero() {
  return (
    <div className="rm-mm-hero-layer" aria-hidden="true">
      <svg
        viewBox="0 0 1120 620"
        preserveAspectRatio="xMidYMid slice"
        className="rm-mm-hero-svg"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="mmSweepMain" x1="0" y1="0" x2="1" y2="0.35">
            <stop offset="0%" stopColor="#e10600" stopOpacity="0" />
            <stop offset="48%" stopColor="#e10600" stopOpacity="0.48" />
            <stop offset="86%" stopColor="#ff2e24" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#e10600" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="mmSweepThin" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="55%" stopColor="#ffffff" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path
          d="M 190 460 C 460 220 790 190 1140 90 L 1140 245 C 820 340 500 355 240 540 Z"
          fill="url(#mmSweepMain)"
        />
        <path
          d="M 320 560 C 600 365 860 350 1140 285 L 1140 340 C 875 405 630 420 390 610 Z"
          fill="#b80500"
          opacity="0.26"
        />
        <path
          d="M 210 430 C 480 230 780 215 1130 130"
          fill="none"
          stroke="url(#mmSweepThin)"
          strokeWidth="1.5"
        />
        <path
          d="M 260 475 C 530 275 820 265 1130 182"
          fill="none"
          stroke="rgba(225,6,0,0.45)"
          strokeWidth="1.2"
        />
        <path
          d="M 310 520 C 570 330 850 320 1130 245"
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1"
          strokeDasharray="6 8"
        />
      </svg>

      <div className="rm-mm-car-frame">
        <img
          src="/assets/f1-pre2021-side-left-transparent.webp"
          alt=""
          aria-hidden="true"
          width={1284}
          height={302}
          fetchPriority="high"
          className="rm-mm-car-img"
        />
      </div>

      <div className="rm-mm-scrim" />
    </div>
  );
}
