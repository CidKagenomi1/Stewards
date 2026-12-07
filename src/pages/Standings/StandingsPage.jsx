import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import Icon from '../../components/common/Icon.jsx';
import TeamLogo from '../../components/common/TeamLogo.jsx';
import RaceResultModal from '../../components/common/RaceResultModal.jsx';
import SeasonArchiveModal from '../../components/common/SeasonArchiveModal.jsx';

const TABS = [
  { id: 'drivers', label: 'Klasemen Pembalap', icon: 'trophy' },
  { id: 'constructors', label: 'Klasemen Konstruktor', icon: 'teams' },
  { id: 'calendar', label: 'Kalender & Riwayat Musim', icon: 'calendar' },
];

export default function StandingsPage() {
  const {
    leagueName,
    season,
    calendar,
    currentRoundIndex,
    seasonFinished,
    driverStandings,
    constructorStandings,
    championshipHistory,
    regulations,
    startNextSeason,
  } = useRaceManagerStore(
    useShallow((state) => ({
      leagueName: state.leagueName,
      season: state.season,
      calendar: state.calendar,
      currentRoundIndex: state.currentRoundIndex,
      seasonFinished: state.seasonFinished,
      driverStandings: state.driverStandings,
      constructorStandings: state.constructorStandings,
      championshipHistory: state.championshipHistory,
      regulations: state.regulations,
      startNextSeason: state.startNextSeason,
    }))
  );

  const [activeTab, setActiveTab] = useState('drivers');
  const [selectedRoundModal, setSelectedRoundModal] = useState(null);
  const [selectedSeasonArchive, setSelectedSeasonArchive] = useState(null);

  const completedRounds = calendar.filter((r) => r.status === 'completed').length;
  const totalRounds = calendar.length || 10;
  const progressPct = Math.round((completedRounds / totalRounds) * 100);
  const topDriver = driverStandings[0];
  const topConstructor = constructorStandings[0];
  const driverLeaderPoints = topDriver?.points || 0;
  const constructorLeaderPoints = topConstructor?.points || 0;

  return (
    <div className="animate-fadeIn">
      {/* Page Header */}
      <div className="rm-page-header">
        <div>
          <h1 className="rm-page-title">
            <Icon name="trophy" size={22} className="rm-text-yellow" />
            <span>KLASEMEN &amp; KALENDER MUSIM {season}</span>
          </h1>
          <p className="rm-page-desc">
            Papan klasemen kejuaraan dunia dan jadwal seri resmi <strong>{leagueName}</strong>.
          </p>
        </div>
        <div className="rm-standings-header-actions">
          <span className={`rm-tag ${seasonFinished ? 'rm-tag-warning' : 'rm-tag-info'}`}>
            {seasonFinished
              ? `Musim ${season} Selesai (${completedRounds}/${totalRounds})`
              : `Seri ${completedRounds}/${totalRounds} Selesai`}
          </span>
          <Link to="/" className="rm-btn rm-btn-outline">
            <Icon name="race-control" size={14} />
            <span>Ke Race Control HQ</span>
          </Link>
        </div>
      </div>

      {/* Season Progress Bar */}
      <div className="rm-card rm-season-progress-card">
        <div className="rm-season-progress-head">
          <span className="rm-season-progress-label">
            PROGRES KALENDER MUSIM {season}: <strong>{completedRounds} / {totalRounds} SERI GRAND PRIX</strong>
          </span>
          <span className="rm-season-progress-pct">{progressPct}%</span>
        </div>
        <div className="rm-season-progress-track">
          <div className="rm-season-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      {/* Season Finale Coronation Banner */}
      {seasonFinished && (
        <div className="rm-card-featured rm-coronation-card">
          <div className="rm-coronation-top">
            <div>
              <span className="rm-tag rm-tag-warning">
                PENOBATAN JUARA DUNIA — MUSIM {season} RESMI BERAKHIR
              </span>
              <h2 className="rm-coronation-title">
                KEJUARAAN DUNIA MUSIM {season} TELAH DITUNTASKAN
              </h2>
              <p className="rm-coronation-sub">
                Seluruh {totalRounds} seri kalender musim ini selesai digelar. Arsipkan gelar juara ke Hall of Fame dan buka Musim {season + 1}.
              </p>
            </div>
            <button
              type="button"
              className="rm-btn rm-btn-primary rm-hq-start-btn"
              onClick={startNextSeason}
            >
              <Icon name="play" size={15} />
              <span>Mulai Musim {season + 1}</span>
            </button>
          </div>

          <div className="rm-coronation-champs">
            {topDriver && (
              <div className="rm-coronation-champ-box">
                <span className="rm-tag rm-tag-warning">JUARA DUNIA PEMBALAP</span>
                <div className="rm-coronation-champ-row">
                  <TeamLogo teamId={topDriver.teamId} teamName={topDriver.teamName} color={topDriver.teamColor} size={36} />
                  <div>
                    <div className="rm-coronation-champ-name">{topDriver.name}</div>
                    <div className="rm-coronation-champ-meta">
                      {topDriver.teamName} • {topDriver.points} Poin ({topDriver.wins} Menang)
                    </div>
                  </div>
                </div>
              </div>
            )}

            {topConstructor && (
              <div className="rm-coronation-champ-box">
                <span className="rm-tag rm-tag-info">JUARA DUNIA KONSTRUKTOR</span>
                <div className="rm-coronation-champ-row">
                  <TeamLogo teamId={topConstructor.teamId} teamName={topConstructor.teamName} color={topConstructor.color} size={36} />
                  <div>
                    <div className="rm-coronation-champ-name">{topConstructor.teamName}</div>
                    <div className="rm-coronation-champ-meta">
                      {topConstructor.country} • {topConstructor.points} Poin ({topConstructor.wins} Menang)
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Top Championship KPIs */}
      <div className="rm-grid-4 rm-standings-kpi-grid">
        <div className="rm-stat-card">
          <div className="rm-kpi-label">Pemimpin Pembalap</div>
          <div className="rm-kpi-val rm-text-yellow">
            {topDriver && topDriver.points > 0 ? topDriver.name : 'Belum Ada Poin'}
          </div>
          <div className="rm-kpi-sub">
            {topDriver && topDriver.points > 0
              ? `${topDriver.points} PTS • ${topDriver.teamName}`
              : 'Menunggu seri pembuka selesai'}
          </div>
        </div>

        <div className="rm-stat-card">
          <div className="rm-kpi-label">Pemimpin Konstruktor</div>
          <div className="rm-kpi-val rm-text-blue">
            {topConstructor && topConstructor.points > 0 ? topConstructor.teamName : 'Belum Ada Poin'}
          </div>
          <div className="rm-kpi-sub">
            {topConstructor && topConstructor.points > 0
              ? `${topConstructor.points} PTS • ${topConstructor.wins} Kemenangan`
              : 'Menunggu hasil seri pertama'}
          </div>
        </div>

        <div className="rm-stat-card">
          <div className="rm-kpi-label">Sistem Poin Aktif</div>
          <div className="rm-kpi-val">{regulations.pointsSystem}</div>
          <div className="rm-kpi-sub">Ditetapkan di Buku Regulasi</div>
        </div>

        <div className="rm-stat-card">
          <div className="rm-kpi-label">Bonus Fastest Lap</div>
          <div className={`rm-kpi-val ${regulations.bonusFastestLapPoint !== false ? 'rm-text-purple' : ''}`}>
            {regulations.bonusFastestLapPoint !== false ? '+1 Poin Aktif' : 'Nonaktif'}
          </div>
          <div className="rm-kpi-sub">
            {regulations.bonusFastestLapPoint !== false
              ? 'Diberikan jika finis zona poin'
              : 'Tidak ada poin bonus lap tercepat'}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="rm-tabs-bar" role="tablist" aria-label="Kategori klasemen dan kalender">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            id={`standings-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`standings-panel-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            className={`rm-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
          >
            <Icon name={tab.icon} size={15} />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Drivers Championship Table */}
      {activeTab === 'drivers' && (
        <div
          id="standings-panel-drivers"
          role="tabpanel"
          aria-labelledby="standings-tab-drivers"
          className="rm-card"
        >
          <div className="rm-section-head">
            <h2 className="rm-section-title">KLASEMEN KEJUARAAN PEMBALAP — MUSIM {season}</h2>
            <span className="rm-tag rm-tag-info">{driverStandings.length} Pembalap Terdaftar</span>
          </div>

          <div className="rm-table-scroll">
            <table className="rm-standings-table">
              <thead>
                <tr>
                  <th>POS</th>
                  <th>PEMBALAP</th>
                  <th className="rm-col-hide-mobile">KONSTRUKTOR</th>
                  <th className="rm-col-num rm-col-hide-xs">SERI</th>
                  <th className="rm-col-num rm-col-hide-xs">MENANG</th>
                  <th className="rm-col-num rm-col-hide-xs">PODIUM</th>
                  <th className="rm-col-num rm-col-hide-mobile">FL</th>
                  <th className="rm-col-num rm-col-hide-mobile">DNF</th>
                  <th className="rm-col-num">GAP</th>
                  <th className="rm-col-num">POIN</th>
                </tr>
              </thead>
              <tbody>
                {driverStandings.map((driver, idx) => {
                  const pos = idx + 1;
                  const gap = pos === 1 ? 0 : driverLeaderPoints - driver.points;
                  return (
                    <tr key={driver.driverId} className={pos === 1 && driver.points > 0 ? 'rm-row-leader' : ''}>
                      <td>
                        <span className={`rm-standings-pos ${pos <= 3 ? `rm-standings-pos--p${pos}` : ''}`}>
                          {pos}
                        </span>
                      </td>
                      <td>
                        <div className="rm-standings-name-cell">
                          <TeamLogo teamId={driver.teamId} teamName={driver.teamName} color={driver.teamColor} size={24} />
                          <div>
                            <div className="rm-standings-primary">{driver.name}</div>
                            <div className="rm-standings-secondary">
                              {driver.nationality}
                              <span className="rm-standings-mobile-team"> • {driver.teamName}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="rm-standings-team rm-col-hide-mobile">{driver.teamName}</td>
                      <td className="rm-col-num rm-col-hide-xs">{driver.races}</td>
                      <td className="rm-col-num rm-col-hide-xs">{driver.wins}</td>
                      <td className="rm-col-num rm-col-hide-xs">{driver.podiums}</td>
                      <td className="rm-col-num rm-col-hide-mobile">
                        <span className={driver.fastestLaps > 0 ? 'rm-text-purple' : ''}>{driver.fastestLaps}</span>
                      </td>
                      <td className="rm-col-num rm-col-hide-mobile">{driver.dnfs}</td>
                      <td className="rm-col-num rm-standings-gap">
                        {driverLeaderPoints === 0 || pos === 1 ? '—' : `-${gap}`}
                      </td>
                      <td className="rm-col-num rm-standings-pts">{driver.points}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Constructors Championship Table */}
      {activeTab === 'constructors' && (
        <div
          id="standings-panel-constructors"
          role="tabpanel"
          aria-labelledby="standings-tab-constructors"
          className="rm-card"
        >
          <div className="rm-section-head">
            <h2 className="rm-section-title">KLASEMEN KEJUARAAN KONSTRUKTOR — MUSIM {season}</h2>
            <span className="rm-tag rm-tag-info">{constructorStandings.length} Tim Konstruktor</span>
          </div>

          <div className="rm-table-scroll">
            <table className="rm-standings-table">
              <thead>
                <tr>
                  <th>POS</th>
                  <th>TIM KONSTRUKTOR</th>
                  <th className="rm-col-hide-mobile">NEGARA</th>
                  <th className="rm-col-num rm-col-hide-xs">SERI</th>
                  <th className="rm-col-num rm-col-hide-xs">MENANG</th>
                  <th className="rm-col-num rm-col-hide-xs">PODIUM</th>
                  <th className="rm-col-num rm-col-hide-mobile">FL</th>
                  <th className="rm-col-num">GAP</th>
                  <th className="rm-col-num">POIN</th>
                </tr>
              </thead>
              <tbody>
                {constructorStandings.map((team, idx) => {
                  const pos = idx + 1;
                  const gap = pos === 1 ? 0 : constructorLeaderPoints - team.points;
                  return (
                    <tr key={team.teamId} className={pos === 1 && team.points > 0 ? 'rm-row-leader' : ''}>
                      <td>
                        <span className={`rm-standings-pos ${pos <= 3 ? `rm-standings-pos--p${pos}` : ''}`}>
                          {pos}
                        </span>
                      </td>
                      <td>
                        <div className="rm-standings-name-cell">
                          <TeamLogo teamId={team.teamId} teamName={team.teamName} color={team.color} size={26} />
                          <div className="rm-standings-primary">{team.teamName}</div>
                        </div>
                      </td>
                      <td className="rm-standings-team rm-col-hide-mobile">{team.country}</td>
                      <td className="rm-col-num rm-col-hide-xs">{team.races}</td>
                      <td className="rm-col-num rm-col-hide-xs">{team.wins}</td>
                      <td className="rm-col-num rm-col-hide-xs">{team.podiums}</td>
                      <td className="rm-col-num rm-col-hide-mobile">
                        <span className={team.fastestLaps > 0 ? 'rm-text-purple' : ''}>{team.fastestLaps}</span>
                      </td>
                      <td className="rm-col-num rm-standings-gap">
                        {constructorLeaderPoints === 0 || pos === 1 ? '—' : `-${gap}`}
                      </td>
                      <td className="rm-col-num rm-standings-pts">{team.points}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Season Calendar & Hall of Fame */}
      {activeTab === 'calendar' && (
        <div
          id="standings-panel-calendar"
          role="tabpanel"
          aria-labelledby="standings-tab-calendar"
          className="rm-calendar-stack"
        >
          <div className="rm-card">
            <div className="rm-section-head">
              <h2 className="rm-section-title">KALENDER RESMI MUSIM {season} ({totalRounds} SERI)</h2>
              <span className="rm-tag rm-tag-success">{completedRounds} Selesai • {totalRounds - completedRounds} Tersisa</span>
            </div>

            <div className="rm-calendar-grid">
              {calendar.map((roundEntry, idx) => {
                const isCompleted = roundEntry.status === 'completed';
                const isCurrent = !seasonFinished && idx === currentRoundIndex && !isCompleted;
                return (
                  <div
                    key={`${roundEntry.round}-${roundEntry.circuitId}`}
                    role={isCompleted ? 'button' : undefined}
                    tabIndex={isCompleted ? 0 : undefined}
                    onClick={
                      isCompleted
                        ? () =>
                            setSelectedRoundModal({
                              roundEntry,
                              seasonNumber: season,
                              fromSeasonArchive: false,
                            })
                        : undefined
                    }
                    onKeyDown={
                      isCompleted
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedRoundModal({
                                roundEntry,
                                seasonNumber: season,
                                fromSeasonArchive: false,
                              });
                            }
                          }
                        : undefined
                    }
                    className={`rm-calendar-card ${isCurrent ? 'rm-selected-card' : ''} ${
                      isCompleted ? 'rm-calendar-card--done rm-calendar-card--clickable' : ''
                    }`}
                  >
                    <div className="rm-calendar-card-head">
                      <span className="rm-calendar-round">SERI {roundEntry.round}</span>
                      {isCompleted ? (
                        <span className="rm-tag rm-tag-success">Selesai</span>
                      ) : isCurrent ? (
                        <span className="rm-tag rm-tag-warning">Seri Berikutnya</span>
                      ) : (
                        <span className="rm-tag rm-tag-info">Terjadwal</span>
                      )}
                    </div>

                    <div className="rm-calendar-circuit-row">
                      <span className="rm-flag-chip">{roundEntry.flag}</span>
                      <div>
                        <div className="rm-calendar-circuit-name">{roundEntry.circuitName}</div>
                        <div className="rm-calendar-circuit-loc">
                          {roundEntry.location}, {roundEntry.country} • {roundEntry.lengthKm} km • {roundEntry.defaultLaps || 53} Laps
                        </div>
                      </div>
                    </div>

                    {isCompleted ? (
                      <>
                        <div className="rm-calendar-result-box">
                          <div className="rm-calendar-winner-line">
                            <span
                              className="rm-calendar-team-dot"
                              style={{ background: roundEntry.winnerTeamColor || 'var(--rm-red)' }}
                            />
                            <strong>P1: {roundEntry.winnerName}</strong>
                            <span>({roundEntry.winnerTeam})</span>
                          </div>
                          {roundEntry.fastestLapDriverName && (
                            <div className="rm-calendar-fl-line">
                              Fastest Lap: <span className="rm-text-purple">{roundEntry.fastestLapDriverName}</span>
                            </div>
                          )}
                        </div>
                        <div className="rm-card-action-foot">
                          <span>Lihat Hasil Balapan</span>
                          <Icon name="arrow-right" size={12} />
                        </div>
                      </>
                    ) : (
                      <div className="rm-calendar-upcoming-foot">
                        <span>{isCurrent ? 'Siap digelar dari Race Control HQ' : 'Menunggu seri sebelumnya'}</span>
                        {isCurrent && (
                          <Link to="/" className="rm-inline-link">
                            <span>Buka HQ</span>
                            <Icon name="arrow-right" size={12} />
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rm-card">
            <div className="rm-section-head">
              <h2 className="rm-section-title">HALL OF FAME — JUARA DUNIA ANTAR MUSIM</h2>
              <span className="rm-tag rm-tag-info">{championshipHistory.length} Musim Tuntas</span>
            </div>

            {championshipHistory.length === 0 ? (
              <div className="rm-report-box">
                Belum ada arsip juara dunia. Tuntaskan seluruh {totalRounds} seri pada Musim {season} untuk menobatkan Juara Dunia Pembalap dan Konstruktor pertama di kejuaraan ini.
              </div>
            ) : (
              <div className="rm-history-grid">
                {championshipHistory.map((item) => (
                  <div
                    key={item.season}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedSeasonArchive(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedSeasonArchive(item);
                      }
                    }}
                    className="rm-history-card rm-history-card--clickable"
                  >
                    <div className="rm-history-season-head">
                      <span className="rm-tag rm-tag-warning">MUSIM {item.season}</span>
                      <span className="rm-news-week">{item.totalRounds} Seri</span>
                    </div>
                    <div className="rm-history-rows">
                      {item.driverChampion && (
                        <div className="rm-history-row">
                          <span className="rm-history-role">Pembalap:</span>
                          <strong>{item.driverChampion.name}</strong>
                          <span className="rm-history-pts">({item.driverChampion.points} pts)</span>
                        </div>
                      )}
                      {item.constructorChampion && (
                        <div className="rm-history-row">
                          <span className="rm-history-role">Konstruktor:</span>
                          <strong>{item.constructorChampion.teamName}</strong>
                          <span className="rm-history-pts">({item.constructorChampion.points} pts)</span>
                        </div>
                      )}
                    </div>
                    <div className="rm-card-action-foot">
                      <span>Buka Arsip Musim</span>
                      <Icon name="arrow-right" size={12} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <SeasonArchiveModal
        isOpen={Boolean(selectedSeasonArchive) && !selectedRoundModal?.fromSeasonArchive}
        seasonEntry={selectedSeasonArchive}
        onClose={() => setSelectedSeasonArchive(null)}
        onSelectRound={(roundEntry) =>
          setSelectedRoundModal({
            roundEntry,
            seasonNumber: selectedSeasonArchive?.season,
            fromSeasonArchive: true,
          })
        }
      />

      <RaceResultModal
        isOpen={Boolean(selectedRoundModal)}
        roundEntry={selectedRoundModal?.roundEntry || null}
        seasonNumber={selectedRoundModal?.seasonNumber}
        onBack={
          selectedRoundModal?.fromSeasonArchive
            ? () => setSelectedRoundModal(null)
            : null
        }
        backLabel={
          selectedRoundModal?.fromSeasonArchive
            ? `Arsip Musim ${selectedRoundModal.seasonNumber}`
            : null
        }
        onClose={() => {
          setSelectedRoundModal(null);
          if (selectedRoundModal?.fromSeasonArchive) {
            setSelectedSeasonArchive(null);
          }
        }}
      />
    </div>
  );
}
