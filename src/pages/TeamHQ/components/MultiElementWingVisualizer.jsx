import React, { useEffect, useRef, useState } from 'react';
import { AERO_ACTIVE_MODE_PARTS } from '../../../engine/rdDesignEngine.js';

function generateAirfoilPoints(
  cx,
  cy,
  chord,
  aoaDeg,
  thickness = 0.095,
  camber = 0.075,
  samples = 56
) {
  const rad = (-aoaDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);
  const points = [];
  const params = [];

  for (let i = 0; i <= samples; i += 1) {
    const beta = (Math.PI * i) / samples;
    const xNorm = 0.5 * (1 - Math.cos(beta)); // 0 (leading edge) -> 1 (trailing edge)
    const yt =
      5 *
      thickness *
      (0.2969 * Math.sqrt(xNorm) -
        0.126 * xNorm -
        0.3516 * xNorm * xNorm +
        0.2843 * Math.pow(xNorm, 3) -
        0.1015 * Math.pow(xNorm, 4));
    // Kelengkungan busur sayap ke bawah (downforce profile)
    const yc = -camber * Math.sin(Math.PI * Math.pow(xNorm, 0.85));
    params.push({ xNorm, yt, yc });
  }

  for (let i = params.length - 1; i >= 0; i -= 1) {
    const p = params[i];
    const localX = (p.xNorm - 0.38) * chord;
    const localY = -(p.yc + p.yt) * chord;
    points.push({
      x: cx + localX * cosA - localY * sinA,
      y: cy + localX * sinA + localY * cosA,
    });
  }

  for (let i = 1; i < params.length; i += 1) {
    const p = params[i];
    const localX = (p.xNorm - 0.38) * chord;
    const localY = -(p.yc - p.yt) * chord;
    points.push({
      x: cx + localX * cosA - localY * sinA,
      y: cy + localX * sinA + localY * cosA,
    });
  }

  return points;
}

function drawAirfoilBody(ctx, pts, isGreyArea) {
  if (!pts.length) return;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, pts[0].y - 30, 0, pts[0].y + 30);
  grad.addColorStop(0, '#e5e9f0');
  grad.addColorStop(1, '#9aa5b6');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = isGreyArea ? '#f87171' : '#0f172a';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawVortexLoop(ctx, x, y, radiusX, radiusY, angleDeg, phase, strokeStyle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((angleDeg * Math.PI) / 180);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = 1.4;

  ctx.beginPath();
  const turns = 1.45;
  const steps = 24;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const theta = t * Math.PI * 2 * turns + phase;
    const spiralScale = 0.25 + 0.75 * t;
    const px = Math.cos(theta) * radiusX * spiralScale;
    const py = Math.sin(theta) * radiusY * spiralScale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

function drawArrowHead(ctx, fromX, fromY, toX, toY, color) {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  const headLen = 6.5;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - headLen * Math.cos(angle - Math.PI / 6), toY - headLen * Math.sin(angle - Math.PI / 6));
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - headLen * Math.cos(angle + Math.PI / 6), toY - headLen * Math.sin(angle + Math.PI / 6));
  ctx.stroke();
  ctx.restore();
}

function getModeBadgeMeta(activeAeroRegMode, isOpen) {
  if (activeAeroRegMode === 'disabled') {
    return { text: 'SAYAP STATIS (REGULASI FIA)', cls: 'rm-tag-warning' };
  }
  if (activeAeroRegMode === 'active_aero') {
    return isOpen
      ? { text: 'ACTIVE AERO • X-MODE (OPEN)', cls: 'rm-tag-info' }
      : { text: 'ACTIVE AERO • Z-MODE (CORNER)', cls: 'rm-tag-purple' };
  }
  return isOpen
    ? { text: 'DRS TERBUKA • SLOT STALL', cls: 'rm-tag-info' }
    : { text: 'DRS TERTUTUP • HIGH DOWNFORCE', cls: 'rm-tag-success' };
}

