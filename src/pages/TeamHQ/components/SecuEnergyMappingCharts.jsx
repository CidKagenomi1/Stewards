import React, { useState } from 'react';

const CHART_WIDTH = 340;
const CHART_HEIGHT = 176;
const DEPLOY_PAD = { top: 18, right: 42, bottom: 28, left: 40 };
const HARVEST_PAD = { top: 22, right: 16, bottom: 32, left: 40 };

const MODE_COLORS = {
  push: '#facc15',
  balance: '#38bdf8',
  save: '#4ade80',
};

function buildLinePath(points, xFn, yFn) {
  if (!points.length) return '';
  return points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${xFn(pt).toFixed(1)} ${yFn(pt).toFixed(1)}`)
    .join(' ');
}

function buildAreaPath(points, xFn, yFn, baseY) {
  if (!points.length) return '';
  const line = buildLinePath(points, xFn, yFn);
  const lastX = xFn(points[points.length - 1]).toFixed(1);
  const firstX = xFn(points[0]).toFixed(1);
  return `${line} L ${lastX} ${baseY.toFixed(1)} L ${firstX} ${baseY.toFixed(1)} Z`;
}

export default function SecuEnergyMappingCharts({
  draftSystemTelemetry,
  committedSystemTelemetry = null,
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [unitMode, setUnitMode] = useState('both'); // 'both' | 'kw' | 'hp'

  if (!draftSystemTelemetry) return null;

  const { ersEnabled, ersDeploymentProfile, mgukHarvestProfile } = draftSystemTelemetry;

  if (!ersEnabled || !ersDeploymentProfile || !mgukHarvestProfile) {
    return (
      <div className="rm-rd-notice is-info">
        Chart ERS Deployment &amp; MGU-K Harvestment nonaktif karena regulasi Pure ICE tidak mengizinkan sistem hybrid.
      </div>
    );
  }

  const deployPts = ersDeploymentProfile.points || [];
  const committedDeployPts = committedSystemTelemetry?.ersEnabled
    ? committedSystemTelemetry?.ersDeploymentProfile?.points || []
    : [];

  const maxDeployKw = Math.max(
    180,
    ersDeploymentProfile.regCapKw || 0,
    ...deployPts.map((p) => p.deployKw),
    ...committedDeployPts.map((p) => p.deployKw)
  );
  const yMaxDeploy = Math.ceil((maxDeployKw * 1.12) / 20) * 20;

  const plotW = CHART_WIDTH - DEPLOY_PAD.left - DEPLOY_PAD.right;
  const plotH = CHART_HEIGHT - DEPLOY_PAD.top - DEPLOY_PAD.bottom;
  const minSpeed = deployPts[0]?.speedKmh ?? 60;
  const maxSpeed = deployPts[deployPts.length - 1]?.speedKmh ?? 360;

  const xDeploy = (pt) =>
    DEPLOY_PAD.left + ((pt.speedKmh - minSpeed) / Math.max(1, maxSpeed - minSpeed)) * plotW;
  const yDeploy = (kw) => DEPLOY_PAD.top + plotH - (kw / Math.max(1, yMaxDeploy)) * plotH;

  const activeIdx = hoveredIdx !== null && deployPts[hoveredIdx] ? hoveredIdx : 3;
  const activePt = deployPts[activeIdx] || deployPts[0];

  const harvestModes = mgukHarvestProfile.modes || [];
  const committedHarvestModes = committedSystemTelemetry?.ersEnabled
    ? committedSystemTelemetry?.mgukHarvestProfile?.modes || []
    : [];
  const maxHarvestKw = Math.max(
    160,
    mgukHarvestProfile.regCapKw || 0,
    ...harvestModes.map((m) => m.kw),
    ...committedHarvestModes.map((m) => m.kw)
  );
  const yMaxHarvest = Math.ceil((maxHarvestKw * 1.15) / 20) * 20;
  const hPlotW = CHART_WIDTH - HARVEST_PAD.left - HARVEST_PAD.right;
  const hPlotH = CHART_HEIGHT - HARVEST_PAD.top - HARVEST_PAD.bottom;
  const yHarvest = (kw) => HARVEST_PAD.top + hPlotH - (kw / Math.max(1, yMaxHarvest)) * hPlotH;

  const formatPower = (kw, hp) => {
    if (unitMode === 'kw') return `${kw} kW`;
    if (unitMode === 'hp') return `${hp} HP`;
    return `${kw} kW / ${hp} HP`;
  };

  return (
    <div className="rm-rd-sys-grid">
      {/* 1. ERS Deployment Chart: kW/HP - km/h */}
      <div className="rm-rd-sys-card">
        <div className="rm-rd-sys-card-head">
          <div>
            <div className="rm-rd-sys-card-title">ERS Deployment Curve (kW / HP vs km/h)</div>
            <div className="rm-rd-sys-card-kpi">
              Peak:{' '}
              <strong className="rm-text-yellow">
                {formatPower(ersDeploymentProfile.peakKw, ersDeploymentProfile.peakHp)}
              </strong>
              {activePt && (
                <span style={{ marginLeft: '8px', color: 'var(--clr-text-muted)' }}>
                  @ {activePt.speedKmh} km/h:{' '}
                  <strong style={{ color: '#facc15' }}>
                    {formatPower(activePt.deployKw, activePt.deployHp)}
                  </strong>
                </span>
              )}
            </div>
          </div>

          <div className="rm-rd-sys-unit-tabs" role="group" aria-label="Unit daya ERS">
            {[
              { id: 'both', label: 'kW+HP' },
              { id: 'kw', label: 'kW' },
              { id: 'hp', label: 'HP' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={unitMode === opt.id}
                onClick={() => setUnitMode(opt.id)}
                className={`rm-rd-sys-unit-btn${unitMode === opt.id ? ' is-active' : ''}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <svg
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
          onMouseLeave={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id="ersDeployFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#facc15" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#facc15" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const kwVal = Math.round(yMaxDeploy * t);
            const hpVal = Math.round(kwVal * 1.34102);
            const yPos = yDeploy(kwVal);
            return (
              <g key={t}>
                <line
                  x1={DEPLOY_PAD.left}
                  y1={yPos}
                  x2={CHART_WIDTH - DEPLOY_PAD.right}
                  y2={yPos}
                  stroke="rgba(255,255,255,0.07)"
                  strokeDasharray={t === 0 ? undefined : '2 3'}
                />
                <text
                  x={DEPLOY_PAD.left - 5}
                  y={yPos + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill="rgba(255,255,255,0.55)"
                >
                  {unitMode === 'hp' ? hpVal : kwVal}
                </text>
                {unitMode === 'both' && (
                  <text
                    x={CHART_WIDTH - DEPLOY_PAD.right + 5}
                    y={yPos + 3}
                    textAnchor="start"
                    fontSize="8.5"
                    fill="rgba(250, 204, 21, 0.62)"
                  >
                    {hpVal}hp
                  </text>
                )}
              </g>
            );
          })}

          <text x={DEPLOY_PAD.left - 5} y={10} textAnchor="end" fontSize="8.5" fill="rgba(255,255,255,0.45)">
            {unitMode === 'hp' ? 'HP' : 'kW'}
          </text>
          {unitMode === 'both' && (
            <text
              x={CHART_WIDTH - DEPLOY_PAD.right + 5}
              y={10}
              textAnchor="start"
              fontSize="8.5"
              fill="rgba(250, 204, 21, 0.65)"
            >
              HP
            </text>
          )}

          {ersDeploymentProfile.regCapKw > 0 && ersDeploymentProfile.regCapKw < yMaxDeploy && (
            <g>
              <line
                x1={DEPLOY_PAD.left}
                y1={yDeploy(ersDeploymentProfile.regCapKw)}
                x2={CHART_WIDTH - DEPLOY_PAD.right}
                y2={yDeploy(ersDeploymentProfile.regCapKw)}
                stroke="rgba(239, 68, 68, 0.4)"
                strokeWidth="1"
                strokeDasharray="4 3"
              />
            </g>
          )}

          {deployPts
            .filter((_, idx) => idx % 2 === 0 || idx === deployPts.length - 1)
            .map((pt) => {
              const xPos = xDeploy(pt);
              return (
                <g key={pt.speedKmh}>
                  <line
                    x1={xPos}
                    y1={DEPLOY_PAD.top}
                    x2={xPos}
                    y2={DEPLOY_PAD.top + plotH}
                    stroke="rgba(255,255,255,0.05)"
                  />
                  <text
                    x={xPos}
                    y={CHART_HEIGHT - 8}
                    textAnchor="middle"
                    fontSize="9"
                    fill="rgba(255,255,255,0.55)"
                  >
                    {pt.speedKmh}
                  </text>
                </g>
              );
            })}
          <text
            x={CHART_WIDTH - DEPLOY_PAD.right}
            y={CHART_HEIGHT - 8}
            textAnchor="end"
            fontSize="8"
            fill="rgba(255,255,255,0.38)"
          >
            km/h
          </text>

          {committedDeployPts.length > 0 && (
            <path
              d={buildLinePath(committedDeployPts, xDeploy, (p) => yDeploy(p.deployKw))}
              fill="none"
              stroke="rgba(255,255,255,0.35)"
              strokeWidth="1.4"
              strokeDasharray="4 3"
            />
          )}

          <path
            d={buildLinePath(deployPts, xDeploy, (p) => yDeploy(p.balancedKw))}
            fill="none"
            stroke="#38bdf8"
            strokeWidth="1.6"
            strokeDasharray="3 2"
          />

          <path
            d={buildAreaPath(deployPts, xDeploy, (p) => yDeploy(p.deployKw), DEPLOY_PAD.top + plotH)}
            fill="url(#ersDeployFill)"
          />
          <path
            d={buildLinePath(deployPts, xDeploy, (p) => yDeploy(p.deployKw))}
            fill="none"
            stroke="#facc15"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {deployPts.map((pt, idx) => {
            const cx = xDeploy(pt);
            const cy = yDeploy(pt.deployKw);
            const isActive = idx === activeIdx;
            return (
              <g key={pt.speedKmh}>
                {isActive && (
                  <line
                    x1={cx}
                    y1={DEPLOY_PAD.top}
                    x2={cx}
                    y2={DEPLOY_PAD.top + plotH}
                    stroke="rgba(250, 204, 21, 0.35)"
                    strokeWidth="1"
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isActive ? 4.2 : 2.6}
                  fill={isActive ? '#facc15' : '#0f172a'}
                  stroke="#facc15"
                  strokeWidth="1.6"
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={12}
                  fill="transparent"
                  style={{ cursor: 'crosshair' }}
                  onMouseEnter={() => setHoveredIdx(idx)}
                />
              </g>
            );
          })}
        </svg>

        <div className="rm-rd-sys-chart-legend">
          <div className="rm-rd-sys-legend-items">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '12px', height: '2px', background: '#facc15', display: 'inline-block' }} />
              Deploy
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '12px', height: '2px', borderTop: '2px dashed #38bdf8', display: 'inline-block' }} />
              Balance
            </span>
            {committedDeployPts.length > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '12px', height: '2px', borderTop: '2px dashed rgba(255,255,255,0.4)', display: 'inline-block' }} />
                Committed
              </span>
            )}
          </div>
          {ersDeploymentProfile.regCapKw > 0 && (
            <span>Cap {ersDeploymentProfile.regCapKw} kW</span>
          )}
        </div>
      </div>

      {/* 2. MGU-K Harvestment Chart: kW - Push / Balance / Save */}
      <div className="rm-rd-sys-card">
        <div className="rm-rd-sys-card-head">
          <div>
            <div className="rm-rd-sys-card-title">MGU-K Harvestment (kW vs Push / Balance / Save)</div>
            <div className="rm-rd-sys-card-kpi">
              Max Regen (Save):{' '}
              <strong className="rm-text-green">{mgukHarvestProfile.maxHarvestKw} kW</strong>
              <span style={{ marginLeft: '6px', color: 'var(--clr-text-muted)' }}>
                ({Math.round(mgukHarvestProfile.maxHarvestKw * 1.34102)} HP)
              </span>
            </div>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const kwVal = Math.round(yMaxHarvest * t);
            const yPos = yHarvest(kwVal);
            return (
              <g key={t}>
                <line
                  x1={HARVEST_PAD.left}
                  y1={yPos}
                  x2={CHART_WIDTH - HARVEST_PAD.right}
                  y2={yPos}
                  stroke="rgba(255,255,255,0.07)"
                  strokeDasharray={t === 0 ? undefined : '2 3'}
                />
                <text
                  x={HARVEST_PAD.left - 6}
                  y={yPos + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill="rgba(255,255,255,0.55)"
                >
                  {kwVal}
                </text>
              </g>
            );
          })}
          <text x={HARVEST_PAD.left - 6} y={10} textAnchor="end" fontSize="8.5" fill="rgba(255,255,255,0.45)">
            kW
          </text>

          {harvestModes.length > 0 && (
            <path
              d={buildLinePath(
                harvestModes.map((m, idx) => ({ ...m, idx })),
                (m) => HARVEST_PAD.left + ((m.idx + 0.5) / harvestModes.length) * hPlotW,
                (m) => yHarvest(m.kw)
              )}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
          )}

          {harvestModes.map((m, idx) => {
            const colWidth = hPlotW / harvestModes.length;
            const barWidth = Math.min(48, colWidth * 0.5);
            const centerX = HARVEST_PAD.left + (idx + 0.5) * colWidth;
            const barX = centerX - barWidth / 2;
            const barY = yHarvest(m.kw);
            const barH = Math.max(2, HARVEST_PAD.top + hPlotH - barY);
            const color = MODE_COLORS[m.mode] || '#4ade80';
            const committedMatch = committedHarvestModes.find((cm) => cm.mode === m.mode);

            return (
              <g key={m.mode}>
                <rect
                  x={barX}
                  y={barY}
                  width={barWidth}
                  height={barH}
                  rx="3"
                  fill={color}
                  fillOpacity="0.22"
                  stroke={color}
                  strokeWidth="1.6"
                />
                {committedMatch && committedMatch.kw !== m.kw && (
                  <line
                    x1={barX - 3}
                    y1={yHarvest(committedMatch.kw)}
                    x2={barX + barWidth + 3}
                    y2={yHarvest(committedMatch.kw)}
                    stroke="rgba(255,255,255,0.6)"
                    strokeWidth="1.5"
                    strokeDasharray="3 2"
                  />
                )}
                <text
                  x={centerX}
                  y={barY - 6}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill={color}
                >
                  {m.kw} kW
                </text>
                <text
                  x={centerX}
                  y={CHART_HEIGHT - 14}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fill="rgba(255,255,255,0.85)"
                >
                  {m.label}
                </text>
                <text
                  x={centerX}
                  y={CHART_HEIGHT - 3}
                  textAnchor="middle"
                  fontSize="8.5"
                  fill="rgba(255,255,255,0.45)"
                >
                  ({m.subLabel})
                </text>
              </g>
            );
          })}
        </svg>

        <div className="rm-rd-sys-chart-legend">
          <span>Regen MGU-K saat pengereman &amp; coasting</span>
          <span>Unit: kW</span>
        </div>
      </div>
    </div>
  );
}
