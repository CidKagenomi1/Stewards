import React from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../../../components/common/Icon.jsx';
import TeamLogo from '../../../../components/common/TeamLogo.jsx';

/**
 * Kolom Kiri — Persiapan: Quick Setup, strip Regulasi, Grid Tim Aktif.
 */
export default function HQLeftColumn({
  isSeasonMode,
  isTestMode,
  circuits = [],
  circuitsCount,
  selectedCircuit,
  selectCircuit,
  raceSetup,
  setRaceSetup,
  toggleSprintWeekend,
  weekendInProgress,
  sprintLaps,
  fullLayoutLaps,
  totalRaceKm,
  raceDistancePct,
  regulations,
  characteristics,
  teams = [],
  activeTeamsCount,
}) {
  return (
    <div className="rm-hq-col rm-hq-col-left">
      {/* Quick Setup */}
      <section className="rm-card rm-hq-card">
        <div className="rm-hq-card-head">
          <h2 className="rm-hq-card-title">Setup Cepat</h2>
        </div>

        <div className="rm-hq-setup-grid">
          {!isSeasonMode && (
            <div className="rm-hq-field rm-hq-field--full">
              <label htmlFor="hq-circuit-select" className="rm-field-label">
                Sirkuit ({circuitsCount})
              </label>
              <select
                id="hq-circuit-select"
                value={selectedCircuit.id}
                onChange={(e) => selectCircuit?.(e.target.value)}
                className="rm-select"
              >
                {circuits.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.flag} {c.name} ({c.layouts?.[0]?.laps || 53} Laps)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="rm-hq-field rm-hq-field--full">
            <label htmlFor="hq-layout-select" className="rm-field-label">
              Layout Sirkuit
            </label>
            <select
              id="hq-layout-select"
              value={raceSetup.layoutName}
              onChange={(e) => setRaceSetup({ layoutName: e.target.value })}
              className="rm-select"
            >
              {selectedCircuit.layouts.map((l, idx) => (
                <option key={idx} value={l.name}>
                  {l.name} ({l.lengthKm} km • {l.laps} Laps)
                </option>
              ))}
            </select>
          </div>

          {!isTestMode && (
            <div className="rm-hq-field">
              <label htmlFor="hq-weekend-format" className="rm-field-label">
                Format Pekan
              </label>
              <select
                id="hq-weekend-format"
                value={raceSetup.sprintRace ? 'sprint' : 'standard'}
                disabled={weekendInProgress}
                onChange={(e) => toggleSprintWeekend?.(e.target.value === 'sprint')}
                className="rm-select"
                title={
                  weekendInProgress
                    ? 'Format tidak dapat diubah setelah sesi pekan balap dimulai'
                    : 'Pilih format akhir pekan'
                }
              >
                <option value="standard">Standar (Q → GP)</option>
                <option value="sprint">Sprint ({sprintLaps}L)</option>
              </select>
            </div>
          )}

          <div className={`rm-hq-field ${isTestMode ? 'rm-hq-field--full' : ''}`}>
            <label htmlFor="hq-weather-select" className="rm-field-label">
              Cuaca
            </label>
            <select
              id="hq-weather-select"
              value={raceSetup.weather}
              onChange={(e) => setRaceSetup({ weather: e.target.value })}
              className="rm-select"
            >
              <option value="Dry">Kering (Dry)</option>
              <option value="Wet">Basah (Wet)</option>
              <option value="Dynamic">Berubah-ubah</option>
            </select>
          </div>

          <div className="rm-hq-field rm-hq-field--full">
            <label htmlFor="hq-laps-range" className="rm-field-label">
              {isTestMode ? 'Sesi Uji Coba: ' : 'Jarak Balapan: '}
              <span className="rm-field-label-accent">
                {raceSetup.totalLaps} Laps ({totalRaceKm} km)
              </span>
            </label>

            {isTestMode ? (
              <input
                id="hq-laps-range"
                type="range"
                min="5"
                max="25"
                step="1"
                value={Math.min(25, Math.max(5, Number(raceSetup.totalLaps) || 10))}
                onChange={(e) => setRaceSetup({ totalLaps: Number(e.target.value) })}
                className="rm-range-input"
              />
            ) : (
              <>
                <div
                  className="rm-distance-pills"
                  role="group"
                  aria-label="Pilih persentase jarak balapan"
                >
                  {[25, 50, 75, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setRaceSetup({ raceDistancePct: pct })}
                      className={`rm-distance-pill ${raceDistancePct === pct ? 'active' : ''}`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
                <input
                  id="hq-laps-range"
                  type="range"
                  min="5"
                  max={Math.max(25, fullLayoutLaps)}
                  step="1"
                  value={Math.min(
                    Math.max(25, fullLayoutLaps),
                    Math.max(5, Number(raceSetup.totalLaps) || 15)
                  )}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setRaceSetup({
                      totalLaps: val,
                      raceDistancePct: Math.round((val / Math.max(1, fullLayoutLaps)) * 100),
                    });
                  }}
                  className="rm-range-input"
                />
              </>
            )}
          </div>
        </div>

        {/* Regulasi aktif */}
        <Link to="/regulations" className="rm-reg-summary-bar rm-hq-reg-strip">
          <div className="rm-hq-reg-strip-top">
            <span className="rm-hq-reg-label">Regulasi Aktif</span>
            <span className="rm-reg-summary-cta">
              <span>Ubah</span>
              <Icon name="arrow-right" size={12} />
            </span>
          </div>
          <div className="rm-reg-summary-items">
            <span>
              Mesin: <strong>{regulations?.engineFormula}</strong>
            </span>
            <span>
              Sasis: <strong>{characteristics?.carDisparity}</strong>
            </span>
            <span>
              BoP: <strong>{regulations?.balanceOfPerformance}</strong>
            </span>
          </div>
        </Link>
      </section>

      {/* Grid Tim Aktif */}
      <section className="rm-card rm-hq-card rm-hq-card--grow">
        <div className="rm-hq-card-head">
          <h2 className="rm-hq-card-title">Grid Tim ({activeTeamsCount} Aktif)</h2>
          <Link to="/teams" className="rm-inline-link">
            <span>Kelola</span>
            <Icon name="arrow-right" size={12} />
          </Link>
        </div>

        <div className="rm-hq-roster">
          {teams.map((team) => {
            const perf = team.performance || {};
            const perfIndex = Math.round(
              ((perf.engine || 0) + (perf.aero || 0) + (perf.chassis || 0)) / 3
            );
            return (
              <div key={team.id} className="rm-hq-roster-row">
                <TeamLogo teamId={team.id} teamName={team.name} color={team.color} size={22} />
                <div className="rm-hq-roster-info">
                  <div className="rm-team-roster-name">{team.name}</div>
                  <div className="rm-team-roster-drivers">
                    {(team.drivers || []).map((d) => d.name.split(' ').slice(-1)[0]).join(' • ')}
                  </div>
                </div>
                <div className="rm-perf-wrap" title={`Indeks Performa Teknis: ${perfIndex}/100`}>
                  <span className="rm-perf-val">{perfIndex}</span>
                  <div className="rm-perf-bar">
                    <div className="rm-perf-fill" style={{ width: `${perfIndex}%` }} />
                  </div>
                </div>
                <span
                  className={`rm-hq-status-dot ${team.licenseActive ? 'is-ready' : 'is-frozen'}`}
                  title={team.licenseActive ? 'Siap' : 'Dibekukan'}
                />
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
