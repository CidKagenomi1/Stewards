import React, { useEffect, useRef } from 'react';

function traceAirfoilPath(ctx, chordLen, camberRatio) {
  const steps = 48;
  const thickness = chordLen * 0.145;
  const camber = chordLen * camberRatio;

  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    const yc = 4 * camber * u * (1 - u);
    const yt = thickness * Math.sin(Math.PI * Math.pow(u, 0.72)) * (1 - 0.25 * u);
    const x = u * chordLen;
    const y = -(yc + yt * 0.65);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i -= 1) {
    const u = i / steps;
    const yc = 4 * camber * u * (1 - u);
    const yb = thickness * Math.sin(Math.PI * Math.pow(u, 0.72)) * 0.35;
    const x = u * chordLen;
    const y = -(yc - yb);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function getVariantLabel(variant) {
  if (variant === 'rear') return 'REAR WING AoA';
  if (variant === 'airflow') return 'AIRFLOW DEFLECTION';
  return 'FRONT WING AoA';
}

export default function AeroAngleVisualizer({
  angleDeg = 15,
  allowanceDeg = 17.5,
  committedDeg = null,
  isGreyArea = false,
  variant = 'front',
}) {
  const canvasRef = useRef(null);
  const stateRef = useRef({
    angleDeg,
    allowanceDeg,
    committedDeg,
    isGreyArea,
    variant,
  });

  useEffect(() => {
    stateRef.current = {
      angleDeg,
      allowanceDeg,
      committedDeg,
      isGreyArea,
      variant,
    };
  }, [angleDeg, allowanceDeg, committedDeg, isGreyArea, variant]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let displayAngle = Number(stateRef.current.angleDeg) || 15;
    let phase = 0;
    let rafId = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawBackgroundAndFlow = (w, h, activeDeg, fiaLimit, time, greyFlag) => {
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, '#092542');
      bgGrad.addColorStop(0.55, '#08355e');
      bgGrad.addColorStop(1, '#061d36');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const pivotX = w * 0.2;
      const pivotY = h * 0.72;
      const overLimit = greyFlag || activeDeg > fiaLimit;

      const lineCount = 5;
      for (let l = 0; l < lineCount; l += 1) {
        const baseY = h * (0.2 + l * 0.14);
        ctx.save();
        ctx.beginPath();
        for (let x = 0; x <= w; x += 12) {
          const distFactor = Math.exp(-Math.pow((baseY - pivotY) / 95, 2));
          const hump = Math.exp(-Math.pow((x - (pivotX + 75)) / 115, 2));
          const liftY = -distFactor * hump * (14 + activeDeg * 0.9);
          const ripple =
            Math.sin(x * 0.025 - time * 2.4 + l) * (overLimit && l >= 2 ? 3.2 : 1.1);
          const y = baseY + liftY + ripple;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        ctx.strokeStyle =
          l === 2
            ? overLimit
              ? 'rgba(251, 191, 36, 0.65)'
              : 'rgba(125, 211, 252, 0.55)'
            : 'rgba(56, 189, 248, 0.22)';
        ctx.lineWidth = l === 2 ? 2 : 1.25;
        ctx.setLineDash(l === 2 ? [10, 7] : []);
        ctx.lineDashOffset = -time * 26;
        ctx.stroke();
        ctx.restore();
      }
    };

    const draw = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w > 0 && h > 0) {
        const s = stateRef.current;
        const targetAngle = Math.max(2, Math.min(24, Number(s.angleDeg) || 15));
        const fiaLimit = Math.max(2, Math.min(24, Number(s.allowanceDeg) || 17.5));
        const committed =
          s.committedDeg !== null && s.committedDeg !== undefined
            ? Math.max(2, Math.min(24, Number(s.committedDeg)))
            : null;
        const overLimit = Boolean(s.isGreyArea || displayAngle > fiaLimit);

        phase += 0.016;
        displayAngle += (targetAngle - displayAngle) * 0.18;

        drawBackgroundAndFlow(w, h, displayAngle, fiaLimit, phase, s.isGreyArea);

        const pivotX = w * 0.2;
        const pivotY = h * 0.72;
        const chordLen = Math.min(w * 0.46, 185);
        const angleRad = (-displayAngle * Math.PI) / 180;
        const limitRad = (-fiaLimit * Math.PI) / 180;

        const isSevere = displayAngle > fiaLimit + 2.5;
        const sectorColor = isSevere
          ? 'rgba(239, 68, 68, 0.36)'
          : overLimit
          ? 'rgba(245, 158, 11, 0.36)'
          : 'rgba(234, 179, 8, 0.28)';

        // Horizontal red reference line
        ctx.save();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pivotX - 10, pivotY);
        ctx.lineTo(pivotX + chordLen + 36, pivotY);
        ctx.stroke();

        // Angle wedge sector between 0° and active angle
        const arcR = chordLen * 0.56;
        ctx.fillStyle = sectorColor;
        ctx.beginPath();
        ctx.moveTo(pivotX, pivotY);
        ctx.arc(pivotX, pivotY, arcR, 0, angleRad, angleRad < 0);
        ctx.closePath();
        ctx.fill();

        // Committed angle dotted ghost ray (when draft differs from committed)
        if (committed !== null && Math.abs(committed - displayAngle) >= 0.1) {
          const comRad = (-committed * Math.PI) / 180;
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.moveTo(pivotX, pivotY);
          ctx.lineTo(
            pivotX + Math.cos(comRad) * (chordLen + 8),
            pivotY + Math.sin(comRad) * (chordLen + 8)
          );
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Dashed yellow FIA Allowance ray + label
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(pivotX, pivotY);
        ctx.lineTo(
          pivotX + Math.cos(limitRad) * (chordLen + 24),
          pivotY + Math.sin(limitRad) * (chordLen + 24)
        );
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#fde047';
        ctx.font = '700 10.5px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText(
          `FIA ${fiaLimit.toFixed(1)}°`,
          Math.min(w - 64, pivotX + Math.cos(limitRad) * (chordLen * 0.8) + 6),
          Math.max(28, pivotY + Math.sin(limitRad) * (chordLen * 0.8) - 6)
        );

        // Active angle readout inside sector
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 12.5px ui-monospace, SFMono-Regular, monospace';
        const midRad = angleRad * 0.5;
        ctx.fillText(
          `${displayAngle.toFixed(1)}°`,
          pivotX + Math.cos(midRad) * (arcR * 0.62) - 12,
          pivotY + Math.sin(midRad) * (arcR * 0.62) + 4
        );
        ctx.restore();

        // Smooth rotating cambered airfoil + trailing-edge vortex spiral
        ctx.save();
        ctx.translate(pivotX, pivotY);
        ctx.rotate(angleRad);

        const foilGrad = ctx.createLinearGradient(0, -24, 0, 12);
        foilGrad.addColorStop(0, '#f8fafc');
        foilGrad.addColorStop(1, '#cbd5e1');
        ctx.fillStyle = foilGrad;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;

        traceAirfoilPath(ctx, chordLen, 0.065);
        ctx.fill();
        ctx.stroke();

        // Thin red inner chord line
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(chordLen, 0);
        ctx.stroke();

        // Animated trailing-edge spiral vortex
        const tipX = chordLen + 14;
        const tipY = -4;
        const vortexAlpha = Math.min(0.78, Math.max(0.15, (displayAngle - 8) / 18));
        ctx.strokeStyle = overLimit
          ? `rgba(252, 165, 165, ${vortexAlpha})`
          : `rgba(186, 230, 253, ${vortexAlpha})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 3.2; a += 0.25) {
          const r = 2.5 + a * 1.45 + Math.sin(phase * 6 + a) * 0.8;
          const vx = tipX + 8 + Math.cos(a - phase * 5) * r;
          const vy = tipY + Math.sin(a - phase * 5) * r;
          if (a === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.stroke();
        ctx.restore();

        // Top HUD labels
        ctx.save();
        ctx.fillStyle = '#bae6fd';
        ctx.font = '700 10px ui-sans-serif, system-ui, sans-serif';
        ctx.fillText(getVariantLabel(s.variant), 12, 18);

        ctx.textAlign = 'right';
        ctx.fillStyle = overLimit ? '#fca5a5' : '#86efac';
        ctx.fillText(overLimit ? 'GREY AREA • STALL' : 'ALIRAN STABIL', w - 12, 18);
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(draw);
    };

    window.addEventListener('resize', resize);
    resize();
    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const clampedDisplay = Number(angleDeg) || 15;

  return (
    <div
      style={{
        borderRadius: 'var(--rm-radius-sharp)',
        overflow: 'hidden',
        border: `1px solid ${isGreyArea ? 'var(--clr-status-red)' : 'rgba(56, 189, 248, 0.35)'}`,
        background: '#061d36',
        height: '176px',
      }}
    >
      <canvas
        ref={canvasRef}
        aria-label={`Visualisasi sudut aerodinamika ${clampedDisplay.toFixed(1)} derajat`}
        style={{ width: '100%', height: '100%', display: 'block' }}
      />
    </div>
  );
}
