import React, { useEffect, useRef } from 'react';

function traceAirfoilPath(ctx, chordLen, camberRatio) {
  const steps = 56;
  const maxThick = chordLen * 0.125;
  const camber = chordLen * camberRatio;

  ctx.beginPath();
  // Permukaan atas (pressure side): dari leading edge (u = 0) ke trailing edge (u = 1)
  for (let i = 0; i <= steps; i += 1) {
    const u = i / steps;
    // Camber negatif agar sayap melengkung ke bawah (inverted F1 downforce airfoil)
    const yc = -4 * camber * u * (1 - u);
    const yt =
      maxThick *
      0.75 *
      (0.2969 * Math.sqrt(u) -
        0.126 * u -
        0.3516 * u * u +
        0.2843 * Math.pow(u, 3) -
        0.1036 * Math.pow(u, 4)) *
      (1 - u);
    const x = u * chordLen;
    const y = -(yc + yt);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }

  // Permukaan bawah (suction side melengkung ke bawah): kembali ke leading edge
  for (let i = steps; i >= 0; i -= 1) {
    const u = i / steps;
    const yc = -4 * camber * u * (1 - u);
    const yb =
      maxThick *
      1.25 *
      (0.2969 * Math.sqrt(u) -
        0.126 * u -
        0.3516 * u * u +
        0.2843 * Math.pow(u, 3) -
        0.1036 * Math.pow(u, 4)) *
      (1 - u);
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
  compact = false,
  height = null,
}) {
  const canvasRef = useRef(null);
  const stateRef = useRef({
    angleDeg,
    allowanceDeg,
    committedDeg,
    isGreyArea,
    variant,
    compact,
  });

  useEffect(() => {
    stateRef.current = {
      angleDeg,
      allowanceDeg,
      committedDeg,
      isGreyArea,
      variant,
      compact,
    };
  }, [angleDeg, allowanceDeg, committedDeg, isGreyArea, variant, compact]);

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

    const drawBackgroundAndFlow = (w, h, activeDeg, fiaLimit, time, greyFlag, isCompactMode) => {
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, '#092542');
      bgGrad.addColorStop(0.55, '#08355e');
      bgGrad.addColorStop(1, '#061d36');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const pivotX = w * (isCompactMode ? 0.14 : 0.18);
      const pivotY = h * (isCompactMode ? 0.8 : 0.75);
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
        const dpr = window.devicePixelRatio || 1;
        const targetW = Math.max(1, Math.floor(w * dpr));
        const targetH = Math.max(1, Math.floor(h * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        const s = stateRef.current;
        const isCompact = Boolean(s.compact);
        const targetAngle = Math.max(2, Math.min(24, Number(s.angleDeg) || 15));
        const fiaLimit = Math.max(2, Math.min(24, Number(s.allowanceDeg) || 17.5));
        const committed =
          s.committedDeg !== null && s.committedDeg !== undefined
            ? Math.max(2, Math.min(24, Number(s.committedDeg)))
            : null;
        const overLimit = Boolean(s.isGreyArea || displayAngle > fiaLimit);

        phase += 0.016;
        displayAngle += (targetAngle - displayAngle) * 0.18;

        drawBackgroundAndFlow(w, h, displayAngle, fiaLimit, phase, s.isGreyArea, isCompact);

        const pivotX = w * (isCompact ? 0.14 : 0.18);
        const pivotY = h * (isCompact ? 0.8 : 0.75);
        const chordLen = isCompact ? Math.min(w * 0.46, 126) : Math.min(w * 0.48, 200);
        const angleRad = (-displayAngle * Math.PI) / 180;
        const limitRad = (-fiaLimit * Math.PI) / 180;

        const isSevere = displayAngle > fiaLimit + 2.5;
        const sectorColor = isSevere
          ? 'rgba(239, 68, 68, 0.36)'
          : overLimit
          ? 'rgba(245, 158, 11, 0.36)'
          : 'rgba(234, 179, 8, 0.28)';

        // Garis referensi horizontal merah
        ctx.save();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pivotX - 10, pivotY);
        ctx.lineTo(pivotX + chordLen + 42, pivotY);
        ctx.stroke();

        // Sektor sudut antara 0° dan sudut aktif
        const arcR = chordLen * 0.54;
        ctx.fillStyle = sectorColor;
        ctx.beginPath();
        ctx.moveTo(pivotX, pivotY);
        ctx.arc(pivotX, pivotY, arcR, 0, angleRad, angleRad < 0);
        ctx.closePath();
        ctx.fill();

        // Garis putus-putus sudut yang sudah di-commit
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

        // Garis batas FIA + label diposisikan di luar ujung sayap agar tidak tumpang tindih
        const limitTipX = pivotX + Math.cos(limitRad) * (chordLen + 18);
        const limitTipY = pivotY + Math.sin(limitRad) * (chordLen + 18);

        ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(pivotX, pivotY);
        ctx.lineTo(limitTipX, limitTipY);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#fde047';
        ctx.font = `700 ${isCompact ? 9 : 10.5}px ui-monospace, SFMono-Regular, monospace`;
        ctx.fillText(
          `FIA ${fiaLimit.toFixed(1)}°`,
          Math.min(w - (isCompact ? 56 : 72), limitTipX + 4),
          Math.max(isCompact ? 24 : 30, limitTipY - 3)
        );

        // Label derajat sudut aktif di luar busur agar tidak menabrak airfoil
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${isCompact ? 10 : 12}px ui-monospace, SFMono-Regular, monospace`;
        ctx.textBaseline = 'middle';
        const midRad = angleRad * 0.5;
        const labelR = arcR + (isCompact ? 12 : 16);
        ctx.fillText(
          `${displayAngle.toFixed(1)}°`,
          pivotX + Math.cos(midRad) * labelR,
          pivotY + Math.sin(midRad) * labelR
        );
        ctx.restore();

        // Hitung posisi ujung ekor (trailing edge) di koordinat canvas
        const trailingX = pivotX + Math.cos(angleRad) * chordLen;
        const trailingY = pivotY + Math.sin(angleRad) * chordLen;

        // Profil airfoil berotasi
        ctx.save();
        ctx.translate(pivotX, pivotY);
        ctx.rotate(angleRad);

        const foilGrad = ctx.createLinearGradient(0, -24, 0, 12);
        foilGrad.addColorStop(0, '#f8fafc');
        foilGrad.addColorStop(1, '#cbd5e1');
        ctx.fillStyle = foilGrad;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;

        traceAirfoilPath(ctx, chordLen, 0.055);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Spiral vortex di belakang trailing edge (koordinat canvas agar tidak ikut terangkat terlalu tinggi)
        const vortexAlpha = Math.min(0.8, Math.max(0.18, (displayAngle - 7) / 17));
        const vortexCenterX = trailingX + 16;
        const vortexCenterY = trailingY - 4;
        ctx.save();
        ctx.strokeStyle = overLimit
          ? `rgba(252, 165, 165, ${vortexAlpha})`
          : `rgba(186, 230, 253, ${vortexAlpha})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 3.2; a += 0.25) {
          const r = 2.2 + a * 1.35 + Math.sin(phase * 6 + a) * 0.7;
          const vx = vortexCenterX + Math.cos(a - phase * 5) * r;
          const vy = vortexCenterY + Math.sin(a - phase * 5) * r;
          if (a === 0) ctx.moveTo(vx, vy);
          else ctx.lineTo(vx, vy);
        }
        ctx.stroke();
        ctx.restore();

        // Label HUD atas
        ctx.save();
        ctx.fillStyle = '#bae6fd';
        ctx.font = `700 ${isCompact ? 9 : 10}px ui-sans-serif, system-ui, sans-serif`;
        ctx.fillText(
          `${getVariantLabel(s.variant)} · ${displayAngle.toFixed(1)}°`,
          isCompact ? 8 : 12,
          isCompact ? 14 : 18
        );

        ctx.textAlign = 'right';
        ctx.fillStyle = overLimit ? '#fca5a5' : '#86efac';
        ctx.fillText(overLimit ? 'GREY AREA' : 'STABIL', w - (isCompact ? 8 : 12), isCompact ? 14 : 18);
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(draw);
    };

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (observer) observer.observe(canvas);
    window.addEventListener('resize', resize);
    resize();
    rafId = window.requestAnimationFrame(draw);

    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const clampedDisplay = Number(angleDeg) || 15;
  const resolvedHeight = height != null ? height : compact ? 104 : 176;

  return (
    <div
      style={{
        borderRadius: 'var(--rm-radius-sharp)',
        overflow: 'hidden',
        border: `1px solid ${isGreyArea ? 'var(--clr-status-red)' : 'rgba(56, 189, 248, 0.35)'}`,
        background: compact ? 'rgba(6, 29, 54, 0.88)' : '#061d36',
        height: typeof resolvedHeight === 'number' ? `${resolvedHeight}px` : resolvedHeight,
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
