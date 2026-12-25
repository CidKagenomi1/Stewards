import React, { useMemo, useState } from 'react';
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

export default function StandingsPage({ embedded = false } = {}) {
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
  const [driverSortKey, setDriverSortKey] = useState('points');
  const [driverSortDir, setDriverSortDir] = useState('desc');

  const completedRounds = calendar.filter((r) => r.status === 'completed').length;
  const totalRounds = calendar.length || 10;
  const progressPct = Math.round((completedRounds / totalRounds) * 100);
  const topDriver = driverStandings[0];
  const topConstructor = constructorStandings[0];
  const driverLeaderPoints = topDriver?.points || 0;
  const constructorLeaderPoints = topConstructor?.points || 0;

  const officialDriverRankMap = useMemo(() => {
    const map = new Map();
    driverStandings.forEach((d, idx) => {
      map.set(d.driverId, idx + 1);
    });
    return map;
  }, [driverStandings]);

  const gpResultsByRound = useMemo(() => {
    const byRound = new Map();
    calendar.forEach((roundEntry) => {
      const classification = roundEntry?.raceSummary?.classification;
      const driverMap = new Map();
      if (roundEntry?.status === 'completed' && Array.isArray(classification)) {
        classification.forEach((entry) => {
          if (entry?.driverId) {
            driverMap.set(entry.driverId, entry);
          }
        });
      }
      byRound.set(roundEntry.round, driverMap);
    });
    return byRound;
  }, [calendar]);

  const completedCalendarRounds = useMemo(
    () => calendar.filter((r) => r.status === 'completed'),
    [calendar]
  );

  const handleDriverSort = (nextKey) => {
    if (driverSortKey === nextKey) {
      setDriverSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setDriverSortKey(nextKey);
    const defaultAsc = nextKey === 'name' || nextKey.startsWith('gp:');
    setDriverSortDir(defaultAsc ? 'asc' : 'desc');
  };

  const sortedDriverStandings = useMemo(() => {
    const list = [...driverStandings];
    if (driverSortKey === 'points' && driverSortDir === 'desc') {
      return list;
    }

    const dirMultiplier = driverSortDir === 'asc' ? 1 : -1;

    list.sort((a, b) => {
      if (driverSortKey === 'name') {
        const cmp = String(a.name || '').localeCompare(String(b.name || ''));
        if (cmp !== 0) return cmp * dirMultiplier;
      } else if (driverSortKey.startsWith('gp:')) {
        const roundNum = Number(driverSortKey.slice(3));
        const roundMap = gpResultsByRound.get(roundNum);
        const resA = roundMap?.get(a.driverId);
        const resB = roundMap?.get(b.driverId);

        if (!resA && !resB) {
          return (officialDriverRankMap.get(a.driverId) || 999) - (officialDriverRankMap.get(b.driverId) || 999);
        }
        if (!resA) return 1;
        if (!resB) return -1;

        const scoreA = resA.dnf ? 998 : (resA.position ?? 997);
        const scoreB = resB.dnf ? 998 : (resB.position ?? 997);
        if (scoreA !== scoreB) return (scoreA - scoreB) * dirMultiplier;
      } else {
        const valA = Number(a[driverSortKey] ?? 0);
        const valB = Number(b[driverSortKey] ?? 0);
        if (valA !== valB) return (valA - valB) * dirMultiplier;
      }

      return (officialDriverRankMap.get(a.driverId) || 999) - (officialDriverRankMap.get(b.driverId) || 999);
    });

    return list;
  }, [driverStandings, driverSortKey, driverSortDir, gpResultsByRound, officialDriverRankMap]);

  return (
    <div className="animate-fadeIn">
      {/* Page Header */}
      {!embedded && (
        <div className="rm-page-header">
        <div>
          <div className="rm-page-eyebrow">Race Manager · Klasemen</div>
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
          <Link to="/hq?hq=race" className="rm-btn rm-btn-outline">
            <Icon name="race-control" size={14} />
            <span>Ke Race Manager HQ</span>
          </Link>
        </div>
      </div>
      )}

      {/* Season Progress Bar */}
      <div className="rm-card rm-work-panel rm-season-progress-card">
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
        <div className="rm-card rm-work-panel rm-coronation-card">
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
      <div className="rm-tabs-bar rm-tabs-bar--wrap-mobile" role="tablist" aria-label="Kategori klasemen dan kalender">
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
          className="rm-card rm-work-panel"
        >
          <div className="rm-section-head">
            <h2 className="rm-section-title">KLASEMEN KEJUARAAN PEMBALAP — MUSIM {season}</h2>
            <span className="rm-tag rm-tag-info">{driverStandings.length} Pembalap Terdaftar</span>
          </div>

          <div className="rm-standings-toolbar">
            <div className="rm-standings-sort-group">
              <label htmlFor="driver-standings-sort" className="rm-standings-sort-label">
                Urutkan:
              </label>
              <select
                id="driver-standings-sort"
                className="rm-select rm-standings-sort-select"
                value={driverSortKey}
                onChange={(e) => handleDriverSort(e.target.value)}
              >
                <option value="points">Klasemen Resmi (Poin)</option>
                <option value="wins">Jumlah Menang</option>
                <option value="podiums">Jumlah Podium</option>
                <option value="fastestLaps">Fastest Lap</option>
                <option value="dnfs">DNF</option>
                <option value="races">Jumlah Seri</option>
                <option value="name">Nama Pembalap (A-Z)</option>
                {completedCalendarRounds.map((r) => (
                  <option key={r.round} value={`gp:${r.round}`}>
                    Hasil GP R{r.round} — {r.country || r.circuitName}
                  </option>
                ))}
              </select>

              <button
                type="button"
                className="rm-btn rm-btn-outline rm-btn-sm"
                onClick={() => setDriverSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
                title="Ubah arah urutan"
                aria-label="Ubah arah urutan"
              >
                <span>{driverSortDir === 'asc' ? '▲ Naik' : '▼ Turun'}</span>
              </button>

              {(driverSortKey !== 'points' || driverSortDir !== 'desc') && (
                <button
                  type="button"
                  className="rm-btn rm-btn-outline rm-btn-sm"
                  onClick={() => {
                    setDriverSortKey('points');
                    setDriverSortDir('desc');
                  }}
                >
                  Reset
                </button>
              )}
            </div>

            <div className="rm-standings-legend">
              <span className="rm-gp-legend-item"><i className="rm-gp-cell rm-gp-cell--p1">1</i> P1</span>
              <span className="rm-gp-legend-item"><i className="rm-gp-cell rm-gp-cell--p2">2</i> P2</span>
              <span className="rm-gp-legend-item"><i className="rm-gp-cell rm-gp-cell--p3">3</i> P3</span>
              <span className="rm-gp-legend-item"><i className="rm-gp-cell rm-gp-cell--pts">5</i> Poin</span>
              <span className="rm-gp-legend-item"><i className="rm-gp-cell rm-gp-cell--dnf">DNF</i> Gagal Finis</span>
            </div>
          </div>

          <div className="rm-table-scroll">
            <table className="rm-standings-table">
              <thead>
                <tr>
                  <th>
                    <button
                      type="button"
                      className={`rm-th-sort-btn ${driverSortKey === 'points' ? 'is-active' : ''}`}
                      onClick={() => handleDriverSort('points')}
                      title="Urutkan berdasarkan posisi klasemen"
                    >
                      <span>POS</span>
                      {driverSortKey === 'points' && (
                        <span className="rm-sort-arrow">{driverSortDir === 'asc' ? '▲' : '▼'}</span>
                      )}
                    </button>
                  </th>
                  <th>
                    <button
                      type="button"
                      className={`rm-th-sort-btn ${driverSortKey === 'name' ? 'is-active' : ''}`}
                      onClick={() => handleDriverSort('name')}
                      title="Urutkan berdasarkan nama pembalap"
                    >
                      <span>PEMBALAP</span>
                      {driverSortKey === 'name' && (
                        <span className="rm-sort-arrow">{driverSortDir === 'asc' ? '▲' : '▼'}</span>
                      )}
                    </button>
                  </th>
                  <th className="rm-col-hide-mobile">KONSTRUKTOR</th>
                  <th className="rm-col-num rm-col-hide-xs">
                    <button
                      type="button"
                      className={`rm-th-sort-btn rm-th-sort-btn--num ${driverSortKey === 'races' ? 'is-active' : ''}`}
                      onClick={() => handleDriverSort('races')}
                    >
                      <span>SERI</span>
                      {driverSortKey === 'races' && (
                        <span className="rm-sort-arrow">{driverSortDir === 'asc' ? '▲' : '▼'}</span>
                      )}
                    </button>
                  </th>
                  <th className="rm-col-num rm-col-hide-xs">
                    <button
                      type="button"
                      className={`rm-th-sort-btn rm-th-sort-btn--num ${driverSortKey === 'wins' ? 'is-active' : ''}`}
                      onClick={() => handleDriverSort('wins')}
                    >
                      <span>MENANG</span>
                      {driverSortKey === 'wins' && (
                        <span className="rm-sort-arrow">{driverSortDir === 'asc' ? '▲' : '▼'}</span>
                      )}
                    </button>
                  </th>
                  <th className="rm-col-num rm-col-hide-xs">
                    <button
                      type="button"
                      className={`rm-th-sort-btn rm-th-sort-btn--num ${driverSortKey === 'podiums' ? 'is-active' : ''}`}
                      onClick={() => handleDriverSort('podiums')}
                    >
                      <span>PODIUM</span>
                      {driverSortKey === 'podiums' && (
                        <span className="rm-sort-arrow">{driverSortDir === 'asc' ? '▲' : '▼'}</span>
                      )}
                    </button>
                  </th>
                  <th className="rm-col-num rm-col-hide-mobile">
                    <button
                      type="button"
                      className={`rm-th-sort-btn rm-th-sort-btn--num ${driverSortKey === 'fastestLaps' ? 'is-active' : ''}`}
                      onClick={() => handleDriverSort('fastestLaps')}
                    >
                      <span>FL</span>
                      {driverSortKey === 'fastestLaps' && (
                        <span className="rm-sort-arrow">{driverSortDir === 'asc' ? '▲' : '▼'}</span>
                      )}
                    </button>
                  </th>
                  <th className="rm-col-num rm-col-hide-mobile">
                    <button
                      type="button"
                      className={`rm-th-sort-btn rm-th-sort-btn--num ${driverSortKey === 'dnfs' ? 'is-active' : ''}`}
                      onClick={() => handleDriverSort('dnfs')}
                    >
                      <span>DNF</span>
                      {driverSortKey === 'dnfs' && (
                        <span className="rm-sort-arrow">{driverSortDir === 'asc' ? '▲' : '▼'}</span>
                      )}
                    </button>
                  </th>
                  {calendar.map((roundEntry) => {
                    const gpKey = `gp:${roundEntry.round}`;
                    const isCompleted = roundEntry.status === 'completed';
                    const isSorted = driverSortKey === gpKey;
                    return (
                      <th key={`gp-head-${roundEntry.round}`} className="rm-col-gp">
                        {isCompleted ? (
                          <button
                            type="button"
                            className={`rm-th-sort-btn rm-th-sort-btn--gp ${isSorted ? 'is-active' : ''}`}
                            onClick={() => handleDriverSort(gpKey)}
                            title={`Urutkan berdasarkan hasil GP Seri ${roundEntry.round} (${roundEntry.circuitName})`}
                          >
                            <span>R{roundEntry.round}</span>
                            <span className="rm-gp-head-flag">{roundEntry.flag}</span>
                            {isSorted && (
                              <span className="rm-sort-arrow">{driverSortDir === 'asc' ? '▲' : '▼'}</span>
                            )}
                          </button>
                        ) : (
                          <div
                            className="rm-gp-head-upcoming"
                            title={`Seri ${roundEntry.round}: ${roundEntry.circuitName} (Belum digelar)`}
                          >
                            <span>R{roundEntry.round}</span>
                            <span className="rm-gp-head-flag">{roundEntry.flag}</span>
                          </div>
                        )}
                      </th>
                    );
                  })}
                  <th className="rm-col-num">GAP</th>
                  <th className="rm-col-num">
                    <button
                      type="button"
                      className={`rm-th-sort-btn rm-th-sort-btn--num ${driverSortKey === 'points' ? 'is-active' : ''}`}
                      onClick={() => handleDriverSort('points')}
                    >
                      <span>POIN</span>
                      {driverSortKey === 'points' && (
                        <span className="rm-sort-arrow">{driverSortDir === 'asc' ? '▲' : '▼'}</span>
                      )}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedDriverStandings.map((driver) => {
                  const pos = officialDriverRankMap.get(driver.driverId) || 1;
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
                      {calendar.map((roundEntry) => {
                        const result = gpResultsByRound.get(roundEntry.round)?.get(driver.driverId);
                        if (roundEntry.status !== 'completed') {
                          return (
                            <td key={`gp-cell-${roundEntry.round}-${driver.driverId}`} className="rm-col-gp">
                              <span className="rm-gp-cell rm-gp-cell--upcoming" title="Belum digelar">·</span>
                            </td>
                          );
                        }
                        if (!result) {
                          return (
                            <td key={`gp-cell-${roundEntry.round}-${driver.driverId}`} className="rm-col-gp">
                              <span className="rm-gp-cell rm-gp-cell--empty" title="Tidak berpartisipasi">—</span>
                            </td>
                          );
                        }
                        let cellClass = 'rm-gp-cell';
                        if (result.dnf) cellClass += ' rm-gp-cell--dnf';
                        else if (result.position === 1) cellClass += ' rm-gp-cell--p1';
                        else if (result.position === 2) cellClass += ' rm-gp-cell--p2';
                        else if (result.position === 3) cellClass += ' rm-gp-cell--p3';
                        else if (result.totalPoints > 0) cellClass += ' rm-gp-cell--pts';

                        if (result.isFastestLap && !result.dnf) {
                          cellClass += ' rm-gp-cell--fl';
                        }

                        const label = result.dnf ? 'DNF' : result.position ?? '—';
                        const titleText = result.dnf
                          ? `Seri ${roundEntry.round} (${roundEntry.circuitName}): DNF${result.dnfReason ? ` — ${result.dnfReason}` : ''}`
                          : `Seri ${roundEntry.round} (${roundEntry.circuitName}): P${result.position} • ${result.totalPoints} pts${result.isFastestLap ? ' (Fastest Lap)' : ''}`;

                        return (
                          <td key={`gp-cell-${roundEntry.round}-${driver.driverId}`} className="rm-col-gp">
                            <span className={cellClass} title={titleText}>
                              {label}
                            </span>
                          </td>
                        );
                      })}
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
          className="rm-card rm-work-panel"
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
          <div className="rm-card rm-work-panel">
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
                        <span>{isCurrent ? 'Siap digelar dari Race Manager HQ' : 'Menunggu seri sebelumnya'}</span>
                        {isCurrent && (
                          <Link to="/hq" className="rm-inline-link">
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

          <div className="rm-card rm-work-panel">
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
