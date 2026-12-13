import React, { useEffect, useRef } from 'react';
import {
  MIN_DESIGN_LEVEL,
  MAX_DESIGN_LEVEL,
  SIDEPOD_DESIGNS,
} from '../../../engine/rdDesignEngine.js';

const BASE_POD_WIDTH = {
  zeropod: 0.16,
  aggressive_undercut: 0.42,
  downwash: 0.56,
  inwash_bathtub: 0.78,
};

function getSidepodTelemetry(sidepodDesign, sidepodLevel, allowance, airflowMode) {
  const baseFactor = BASE_POD_WIDTH[sidepodDesign] ?? 0.52;
  const levelNorm = Math.max(
    0,
    Math.min(1, (sidepodLevel - MIN_DESIGN_LEVEL) / (MAX_DESIGN_LEVEL - MIN_DESIGN_LEVEL))
  );
  // Higher packaging level slims the rear coke-bottle undercut slightly while keeping philosophy shape
  const widthFactor = Math.max(0.08, Math.min(1, baseFactor + (0.5 - levelNorm) * 0.12));
  const podWidthMm = Math.round(310 + widthFactor * 230);
  const isGreyArea = sidepodLevel > allowance;
  const meta = SIDEPOD_DESIGNS[sidepodDesign] || SIDEPOD_DESIGNS.downwash;

  let badgeLabel = 'BALANCED SIDEPOD';
  if (isGreyArea) badgeLabel = 'GREY AREA / OVER-ALLOWANCE';
  else if (sidepodDesign === 'zeropod') badgeLabel = 'ULTRA SLIM / ZEROPOD';
  else if (sidepodDesign === 'aggressive_undercut') badgeLabel = 'DEEP UNDERCUT / FLOOR SEAL';
  else if (sidepodDesign === 'inwash_bathtub') badgeLabel = 'WIDE BATHTUB / COOLING';

  const dragLabel =
    meta.dragDelta < 0
      ? 'Low Drag'
      : meta.dragDelta > 0
      ? 'High Drag'
      : 'Moderate';

  const coolLabel =
    meta.coolingDelta >= 3
      ? `Max Cooling (+${meta.coolingDelta}°C)`
      : meta.coolingDelta <= -3
      ? `Tight (${meta.coolingDelta}°C)`
      : `Balanced (${meta.coolingDelta >= 0 ? `+${meta.coolingDelta}` : meta.coolingDelta}°C)`;

  const wakeLabel =
    airflowMode === 'outwash'
      ? 'Wide Outwash Wake'
      : widthFactor < 0.3
      ? 'Clean Laminar Wake'
      : 'Tight Inwash Seal';

  return {
    widthFactor,
    levelNorm,
    podWidthMm,
    isGreyArea,
    badgeLabel,
    dragLabel,
    coolLabel,
    wakeLabel,
  };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
}