export default function MultiElementWingVisualizer({
  rearWingAngleDeg = 15,
  activeAeroRegMode = 'drs',
  activeAeroMode = 'balanced_flap',
  venturiType = 'balanced_venturi',
  isGreyArea = false,
}) {
  const [flapOpen, setFlapOpen] = useState(false);
  const effectiveOpen = activeAeroRegMode !== 'disabled' && flapOpen;
  const partMeta = AERO_ACTIVE_MODE_PARTS[activeAeroMode] || AERO_ACTIVE_MODE_PARTS.balanced_flap;

  const mainplaneAoA = Number(rearWingAngleDeg) || 15;
  const baseUpperAoA = Math.min(40, Math.round((mainplaneAoA * 1.45 + 3) * 10) / 10);
  const targetUpperAoA = effectiveOpen
    ? Math.max(1.5, Math.round((baseUpperAoA + (partMeta.flapOpenDeltaDeg ?? -10)) * 10) / 10)
    : baseUpperAoA;
  const targetMainAoA =
    effectiveOpen && activeAeroRegMode === 'active_aero'
      ? Math.max(4, Math.round((mainplaneAoA - 4.5) * 10) / 10)
      : mainplaneAoA;
  const targetVortex = effectiveOpen
    ? Math.max(0.18, (partMeta.vortexIntensity ?? 0.65) * 0.45)
    : partMeta.vortexIntensity ?? 0.65;

  const canvasRef = useRef(null);
  const stateRef = useRef({
    targetMainAoA,
    targetUpperAoA,
    targetVortex,
    effectiveOpen,
    activeAeroRegMode,
    venturiType,
    isGreyArea,
  });

  useEffect(() => {
    stateRef.current = {
      targetMainAoA,
      targetUpperAoA,
      targetVortex,
      effectiveOpen,
      activeAeroRegMode,
      venturiType,
      isGreyArea,
    };
  }, [
    targetMainAoA,
    targetUpperAoA,
    targetVortex,
    effectiveOpen,
    activeAeroRegMode,
    venturiType,
    isGreyArea,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let displayMainAoA = stateRef.current.targetMainAoA;
    let displayUpperAoA = stateRef.current.targetUpperAoA;
    let displayVortex = stateRef.current.targetVortex;
    let time = 0;
    let rafId = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (observer) observer.observe(canvas);
    window.addEventListener('resize', resize);
    resize();

    const renderFrame = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w > 0 && h > 0) {
        const s = stateRef.current;
        time += 0.022;

        displayMainAoA += (s.targetMainAoA - displayMainAoA) * 0.16;
        displayUpperAoA += (s.targetUpperAoA - displayUpperAoA) * 0.16;
        displayVortex += (s.targetVortex - displayVortex) * 0.14;

        ctx.clearRect(0, 0, w, h);

        const bgGrad = ctx.createLinearGradient(0, 0, w, h);
        bgGrad.addColorStop(0, '#091322');
        bgGrad.addColorStop(0.55, '#0c1c32');
        bgGrad.addColorStop(1, '#07101d');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
        ctx.lineWidth = 1;
        for (let gx = 24; gx < w; gx += 24) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, h);
          ctx.stroke();
        }
        for (let gy = 24; gy < h; gy += 24) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
          ctx.stroke();
        }
        ctx.restore();

        // Skala adaptif agar di layar sempit (HP) sayap tetap besar & proporsional
        const isCompact = w < 520;
        const lowerChord = isCompact ? Math.min(w * 0.54, 210) : Math.min(w * 0.44, 290);
        const upperChord = isCompact ? lowerChord * 0.68 : lowerChord * 0.65;

        const lowerCenter = {
          x: w * (isCompact ? 0.36 : 0.37),
          y: h * (isCompact ? 0.77 : 0.75),
        };
        const upperCenter = {
          x: lowerCenter.x + lowerChord * (isCompact ? 0.56 : 0.58),
          y: h * (isCompact ? 0.39 : 0.35),
        };

        const lowerPts = generateAirfoilPoints(
          lowerCenter.x,
          lowerCenter.y,
          lowerChord,
          displayMainAoA,
          0.095,
          0.075
        );
        const upperPts = generateAirfoilPoints(
          upperCenter.x,
          upperCenter.y,
          upperChord,
          displayUpperAoA,
          0.085,
          0.065
        );

        const lineRatios = isCompact
          ? [0.22, 0.32, 0.42, 0.51, 0.6, 0.69, 0.78, 0.88]
          : [0.18, 0.28, 0.38, 0.48, 0.58, 0.68, 0.78, 0.88];

        const upwashMain = Math.max(0, displayMainAoA / 24) * (h * 0.17);
        const upwashFlap = Math.max(0, displayUpperAoA / 28) * (h * 0.19);

        lineRatios.forEach((yr, idx) => {
          const y0 = h * yr;
          const isWakeBand = idx >= 1 && idx <= lineRatios.length - 3;
          const streamColor = s.effectiveOpen
            ? 'rgba(56, 189, 248, 0.78)'
            : isWakeBand
            ? 'rgba(239, 68, 68, 0.86)'
            : 'rgba(245, 158, 11, 0.58)';

          ctx.save();
          ctx.strokeStyle = streamColor;
          ctx.lineWidth = isWakeBand ? 1.65 : 1.25;
          ctx.beginPath();

          const xStart = 12;
          const xEnd = w - 18;
          let prevX = xStart;
          let prevY = y0;
          ctx.moveTo(prevX, prevY);

          for (let x = xStart + 8; x <= xEnd; x += 8) {
            const rampMain = 1 / (1 + Math.exp(-(x - lowerCenter.x) / (lowerChord * 0.24)));
            const rampFlap = 1 / (1 + Math.exp(-(x - upperCenter.x) / (upperChord * 0.26)));

            const layerScale = yr > 0.82 ? 0.5 : 1.0;
            let y = y0 - (upwashMain * rampMain + upwashFlap * rampFlap) * layerScale;

            if (x > lowerCenter.x + lowerChord * 0.18 && isWakeBand && displayMainAoA > 9) {
              const wakeAmp = Math.min(1, (displayMainAoA - 9) / 16) * displayVortex * 2.8;
              y += Math.sin(x * 0.06 + idx - time * 2.2) * wakeAmp;
            }

            ctx.lineTo(x, y);
            prevX = x;
            prevY = y;
          }
          ctx.stroke();

          const endLift = (upwashMain + upwashFlap) * 0.05;
          drawArrowHead(ctx, prevX - 10, prevY + endLift, prevX + 4, prevY - endLift, streamColor);
          ctx.restore();
        });

        const vortexColor = s.effectiveOpen
          ? 'rgba(56, 189, 248, 0.6)'
          : 'rgba(239, 68, 68, 0.9)';

        const vScale = isCompact ? 0.78 : 1.0;
        const lowerSep = Math.max(0, (displayMainAoA - 8) / 18) * displayVortex;
        if (lowerSep > 0.06) {
          const baseVX = lowerCenter.x + lowerChord * 0.22;
          const baseVY = lowerCenter.y - h * 0.16;
          const lowerVortices = [
            { dx: 0, dy: 12, rx: 6.5, ry: 4.5, rot: -25 },
            { dx: 18, dy: 2, rx: 8, ry: 5.5, rot: -18 },
            { dx: 34, dy: -9, rx: 9, ry: 6, rot: -12 },
            { dx: 50, dy: 4, rx: 8.5, ry: 6, rot: 14 },
            { dx: 66, dy: -16, rx: 9, ry: 6, rot: -22 },
            { dx: 82, dy: -5, rx: 8, ry: 5.5, rot: 10 },
          ];
          lowerVortices.forEach((v, i) => {
            const amp = (0.55 + 0.55 * lowerSep) * vScale;
            drawVortexLoop(
              ctx,
              baseVX + v.dx * vScale,
              baseVY + v.dy * vScale,
              v.rx * amp,
              v.ry * amp,
              v.rot,
              -time * 2.1 + i * 0.85,
              vortexColor
            );
          });
        }

        const upperSep = Math.max(0, (displayUpperAoA - 10) / 24) * displayVortex;
        if (upperSep > 0.06) {
          const topVX = upperCenter.x + upperChord * 0.18;
          const topVY = upperCenter.y - h * 0.14;
          const upperVortices = [
            { dx: 4, dy: 5, rx: 7, ry: 4.5, rot: -30 },
            { dx: 20, dy: -8, rx: 8, ry: 5.5, rot: -20 },
            { dx: 36, dy: 1, rx: 7.5, ry: 5, rot: 12 },
          ];
          upperVortices.forEach((v, i) => {
            const amp = (0.55 + 0.55 * upperSep) * vScale;
            drawVortexLoop(
              ctx,
              topVX + v.dx * vScale,
              topVY + v.dy * vScale,
              v.rx * amp,
              v.ry * amp,
              v.rot,
              -time * 2.4 + i * 1.05,
              vortexColor
            );
          });
        }

        drawAirfoilBody(ctx, lowerPts, s.isGreyArea);
        drawAirfoilBody(ctx, upperPts, s.isGreyArea);

        ctx.save();
        ctx.fillStyle = '#93c5fd';
        ctx.font = '700 10px ui-monospace, monospace';
        ctx.fillText(
          `MAINPLANE ${displayMainAoA.toFixed(1)}° • FLAP ${displayUpperAoA.toFixed(1)}°`,
          10,
          16
        );
        ctx.textAlign = 'right';
        ctx.fillStyle = s.effectiveOpen ? '#38bdf8' : '#fca5a5';
        ctx.fillText(`VORTEX ${Math.round(displayVortex * 100)}%`, w - 10, 16);
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const badge = getModeBadgeMeta(activeAeroRegMode, effectiveOpen);
  const vortexPct = Math.round(targetVortex * 100);

  return (
    <div
      style={{
        background: 'var(--clr-bg-elevated)',
        border: `1px solid ${isGreyArea ? 'var(--clr-status-red)' : 'var(--clr-border-subtle)'}`,
        borderRadius: 'var(--rm-radius-sharp)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
          padding: '10px 12px',
          borderBottom: '1px solid var(--clr-border-subtle)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <strong style={{ fontSize: '12px', color: 'var(--clr-heading)', textTransform: 'uppercase' }}>
            CFD Multi-Element Wing &amp; Vortex
          </strong>
          <span className={`rm-tag ${badge.cls}`} style={{ fontSize: '10px' }}>
            {badge.text}
          </span>
        </div>

        <button
          type="button"
          className="rm-btn rm-btn-outline"
          disabled={activeAeroRegMode === 'disabled'}
          onClick={() => setFlapOpen((prev) => !prev)}
          style={{ padding: '4px 10px', fontSize: '11px' }}
        >
          {activeAeroRegMode === 'disabled'
            ? 'Terkunci Regulasi'
            : effectiveOpen
            ? 'Simulasi: Terbuka (DRS / X-Mode)'
            : 'Simulasi: Tertutup (Tikungan / Z-Mode)'}
        </button>
      </div>

      <div style={{ height: '215px', background: '#07101d' }}>
        <canvas
          ref={canvasRef}
          aria-label="Visualisasi Multi-Element Airfoil dan Pusaran Vortex"
          style={{ width: '100%', height: '100%', display: 'block' }}
        />
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          padding: '8px 12px',
          borderTop: '1px solid var(--clr-border-subtle)',
          fontSize: '11px',
          color: 'var(--clr-text-secondary)',
          fontFeatureSettings: "'tnum' 1",
        }}
      >
        <span>
          Mainplane AoA: <strong style={{ color: 'var(--clr-heading)' }}>{targetMainAoA.toFixed(1)}°</strong>
        </span>
        <span>
          Upper Flap AoA: <strong style={{ color: 'var(--clr-heading)' }}>{targetUpperAoA.toFixed(1)}°</strong>
        </span>
        <span>
          Vortex Index: <strong className={vortexPct >= 80 ? 'rm-text-yellow' : 'rm-text-blue'}>{vortexPct}%</strong>
        </span>
        <span>
          Floor: <strong style={{ color: 'var(--clr-heading)' }}>{venturiType.replace(/_/g, ' ').toUpperCase()}</strong>
        </span>
      </div>
    </div>
  );
}
