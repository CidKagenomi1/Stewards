import React from 'react';

const DEFAULT_TEAM_COLOR = '#E10600';

function getTeamMonogram(teamName = '') {
  const words = String(teamName)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'RM';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function renderTeamEmblem(teamId, color, teamName) {
  switch (teamId) {
    // 1. Apex Grand Prix — Sharp Apex Chevron & Peak
    case 'team_apex':
      return (
        <>
          <polygon points="20,6 33,31 27,31 20,17 13,31 7,31" fill={color} />
          <polygon points="20,18 25,29 15,29" fill="#FFFFFF" opacity="0.92" />
          <rect x="10" y="32" width="20" height="2" rx="1" fill={color} opacity="0.7" />
        </>
      );

    // 2. Scuderia Veloce — Italian Racing Shield & Twin Speed Chevrons
    case 'team_scuderia':
      return (
        <>
          <path d="M10 8 H30 V20 C30 27 20 33 20 33 C20 33 10 27 10 20 Z" fill={color} fillOpacity="0.18" stroke={color} strokeWidth="1.8" />
          <path d="M15 9 H18.5 V29 L15 26 Z" fill="#00D26A" opacity="0.9" />
          <path d="M18.5 9 H21.5 V31 L18.5 31 Z" fill="#FFFFFF" opacity="0.95" />
          <path d="M21.5 9 H25 V26 L21.5 29 Z" fill={color} />
          <path d="M13 17 L20 24 L27 17" fill="none" stroke="#15151E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    // 3. Silver Arrows Motorsport — Aero Three-Pointed Dart
    case 'team_silver':
      return (
        <>
          <circle cx="20" cy="20" r="12.5" fill="none" stroke={color} strokeWidth="1.6" opacity="0.85" />
          <polygon points="20,7.5 22.8,18.2 31.5,26.5 20,22 8.5,26.5 17.2,18.2" fill="#E2E8F0" />
          <polygon points="20,7.5 22.8,18.2 20,22" fill={color} />
          <circle cx="20" cy="20" r="2.1" fill="#15151E" stroke="#FFFFFF" strokeWidth="1" />
        </>
      );

    // 4. Nordic Racing Group — Nordic Compass Cross
    case 'team_nordic':
      return (
        <>
          <polygon points="20,6 33,20 20,34 7,20" fill={color} fillOpacity="0.16" stroke={color} strokeWidth="1.6" />
          <rect x="8" y="18" width="24" height="4" rx="1" fill="#FFFFFF" opacity="0.92" />
          <rect x="14.5" y="9" width="4" height="22" rx="1" fill="#FFFFFF" opacity="0.92" />
          <rect x="9" y="19" width="22" height="2" fill={color} />
          <rect x="15.5" y="10" width="2" height="20" fill={color} />
        </>
      );

    // 5. Trident GP Engineering — Motorsport Trident
    case 'team_trident':
      return (
        <>
          <path d="M20 7 V32" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M12 12 V19 C12 22.5 15.5 24 20 24 C24.5 24 28 22.5 28 19 V12" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="20,5 22.5,11 17.5,11" fill="#FFFFFF" />
          <polygon points="12,8 14,13 10,13" fill="#FFFFFF" />
          <polygon points="28,8 30,13 26,13" fill="#FFFFFF" />
          <rect x="16" y="29" width="8" height="2.2" rx="1" fill="#FFFFFF" opacity="0.85" />
        </>
      );

    // 6. Solaris E-Tech Racing — Solar Core & Volt Bolt
    case 'team_solaris':
      return (
        <>
          <circle cx="20" cy="20" r="11" fill="none" stroke={color} strokeWidth="2" strokeDasharray="4 2.5" />
          <circle cx="20" cy="20" r="7.5" fill={color} fillOpacity="0.22" />
          <polygon points="21.5,9 14,21 19.5,21 18,31 26,18.5 20.5,18.5" fill="#FFFFFF" stroke={color} strokeWidth="0.9" strokeLinejoin="round" />
        </>
      );

    // 7. Sakura Works Racing — Geometric 5-Petal Sakura & Rising Ring
    case 'team_sakura':
      return (
        <>
          <circle cx="20" cy="20" r="12" fill="none" stroke={color} strokeWidth="1.6" opacity="0.8" />
          {[0, 72, 144, 216, 288].map((angle) => (
            <path
              key={angle}
              d="M20 19 C17.2 14.5 17.8 9.5 20 8.5 C22.2 9.5 22.8 14.5 20 19 Z"
              fill={color}
              transform={`rotate(${angle} 20 20)`}
            />
          ))}
          <circle cx="20" cy="20" r="3" fill="#FFFFFF" />
        </>
      );

    // 8. Valkyrie Motorsport — Twin Aero Wings
    case 'team_valkyrie':
      return (
        <>
          <path d="M6 12 L18 19 L14 29 L9 21 Z" fill={color} />
          <path d="M34 12 L22 19 L26 29 L31 21 Z" fill={color} />
          <path d="M10 10 L20 22 L30 10" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <polygon points="20,23 23,31 20,29 17,31" fill="#FFFFFF" />
        </>
      );

    // 9. Helvetia Sauber GP — Swiss Precision Cross in Hex Gear
    case 'team_helvetia':
      return (
        <>
          <polygon points="20,7 31,13.5 31,26.5 20,33 9,26.5 9,13.5" fill={color} fillOpacity="0.2" stroke={color} strokeWidth="1.8" />
          <rect x="17.5" y="12.5" width="5" height="15" rx="1" fill="#FFFFFF" />
          <rect x="12.5" y="17.5" width="15" height="5" rx="1" fill="#FFFFFF" />
        </>
      );

    // 10. Meridian Pacific Racing — Globe Meridian & Wave Blade
    case 'team_meridian':
      return (
        <>
          <circle cx="20" cy="20" r="11.5" fill="none" stroke={color} strokeWidth="1.8" />
          <ellipse cx="20" cy="20" rx="5.2" ry="11.5" fill="none" stroke={color} strokeWidth="1.4" opacity="0.85" />
          <path d="M8.5 20 Q15 15.5 20 20 T31.5 20" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="20" cy="20" r="2.2" fill={color} />
        </>
      );

    // 11. Garuda Nusantara GP — Spread Garuda Wings & Crest
    case 'team_garuda':
      return (
        <>
          <path d="M6 14 L17 17 L15 22 L8 20 Z" fill={color} />
          <path d="M34 14 L23 17 L25 22 L32 20 Z" fill={color} />
          <path d="M9 22 L17 22 L16 26 L11 25 Z" fill="#FFFFFF" opacity="0.9" />
          <path d="M31 22 L23 22 L24 26 L29 25 Z" fill="#FFFFFF" opacity="0.9" />
          <polygon points="20,8 24,18 20,32 16,18" fill="#FFFFFF" />
          <polygon points="20,11 22.2,18 20,27 17.8,18" fill={color} />
        </>
      );

    // 12. Carioca Speed Lab — Brazilian Diamond & Speed Ribbon
    case 'team_samba':
      return (
        <>
          <polygon points="20,7 33,20 20,33 7,20" fill={color} fillOpacity="0.22" stroke={color} strokeWidth="1.8" />
          <circle cx="20" cy="20" r="6" fill="#FFD100" opacity="0.92" />
          <path d="M13 21 Q20 15.5 27 19" fill="none" stroke="#15151E" strokeWidth="2.2" strokeLinecap="round" />
        </>
      );

    // 13. Maple Leaf Autosport — Geometric Maple Crest
    case 'team_maple':
      return (
        <>
          <polygon
            points="20,7 22.5,13 27.5,11.5 25.5,17 31,19 26.5,22.5 27.5,26 21.5,25 21.5,32 18.5,32 18.5,25 12.5,26 13.5,22.5 9,19 14.5,17 12.5,11.5 17.5,13"
            fill={color}
          />
          <polygon points="20,12 22,19 20,24 18,19" fill="#FFFFFF" opacity="0.9" />
        </>
      );

    // 14. Al-Noor Desert GP — Golden Crescent & Sunburst
    case 'team_desert':
      return (
        <>
          <path d="M23 9 A11 11 0 1 0 30 28 A8.8 8.8 0 1 1 23 9 Z" fill={color} />
          <polygon points="25,13 26.4,16.6 30,17 27,19.4 28,23 25,21 22,23 23,19.4 20,17 23.6,16.6" fill="#FFFFFF" />
        </>
      );

    // 15. Azteca Racing Team — Stepped Pyramid & Sun Disc
    case 'team_aztec':
      return (
        <>
          <circle cx="20" cy="14" r="5" fill="#FFFFFF" opacity="0.92" />
          <rect x="14" y="17" width="12" height="3.5" rx="0.5" fill={color} />
          <rect x="11" y="21.5" width="18" height="3.5" rx="0.5" fill={color} />
          <rect x="8" y="26" width="24" height="4" rx="0.5" fill={color} />
          <rect x="18" y="17" width="4" height="13" fill="#15151E" opacity="0.7" />
        </>
      );

    // 16. Iberia Corsa — Horns & Corsa Shield
    case 'team_iberian':
      return (
        <>
          <path d="M9 11 C9 17 14 20 20 20 C26 20 31 17 31 11 C29 14.5 25 16 20 16 C15 16 11 14.5 9 11 Z" fill={color} />
          <polygon points="13,18 27,18 24,31 20,33 16,31" fill="#FFFFFF" opacity="0.92" />
          <polygon points="16,20 24,20 22,29 20,30.5 18,29" fill={color} />
        </>
      );

    // 17. Alpine Star Privateers — Alpine Peak & North Star
    case 'team_alpine_stars':
      return (
        <>
          <polygon points="7,30 16.5,14 23,24 27,18 33,30" fill={color} fillOpacity="0.88" />
          <polygon points="16.5,14 20,20 13,20" fill="#FFFFFF" opacity="0.9" />
          <polygon points="24,8 25.2,11.5 28.8,12.5 25.2,13.5 24,17 22.8,13.5 19.2,12.5 22.8,11.5" fill="#FFFFFF" />
        </>
      );

    // 18. Seoul Horizon Motorsport — Horizon Twin-Arc Emblem
    case 'team_koreatech':
      return (
        <>
          <circle cx="20" cy="20" r="11" fill="none" stroke={color} strokeWidth="2" />
          <path d="M10 18 A10 10 0 0 1 30 18 C26 21 23 16 20 19 C17 22 14 17 10 18 Z" fill={color} />
          <path d="M10 22 A10 10 0 0 0 30 22 C26 19 23 24 20 21 C17 18 14 23 10 22 Z" fill="#FFFFFF" opacity="0.9" />
        </>
      );

    // 19. Celtic Storm Engineering — Interlocking Storm Vortex
    case 'team_celtic':
      return (
        <>
          <circle cx="20" cy="14.5" r="6" fill="none" stroke={color} strokeWidth="2.1" />
          <circle cx="15" cy="23.5" r="6" fill="none" stroke={color} strokeWidth="2.1" />
          <circle cx="25" cy="23.5" r="6" fill="none" stroke="#FFFFFF" strokeWidth="1.9" opacity="0.9" />
          <circle cx="20" cy="20" r="2.2" fill="#FFFFFF" />
        </>
      );

    // 20. Pampas Motorsport — Southern Cross Stars & Condor Wing
    case 'team_pampas':
      return (
        <>
          <path d="M8 27 L20 18 L32 23 L21 29 Z" fill={color} />
          <polygon points="20,7 21.3,10 24.3,10.5 21.3,11.5 20,14.5 18.7,11.5 15.7,10.5 18.7,10" fill="#FFFFFF" />
          <circle cx="13" cy="15" r="1.7" fill="#FFFFFF" />
          <circle cx="27" cy="15" r="1.7" fill="#FFFFFF" />
          <circle cx="20" cy="22.5" r="1.5" fill="#FFFFFF" />
        </>
      );

    // Fallback for custom/unknown teams
    default: {
      const monogram = getTeamMonogram(teamName);
      return (
        <>
          <polygon points="20,7 32,14 32,26 20,33 8,26 8,14" fill={color} fillOpacity="0.22" stroke={color} strokeWidth="1.8" />
          <text
            x="20"
            y="24"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="12"
            fontWeight="800"
            fontFamily="'Orbitron', 'Rajdhani', sans-serif"
          >
            {monogram}
          </text>
        </>
      );
    }
  }
}

/**
 * TeamLogo — Crisp Motorsport Team Emblem Badge
 * Renders a bespoke vector crest for each constructor in Race Manager.
 */
export default function TeamLogo({
  teamId,
  teamName = '',
  color = DEFAULT_TEAM_COLOR,
  size = 32,
  className = '',
  style = {},
  title,
}) {
  const safeColor = color || DEFAULT_TEAM_COLOR;
  const label = title || teamName || 'Team Logo';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`rm-team-logo ${className}`.trim()}
      style={{
        display: 'inline-block',
        verticalAlign: 'middle',
        flexShrink: 0,
        ...style,
      }}
      aria-hidden="true"
    >
      <title>{label}</title>
      {/* Carbon Shield Container */}
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="6"
        fill="#15151E"
        stroke={safeColor}
        strokeWidth="1.6"
      />
      <rect
        x="3.5"
        y="3.5"
        width="33"
        height="33"
        rx="4"
        fill="#1B1B26"
        stroke="#2E2E3A"
        strokeWidth="0.75"
      />
      {/* Subtle Top Livery Accent Bar */}
      <rect x="11" y="2" width="18" height="2" rx="1" fill={safeColor} />
      {renderTeamEmblem(teamId, safeColor, teamName)}
    </svg>
  );
}
