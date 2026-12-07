import React, { useEffect, useId, useState } from 'react';
import Icon from './Icon.jsx';
import TeamLogo from './TeamLogo.jsx';

/**
 * Modal for inspecting an archived past season: round-by-round calendar results
 * (clickable to drill into full RaceResultModal), final driver standings, and
 * final constructor standings.
 */
export default function SeasonArchiveModal({
  isOpen,
  seasonEntry,
  onClose,
  onSelectRound,
}) {
  const titleId = useId();
  const [activeTab, setActiveTab] = useState('rounds');

  useEffect(() => {
    setActiveTab('rounds');
  }, [seasonEntry]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !seasonEntry) return null;

  const archivedCalendar = Array.isArray(seasonEntry.calendar) ? seasonEntry.calendar : [];
  const archivedDrivers = Array.isArray(seasonEntry.driverStandings)
    ? seasonEntry.driverStandings
    : [];
  const archivedConstructors = Array.isArray(seasonEntry.constructorStandings)
    ? seasonEntry.constructorStandings
    : [];

  return (
    <div className="rm-modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="rm-modal-dialog rm-modal-dialog--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rm-modal-header">
          <div className="rm-modal-header-main">
            <div className="rm-modal-meta-row">
              <span className="rm-tag rm-tag-warning">HALL OF FAME</span>
              <span className="rm-tag rm-tag-info">{seasonEntry.totalRounds} Seri</span>
            </div>
            <h2 id={titleId} className="rm-modal-title">
              ARSIP KEJUARAAN MUSIM {seasonEntry.season}
            </h2>
          </div>
          <button
            type="button"
            className="rm-modal-close-btn"
            onClick={onClose}
            aria-label="Tutup arsip musim"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="rm-modal-body">
          {/* Compact Champions Strip */}
          <div className="rm-archive-champs-strip">
            {seasonEntry.driverChampion && (
              <div className="rm-archive-champ-pill">
                <span className="rm-tag rm-tag-warning">JUARA PEMBALAP</span>
                <TeamLogo
                  teamId={seasonEntry.driverChampion.teamName}
                  teamName={seasonEntry.driverChampion.teamName}
                  color={seasonEntry.driverChampion.teamColor}
                  size={24}
                />
                <div>
                  <div className="rm-archive-podium-name">
                    {seasonEntry.driverChampion.name}
                  </div>
                  <div className="rm-archive-podium-team">
                    {seasonEntry.driverChampion.teamName} • {seasonEntry.driverChampion.points} pts
                    ({seasonEntry.driverChampion.wins} menang)
                  </div>
                </div>
              </div>
            )}
            {seasonEntry.constructorChampion && (
              <div className="rm-archive-champ-pill">
                <span className="rm-tag rm-tag-info">JUARA KONSTRUKTOR</span>
                <TeamLogo
                  teamId={seasonEntry.constructorChampion.teamId}
                  teamName={seasonEntry.constructorChampion.teamName}
                  color={seasonEntry.constructorChampion.color}
                  size={24}
                />
                <div>
                  <div className="rm-archive-podium-name">
                    {seasonEntry.constructorChampion.teamName}
                  </div>
                  <div className="rm-archive-podium-team">
                    {seasonEntry.constructorChampion.points} pts (
                    {seasonEntry.constructorChampion.wins} menang)
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="rm-tabs-bar" style={{ marginBottom: '14px' }}>
            <button
              type="button"
              className={`rm-tab-btn ${activeTab === 'rounds' ? 'active' : ''}`}
              onClick={() => setActiveTab('rounds')}
            >
              <Icon name="calendar" size={14} />
              <span>Riwayat Seri ({archivedCalendar.length})</span>
            </button>
            <button
              type="button"
              className={`rm-tab-btn ${activeTab === 'drivers' ? 'active' : ''}`}
              onClick={() => setActiveTab('drivers')}
            >
              <Icon name="trophy" size={14} />
              <span>Klasemen Pembalap</span>
            </button>
            <button
              type="button"
              className={`rm-tab-btn ${activeTab === 'constructors' ? 'active' : ''}`}
              onClick={() => setActiveTab('constructors')}
            >
              <Icon name="teams" size={14} />
              <span>Klasemen Konstruktor</span>
            </button>
          </div>

          {activeTab === 'rounds' && (
            archivedCalendar.length === 0 ? (
              <div className="rm-report-box">
                Arsip seri untuk Musim {seasonEntry.season} belum menyimpan kalender detail karena
                musim dituntaskan sebelum pembaruan arsip riwayat balapan.
              </div>
            ) : (
              <div className="rm-calendar-grid">
                {archivedCalendar.map((roundEntry) => {
                  const isCompleted = roundEntry.status === 'completed';
                  return (
                    <div
                      key={`${roundEntry.round}-${roundEntry.circuitId}`}
                      role={isCompleted ? 'button' : undefined}
                      tabIndex={isCompleted ? 0 : undefined}
                      onClick={isCompleted ? () => onSelectRound?.(roundEntry) : undefined}
                      onKeyDown={
                        isCompleted
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onSelectRound?.(roundEntry);
                              }
                            }
                          : undefined
                      }
                      className={`rm-calendar-card ${
                        isCompleted
                          ? 'rm-calendar-card--done rm-calendar-card--clickable'
                          : ''
                      }`}
                    >
                      <div className="rm-calendar-card-head">
                        <span className="rm-calendar-round">SERI {roundEntry.round}</span>
                        <span className="rm-tag rm-tag-success">
                          {isCompleted ? 'Selesai' : 'Tidak Digelar'}
                        </span>
                      </div>

                      <div className="rm-calendar-circuit-row">
                        <span className="rm-flag-chip">{roundEntry.flag}</span>
                        <div>
                          <div className="rm-calendar-circuit-name">
                            {roundEntry.circuitName}
                          </div>
                          <div className="rm-calendar-circuit-loc">
                            {roundEntry.location}, {roundEntry.country}
                          </div>
                        </div>
                      </div>

                      {isCompleted && (
                        <>
                          <div className="rm-calendar-result-box">
                            <div className="rm-calendar-winner-line">
                              <span
                                className="rm-calendar-team-dot"
                                style={{
                                  background: roundEntry.winnerTeamColor || 'var(--rm-red)',
                                }}
                              />
                              <strong>P1: {roundEntry.winnerName}</strong>
                              <span>({roundEntry.winnerTeam})</span>
                            </div>
                            {roundEntry.fastestLapDriverName && (
                              <div className="rm-calendar-fl-line">
                                Fastest Lap:{' '}
                                <span className="rm-text-purple">
                                  {roundEntry.fastestLapDriverName}
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="rm-card-action-foot">
                            <span>Lihat Hasil Balapan</span>
                            <Icon name="arrow-right" size={12} />
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          )}

          {activeTab === 'drivers' && (
            archivedDrivers.length === 0 ? (
              <div className="rm-report-box">
                Data klasemen akhir pembalap tidak tersedia untuk arsip musim lama ini.
              </div>
            ) : (
              <div className="rm-table-scroll">
                <table className="rm-standings-table rm-standings-table--compact">
                  <thead>
                    <tr>
                      <th>POS</th>
                      <th>PEMBALAP</th>
                      <th className="rm-col-hide-mobile">KONSTRUKTOR</th>
                      <th className="rm-col-num rm-col-hide-xs">MENANG</th>
                      <th className="rm-col-num rm-col-hide-xs">PODIUM</th>
                      <th className="rm-col-num rm-col-hide-mobile">DNF</th>
                      <th className="rm-col-num">POIN</th>
                    </tr>
                  </thead>
                  <tbody>
                    {archivedDrivers.map((drv, idx) => (
                      <tr key={drv.driverId} className={idx === 0 ? 'rm-row-leader' : ''}>
                        <td>
                          <span
                            className={`rm-standings-pos ${
                              idx < 3 ? `rm-standings-pos--p${idx + 1}` : ''
                            }`}
                          >
                            {idx + 1}
                          </span>
                        </td>
                        <td>
                          <div className="rm-standings-name-cell">
                            <TeamLogo
                              teamId={drv.teamId}
                              teamName={drv.teamName}
                              color={drv.teamColor}
                              size={22}
                            />
                            <div>
                              <div className="rm-standings-primary">{drv.name}</div>
                              <div className="rm-standings-secondary rm-standings-mobile-team">
                                {drv.teamName}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="rm-standings-team rm-col-hide-mobile">{drv.teamName}</td>
                        <td className="rm-col-num rm-col-hide-xs">{drv.wins}</td>
                        <td className="rm-col-num rm-col-hide-xs">{drv.podiums}</td>
                        <td className="rm-col-num rm-col-hide-mobile">{drv.dnfs}</td>
                        <td className="rm-col-num rm-standings-pts">{drv.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {activeTab === 'constructors' && (
            archivedConstructors.length === 0 ? (
              <div className="rm-report-box">
                Data klasemen akhir konstruktor tidak tersedia untuk arsip musim lama ini.
              </div>
            ) : (
              <div className="rm-table-scroll">
                <table className="rm-standings-table rm-standings-table--compact">
                  <thead>
                    <tr>
                      <th>POS</th>
                      <th>TIM KONSTRUKTOR</th>
                      <th className="rm-col-num rm-col-hide-xs">MENANG</th>
                      <th className="rm-col-num rm-col-hide-xs">PODIUM</th>
                      <th className="rm-col-num rm-col-hide-mobile">FL</th>
                      <th className="rm-col-num">POIN</th>
                    </tr>
                  </thead>
                  <tbody>
                    {archivedConstructors.map((ctor, idx) => (
                      <tr key={ctor.teamId} className={idx === 0 ? 'rm-row-leader' : ''}>
                        <td>
                          <span
                            className={`rm-standings-pos ${
                              idx < 3 ? `rm-standings-pos--p${idx + 1}` : ''
                            }`}
                          >
                            {idx + 1}
                          </span>
                        </td>
                        <td>
                          <div className="rm-standings-name-cell">
                            <TeamLogo
                              teamId={ctor.teamId}
                              teamName={ctor.teamName}
                              color={ctor.color}
                              size={22}
                            />
                            <div className="rm-standings-primary">{ctor.teamName}</div>
                          </div>
                        </td>
                        <td className="rm-col-num rm-col-hide-xs">{ctor.wins}</td>
                        <td className="rm-col-num rm-col-hide-xs">{ctor.podiums}</td>
                        <td className="rm-col-num rm-col-hide-mobile">{ctor.fastestLaps}</td>
                        <td className="rm-col-num rm-standings-pts">{ctor.points}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
