import {
  AIRFLOW_MODES,
  SIDEPOD_DESIGNS,
  CHASSIS_SUSPENSION_PARTS,
  SYSTEM_GEARBOX_PARTS,
  SYSTEM_BATTERY_PARTS,
  ensureTeamCarDesign,
  evaluateCarDesign,
  formatSubsystemMetric,
  formatSubsystemDelta,
} from '../engine/rdDesignEngine.js';

const DEPT_LABELS = {
  engine: 'UNIT TENAGA (MESIN)',
  aero: 'AERODINAMIKA',
  chassis: 'SASIS & SUSPENSI',
  reliability: 'RELIABILITAS',
  system: 'SISTEM (ECU & ENERGY)',
};

const BASE_POD_WIDTH = {
  zeropod: 0.16,
  aggressive_undercut: 0.42,
  downwash: 0.56,
  inwash_bathtub: 0.78,
};

export const POSTER_CAR_ASSETS = {
  hero: 'assets/f1-pre2021-hero.webp',
  topdown: 'assets/f1-pre2021-topdown.webp',
};

const imageCache = new Map();

export function getPosterCarAssetPath(department) {
  const rawBase = import.meta?.env?.BASE_URL || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const relPath = department === 'chassis' ? POSTER_CAR_ASSETS.topdown : POSTER_CAR_ASSETS.hero;
  return `${base}${relPath}`;
}

export function loadPosterCarImage(src) {
  if (!src || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }
  if (imageCache.has(src)) {
    return imageCache.get(src);
  }

  const promise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
    img.onerror = () => resolve(null);
    img.src = src;
  });

  imageCache.set(src, promise);
  return promise;
}

