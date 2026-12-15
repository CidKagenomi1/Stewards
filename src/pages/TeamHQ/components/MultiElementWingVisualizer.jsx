import React, { useEffect, useRef, useState } from 'react';
import { AERO_ACTIVE_MODE_PARTS } from '../../../engine/rdDesignEngine.js';

function generateAirfoilPoints(cx, cy, chord, aoaDeg, thickness = 0.14, camber = 0.055, samples = 48) {
  // Sudut negatif di Canvas agar ekor sayap (trailing edge) mendongak ke kanan-atas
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
    // Camber negatif di koordinat lokal supaya melengkung ke bawah (profil downforce F1)
    const yc = -camber * Math.sin(Math.PI * xNorm);
    params.push({ xNorm, yt, yc });
  }

  // Permukaan atas (dari trailing edge ke leading edge)
  for (let i = params.length - 1; i >= 0; i -= 1) {
    const p = params[i];
    const localX = (p.xNorm - 0.4) * chord;
    const localY = -(p.yc + p.yt) * chord;
    points.push({
      x: cx + localX * cosA - localY * sinA,
      y: cy + localX * sinA + localY * cosA,
    });
  }

  // Permukaan bawah (dari leading edge ke trailing edge)
  for (let i = 1; i < params.length; i += 1) {
    const p = params[i];
    const localX = (p.xNorm - 0.4) * chord;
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

  const grad = ctx.createLinearGradient(0, pts[0].y - 35, 0, pts[0].y + 35);
  grad.addColorStop(0, '#e2e8f0');
  grad.addColorStop(1, '#94a3b8');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = isGreyArea ? '#f87171' : '#f1f5f9';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawVortexLoop(ctx, x, y, radiusX, radiusY, angleDeg, phase, strokeStyle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((angleDeg * Math.PI) / 180);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = 1.45;

  ctx.beginPath();
  const turns = 1.5;
  const steps = 28;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const theta = t * Math.PI * 2 * turns + phase;
    const spiralScale = 0.22 + 0.78 * t;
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
  const headLen = 7;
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

        // Background gelap tema Steward + grid tipis
        const bgGrad = ctx.createLinearGradient(0, 0, w, h);
        bgGrad.addColorStop(0, '#091322');
        bgGrad.addColorStop(0.55, '#0c1c32');
        bgGrad.addColorStop(1, '#07101d');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
        ctx.lineWidth = 1;
        for (let gx = 28; gx < w; gx += 28) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, h);
          ctx.stroke();
        }
        for (let gy = 28; gy < h; gy += 28) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
          ctx.stroke();
        }
        ctx.restore();

        // Pusatkan susunan sayap agar tetap kompak meski layar lebar
        const midX = w * 0.48;
        const unit = Math.min(w * 0.55, h * 1.95);
        const lowerChord = unit * 0.56;
        const upperChord = unit * 0.36;

        // Posisi bertumpuk rapat membentuk slot gap antara Mainplane (kiri-bawah) & Flap (kanan-atas)
        const lowerCenter = { x: midX - unit * 0.14, y: h * 0.72 };
        const upperCenter = { x: midX + unit * 0.18, y: h * 0.36 };

        const lowerPts = generateAirfoilPoints(
          lowerCenter.x,
          lowerCenter.y,
          lowerChord,
          displayMainAoA,
          0.14,
          0.055
        );
        const upperPts = generateAirfoilPoints(
          upperCenter.x,
          upperCenter.y,
          upperChord,
          displayUpperAoA,
          0.12,
          0.05
        );

        // Garis aliran udara (streamlines) dari kiri lalu berbelok naik (upwash) mengikuti sayap
        const lineRatios = [0.22, 0.32, 0.41, 0.49, 0.57, 0.65, 0.73, 0.84, 0.91];
        const upwashMain = Math.max(0, displayMainAoA / 24) * (h * 0.14);
        const upwashFlap = Math.max(0, displayUpperAoA / 28) * (h * 0.16);

        lineRatios.forEach((yr, idx) => {
          const y0 = h * yr;
          const isSlotCore = idx >= 2 && idx <= 6;
          const streamColor = s.effectiveOpen
            ? 'rgba(56, 189, 248, 0.78)'
            : isSlotCore
            ? 'rgba(239, 68, 68, 0.85)'
            : 'rgba(245, 158, 11, 0.55)';

          ctx.save();
          ctx.strokeStyle = streamColor;
          ctx.lineWidth = isSlotCore ? 1.75 : 1.3;
          ctx.beginPath();

          const xStart = 18;
          const xEnd = w - 26;
          let prevX = xStart;
          let prevY = y0;
          ctx.moveTo(prevX, prevY);

          for (let x = xStart + 10; x <= xEnd; x += 10) {
            // Fase 1: sedikit turun/mengikuti perut depan Mainplane (downforce camber)
            const tLead = (x - (lowerCenter.x - lowerChord * 0.35)) / (lowerChord * 0.5);
            const dip = Math.exp(-tLead * tLead * 1.8) * (h * 0.032) * (displayMainAoA / 18);

            // Fase 2: pembelokan naik (upwash) saat melewati Mainplane & celah slot Flap
            const rampMain = 1 / (1 + Math.exp(-(x - lowerCenter.x) / (lowerChord * 0.22)));
            const rampFlap = 1 / (1 + Math.exp(-(x - upperCenter.x) / (upperChord * 0.25)));

            // Garis paling bawah ikut melengkung di bawah perut sayap, garis tengah-atas terangkat tajam
            const layerWeight = yr > 0.8 ? 0.55 : 1.0;
            let y = y0 + dip * layerWeight - (upwashMain * rampMain + upwashFlap * rampFlap) * layerWeight;

            // Gelombang wake di belakang trailing edge saat AoA curam
            if (x > lowerCenter.x + lowerChord * 0.25 && isSlotCore && displayMainAoA > 10) {
              const wakeAmp = Math.min(1, (displayMainAoA - 10) / 16) * displayVortex * 3.5;
              y += Math.sin(x * 0.055 + idx - time * 2.4) * wakeAmp;
            }

            ctx.lineTo(x, y);
            prevX = x;
            prevY = y;
          }
          ctx.stroke();

          const endLift = (upwashMain + upwashFlap) * 0.06;
          drawArrowHead(ctx, prevX - 12, prevY + endLift, prevX + 6, prevY - endLift, streamColor);
          ctx.restore();
        });

        // Klaster pusaran (vortices) tepat di zona separasi di atas & belakang ekor Mainplane + Flap
        const vortexColor = s.effectiveOpen
          ? 'rgba(56, 189, 248, 0.6)'
          : 'rgba(239, 68, 68, 0.9)';

        const lowerSep = Math.max(0, (displayMainAoA - 8) / 18) * displayVortex;
        if (lowerSep > 0.06) {
          const baseVX = lowerCenter.x + lowerChord * 0.28;
          const baseVY = lowerCenter.y - h * 0.16;
          const lowerVortices = [
            { dx: 0, dy: 14, rx: 7, ry: 5, rot: -25 },
            { dx: 20, dy: 4, rx: 9, ry: 6.5, rot: -18 },
            { dx: 38, dy: -8, rx: 10, ry: 7, rot: -12 },
            { dx: 56, dy: 6, rx: 9.5, ry: 6.5, rot: 14 },
            { dx: 74, dy: -16, rx: 10, ry: 7, rot: -22 },
            { dx: 92, dy: -4, rx: 9, ry: 6, rot: 10 },
            { dx: 112, dy: -26, rx: 10.5, ry: 7.5, rot: -28 },
          ];
          lowerVortices.forEach((v, i) => {
            const scale = 0.55 + 0.55 * lowerSep;
            drawVortexLoop(
              ctx,
              baseVX + v.dx * (unit / 420),
              baseVY + v.dy * (h / 210),
              v.rx * scale,
              v.ry * scale,
              v.rot,
              -time * 2.1 + i * 0.85,
              vortexColor
            );
          });
        }

        const upperSep = Math.max(0, (displayUpperAoA - 10) / 24) * displayVortex;
        if (upperSep > 0.06) {
          const topVX = upperCenter.x + upperChord * 0.24;
          const topVY = upperCenter.y - h * 0.14;
          const upperVortices = [
            { dx: 6, dy: 6, rx: 7.5, ry: 5, rot: -30 },
            { dx: 24, dy: -8, rx: 9, ry: 6, rot: -20 },
            { dx: 42, dy: 2, rx: 8.5, ry: 5.5, rot: 12 },
            { dx: 58, dy: -16, rx: 9, ry: 6, rot: -25 },
          ];
          upperVortices.forEach((v, i) => {
            const scale = 0.55 + 0.55 * upperSep;
            drawVortexLoop(
              ctx,
              topVX + v.dx * (unit / 420),
              topVY + v.dy * (h / 210),
              v.rx * scale,
              v.ry * scale,
              v.rot,
              -time * 2.4 + i * 1.05,
              vortexColor
            );
          });
        }

        // Gambar sayap setelah streamlines supaya menutup garis dengan rapi
        drawAirfoilBody(ctx, lowerPts, s.isGreyArea);
        drawAirfoilBody(ctx, upperPts, s.isGreyArea);

        ctx.save();
        ctx.fillStyle = '#93c5fd';
        ctx.font = '700 10px ui-monospace, monospace';
        ctx.fillText(
          `MAINPLANE ${displayMainAoA.toFixed(1)}° • FLAP ${displayUpperAoA.toFixed(1)}°`,
          12,
          18
        );
        ctx.textAlign = 'right';
        ctx.fillStyle = s.effectiveOpen ? '#38bdf8' : '#fca5a5';
        ctx.fillText(`VORTEX ${Math.round(displayVortex * 100)}%`, w - 12, 18);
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

      <div style={{ height: '210px', background: '#07101d' }}>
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
