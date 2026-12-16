import React, { useEffect, useRef } from 'react';
import {
  MIN_DESIGN_LEVEL,
  MAX_DESIGN_LEVEL,
  SIDEPOD_DESIGNS,
} from '../../../engine/rdDesignEngine.js';

const BASE_POD_MM = {
  zeropod: 310,
  aggressive_undercut: 410,
  downwash: 440,
  inwash_bathtub: 510,
};

function getSidepodTelemetry(sidepodDesign, sidepodLevel, allowance, airflowMode) {
  const baseMm = BASE_POD_MM[sidepodDesign] ?? 440;
  const levelNorm = Math.max(
    0,
    Math.min(1, (sidepodLevel - MIN_DESIGN_LEVEL) / (MAX_DESIGN_LEVEL - MIN_DESIGN_LEVEL))
  );
  const podWidthMm = Math.max(
    260,
    Math.min(580, Math.round(baseMm + (0.5 - levelNorm) * 90))
  );
  const norm = (podWidthMm - 260) / (580 - 260);
  const isGreyArea = sidepodLevel > allowance;
  const meta = SIDEPOD_DESIGNS[sidepodDesign] || SIDEPOD_DESIGNS.downwash;

  let badgeLabel = 'DOWNWASH SIDEPOD';
  if (isGreyArea) badgeLabel = 'GREY AREA / OVER-ALLOWANCE';
  else if (sidepodDesign === 'zeropod') badgeLabel = 'ZEROPOD SIDEPOD';
  else if (sidepodDesign === 'aggressive_undercut') badgeLabel = 'AGGRESSIVE UNDERCUT';
  else if (sidepodDesign === 'inwash_bathtub') badgeLabel = 'INWASH BATHTUB';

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
      : norm < 0.3
      ? 'Clean Laminar Wake'
      : 'Tight Inwash Seal';

  return {
    podWidthMm,
    norm,
    isGreyArea,
    badgeLabel,
    dragLabel,
    coolLabel,
    wakeLabel,
  };
}

