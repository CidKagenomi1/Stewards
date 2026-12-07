import React from 'react';
import Icon from '../../../components/common/Icon.jsx';
import TeamLogo from '../../../components/common/TeamLogo.jsx';
import { formatPreciseLapTime } from '../../../utils/formatters.js';

export default function QualifyingPanel({
  activeQualifying,
  regulations,
  onAdvancePhase,
  onSkipSession,
  onSkipAllWeek,
}) {
  if (!activeQualifying) return null;

  const {
    type,
    phase,
    circuit,
    weather,
    q1Results = [],
    q2Results = null,
    q3Results = null,
    eliminatedQ1 = [],
    eliminatedQ2 = [],
  } = activeQualifying;

  const isSprint = type === 'sprint_qualifying';
  const labels = isSprint ? ['SQ1', 'SQ2', 'SQ3'] : ['Q1', 'Q2', 'Q3'];
  const activePhaseIdx =
    phase === 'Q1' || phase === 'SQ1' ? 0 : phase === 'Q2' || phase === 'SQ2' ? 1 : 2;

  const q1Map = new Map((q1Results || []).map((r) => [r.id, r]));
  const q2Map = new Map((q2Results || []).map((r) => [r.id, r]));
  const q3Map = new Map((q3Results || []).map((r) => [r.id, r]));
  const elimQ1Ids = new Set((eliminatedQ1 || []).map((r) => r.id));
  const elimQ2Ids = new Set((eliminatedQ2 || []).map((r) => r.id));

  let displayRows = [];
  if (activePhaseIdx === 0) {
    displayRows = q1Results;
  } else if (activePhaseIdx === 1) {
    displayRows = [...(q2Results || []), ...(eliminatedQ1 || [])];
  } else {
    displayRows = [...(q3Results || []), ...(eliminatedQ2 || []), ...(eliminatedQ1 || [])];
  }

  const activeSegmentResults =
    activePhaseIdx === 0 ? q1Results : activePhaseIdx === 1 ? q2Results || [] : q3Results || [];
  const segmentFastestTime = activeSegmentResults[0]?.lapTimeSec ?? null;

  const nextActionLabel =
    activePhaseIdx === 0
      ? `Lanjut ke ${labels[1]}`
      : activePhaseIdx === 1
      ? `Lanjut ke ${labels[2]}`
      : isSprint
      ? 'Konfirmasi Grid & Lanjut ke Sprint'
      : 'Konfirmasi Starting Grid GP';

  const reverseActive = isSprint && Boolean(regulations?.reverseGridSprints);

  return (
    <div className="animate-fadeIn">
      <div className="rm-card-featured rm-quali-panel">
        {/* Header */}
        <div className="rm-quali-header">
          <div>
            <div className="rm-quali-tags">
              <span className={`rm-tag ${isSprint ? 'rm-tag-purple' : 'rm-tag-danger'}`}>
                {isSprint ? `SPRINT SHOOTOUT • ${phase}` : `QUALIFYING • ${phase}`}
              </span>
              <span className="rm-tag rm-tag-info">Cuaca: {weather || 'Dry'}</span>
            </div>

            <div className="rm-hq-title-row" style={{ marginTop: '8px' }}>
              <span className="rm-flag-chip">{circuit?.flag}</span>
              <h1 className="rm-hq-circuit-name" style={{ fontSize: '22px' }}>
                {isSprint ? 'SPRINT QUALIFYING' : 'KUALIFIKASI GRAND PRIX'} — {circuit?.name}
              </h1>
            </div>
            <p className="rm-page-desc" style={{ marginTop: '4px' }}>
              {activePhaseIdx === 0 &&
                `${labels[0]} selesai: Top 15 lolos ke ${labels[1]}, posisi 16 ke bawah tereliminasi.`}
              {activePhaseIdx === 1 &&
                `${labels[1]} selesai: Top 10 melaju ke shootout ${labels[2]}, posisi 11–15 tereliminasi.`}
              {activePhaseIdx === 2 &&
                `${labels[2]} selesai: Posisi grid teratas telah ditentukan. Konfirmasi grid untuk lanjut ke balapan.`}
            </p>
          </div>

          <div className="rm-quali-actions">
            <button type="button" className="rm-btn rm-btn-primary" onClick={onAdvancePhase}>
              <Icon name="play" size={14} />
              <span>{nextActionLabel}</span>
            </button>
            <button
              type="button"
              className="rm-btn rm-btn-outline"
              onClick={onSkipSession}
              title="Langsung selesaikan seluruh segmen kualifikasi ini"
            >
              <Icon name="fast-forward" size={14} />
              <span>Skip Session</span>
            </button>
            <button
              type="button"
              className="rm-btn rm-btn-outline"
              onClick={onSkipAllWeek}
              title="Simulasikan seluruh sesi tersisa di pekan balap ini hingga finis GP"
            >
              <Icon name="zap" size={14} />
              <span>Skip All This Week</span>
            </button>
          </div>
        </div>

        {/* 3-Step Phase Bar */}
        <div className="rm-quali-phases" role="status" aria-label="Progres segmen kualifikasi">
          {labels.map((lbl, idx) => {
            const isDone = idx < activePhaseIdx;
            const isCurrent = idx === activePhaseIdx;
            return (
              <div
                key={lbl}
                className={`rm-quali-phase-pill ${isCurrent ? 'is-active' : ''} ${isDone ? 'is-done' : ''}`}
              >
                <span className="rm-quali-phase-num">0{idx + 1}</span>
                <span>{lbl}</span>
                <span className="rm-quali-phase-sub">
                  {idx === 0 ? 'Top 15' : idx === 1 ? 'Top 10' : 'Pole Shootout'}
                </span>
              </div>
            );
          })}
        </div>

        {/* Reverse Grid Notice */}
        {reverseActive && (
          <div className="rm-quali-reverse-banner">
            <Icon name="sliders" size={15} />
            <span>
              <strong>Regulasi Reverse Grid Sprint Aktif:</strong> Posisi P1–P10 hasil {labels[2]} akan
              dibalik saat start Sprint Race, sementara Pole Sitter resmi tetap dicatat untuk pembalap tercepat.
            </span>
          </div>
        )}

        {/* Classification Table */}
        <div className="rm-table-scroll" style={{ marginTop: '14px' }}>
          <table className="rm-standings-table rm-standings-table--compact">
            <thead>
              <tr>
                <th>POS</th>
                <th>PEMBALAP</th>
                <th className="rm-col-hide-mobile">TIM</th>
                <th>STATUS</th>
                <th className="rm-col-num">{labels[0]}</th>
                <th className="rm-col-num">{labels[1]}</th>
                <th className="rm-col-num">{labels[2]}</th>
                <th className="rm-col-num">GAP</th>
              </tr>
            </thead>
            <tbody>
              {displayRows.map((row, idx) => {
                const pos = idx + 1;
                const q1Entry = q1Map.get(row.id);
                const q2Entry = q2Map.get(row.id);
                const q3Entry = q3Map.get(row.id);
                const isElimQ1 = elimQ1Ids.has(row.id);
                const isElimQ2 = activePhaseIdx >= 1 && elimQ2Ids.has(row.id);
                const isEliminated = isElimQ1 || isElimQ2;

                let statusBadge = { text: 'LOLOS', cls: 'rm-tag-success' };
                if (activePhaseIdx === 2 && pos === 1) {
                  statusBadge = { text: 'POLE', cls: 'rm-tag-purple' };
                } else if (isElimQ1) {
                  statusBadge = { text: `OUT ${labels[0]}`, cls: 'rm-tag-danger' };
                } else if (isElimQ2) {
                  statusBadge = { text: `OUT ${labels[1]}`, cls: 'rm-tag-warning' };
                }

                const activeEntry =
                  activePhaseIdx === 2
                    ? q3Entry
                    : activePhaseIdx === 1
                    ? q2Entry
                    : q1Entry;

                const gapText = isEliminated
                  ? 'OUT'
                  : pos === 1
                  ? 'LEADER'
                  : activeEntry && segmentFastestTime
                  ? `+${(activeEntry.lapTimeSec - segmentFastestTime).toFixed(3)}s`
                  : '-';

                return (
                  <tr
                    key={row.id}
                    className={isEliminated ? 'rm-quali-row-eliminated' : ''}
                  >
                    <td>
                      <span
                        className={`rm-standings-pos ${
                          !isEliminated && pos <= 3 ? `rm-standings-pos--p${pos}` : ''
                        }`}
                      >
                        P{pos}
                      </span>
                    </td>
                    <td>
                      <div className="rm-standings-name-cell">
                        <TeamLogo teamId={row.teamId} teamName={row.teamName} color={row.teamColor} size={22} />
                        <div>
                          <div className="rm-standings-primary">{row.name}</div>
                          <div className="rm-driver-mobile-team">{row.teamName}</div>
                        </div>
                      </div>
                    </td>
                    <td className="rm-standings-team rm-col-hide-mobile">{row.teamName}</td>
                    <td>
                      <span className={`rm-tag ${statusBadge.cls}`}>{statusBadge.text}</span>
                    </td>
                    <td className="rm-col-num rm-lap-time-cell">
                      {formatPreciseLapTime(q1Entry?.lapTimeSec)}
                    </td>
                    <td className="rm-col-num rm-lap-time-cell">
                      {formatPreciseLapTime(q2Entry?.lapTimeSec)}
                    </td>
                    <td className="rm-col-num rm-lap-time-cell">
                      {formatPreciseLapTime(q3Entry?.lapTimeSec)}
                    </td>
                    <td className="rm-col-num rm-lap-time-cell">{gapText}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
