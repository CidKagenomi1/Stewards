import React from 'react';
import Icon from '../../../components/common/Icon.jsx';
import { formatCurrency, formatPreciseLapTime } from '../../../utils/formatters.js';

export default function PostRaceSummary({ liveRace, onExit }) {
  const {
    sessionMode = 'season',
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
  } = liveRace;

  const isLoss = financialReward < 0;
  const isSeason = sessionMode === 'season';
  const isSingle = sessionMode === 'single';
  const isTest = sessionMode === 'test';

  return (
    <div className="animate-fadeIn rm-postrace-wrap">
      <div className="rm-card-featured rm-postrace-card">
        <div className="rm-checkered-bar" />

        <div className="rm-postrace-trophy">
          <Icon name="trophy" size={32} />
        </div>

        <div className="rm-postrace-series-pill">
          <span className={`rm-tag ${isTest ? 'rm-tag-info' : isSingle ? 'rm-tag-purple' : 'rm-tag-warning'}`}>
            {isTest
              ? `TEST SESSION • ${liveRace.totalLaps} LAPS`
              : isSingle
              ? `SINGLE RACE (EXHIBITION) • ${liveRace.totalLaps} LAPS`
              : `MUSIM ${seasonNumber} • SERI #${roundNumber}`}
          </span>
          {redFlagRule && (
            <span className={`rm-tag ${redFlagRule.pointsMultiplier === 0 ? 'rm-tag-danger' : redFlagRule.pointsMultiplier < 1 ? 'rm-tag-warning' : 'rm-tag-info'}`}>
              {redFlagRule.label}
            </span>
          )}
        </div>

        <h1 className="rm-postrace-title">
          {isTest
            ? `HASIL TELEMETRI TEST SESSION — ${circuit?.name.toUpperCase()}`
            : isSingle
            ? `HASIL SINGLE RACE — ${circuit?.name.toUpperCase()}`
            : `HASIL RESMI GRAND PRIX ${circuit?.name.toUpperCase()}`}
        </h1>
        <p className="rm-postrace-sub">
          {isTest
            ? 'Sesi uji coba & pengumpulan telemetri selesai. Data tidak memengaruhi klasemen maupun kas kejuaraan.'
            : isSingle
            ? 'Balapan tunggal (eksebisi) selesai tanpa memengaruhi poin klasemen musim atau neraca liga.'
            : 'Sesi kejuaraan selesai diawasi oleh panel komisioner dan pengawas balap.'}
        </p>

        {/* Podium P2 - P1 - P3 */}
        <div className="rm-grid-podium">
          {/* P2 */}
          <div className="rm-podium-card rm-podium-card--p2">
            <span className="rm-tag rm-tag-info">POSISI 2</span>
            <div className="rm-podium-livery-line" style={{ background: podium[1]?.teamColor }} />
            <div className="rm-podium-driver">{podium[1]?.name}</div>
            <div className="rm-podium-team">{podium[1]?.teamName}</div>
          </div>

          {/* P1 Winner */}
          <div className="rm-podium-card rm-podium-card--p1">
            <span className="rm-tag rm-tag-warning">JUARA GRAND PRIX</span>
            <div className="rm-podium-livery-line" style={{ background: podium[0]?.teamColor }} />
            <div className="rm-podium-driver">{podium[0]?.name}</div>
            <div className="rm-podium-team">{podium[0]?.teamName}</div>
          </div>

          {/* P3 */}
          <div className="rm-podium-card rm-podium-card--p3">
            <span className="rm-tag rm-tag-danger">POSISI 3</span>
            <div className="rm-podium-livery-line" style={{ background: podium[2]?.teamColor }} />
            <div className="rm-podium-driver">{podium[2]?.name}</div>
            <div className="rm-podium-team">{podium[2]?.teamName}</div>
          </div>
        </div>

        {/* Fastest Lap Highlight Banner */}
        {fastestLap && (
          <div className="rm-fastest-lap-banner">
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

        {/* Race Director Performance & Tension Evaluation */}
        {isSeason && (
          <div className="rm-director-report">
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
          <div className="rm-drama-summary-box">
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
          <div className="rm-postrace-class-box">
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
                    <th>TIM</th>
                    <th className="rm-col-num">BEST LAP</th>
                    {!isTest && <th className="rm-col-num">POIN</th>}
                  </tr>
                </thead>
                <tbody>
                  {raceClassification.map((entry) => (
                    <tr key={entry.driverId}>
                      <td>
                        <span className={`rm-standings-pos ${!entry.dnf && entry.position <= 3 ? `rm-standings-pos--p${entry.position}` : ''}`}>
                          {entry.dnf ? 'DNF' : `P${entry.position}`}
                        </span>
                      </td>
                      <td>
                        <div className="rm-standings-name-cell">
                          <div className="rm-livery-bar" style={{ background: entry.teamColor }} />
                          <span className="rm-standings-primary">{entry.name}</span>
                          {entry.isFastestLap && (
                            <span className="rm-fl-pill">FL{entry.fastestLapBonus > 0 ? ' +1' : ''}</span>
                          )}
                        </div>
                      </td>
                      <td className="rm-standings-team">{entry.teamName}</td>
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

        {/* Hadiah Pemasukan atau Penalti Refund Asosiasi (khusus Season Race) */}
        {isSeason ? (
          <div className={`rm-payout-panel ${isLoss ? 'rm-payout-panel--loss' : ''}`}>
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
          <div className="rm-report-box" style={{ marginBottom: '18px' }}>
            {isTest
              ? 'Mode Test Session: Sesi uji coba murni untuk validasi setup, performa ban, dan simulasi kondisi lintasan tanpa dampak ke klasemen maupun finansial.'
              : 'Mode Single Race: Klasemen kejuaraan musim dan neraca keuangan liga tidak berubah.'}
          </div>
        )}

        <button type="button" className="rm-btn rm-btn-primary rm-hq-start-btn" onClick={onExit}>
          <Icon name="check" size={16} />
          <span>
            {isSeason ? 'Selesaikan Seri & Kembali ke Race Control' : 'Kembali ke Race Control HQ'}
          </span>
        </button>
      </div>
    </div>
  );
}