export default function SidepodTopViewVisualizer({
  sidepodDesign = 'downwash',
  sidepodLevel = 80,
  allowance = 90,
  airflowMode = 'inwash',
  teamColor = '#e10600',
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

    const streaks = Array.from({ length: 28 }, (_, i) => ({
      x: Math.random() * 900,
      yRatio: (25 + ((i * 37) % 240)) / 290,
      len: 12 + (i % 4) * 7,
      speed: 1.8 + (i % 5) * 0.45,
      isAmber: i % 5 === 0,
    }));

    let rafId = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawStreaks = (w, h, tel, mode) => {
      const cy = h * 0.5;
      const outwashMult = mode === 'outwash' ? 1.25 : 0.85;
      const deflect = (10 + tel.norm * 36) * outwashMult;

      for (const s of streaks) {
        // Right-to-left CFD airflow (inlet on right -> wake on left)
        s.x -= s.speed;
        if (s.x < -25) s.x = w + 25;

        const baseY = s.yRatio * h;
        const dy = baseY - cy;
        const absDy = Math.abs(dy);
        let offset = 0;

        if (absDy < 95 && s.x > w * 0.25 && s.x < w * 0.75) {
          const factor =
            (1 - absDy / 95) * Math.sin(((s.x - w * 0.25) / (w * 0.5)) * Math.PI);
          offset = (dy >= 0 ? 1 : -1) * deflect * 0.45 * factor;
        }

        ctx.strokeStyle = s.isAmber
          ? tel.isGreyArea
            ? 'rgba(239, 68, 68, 0.45)'
            : 'rgba(245, 158, 11, 0.35)'
          : 'rgba(56, 189, 248, 0.25)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(s.x, baseY + offset);
        ctx.lineTo(s.x + s.len, baseY + offset);
        ctx.stroke();
      }
    };

    const drawCarChassisTopView = (w, h, tel, mode, color) => {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const scale = Math.max(0.72, Math.min(1.08, w / 560));

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      const accent = color || '#e10600';
      const maxSpread = 18 + tel.norm * 58;

      // 1. Underfloor / Floor Edge Wing Silhouette
      const floorHalfW = Math.max(54, Math.min(82, maxSpread + 8));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(86, -20);
      ctx.lineTo(74, -floorHalfW);
      ctx.lineTo(-108, -floorHalfW * 0.88);
      ctx.lineTo(-124, -22);
      ctx.lineTo(-124, 22);
      ctx.lineTo(-108, floorHalfW * 0.88);
      ctx.lineTo(74, floorHalfW);
      ctx.lineTo(86, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 2. Suspension Wishbones (Front & Rear)
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      for (const dir of [-1, 1]) {
        // Front wishbones
        ctx.beginPath();
        ctx.moveTo(138, dir * 12);
        ctx.lineTo(126, dir * 64);
        ctx.moveTo(106, dir * 14);
        ctx.lineTo(126, dir * 64);
        // Rear wishbones
        ctx.moveTo(-118, dir * 14);
        ctx.lineTo(-132, dir * 66);
        ctx.moveTo(-148, dir * 12);
        ctx.lineTo(-132, dir * 66);
        ctx.stroke();
      }

      // 3. Four Tyres (Front & Rear)
      const drawTyre = (tx, ty, tw, th) => {
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(tx - tw / 2, ty - th / 2, tw, th, 4);
        ctx.fill();
        ctx.stroke();
        // Subtle tyre compound stripe
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(tx - tw / 2 + 4, ty);
        ctx.lineTo(tx + tw / 2 - 4, ty);
        ctx.stroke();
      };

      for (const dir of [-1, 1]) {
        drawTyre(126, dir * 68, 42, 20);
        drawTyre(-132, dir * 70, 46, 23);
      }

      // 4. Front Wing & Endplates (Right)
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(192, -80);
      ctx.lineTo(206, -72);
      ctx.lineTo(206, 72);
      ctx.lineTo(192, 80);
      ctx.lineTo(172, 78);
      ctx.lineTo(172, -78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Front wing endplate fins
      ctx.fillStyle = accent;
      ctx.fillRect(172, -81, 32, 4);
      ctx.fillRect(172, 77, 32, 4);

      // 5. Rear Wing & Endplates (Left)
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-194, -52, 26, 104, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.fillRect(-195, -54, 28, 3.5);
      ctx.fillRect(-195, 50.5, 28, 3.5);

      // 6. Central Monocoque, Nosecone & Engine Cover Spine
      ctx.fillStyle = '#1f2937';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(204, 0);
      ctx.quadraticCurveTo(188, -11, 140, -14);
      ctx.lineTo(75, -18);
      ctx.lineTo(-105, -16);
      ctx.lineTo(-168, -8);
      ctx.lineTo(-168, 8);
      ctx.lineTo(-105, 16);
      ctx.lineTo(75, 18);
      ctx.lineTo(140, 14);
      ctx.quadraticCurveTo(188, 11, 204, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 7. Cockpit Opening, Driver Helmet & Halo
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.ellipse(24, 0, 26, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Driver helmet
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(14, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(15, -4, 4, 8);

      // Halo Y-frame
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(52, 0);
      ctx.lineTo(30, 0);
      ctx.moveTo(32, 0);
      ctx.quadraticCurveTo(14, -12, -4, -12);
      ctx.moveTo(32, 0);
      ctx.quadraticCurveTo(14, 12, -4, 12);
      ctx.stroke();

      // Engine cover spine stripe
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(-162, 0);
      ctx.stroke();

      ctx.restore();
    };

    const drawSidepodsOnly = (w, h, tel, mode) => {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const maxSpread = 18 + tel.norm * 58;

      const frontX = cx + Math.min(82, w * 0.14);
      const rearX = cx - Math.min(104, w * 0.18);
      const midX = cx - 6;

      // Centerline & vertical POD width callout
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(rearX - 45, cy);
      ctx.lineTo(frontX + 45, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = tel.isGreyArea
        ? 'rgba(239, 68, 68, 0.6)'
        : 'rgba(56, 189, 248, 0.45)';
      ctx.beginPath();
      ctx.moveTo(midX, cy - maxSpread);
      ctx.lineTo(midX, cy + maxSpread);
      ctx.stroke();

      ctx.fillStyle = tel.isGreyArea ? '#fca5a5' : '#cbd5e1';
      ctx.font = '600 11px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(`POD ${tel.podWidthMm} mm`, midX + 8, cy - maxSpread + 13);
      ctx.restore();

      let inletSpread = maxSpread * 0.88;
      let bellySpread = maxSpread;
      let rearSpread = maxSpread * 0.32;
      let ctrl1Y = maxSpread * 1.04;
      let ctrl2Y = maxSpread * 0.72;

      if (mode === 'inwash_bathtub') {
        inletSpread = maxSpread * 0.95;
        bellySpread = maxSpread;
        rearSpread = maxSpread * 0.45;
        ctrl1Y = maxSpread * 1.08;
        ctrl2Y = maxSpread * 0.92;
      } else if (mode === 'zeropod') {
        inletSpread = maxSpread * 0.55;
        bellySpread = maxSpread * 0.65;
        rearSpread = maxSpread * 0.2;
        ctrl1Y = maxSpread * 0.65;
        ctrl2Y = maxSpread * 0.35;
      } else if (mode === 'aggressive_undercut') {
        inletSpread = maxSpread * 0.92;
        bellySpread = maxSpread;
        rearSpread = maxSpread * 0.25;
        ctrl1Y = maxSpread * 0.85;
        ctrl2Y = maxSpread * 0.45;
      }

      const contourColor = tel.isGreyArea ? '#ef4444' : '#f59e0b';

      for (const dir of [-1, 1]) {
        const yInlet = cy + dir * inletSpread;
        const yRear = cy + dir * rearSpread;
        const yC1 = cy + dir * ctrl1Y;
        const yC2 = cy + dir * ctrl2Y;

        // Sidepod module fill
        ctx.fillStyle = 'rgba(30, 41, 59, 0.75)';
        ctx.beginPath();
        ctx.moveTo(frontX, cy + dir * 16);
        ctx.lineTo(frontX - 10, yInlet);
        ctx.bezierCurveTo(frontX - 55, yC1, rearX + 45, yC2, rearX, yRear);
        ctx.lineTo(rearX, cy + dir * 16);
        ctx.closePath();
        ctx.fill();

        // Main CFD outer contour
        ctx.strokeStyle = contourColor;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(frontX - 10, yInlet);
        ctx.bezierCurveTo(frontX - 55, yC1, rearX + 45, yC2, rearX, yRear);
        ctx.stroke();

        // Inner flow channel detail (bathtub / undercut)
        ctx.save();
        ctx.strokeStyle =
          mode === 'inwash_bathtub'
            ? 'rgba(59, 130, 246, 0.75)'
            : 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1.3;
        ctx.setLineDash(mode === 'aggressive_undercut' ? [5, 4] : []);
        ctx.beginPath();
        ctx.moveTo(frontX - 14, cy + dir * (inletSpread * 0.65));
        ctx.quadraticCurveTo(
          midX,
          cy + dir * (bellySpread * 0.72),
          rearX + 12,
          cy + dir * (rearSpread * 0.8)
        );
        ctx.stroke();
        ctx.restore();
      }
    };

    const frame = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w > 0 && h > 0) {
        const s = stateRef.current;
        const tel = getSidepodTelemetry(
          s.sidepodDesign,
          s.sidepodLevel,
          s.allowance,
          s.airflowMode
        );
        ctx.clearRect(0, 0, w, h);
        drawStreaks(w, h, tel, s.airflowMode);
        drawCarChassisTopView(w, h, tel, s.sidepodDesign, s.teamColor);
        drawSidepodsOnly(w, h, tel, s.sidepodDesign);
      }
      rafId = window.requestAnimationFrame(frame);
    };

    window.addEventListener('resize', resize);
    resize();
    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.removeEventListener('resize', resize);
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
            'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px), #0c131f',
          backgroundSize: '28px 28px',
        }}
      >
        <canvas
          ref={canvasRef}
          aria-label={`Visualisasi Top View Geometri Sidepod ${tel.podWidthMm} mm`}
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