export default function SidepodTopViewVisualizer({
  sidepodDesign = 'downwash',
  sidepodLevel = 80,
  allowance = 90,
  airflowMode = 'inwash',
  teamColor = '#ef4444',
}) {
  const canvasRef = useRef(null);
  const stateRef = useRef({
    sidepodDesign,
    sidepodLevel,
    allowance,
    airflowMode,
    teamColor,
  });

  useEffect(() => {
    stateRef.current = {
      sidepodDesign,
      sidepodLevel,
      allowance,
      airflowMode,
      teamColor,
    };
  }, [sidepodDesign, sidepodLevel, allowance, airflowMode, teamColor]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const particles = Array.from({ length: 42 }, (_, i) => ({
      x: Math.random() * 760,
      yRatio: (i + 0.5) / 42,
      speed: 2.3 + Math.random() * 1.3,
      len: 10 + Math.random() * 10,
    }));

    let time = 0;
    let rafId = 0;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawStreamlines = (w, h, tel, mode) => {
      const cy = h * 0.5;
      const t = tel.widthFactor;
      const outwashMult = mode === 'outwash' ? 1.25 : 0.85;
      const sidepodDeflect = (12 + t * 30) * outwashMult;
      const rearZoneX = w * 0.34;

      for (const p of particles) {
        // Flow moves right-to-left (hitting nose on the right, exiting wake on the left)
        p.x -= p.speed * (1 + t * 0.2);
        if (p.x < -30) {
          p.x = w + 30;
        }

        const baseY = p.yRatio * h;
        const distFromCenter = baseY - cy;
        const absDist = Math.abs(distFromCenter);

        let offsetY = 0;
        if (absDist < 88) {
          const proximity = 1 - absDist / 88;
          const sign = distFromCenter >= 0 ? 1 : -1;
          const xNorm = Math.max(0, Math.min(1, p.x / w));
          const xInfluence = Math.sin(xNorm * Math.PI);
          // Inwash gently pinches flow back inward near rear coke-bottle
          const rearPinch = mode === 'inwash' && xNorm < 0.4 ? -0.22 : 0;
          offsetY = sign * proximity * sidepodDeflect * (0.62 * xInfluence + rearPinch);
        }

        const isWake = p.x < rearZoneX && absDist < 66 + t * 22;
        const jitterY = isWake
          ? Math.sin(time * 8 + p.x * 0.07 + p.yRatio * 18) *
            (1.1 + t * 2.8 + (tel.isGreyArea ? 1.6 : 0))
          : 0;

        const y = baseY + offsetY + jitterY;

        ctx.save();
        ctx.strokeStyle = isWake
          ? tel.isGreyArea
            ? `rgba(239, 68, 68, ${0.32 + t * 0.3})`
            : `rgba(245, 158, 11, ${0.24 + t * 0.28})`
          : 'rgba(56, 189, 248, 0.32)';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([p.len * 0.6, p.len * 0.4]);
        ctx.lineDashOffset = time * 26;
        ctx.beginPath();
        ctx.moveTo(p.x, y);
        ctx.lineTo(p.x + p.len, y);
        ctx.stroke();
        ctx.restore();
      }
    };

    const drawCar = (w, h, tel, accentColor) => {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const t = tel.widthFactor;

      const carLen = Math.min(w * 0.64, 430);
      const xLeft = cx - carLen * 0.5;
      const xRight = cx + carLen * 0.5;

      const coreHalfW = 14;
      const sidepodExtraW = 8 + t * 32;
      const sidepodHalfW = coreHalfW + sidepodExtraW;
      const floorHalfW = Math.max(sidepodHalfW + 6, 46);
      const fiaAllowanceHalfW = coreHalfW + 34;

      const frontTrackHalfW = 66;
      const rearTrackHalfW = 68;
      const frontAxleX = xRight - carLen * 0.17;
      const rearAxleX = xLeft + carLen * 0.2;

      // Centerline
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(xLeft - 36, cy);
      ctx.lineTo(xRight + 36, cy);
      ctx.stroke();
      ctx.restore();

      // Floor / Venturi undertray plate
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      drawRoundedRect(
        ctx,
        rearAxleX - 4,
        cy - floorHalfW,
        frontAxleX - rearAxleX - 38,
        floorHalfW * 2,
        6
      );
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // FIA Allowance envelope (dashed yellow guide)
      ctx.save();
      ctx.strokeStyle = tel.isGreyArea
        ? 'rgba(239, 68, 68, 0.7)'
        : 'rgba(250, 204, 21, 0.55)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(xRight - carLen * 0.37, cy - fiaAllowanceHalfW);
      ctx.lineTo(rearAxleX + 12, cy - fiaAllowanceHalfW);
      ctx.moveTo(xRight - carLen * 0.37, cy + fiaAllowanceHalfW);
      ctx.lineTo(rearAxleX + 12, cy + fiaAllowanceHalfW);
      ctx.stroke();
      ctx.restore();

      // Suspension Wishbones (fixed to track width)
      ctx.save();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      // Front
      ctx.moveTo(frontAxleX + 8, cy - 8);
      ctx.lineTo(frontAxleX, cy - frontTrackHalfW);
      ctx.moveTo(frontAxleX - 10, cy - 10);
      ctx.lineTo(frontAxleX, cy - frontTrackHalfW);
      ctx.moveTo(frontAxleX + 8, cy + 8);
      ctx.lineTo(frontAxleX, cy + frontTrackHalfW);
      ctx.moveTo(frontAxleX - 10, cy + 10);
      ctx.lineTo(frontAxleX, cy + frontTrackHalfW);
      // Rear
      ctx.moveTo(rearAxleX + 8, cy - 12);
      ctx.lineTo(rearAxleX, cy - rearTrackHalfW);
      ctx.moveTo(rearAxleX - 10, cy - 10);
      ctx.lineTo(rearAxleX, cy - rearTrackHalfW);
      ctx.moveTo(rearAxleX + 8, cy + 12);
      ctx.lineTo(rearAxleX, cy + rearTrackHalfW);
      ctx.moveTo(rearAxleX - 10, cy + 10);
      ctx.lineTo(rearAxleX, cy + rearTrackHalfW);
      ctx.stroke();
      ctx.restore();

      // Rear Wing
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      drawRoundedRect(ctx, xLeft + 4, cy - 46, 19, 92, 3);
      ctx.fill();
      ctx.stroke();

      // Bodywork & Dynamic Sidepod Contour
      const taperOffset = tel.levelNorm * 6;
      const rearWaistHalfW = coreHalfW + Math.max(2, t * 14 - taperOffset);
      ctx.fillStyle = '#172030';
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.8;

      ctx.beginPath();
      ctx.moveTo(xRight, cy - 6);
      ctx.lineTo(xRight - carLen * 0.34, cy - coreHalfW);
      ctx.lineTo(xRight - carLen * 0.38, cy - sidepodHalfW);
      ctx.bezierCurveTo(
        cx + carLen * 0.02,
        cy - sidepodHalfW - 2,
        cx - carLen * 0.16,
        cy - rearWaistHalfW,
        rearAxleX - 6,
        cy - coreHalfW
      );
      ctx.lineTo(xLeft + 22, cy - 7);
      ctx.lineTo(xLeft + 22, cy + 7);
      ctx.lineTo(rearAxleX - 6, cy + coreHalfW);
      ctx.bezierCurveTo(
        cx - carLen * 0.16,
        cy + rearWaistHalfW,
        cx + carLen * 0.02,
        cy + sidepodHalfW + 2,
        xRight - carLen * 0.38,
        cy + sidepodHalfW
      );
      ctx.lineTo(xRight - carLen * 0.34, cy + coreHalfW);
      ctx.lineTo(xRight, cy + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Highlighted Sidepod Contour
      const highlightColor = tel.isGreyArea ? '#ef4444' : accentColor || '#38bdf8';
      ctx.save();
      ctx.strokeStyle = highlightColor;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(xRight - carLen * 0.38, cy - sidepodHalfW);
      ctx.bezierCurveTo(
        cx + carLen * 0.02,
        cy - sidepodHalfW - 2,
        cx - carLen * 0.16,
        cy - rearWaistHalfW,
        rearAxleX - 6,
        cy - coreHalfW
      );
      ctx.moveTo(xRight - carLen * 0.38, cy + sidepodHalfW);
      ctx.bezierCurveTo(
        cx + carLen * 0.02,
        cy + sidepodHalfW + 2,
        cx - carLen * 0.16,
        cy + rearWaistHalfW,
        rearAxleX - 6,
        cy + coreHalfW
      );
      ctx.stroke();
      ctx.restore();

      // Cockpit & Halo
      ctx.fillStyle = '#090d14';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cx + 12, cy, 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Sidepod Width Dimension Readout (mm)
      const dimX = cx + 6;
      ctx.save();
      ctx.strokeStyle = tel.isGreyArea ? 'rgba(239, 68, 68, 0.85)' : 'rgba(56, 189, 248, 0.8)';
      ctx.fillStyle = tel.isGreyArea ? '#fca5a5' : '#bae6fd';
      ctx.font = 'bold 10.5px ui-monospace, SFMono-Regular, monospace';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(dimX, cy - coreHalfW);
      ctx.lineTo(dimX, cy - sidepodHalfW);
      ctx.moveTo(dimX, cy + coreHalfW);
      ctx.lineTo(dimX, cy + sidepodHalfW);
      ctx.stroke();
      ctx.fillText(`POD ${tel.podWidthMm} mm`, dimX + 6, cy - sidepodHalfW + 10);
      ctx.restore();

      // Front Wing
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      drawRoundedRect(ctx, xRight - 14, cy - 72, 16, 144, 4);
      ctx.fill();
      ctx.stroke();

      // Fixed-Track 4 Tyres (front slightly narrower than rear)
      const wheels = [
        [frontAxleX, cy - frontTrackHalfW, 22, 11],
        [frontAxleX, cy + frontTrackHalfW, 22, 11],
        [rearAxleX, cy - rearTrackHalfW, 24, 14],
        [rearAxleX, cy + rearTrackHalfW, 24, 14],
      ];
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
      for (const [wx, wy, ww, wh] of wheels) {
        ctx.beginPath();
        drawRoundedRect(ctx, wx - ww * 0.5, wy - wh * 0.5, ww, wh, 2.5);
        ctx.fill();
        ctx.stroke();
      }
    };

    const loop = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w > 0 && h > 0) {
        time += 0.016;
        const s = stateRef.current;
        const tel = getSidepodTelemetry(
          s.sidepodDesign,
          s.sidepodLevel,
          s.allowance,
          s.airflowMode
        );
        ctx.clearRect(0, 0, w, h);
        drawStreamlines(w, h, tel, s.airflowMode);
        drawCar(w, h, tel, s.teamColor);
      }
      rafId = window.requestAnimationFrame(loop);
    };

    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const tel = getSidepodTelemetry(sidepodDesign, sidepodLevel, allowance, airflowMode);

  return (
    <div
      style={{
        background: 'var(--clr-bg-elevated)',
        border: `1px solid ${tel.isGreyArea ? 'var(--clr-status-red)' : 'var(--clr-border-subtle)'}`,
        borderRadius: 'var(--rm-radius-sharp)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
          padding: '10px 12px',
          borderBottom: '1px solid var(--clr-border-subtle)',
          background: 'rgba(255, 255, 255, 0.02)',
        }}
      >
        <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--clr-heading)' }}>
          Top View CFD — Geometri Sidepod ({tel.podWidthMm} mm)
        </span>
        <span className={`rm-tag ${tel.isGreyArea ? 'rm-tag-danger' : 'rm-tag-info'}`}>
          {tel.badgeLabel}
        </span>
      </div>

      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '220px',
          background:
            'radial-gradient(circle at 50% 50%, rgba(56, 189, 248, 0.06), transparent 70%), repeating-linear-gradient(0deg, transparent, transparent 23px, rgba(148, 163, 184, 0.05) 24px), repeating-linear-gradient(90deg, transparent, transparent 23px, rgba(148, 163, 184, 0.05) 24px)',
        }}
      >
        <canvas
          ref={canvasRef}
          aria-label={`Visualisasi Top View Sidepod ${tel.podWidthMm} mm`}
          style={{ width: '100%', height: '100%', display: 'block' }}
        />
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))',
          gap: '8px',
          padding: '10px 12px',
          borderTop: '1px solid var(--clr-border-subtle)',
          background: 'var(--clr-bg-primary)',
        }}
      >
        <div>
          <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', textTransform: 'uppercase' }}>
            Drag / Hambatan Aero
          </div>
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--clr-heading)' }}>
            {tel.dragLabel}
          </div>
        </div>
        <div>
          <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', textTransform: 'uppercase' }}>
            Cooling / Packaging
          </div>
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--clr-heading)' }}>
            {tel.coolLabel}
          </div>
        </div>
        <div>
          <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', textTransform: 'uppercase' }}>
            Wake / Dirty Air
          </div>
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--clr-heading)' }}>
            {tel.wakeLabel}
          </div>
        </div>
      </div>
    </div>
  );
}