function sanitizeSlug(text) {
  return String(text || 'team')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'team';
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

/**
 * Build a pure structured specification object for rendering an F1 R&D upgrade poster.
 */
export function buildUpgradePosterSpec({
  team,
  report,
  regulations = {},
  season = 1,
}) {
  const safeTeam = team || {};
  const safeReport = report || {};
  const design = ensureTeamCarDesign(safeTeam);
  const evalRes = evaluateCarDesign(design, regulations);
  const dom = evalRes.dominantStats;
  const avgPerf = Math.round((dom.engine + dom.aero + dom.reliability + dom.chassis) / 4);

  const dept = safeReport.department || 'aero';
  const round = safeReport.completedAtRace ?? safeReport.startedAtRace ?? 1;
  const filename = `steward-upgrade-${sanitizeSlug(safeTeam.name)}-${sanitizeSlug(dept)}-s${season}-r${round}.png`;

  const changeLines = [];
  if (Array.isArray(safeReport.philosophyChanges)) {
    for (const p of safeReport.philosophyChanges) {
      if (p?.label) changeLines.push(p.label);
    }
  }
  if (Array.isArray(safeReport.changes)) {
    for (const c of safeReport.changes) {
      if (!c?.subId) continue;
      const fromText = formatSubsystemMetric(c.subId, c.from);
      const toText = formatSubsystemMetric(c.subId, c.to);
      const deltaText = formatSubsystemDelta(c.subId, c.from, c.to);
      changeLines.push(`${c.label || c.subId}: ${fromText} → ${toText} (${deltaText})`);
    }
  }
  if (changeLines.length === 0 && safeReport.label) {
    changeLines.push(safeReport.label);
  }

  const sidepodMeta = SIDEPOD_DESIGNS[design.chassis.sidepodDesign] || SIDEPOD_DESIGNS.downwash;
  const airflowMeta = AIRFLOW_MODES[design.chassis.airflowMode] || AIRFLOW_MODES.inwash;
  const aeroTel = evalRes.aeroTelemetry || {};
  const engTel = evalRes.engineTelemetry || {};
  const sysTel = evalRes.systemTelemetry || {};
  const fallbackStat = dept === 'system' ? sysTel.systemRating ?? 80 : dom[dept] ?? 80;

  return {
    filename,
    carAssetPath: getPosterCarAssetPath(dept),
    teamName: safeTeam.name || 'Steward Racing',
    teamColor: safeTeam.color || '#ef4444',
    teamTier: safeTeam.tier || 'Factory',
    season: Number(season) || 1,
    round: Number(round) || 1,
    department: dept,
    departmentLabel: DEPT_LABELS[dept] || dept.toUpperCase(),
    upgradeLabel: safeReport.label || 'Paket Pengembangan Teknis',
    previousStat: Number(safeReport.previousStat ?? fallbackStat),
    nextStat: Number(safeReport.nextStat ?? fallbackStat),
    actualGain: Number(safeReport.actualGain ?? 0),
    failedCorrelation: Boolean(safeReport.failedCorrelation),
    entersGreyArea: Boolean(safeReport.entersGreyArea),
    cost: Number(safeReport.cost ?? 0),
    totalRaces: Number(safeReport.totalRaces ?? 1),
    changeLines: changeLines.slice(0, 5),
    dominantStats: dom,
    systemRating: sysTel.systemRating ?? 80,
    archetype: evalRes.synergyProfile?.archetype || 'Balanced All-Rounder',
    avgPerf,
    telemetry: {
      frontWingText: formatSubsystemMetric('frontWingAngle', design.aero.frontWingAngle),
      rearWingText: formatSubsystemMetric('rearWingAngle', design.aero.rearWingAngle),
      rideHeightText: formatSubsystemMetric('rideHeight', design.chassis.rideHeight),
      sidepodLabel: sidepodMeta.label.split(' (')[0],
      airflowLabel: airflowMeta.id === 'outwash' ? 'Outwash' : 'Inwash',
      venturiLabel: aeroTel.venturiLabel || 'Balanced Venturi',
      activeAeroLabel:
        aeroTel.activeAeroRegMode === 'disabled' ? 'Static Wing' : aeroTel.activeAeroLabel || 'Standard DRS',
      chassisPartsLabel:
        CHASSIS_SUSPENSION_PARTS[design.chassis.suspensionType]?.shortLabel || 'Compliant Grip',
      systemPartsLabel: `${
        SYSTEM_BATTERY_PARTS[design.system.batteryType]?.shortLabel || 'Endurance Pack'
      } • ${SYSTEM_GEARBOX_PARTS[design.system.gearboxType]?.shortLabel || 'Titanium Gearbox'}`,
      horsepower: engTel.horsepower ?? 900,
      engineWeightKg: engTel.engineWeightKg ?? 150,
      operatingTempC: engTel.operatingTempC ?? 102,
      turboEnabled: engTel.turboEnabled ?? true,
    },
    design,
  };
}

function drawBlueprintCar(ctx, spec) {
  const cx = 540;
  const cy = 470;
  const carLen = 680;
  const xLeft = cx - carLen * 0.5;
  const xRight = cx + carLen * 0.5;

  const sidepodId = spec.design?.chassis?.sidepodDesign || 'downwash';
  const sidepodLevel = spec.design?.chassis?.sidepodLevel ?? 80;
  const baseFactor = BASE_POD_WIDTH[sidepodId] ?? 0.52;
  const levelNorm = Math.max(0, Math.min(1, (sidepodLevel - 40) / 65));
  const widthFactor = Math.max(0.08, Math.min(1, baseFactor + (0.5 - levelNorm) * 0.12));

  const coreHalfW = 24;
  const sidepodHalfW = coreHalfW + (16 + widthFactor * 52);
  const floorHalfW = Math.max(sidepodHalfW + 12, 76);
  const frontTrackHalfW = 114;
  const rearTrackHalfW = 118;
  const frontAxleX = xRight - carLen * 0.17;
  const rearAxleX = xLeft + carLen * 0.2;

  // Glow behind car
  const glow = ctx.createRadialGradient(cx, cy, 40, cx, cy, 360);
  glow.addColorStop(0, `${spec.teamColor}36`);
  glow.addColorStop(1, 'rgba(12, 15, 20, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(80, 290, 920, 360);

  // CFD Streamlines (right-to-left)
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.26)';
  ctx.lineWidth = 2;
  for (let i = -4; i <= 4; i += 1) {
    if (i === 0) continue;
    const baseY = cy + i * 32;
    const deflect = (i > 0 ? 1 : -1) * Math.max(0, 1 - Math.abs(i) / 5) * (18 + widthFactor * 26);
    ctx.beginPath();
    ctx.moveTo(960, baseY);
    ctx.bezierCurveTo(720, baseY, 580, baseY + deflect, 120, baseY + deflect * 0.45);
    ctx.stroke();
  }
  ctx.restore();

  // Centerline
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(xLeft - 50, cy);
  ctx.lineTo(xRight + 50, cy);
  ctx.stroke();
  ctx.restore();

  // Venturi Floor
  ctx.save();
  ctx.fillStyle = '#0d1422';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  drawRoundedRect(
    ctx,
    rearAxleX - 8,
    cy - floorHalfW,
    frontAxleX - rearAxleX - 58,
    floorHalfW * 2,
    10
  );
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Suspension Wishbones
  ctx.save();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(frontAxleX + 14, cy - 12);
  ctx.lineTo(frontAxleX, cy - frontTrackHalfW);
  ctx.moveTo(frontAxleX - 16, cy - 16);
  ctx.lineTo(frontAxleX, cy - frontTrackHalfW);
  ctx.moveTo(frontAxleX + 14, cy + 12);
  ctx.lineTo(frontAxleX, cy + frontTrackHalfW);
  ctx.moveTo(frontAxleX - 16, cy + 16);
  ctx.lineTo(frontAxleX, cy + frontTrackHalfW);

  ctx.moveTo(rearAxleX + 14, cy - 18);
  ctx.lineTo(rearAxleX, cy - rearTrackHalfW);
  ctx.moveTo(rearAxleX - 16, cy - 16);
  ctx.lineTo(rearAxleX, cy - rearTrackHalfW);
  ctx.moveTo(rearAxleX + 14, cy + 18);
  ctx.lineTo(rearAxleX, cy + rearTrackHalfW);
  ctx.moveTo(rearAxleX - 16, cy + 16);
  ctx.lineTo(rearAxleX, cy + rearTrackHalfW);
  ctx.stroke();
  ctx.restore();

  // Rear Wing
  ctx.save();
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  drawRoundedRect(ctx, xLeft + 8, cy - 76, 30, 152, 5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Main Bodywork + Dynamic Sidepods
  const rearWaistHalfW = coreHalfW + Math.max(4, widthFactor * 24 - levelNorm * 10);
  ctx.save();
  ctx.fillStyle = '#172032';
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(xRight, cy - 10);
  ctx.lineTo(xRight - carLen * 0.34, cy - coreHalfW);
  ctx.lineTo(xRight - carLen * 0.38, cy - sidepodHalfW);
  ctx.bezierCurveTo(
    cx + carLen * 0.02,
    cy - sidepodHalfW - 4,
    cx - carLen * 0.16,
    cy - rearWaistHalfW,
    rearAxleX - 10,
    cy - coreHalfW
  );
  ctx.lineTo(xLeft + 36, cy - 11);
  ctx.lineTo(xLeft + 36, cy + 11);
  ctx.lineTo(rearAxleX - 10, cy + coreHalfW);
  ctx.bezierCurveTo(
    cx - carLen * 0.16,
    cy + rearWaistHalfW,
    cx + carLen * 0.02,
    cy + sidepodHalfW + 4,
    xRight - carLen * 0.38,
    cy + sidepodHalfW
  );
  ctx.lineTo(xRight - carLen * 0.34, cy + coreHalfW);
  ctx.lineTo(xRight, cy + 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Team Livery Accent Sidepod Edge
  ctx.strokeStyle = spec.entersGreyArea ? '#ef4444' : spec.teamColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(xRight - carLen * 0.38, cy - sidepodHalfW);
  ctx.bezierCurveTo(
    cx + carLen * 0.02,
    cy - sidepodHalfW - 4,
    cx - carLen * 0.16,
    cy - rearWaistHalfW,
    rearAxleX - 10,
    cy - coreHalfW
  );
  ctx.moveTo(xRight - carLen * 0.38, cy + sidepodHalfW);
  ctx.bezierCurveTo(
    cx + carLen * 0.02,
    cy + sidepodHalfW + 4,
    cx - carLen * 0.16,
    cy + rearWaistHalfW,
    rearAxleX - 10,
    cy + coreHalfW
  );
  ctx.stroke();
  ctx.restore();

  // Cockpit + Halo
  ctx.save();
  ctx.fillStyle = '#090d14';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(cx + 18, cy, 36, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Front Wing
  ctx.save();
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  drawRoundedRect(ctx, xRight - 22, cy - 118, 26, 236, 6);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 4 Tyres
  const wheels = [
    [frontAxleX, cy - frontTrackHalfW, 38, 19],
    [frontAxleX, cy + frontTrackHalfW, 38, 19],
    [rearAxleX, cy - rearTrackHalfW, 42, 24],
    [rearAxleX, cy + rearTrackHalfW, 42, 24],
  ];
  ctx.save();
  ctx.fillStyle = '#0b1220';
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.4;
  for (const [wx, wy, ww, wh] of wheels) {
    ctx.beginPath();
    drawRoundedRect(ctx, wx - ww * 0.5, wy - wh * 0.5, ww, wh, 5);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawStudioCarShowcase(ctx, spec, carImage) {
  const boxX = 64;
  const boxY = 234;
  const boxW = 952;
  const boxH = 412;
  const radius = 16;
  const accentColor = spec.entersGreyArea ? '#ef4444' : spec.teamColor;

  ctx.save();
  ctx.beginPath();
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, radius);
  ctx.fillStyle = '#090d15';
  ctx.fill();
  ctx.clip();

  // Subtle team/status ambient studio glow behind the car
  const glow = ctx.createRadialGradient(
    boxX + boxW * 0.5,
    boxY + boxH * 0.52,
    40,
    boxX + boxW * 0.5,
    boxY + boxH * 0.52,
    boxW * 0.52
  );
  glow.addColorStop(0, `${accentColor}30`);
  glow.addColorStop(0.55, `${accentColor}10`);
  glow.addColorStop(1, 'rgba(9, 13, 21, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(boxX, boxY, boxW, boxH);

  // Aspect-preserving cover placement so the entire car stays centered and unclipped
  const imgW = carImage.naturalWidth || carImage.width || boxW;
  const imgH = carImage.naturalHeight || carImage.height || boxH;
  const scale = Math.max(boxW / imgW, boxH / imgH);
  const drawW = imgW * scale;
  const drawH = imgH * scale;
  const dx = boxX + (boxW - drawW) * 0.5;
  const dy = boxY + (boxH - drawH) * 0.52;
  ctx.drawImage(carImage, dx, dy, drawW, drawH);

  // Soft radial + vertical edge vignette blending into dark card
  const vignette = ctx.createRadialGradient(
    boxX + boxW * 0.5,
    boxY + boxH * 0.5,
    boxH * 0.36,
    boxX + boxW * 0.5,
    boxY + boxH * 0.5,
    boxW * 0.62
  );
  vignette.addColorStop(0, 'rgba(10, 14, 22, 0)');
  vignette.addColorStop(0.75, 'rgba(10, 14, 22, 0.24)');
  vignette.addColorStop(1, 'rgba(10, 14, 22, 0.88)');
  ctx.fillStyle = vignette;
  ctx.fillRect(boxX, boxY, boxW, boxH);

  const edgeFade = ctx.createLinearGradient(0, boxY, 0, boxY + boxH);
  edgeFade.addColorStop(0, 'rgba(10, 14, 22, 0.45)');
  edgeFade.addColorStop(0.16, 'rgba(10, 14, 22, 0)');
  edgeFade.addColorStop(0.84, 'rgba(10, 14, 22, 0)');
  edgeFade.addColorStop(1, 'rgba(10, 14, 22, 0.72)');
  ctx.fillStyle = edgeFade;
  ctx.fillRect(boxX, boxY, boxW, boxH);

  // Subtle corner HUD telemetry ticks
  const pad = 16;
  const tick = 14;
  ctx.strokeStyle = `${accentColor}99`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(boxX + pad, boxY + pad + tick);
  ctx.lineTo(boxX + pad, boxY + pad);
  ctx.lineTo(boxX + pad + tick, boxY + pad);
  // Top-right
  ctx.moveTo(boxX + boxW - pad - tick, boxY + pad);
  ctx.lineTo(boxX + boxW - pad, boxY + pad);
  ctx.lineTo(boxX + boxW - pad, boxY + pad + tick);
  // Bottom-left
  ctx.moveTo(boxX + pad, boxY + boxH - pad - tick);
  ctx.lineTo(boxX + pad, boxY + boxH - pad);
  ctx.lineTo(boxX + pad + tick, boxY + boxH - pad);
  // Bottom-right
  ctx.moveTo(boxX + boxW - pad - tick, boxY + boxH - pad);
  ctx.lineTo(boxX + boxW - pad, boxY + boxH - pad);
  ctx.lineTo(boxX + boxW - pad, boxY + boxH - pad - tick);
  ctx.stroke();

  // Micro-badge bottom-left
  const viewTag = spec.department === 'chassis' ? 'TOP-DOWN CHASSIS VIEW' : 'STUDIO 3/4 VIEW';
  const archetypeTag = spec.archetype ? ` • ${spec.archetype.toUpperCase()}` : '';
  const microLabel = `PRE-2021 CARBON SPEC • ${viewTag}${archetypeTag}`;
  ctx.font = '700 13px ui-monospace, SFMono-Regular, monospace';
  const pillW = ctx.measureText(microLabel).width + 24;
  const pillX = boxX + 24;
  const pillY = boxY + boxH - 42;
  ctx.fillStyle = 'rgba(9, 13, 21, 0.78)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  drawRoundedRect(ctx, pillX, pillY, pillW, 26, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(microLabel, pillX + 12, pillY + 17);
  ctx.restore();

  // Outer card border
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, radius);
  ctx.stroke();
  ctx.restore();
}

/**
 * Render an F1 Technical Upgrade Briefing Poster (1080x1350) onto a Canvas element.
 */
export function renderUpgradePosterCanvas(canvas, spec, carImage = null) {
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Carbon-Dark Background
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0a0e16');
  bg.addColorStop(0.5, '#0f1623');
  bg.addColorStop(1, '#080b11');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle Blueprint Grid
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= W; gx += 36) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  for (let gy = 0; gy <= H; gy += 36) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
    ctx.stroke();
  }
  ctx.restore();

  // Top & Bottom Team Accent Bars
  ctx.fillStyle = spec.teamColor;
  ctx.fillRect(0, 0, W, 10);
  ctx.fillRect(0, H - 10, W, 10);

  // Header Meta
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 20px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('STEWARD • F1 TECHNICAL BRIEFING', 64, 72);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(`MUSIM ${spec.season} • SERI #${spec.round}`, W - 64, 72);
  ctx.textAlign = 'left';

  // Team Name Headline
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 54px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(spec.teamName.toUpperCase(), 64, 138);

  // Department & Status Badge
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 22px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(`${spec.departmentLabel}  •  ${spec.teamTier.toUpperCase()}`, 64, 178);

  const badgeText = spec.failedCorrelation
    ? 'KORELASI GAGAL'
    : spec.entersGreyArea
    ? 'GREY AREA SPEC'
    : 'UPGRADE TERVERIFIKASI';
  const badgeColor = spec.failedCorrelation
    ? '#ef4444'
    : spec.entersGreyArea
    ? '#f59e0b'
    : '#22c55e';

  ctx.save();
  ctx.font = '800 18px ui-sans-serif, system-ui, sans-serif';
  const badgeW = ctx.measureText(badgeText).width + 36;
  const badgeX = W - 64 - badgeW;
  const badgeY = 148;
  ctx.fillStyle = `${badgeColor}26`;
  ctx.strokeStyle = badgeColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  drawRoundedRect(ctx, badgeX, badgeY, badgeW, 38, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = badgeColor;
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, badgeX + badgeW * 0.5, badgeY + 25);
  ctx.restore();

  // Divider
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(64, 212);
  ctx.lineTo(W - 64, 212);
  ctx.stroke();

  // Studio Pre-2021 F1 Car Render (or fallback wireframe if unavailable)
  if (carImage && carImage.naturalWidth > 0) {
    drawStudioCarShowcase(ctx, spec, carImage);
  } else {
    drawBlueprintCar(ctx, spec);
  }

  // Upgrade Impact Panel
  const panelX = 64;
  const panelY = 670;
  const panelW = W - 128;
  const panelH = 264;
  ctx.save();
  ctx.fillStyle = 'rgba(19, 24, 34, 0.92)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  drawRoundedRect(ctx, panelX, panelY, panelW, panelH, 14);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 17px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('PAKET PENGEMBANGAN', panelX + 28, panelY + 40);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 28px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(spec.upgradeLabel, panelX + 28, panelY + 80, panelW - 320);

  // Big Stat Delta on right of panel
  ctx.save();
  ctx.textAlign = 'right';
  const statLine = `${spec.previousStat} → ${spec.nextStat}`;
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 44px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(statLine, panelX + panelW - 28, panelY + 68);

  const deltaLabel = spec.failedCorrelation
    ? '+0 (Korelasi Meleset)'
    : `${spec.actualGain >= 0 ? `+${spec.actualGain}` : spec.actualGain} POIN DOMINAN`;
  ctx.fillStyle = spec.failedCorrelation ? '#ef4444' : '#22c55e';
  ctx.font = '800 20px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(deltaLabel, panelX + panelW - 28, panelY + 98);
  ctx.restore();

  // Physical Change Lines
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 19px ui-monospace, SFMono-Regular, monospace';
  spec.changeLines.forEach((line, idx) => {
    ctx.fillText(`• ${line}`, panelX + 28, panelY + 136 + idx * 28, panelW - 56);
  });

  // 4-Stat Performance Grid
  const statsY = 964;
  const gap = 18;
  const boxW = (panelW - gap * 3) / 4;
  const statItems = [
    { label: 'MESIN', val: spec.dominantStats.engine, color: '#eab308' },
    { label: 'AERO', val: spec.dominantStats.aero, color: '#38bdf8' },
    { label: 'SASIS', val: spec.dominantStats.chassis, color: '#a855f7' },
    { label: 'RELIABILITAS', val: spec.dominantStats.reliability, color: '#22c55e' },
  ];

  statItems.forEach((st, idx) => {
    const bx = panelX + idx * (boxW + gap);
    ctx.save();
    ctx.fillStyle = '#131822';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    drawRoundedRect(ctx, bx, statsY, boxW, 130, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 16px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(st.label, bx + 18, statsY + 34);

    ctx.fillStyle = st.color;
    ctx.font = '900 42px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(`${st.val}`, bx + 18, statsY + 84);

    ctx.fillStyle = '#64748b';
    ctx.font = '700 18px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText('/ 99', bx + 76, statsY + 84);

    // Bar
    ctx.fillStyle = '#090d14';
    ctx.fillRect(bx + 18, statsY + 102, boxW - 36, 10);
    ctx.fillStyle = st.color;
    ctx.fillRect(bx + 18, statsY + 102, ((boxW - 36) * Math.min(100, st.val)) / 100, 10);
    ctx.restore();
  });

  // Telemetry Footer Strip
  const footY = 1124;
  ctx.save();
  ctx.fillStyle = '#0c111a';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  drawRoundedRect(ctx, panelX, footY, panelW, 146, 12);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const tel = spec.telemetry;
  const colW = panelW / 3;
  const footerCols = [
    {
      title: 'AERODINAMIKA',
      val: `${tel.frontWingText} / ${tel.rearWingText}`,
      sub: `${tel.venturiLabel} • ${tel.activeAeroLabel}`,
    },
    {
      title: 'SASIS & SIDEPOD',
      val: `${tel.sidepodLabel} • ${tel.rideHeightText}`,
      sub:
        spec.department === 'chassis'
          ? `${tel.chassisPartsLabel} • AVG ${spec.avgPerf}/100`
          : `Arketipe: ${spec.archetype || 'Balanced'} • AVG ${spec.avgPerf}/100`,
    },
    spec.department === 'system'
      ? {
          title: 'SISTEM & ERS',
          val: `ECU ${spec.systemRating}/99`,
          sub: tel.systemPartsLabel,
        }
      : {
          title: 'UNIT TENAGA',
          val: `${tel.horsepower} HP • ${tel.engineWeightKg} kg`,
          sub: `Suhu ${tel.operatingTempC}°C • Investasi $${(spec.cost / 1_000_000).toFixed(1)}M`,
        },
  ];

  footerCols.forEach((col, idx) => {
    const cxCol = panelX + idx * colW + 24;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 15px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(col.title, cxCol, footY + 38);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 21px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(col.val, cxCol, footY + 74, colW - 36);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 16px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(col.sub, cxCol, footY + 108, colW - 36);
  });

  // Watermark
  ctx.fillStyle = '#64748b';
  ctx.font = '600 15px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('Generated by Steward Race Manager • Team Principal Technical Dept', 64, H - 34);
}

/**
 * Generate and trigger browser download of an F1 Technical Upgrade Poster (.png).
 */
export function downloadUpgradePoster({
  team,
  report,
  regulations = {},
  season = 1,
}) {
  if (typeof document === 'undefined') {
    return { ok: false, reason: 'Browser canvas tidak tersedia.' };
  }

  const spec = buildUpgradePosterSpec({ team, report, regulations, season });
  const canvas = document.createElement('canvas');

  const triggerDownload = (url) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = spec.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  loadPosterCarImage(spec.carAssetPath).then((carImage) => {
    renderUpgradePosterCanvas(canvas, spec, carImage);

    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => {
        if (!blob) return;
        const blobUrl = URL.createObjectURL(blob);
        triggerDownload(blobUrl);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
      }, 'image/png');
    } else {
      triggerDownload(canvas.toDataURL('image/png'));
    }
  });

  return { ok: true, filename: spec.filename, spec };
}
