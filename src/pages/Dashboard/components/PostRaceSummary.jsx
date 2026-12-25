import React, { useEffect, useState } from 'react';
import Icon from '../../../components/common/Icon.jsx';
import TeamLogo from '../../../components/common/TeamLogo.jsx';
import PressConferenceCard from '../../TeamHQ/components/PressConferenceCard.jsx';
import { formatCurrency, formatPreciseLapTime, formatTimeGap } from '../../../utils/formatters.js';

export default function PostRaceSummary({
  liveRace,
  onExit,
  onStartNextSession,
  onSkipAllWeek,
  isTeamManager = false,
  pressPending = false,
  lastRaceSummary = null,
  onSubmitPress = null,
}) {
  const {
    sessionMode = 'season',
    raceType = 'gp',
    weekendRecap = null,
    podium,
    circuit,
    financialReward,
    rewardBreakdown,
    raceClassification = [],
    fastestLap,
    roundNumber = 1,
    seasonNumber = 1,
    raceExcitement = 78,
    unnecessaryNeutralizationLaps = 0,
    redFlagRule = null,
    reputationDelta = 3,
    dramaHighlights = [],
    testReport = null,
  } = liveRace;

  const isLoss = financialReward < 0;
  const isSprint = raceType === 'sprint';
  const isSeason = sessionMode === 'season';
  const isSingle = sessionMode === 'single';
  const isTest = sessionMode === 'test';
  const [skipOutro, setSkipOutro] = useState(false);
  const [pressResult, setPressResult] = useState(null);

  const handlePressChoice = (choice) => {
    if (typeof onSubmitPress !== 'function') return;
    const res = onSubmitPress(choice);
    if (res?.ok) {
      setPressResult(res.text || 'Tanggapan pers tercatat.');
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => setSkipOutro(true), 2600);
    return () => clearTimeout(timer);
  }, []);

  const getPodiumEntry = (driver, posIndex) => {
    if (!Array.isArray(raceClassification) || raceClassification.length === 0) return null;
    if (driver?.id) {
      const byId = raceClassification.find((c) => c.driverId === driver.id);
      if (byId) return byId;
    }
    if (driver?.name) {
      const byName = raceClassification.find((c) => c.name === driver.name);
      if (byName) return byName;
    }
    return raceClassification.find((c) => !c.dnf && c.position === posIndex + 1) || null;
  };

  const renderPodiumFooter = (entry, isWinner) => {
    const leftText = isWinner
      ? 'WINNER'
      : typeof entry?.gapToLeader === 'number' && entry.gapToLeader > 0
      ? formatTimeGap(entry.gapToLeader)
      : entry?.bestLapTimeSec
      ? formatPreciseLapTime(entry.bestLapTimeSec)
      : 'PODIUM';
    const pts = typeof entry?.totalPoints === 'number' ? entry.totalPoints : 0;

    return (
      <div className="rm-podium-footer">
        <span className="rm-podium-gap">{leftText}</span>
        {!isTest && (
          <span className="rm-podium-pts">{pts > 0 ? `+${pts} PTS` : '0 PTS'}</span>
        )}
      </div>
    );
  };

  const winnerColor = podium?.[0]?.teamColor || 'var(--rm-red)';
  const seasonPad = String(seasonNumber).padStart(2, '0');
  const roundPad = String(roundNumber).padStart(2, '0');
  const p1Entry = getPodiumEntry(podium?.[0], 0);
  const p2Entry = getPodiumEntry(podium?.[1], 1);
  const p3Entry = getPodiumEntry(podium?.[2], 2);

  return (
    <div className={`rm-postrace-wrap ${skipOutro ? 'is-outro-instant' : ''}`}>
      <div
        className="rm-stage-panel rm-postrace-card"
        style={{ '--podium-winner-color': winnerColor }}
      >
        <div className="rm-checkered-bar rm-outro-checkered" />

        {!skipOutro && (
          <button
            type="button"
            className="rm-outro-skip-btn"
            onClick={() => setSkipOutro(true)}
            title="Tampilkan seluruh hasil tanpa menunggu animasi"
          >
            <Icon name="fast-forward" size={12} />
            <span>Lewati Animasi</span>
          </button>
        )}

        <div className="rm-postrace-head rm-outro-item" style={{ '--outro-delay': '100ms' }}>
          <div className="rm-postrace-kicker-row">
            <span className="rm-postrace-kicker">
              <span className="rm-postrace-kicker-pip" aria-hidden="true" />
              <span>
                {isSprint
                  ? `SPRINT RACE · TOP 8 POIN · ${liveRace.totalLaps} LAPS`
                  : isTest
                  ? `TEST SESSION · ${liveRace.totalLaps} LAPS`
                  : isSingle
                  ? `SINGLE RACE · ${liveRace.totalLaps} LAPS`
                  : `SEASON ${seasonPad} · ROUND ${roundPad} · GRAND PRIX`}
              </span>
            </span>
            {redFlagRule && !isSprint && (
              <span className={`rm-tag ${redFlagRule.pointsMultiplier === 0 ? 'rm-tag-danger' : redFlagRule.pointsMultiplier < 1 ? 'rm-tag-warning' : 'rm-tag-info'}`}>
                {redFlagRule.label}
              </span>
            )}
          </div>

          <h1 className="rm-postrace-title">
            {circuit?.name?.toUpperCase() || 'GRAND PRIX'}
          </h1>

          <p className="rm-postrace-sub">
            {isSprint
              ? isSeason
                ? 'SPRINT CLASSIFICATION · POIN TOP 8 DITAMBAHKAN KE KLASEMEN'
                : 'SPRINT EXHIBITION CLASSIFICATION'
              : isTest
              ? 'TELEMETRY DATA COLLECTED · TANPA PENGARUH KLASEMEN'
              : isSingle
              ? 'EXHIBITION CLASSIFICATION · TANPA PENGARUH KLASEMEN'
              : `OFFICIAL CLASSIFICATION · ${liveRace.totalLaps} LAPS`}
          </p>
        </div>

        {/* 3-Tier Broadcast Podium: P2 - P1 - P3 (Reveals P3 -> P2 -> P1) */}
        <div className="rm-grid-podium">
          {/* P2 */}
          <div
            className="rm-podium-card rm-podium-card--p2 rm-outro-podium"
            style={{ '--outro-delay': '480ms', '--podium-accent': podium?.[1]?.teamColor || '#d1d1dc' }}
          >
            <span className="rm-podium-watermark" aria-hidden="true">02</span>
            <div className="rm-podium-rank-row">
              <span className="rm-podium-rank-label">P2</span>
              {p2Entry?.isFastestLap && (
                <span className="rm-fl-pill">FL{p2Entry.fastestLapBonus > 0 ? ' +1' : ''}</span>
              )}
            </div>
            <div className="rm-podium-body">
              <div className="rm-podium-logo-wrap">
                <TeamLogo teamId={podium?.[1]?.teamId} teamName={podium?.[1]?.teamName} color={podium?.[1]?.teamColor} size={44} />
              </div>
              <div className="rm-podium-driver">{podium?.[1]?.name}</div>
              <div className="rm-podium-team">{podium?.[1]?.teamName}</div>
            </div>
            {renderPodiumFooter(p2Entry, false)}
          </div>

          {/* P1 Winner */}
          <div
            className="rm-podium-card rm-podium-card--p1 rm-outro-podium rm-outro-podium--winner"
            style={{ '--outro-delay': '700ms', '--podium-accent': winnerColor }}
          >
            <span className="rm-podium-watermark" aria-hidden="true">01</span>
            <div className="rm-podium-rank-row">
              <span className="rm-podium-rank-label rm-podium-rank-label--winner">
                {isSprint ? 'SPRINT WINNER' : 'RACE WINNER'}
              </span>
              {p1Entry?.isFastestLap && (
                <span className="rm-fl-pill">FL{p1Entry.fastestLapBonus > 0 ? ' +1' : ''}</span>
              )}
            </div>
            <div className="rm-podium-body">
              <div className="rm-podium-logo-wrap">
                <TeamLogo teamId={podium?.[0]?.teamId} teamName={podium?.[0]?.teamName} color={podium?.[0]?.teamColor} size={58} />
              </div>
              <div className="rm-podium-driver">{podium?.[0]?.name}</div>
              <div className="rm-podium-team">{podium?.[0]?.teamName}</div>
            </div>
            {renderPodiumFooter(p1Entry, true)}
          </div>

          {/* P3 */}
          <div
            className="rm-podium-card rm-podium-card--p3 rm-outro-podium"
            style={{ '--outro-delay': '280ms', '--podium-accent': podium?.[2]?.teamColor || '#cd7f32' }}
          >
            <span className="rm-podium-watermark" aria-hidden="true">03</span>
            <div className="rm-podium-rank-row">
              <span className="rm-podium-rank-label">P3</span>
              {p3Entry?.isFastestLap && (
                <span className="rm-fl-pill">FL{p3Entry.fastestLapBonus > 0 ? ' +1' : ''}</span>
              )}
            </div>
            <div className="rm-podium-body">
              <div className="rm-podium-logo-wrap">
                <TeamLogo teamId={podium?.[2]?.teamId} teamName={podium?.[2]?.teamName} color={podium?.[2]?.teamColor} size={40} />
              </div>
              <div className="rm-podium-driver">{podium?.[2]?.name}</div>
              <div className="rm-podium-team">{podium?.[2]?.teamName}</div>
            </div>
            {renderPodiumFooter(p3Entry, false)}
          </div>
        </div>

        {/* Fastest Lap Highlight Banner */}
        {fastestLap && (
          <div className="rm-fastest-lap-banner rm-outro-item" style={{ '--outro-delay': '960ms' }}>
            <div className="rm-fastest-lap-left">
              <Icon name="zap" size={16} className="rm-text-purple" />
              <span className="rm-fastest-lap-label">FASTEST LAP:</span>
              <span className="rm-livery-bar" style={{ background: fastestLap.teamColor }} />
              <strong>{fastestLap.driverName}</strong>
              <span className="rm-fastest-lap-team">
                ({fastestLap.teamName}
                {fastestLap.bestLapTimeSec ? ` • ${formatPreciseLapTime(fastestLap.bestLapTimeSec)}` : ''})
              </span>
            </div>
            <span className={`rm-tag ${fastestLap.bonusAwarded ? 'rm-tag-purple' : 'rm-tag-info'}`}>
              {isTest ? 'Lap Uji Tercepat' : fastestLap.bonusAwarded ? '+1 PTS BONUS' : 'Tanpa Bonus Poin'}
            </span>
          </div>
        )}

        {/* Race Director Performance & Tension Evaluation (Race Manager only) */}
        {isSeason && !isSprint && !isTeamManager && (
          <div className="rm-director-report rm-outro-item" style={{ '--outro-delay': '1120ms' }}>
            <div className="rm-director-report-head">
              <span>LAPORAN EVALUASI RACE DIRECTOR</span>
              <span className={`rm-tag ${reputationDelta >= 0 ? 'rm-tag-success' : 'rm-tag-danger'}`}>
                Integritas Liga: {reputationDelta >= 0 ? `+${reputationDelta}%` : `${reputationDelta}%`}
              </span>
            </div>
            <div className="rm-director-report-grid">
              <div className="rm-director-report-item">
                <span className="rm-director-report-label">Antusiasme Balapan</span>
                <strong className={raceExcitement >= 80 ? 'rm-text-green' : raceExcitement <= 55 ? 'rm-text-red' : 'rm-text-yellow'}>
                  {raceExcitement}%
                </strong>
              </div>
              <div className="rm-director-report-item">
                <span className="rm-director-report-label">SC/VSC Tanpa Bahaya</span>
                <strong className={unnecessaryNeutralizationLaps >= 2 ? 'rm-text-red' : 'rm-text-green'}>
                  {unnecessaryNeutralizationLaps} Lap
                </strong>
              </div>
              <div className="rm-director-report-item">
                <span className="rm-director-report-label">Skala Poin Seri</span>
                <strong>
                  {redFlagRule ? redFlagRule.label : 'Poin Penuh (100%)'}
                </strong>
              </div>
            </div>
          </div>
        )}

        {/* Drama & Major Incident Highlights */}
        {dramaHighlights.length > 0 && (
          <div className="rm-drama-summary-box rm-outro-item" style={{ '--outro-delay': '1260ms' }}>
            <div className="rm-drama-summary-head">
              <span>SOROTAN DRAMA &amp; INSIDEN SERI</span>
              <span className="rm-tag rm-tag-purple">{dramaHighlights.length} Momen Kunci</span>
            </div>
            <div className="rm-drama-summary-list">
              {dramaHighlights.slice(0, 5).map((item) => (
                <div key={item.id} className="rm-drama-summary-item">
                  <span
                    className={`rm-tag ${
                      item.category === 'CRASH' || item.category === 'DSQ'
                        ? 'rm-tag-danger'
                        : 'rm-tag-purple'
                    }`}
                  >
                    Lap {item.lap} • {item.category}
                  </span>
                  <span>
                    <strong>{item.title}</strong> — {item.detail}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Race Classification & Points Awarded Table */}
        {raceClassification.length > 0 && (
          <div className="rm-postrace-class-box rm-outro-item" style={{ '--outro-delay': '1380ms' }}>
            <div className="rm-postrace-class-head">
              <span>{isTest ? 'CATATAN WAKTU & POSISI TEST SESSION' : 'KLASIFIKASI & PEROLEHAN POIN SERI'}</span>
              <span>
                {isTest
                  ? `${raceClassification.filter((r) => !r.dnf).length} Mobil Menyelesaikan Uji Coba`
                  : `${raceClassification.filter((r) => r.totalPoints > 0).length} Pembalap Meraih Poin`}
              </span>
            </div>
            <div className="rm-table-scroll">
              <table className="rm-standings-table rm-standings-table--compact">
                <thead>
                  <tr>
                    <th>POS</th>
                    <th>PEMBALAP</th>
                    <th className="rm-col-hide-mobile">TIM</th>
                    <th className="rm-col-num">BEST LAP</th>
                    {!isTest && <th className="rm-col-num">POIN</th>}
                  </tr>
                </thead>
                <tbody>
                  {raceClassification.map((entry, idx) => (
                    <tr
                      key={entry.driverId}
                      className="rm-outro-row"
                      style={{ '--row-idx': Math.min(idx, 16) }}
                    >
                      <td>
                        <span className={`rm-standings-pos ${!entry.dnf && entry.position <= 3 ? `rm-standings-pos--p${entry.position}` : ''}`}>
                          {entry.dnf ? 'DNF' : `P${entry.position}`}
                        </span>
                      </td>
                      <td>
                        <div className="rm-standings-name-cell">
                          <TeamLogo teamId={entry.teamId} teamName={entry.teamName} color={entry.teamColor} size={22} />
                          <div>
                            <div className="rm-standings-primary">
                              {entry.name}
                              {entry.isFastestLap && (
                                <span className="rm-fl-pill" style={{ marginLeft: '6px' }}>
                                  FL{entry.fastestLapBonus > 0 ? ' +1' : ''}
                                </span>
                              )}
                            </div>
                            <div className="rm-standings-secondary rm-standings-mobile-team">
                              {entry.teamName}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="rm-standings-team rm-col-hide-mobile">{entry.teamName}</td>
                      <td className="rm-col-num rm-lap-time-cell">
                        {entry.dnf ? 'DNF' : formatPreciseLapTime(entry.bestLapTimeSec)}
                      </td>
                      {!isTest && (
                        <td className="rm-col-num rm-standings-pts">
                          {entry.dnf ? '0' : entry.totalPoints > 0 ? `+${entry.totalPoints}` : '0'}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!isSprint && weekendRecap && (weekendRecap.poleSitter || weekendRecap.sprintWinner) && (
          <div className="rm-weekend-recap-strip rm-outro-item" style={{ '--outro-delay': '1720ms' }}>
            {weekendRecap.poleSitter && (
              <div className="rm-weekend-recap-item">
                <span className="rm-tag rm-tag-purple">POLE POSITION</span>
                <span className="rm-livery-bar" style={{ background: weekendRecap.poleSitter.teamColor }} />
                <strong>{weekendRecap.poleSitter.name}</strong>
                <span className="rm-text-muted">
                  ({weekendRecap.poleSitter.teamName} • {formatPreciseLapTime(weekendRecap.poleSitter.lapTimeSec)})
                </span>
              </div>
            )}
            {weekendRecap.sprintWinner && (
              <div className="rm-weekend-recap-item">
                <span className="rm-tag rm-tag-danger">JUARA SPRINT</span>
                <span className="rm-livery-bar" style={{ background: weekendRecap.sprintWinner.teamColor }} />
                <strong>{weekendRecap.sprintWinner.name}</strong>
                <span className="rm-text-muted">({weekendRecap.sprintWinner.teamName})</span>
              </div>
            )}
          </div>
        )}

        {isTest && testReport && (
          <div className="rm-outro-item" style={{ marginBottom: '18px', textAlign: 'left', '--outro-delay': '1760ms' }}>
            <div className="rm-report-box" style={{ marginBottom: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
                <div style={{ fontWeight: 800, fontSize: '13px', letterSpacing: '0.04em' }}>
                  LAPORAN REGULASI TEST SESSION ({testReport.trackCondition.toUpperCase()} • {testReport.totalLaps} LAPS)
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <span className="rm-tag rm-tag-info">
                    Top Speed {testReport.regulationSummary.topSpeedKmh} km/h
                  </span>
                  <span className="rm-tag rm-tag-purple">
                    Konsensus Paddock {testReport.regulationSummary.overallConsensus}%
                  </span>
                  {testReport.regulationSummary.controversyCount > 0 && (
                    <span className="rm-tag rm-tag-warning">
                      {testReport.regulationSummary.controversyCount} Aturan Kontroversial
                    </span>
                  )}
                </div>
              </div>
              <div style={{ display: 'grid', gap: '6px', fontSize: '12px' }}>
                {testReport.regulationSummary.highlights.map((item, idx) => (
                  <div key={idx}>• {item}</div>
                ))}
              </div>
            </div>

            {testReport.slowestTen?.length > 0 && (
              <div className="rm-postrace-table-box">
                <div className="rm-postrace-table-head" style={{ flexWrap: 'wrap', gap: '8px' }}>
                  <span>DIAGNOSIS CELAH 10 PEMBALAP TERBELAKANG</span>
                  <span className="rm-tag rm-tag-danger">
                    {testReport.topBottlenecks?.[0]
                      ? `Celah Utama: ${testReport.topBottlenecks[0].label} (${testReport.topBottlenecks[0].count} pembalap)`
                      : 'Analisis Backmarker'}
                  </span>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table className="rm-table">
                    <thead>
                      <tr>
                        <th>POS</th>
                        <th>PEMBALAP</th>
                        <th>TIM</th>
                        <th style={{ textAlign: 'right' }}>GAP</th>
                        <th style={{ textAlign: 'right' }}>SPEC TERLEMAH</th>
                        <th>DIAGNOSIS CELAH KEKURANGAN</th>
                      </tr>
                    </thead>
                    <tbody>
                      {testReport.slowestTen.map((row) => (
                        <tr key={row.driverId}>
                          <td className="rm-td-pos">P{row.position}</td>
                          <td style={{ fontWeight: 700 }}>{row.driverName}</td>
                          <td>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                              <span className="rm-livery-bar" style={{ background: row.teamColor }} />
                              <span>{row.teamName}</span>
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                            {row.dnf ? 'DNF' : `+${Number(row.gapToLeader || 0).toFixed(2)}s`}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <span className={`rm-tag ${row.weakestSpec.score <= 80 ? 'rm-tag-danger' : 'rm-tag-warning'}`}>
                              {row.weakestSpec.label} {row.weakestSpec.score}
                            </span>
                          </td>
                          <td style={{ fontSize: '12px' }}>{row.gapDiagnosis}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Hadiah Pemasukan atau Penalti Refund Asosiasi (khusus Grand Prix Season Race) */}
        {isSprint ? (
          <div className="rm-report-box rm-outro-item" style={{ marginBottom: '18px', '--outro-delay': '1840ms' }}>
            {isSeason
              ? 'Sprint Race selesai! Poin Top 8 sudah masuk klasemen. Lanjutkan ke Grand Prix utama untuk menyelesaikan pekan balap dan mencairkan pendapatan liga.'
              : 'Sprint Race eksebisi selesai! Lanjutkan ke Grand Prix utama atau kembali ke Race Manager HQ.'}
          </div>
        ) : isSeason ? (
          <div
            className={`rm-payout-panel rm-outro-item ${isLoss ? 'rm-payout-panel--loss' : ''}`}
            style={{ '--outro-delay': '1840ms' }}
          >
            <div>
              <div className="rm-payout-label">
                {isLoss ? 'Beban Refund Penyelenggara' : 'Pendapatan Bersih Penyelenggara'}
              </div>
              <div className={`rm-payout-total ${isLoss ? 'rm-text-red' : ''}`}>
                {isLoss ? `-${formatCurrency(Math.abs(financialReward))}` : `+${formatCurrency(financialReward)}`}
              </div>
            </div>
            <div className="rm-payout-breakdown">
              <div>• Biaya Izin Tuan Rumah: +{formatCurrency(rewardBreakdown?.sanctionFee ?? 0)}</div>
              <div>• Bagi Hasil Tiket Penonton: +{formatCurrency(rewardBreakdown?.ticketGate ?? 0)}</div>
              <div>• Bonus Distribusi Hak Siar: +{formatCurrency(rewardBreakdown?.tvBonus ?? 0)}</div>
              {(rewardBreakdown?.franchiseFee ?? 0) > 0 && (
                <div>• Iuran Lisensi Grid Tim: +{formatCurrency(rewardBreakdown.franchiseFee)}</div>
              )}
              {(rewardBreakdown?.luxuryTax ?? 0) > 0 && (
                <div>• Pajak Kemewahan (Luxury Tax): +{formatCurrency(rewardBreakdown.luxuryTax)}</div>
              )}
              {(rewardBreakdown?.operatingCost ?? 0) > 0 && (
                <div className="rm-text-red">• Beban Operasional Stewards &amp; SC: -{formatCurrency(rewardBreakdown.operatingCost)}</div>
              )}
              {(rewardBreakdown?.refundPenalty ?? 0) > 0 && (
                <div className="rm-text-red">• Penalti Refund Tiket (&lt;25%): -{formatCurrency(rewardBreakdown.refundPenalty)}</div>
              )}
            </div>
          </div>
        ) : (
          <div className="rm-report-box rm-outro-item" style={{ marginBottom: '18px', '--outro-delay': '1840ms' }}>
            {isTest
              ? 'Mode Test Session: Sesi uji coba murni untuk validasi setup, performa ban, dan simulasi kondisi lintasan tanpa dampak ke klasemen maupun finansial.'
              : 'Mode Single Race: Klasemen kejuaraan musim dan neraca keuangan liga tidak berubah.'}
          </div>
        )}

        {isSeason &&
          !isSprint &&
          isTeamManager &&
          (pressPending || Boolean(pressResult)) &&
          lastRaceSummary &&
          onSubmitPress && (
            <div className="rm-outro-item" style={{ '--outro-delay': '1900ms' }}>
              <PressConferenceCard
                lastRaceSummary={lastRaceSummary}
                feedbackText={pressResult}
                onSelectChoice={handlePressChoice}
                variant="postrace"
              />
            </div>
          )}

        {isSprint ? (
          <div
            className="rm-outro-item rm-postrace-actions"
            style={{
              display: 'flex',
              gap: '10px',
              flexWrap: 'wrap',
              justifyContent: 'center',
              '--outro-delay': '1960ms',
            }}
          >
            <button
              type="button"
              className="rm-btn rm-btn-primary rm-hq-start-btn"
              onClick={() => {
                onExit?.();
                onStartNextSession?.();
              }}
            >
              <Icon name="play" size={16} />
              <span>Lanjut ke Qualifying GP</span>
            </button>
            <button
              type="button"
              className="rm-btn rm-btn-outline"
              onClick={() => {
                onExit?.();
                onSkipAllWeek?.();
              }}
            >
              <Icon name="zap" size={15} />
              <span>Skip All This Week</span>
            </button>
            <button type="button" className="rm-btn rm-btn-outline" onClick={onExit}>
              <span>Kembali ke Race Manager HQ</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="rm-btn rm-btn-primary rm-hq-start-btn rm-outro-item"
            style={{ '--outro-delay': '1960ms' }}
            onClick={onExit}
          >
            <Icon name="check" size={16} />
            <span>
              {isSeason ? 'Selesaikan Seri & Kembali ke Race Manager' : 'Kembali ke Race Manager HQ'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
