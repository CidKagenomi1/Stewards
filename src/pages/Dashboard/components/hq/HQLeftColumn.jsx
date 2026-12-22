import React from 'react';
import { Link } from 'react-router-dom';
import Icon from '../../../../components/common/Icon.jsx';

/**
 * Panel Setup Cepat (kiri atas workspace): konfigurasi sirkuit, cuaca, jarak, dan regulasi aktif.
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
}) {
  return (
    <section className="rm-rc-panel rm-rc-setup-panel">
      <div className="rm-rc-panel-head">
        <h2 className="rm-rc-panel-title">Setup Cepat</h2>
        <Link to="/regulations" className="rm-rc-inline-link">
          <span>Regulasi</span>
          <Icon name="arrow-right" size={12} />
        </Link>
      </div>

      <div className="rm-rc-setup-grid">
        {!isSeasonMode && (
          <div className="rm-rc-field rm-rc-field--full">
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

        <div className="rm-rc-field rm-rc-field--full">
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
          <div className="rm-rc-field">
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

        <div className={`rm-rc-field ${isTestMode ? 'rm-rc-field--full' : ''}`}>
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

        <div className="rm-rc-field rm-rc-field--full">
          <div className="rm-rc-dist-head">
            <label htmlFor="hq-laps-range" className="rm-field-label">
              {isTestMode ? 'Sesi Uji Coba' : 'Jarak Balapan'}
            </label>
            <span className="rm-rc-dist-readout">
              {raceSetup.totalLaps} Laps · {totalRaceKm} km
            </span>
          </div>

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
                className="rm-rc-dist-pills"
                role="group"
                aria-label="Pilih persentase jarak balapan"
              >
                {[25, 50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setRaceSetup({ raceDistancePct: pct })}
                    className={`rm-rc-dist-pill ${raceDistancePct === pct ? 'active' : ''}`}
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

      {/* Regulasi Aktif */}
      <Link to="/regulations" className="rm-rc-reg-strip">
        <div className="rm-rc-reg-item">
          <span className="rm-rc-reg-label">Mesin</span>
          <span className="rm-rc-reg-val">{regulations?.engineFormula}</span>
        </div>
        <div className="rm-rc-reg-item">
          <span className="rm-rc-reg-label">Sasis</span>
          <span className="rm-rc-reg-val">{characteristics?.carDisparity}</span>
        </div>
        <div className="rm-rc-reg-item">
          <span className="rm-rc-reg-label">BoP</span>
          <span className="rm-rc-reg-val">{regulations?.balanceOfPerformance}</span>
        </div>
      </Link>
    </section>
  );
}
