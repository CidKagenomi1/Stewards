import React, { useMemo, useState } from 'react';
import Icon from '../../components/common/Icon.jsx';
import { INITIAL_TEAMS } from '../../store/initialState.js';
import { CUSTOM_TEAM_BUDGET_TIERS } from '../../engine/teamPrincipalEngine.js';
import {
  CUSTOM_TEAM_COUNTRIES,
  CUSTOM_TEAM_LIVERY_COLORS,
  pickRandomUnusedTeamName,
  pickRandomCountry,
} from '../../domain/customTeamPresets.js';
import { formatCompactCurrency } from '../../utils/formatters.js';

function getTeamAvgPerf(team) {
  const perf = team?.performance || {};
  const vals = [perf.engine ?? 80, perf.aero ?? 80, perf.reliability ?? 80, perf.chassis ?? 80];
  return Math.round(vals.reduce((sum, v) => sum + v, 0) / vals.length);
}

export default function RolePickerPanel({
  onSelectRaceControl,
  onSelectTeamPrincipal,
  onCreateCustomTeam,
  onBack,
}) {
  const [step, setStep] = useState('role'); // 'role' | 'team' | 'create_team'
  const activeTeams = useMemo(() => INITIAL_TEAMS.filter((t) => t.licenseActive), []);
  const [selectedTeamId, setSelectedTeamId] = useState(activeTeams[0]?.id || null);

  const [customName, setCustomName] = useState('');
  const [customCountry, setCustomCountry] = useState('Indonesia');
  const [customColor, setCustomColor] = useState('#38BDF8');
  const [customBudgetTier, setCustomBudgetTier] = useState('standard');
  const [createError, setCreateError] = useState(null);

  const handleOpenCreateTeam = () => {
    setCreateError(null);
    if (!customName.trim()) {
      setCustomName(pickRandomUnusedTeamName(INITIAL_TEAMS));
    }
    setStep('create_team');
  };

  const handleRollName = () => {
    setCustomName(pickRandomUnusedTeamName(INITIAL_TEAMS, customName));
    setCreateError(null);
  };

  const handleRollCountry = () => {
    setCustomCountry(pickRandomCountry(customCountry));
  };

  const handleSubmitCreateTeam = (e) => {
    e.preventDefault();
    const cleanName = customName.trim();
    if (cleanName.length < 2 || cleanName.length > 36) {
      setCreateError('Nama tim harus 2–36 karakter.');
      return;
    }
    const isDuplicate = INITIAL_TEAMS.some(
      (t) => String(t?.name || '').trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (isDuplicate) {
      setCreateError(`Nama tim "${cleanName}" sudah terdaftar di liga.`);
      return;
    }
    setCreateError(null);
    if (onCreateCustomTeam) {
      onCreateCustomTeam({
        name: cleanName,
        country: customCountry,
        color: customColor,
        budgetTier: customBudgetTier,
      });
    }
  };

  if (step === 'create_team') {
    const budgetTiers = Object.values(CUSTOM_TEAM_BUDGET_TIERS);
    return (
      <div className="rm-mm-picker rm-mm-picker--wide">
        <p className="rm-mm-picker-eyebrow">New Game · Tim Baru (Privateer)</p>
        <h2 className="rm-mm-picker-heading">Bangun Tim Sendiri</h2>

        <form className="rm-mm-create-form" onSubmit={handleSubmitCreateTeam} noValidate>
          <div className="rm-mm-field-row">
            <div className="rm-mm-field">
              <label htmlFor="mm-custom-team-name" className="rm-mm-field-label">
                Nama Tim
              </label>
              <div className="rm-mm-input-group">
                <input
                  id="mm-custom-team-name"
                  type="text"
                  className="rm-mm-input"
                  minLength={2}
                  maxLength={36}
                  placeholder="Contoh: Nusantara GP"
                  value={customName}
                  onChange={(e) => {
                    setCustomName(e.target.value);
                    if (createError) setCreateError(null);
                  }}
                />
                <button
                  type="button"
                  className="rm-mm-icon-btn"
                  onClick={handleRollName}
                  title="Acak nama tim"
                  aria-label="Acak nama tim"
                >
                  <Icon name="dice" size={14} />
                </button>
              </div>
            </div>

            <div className="rm-mm-field">
              <label htmlFor="mm-custom-team-country" className="rm-mm-field-label">
                Negara Asal
              </label>
              <div className="rm-mm-input-group">
                <select
                  id="mm-custom-team-country"
                  className="rm-mm-input"
                  value={customCountry}
                  onChange={(e) => setCustomCountry(e.target.value)}
                >
                  {CUSTOM_TEAM_COUNTRIES.map((country) => (
                    <option key={country} value={country}>
                      {country}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="rm-mm-icon-btn"
                  onClick={handleRollCountry}
                  title="Acak negara asal"
                  aria-label="Acak negara asal"
                >
                  <Icon name="dice" size={14} />
                </button>
              </div>
            </div>
          </div>

          <div className="rm-mm-field">
            <div className="rm-mm-field-label-row">
              <span className="rm-mm-field-label">Warna Livery Utama</span>
              <span className="rm-mm-color-hex">{customColor.toUpperCase()}</span>
            </div>
            <div className="rm-mm-color-row">
              {CUSTOM_TEAM_LIVERY_COLORS.map((hex) => {
                const isSelected = customColor.toUpperCase() === hex;
                return (
                  <button
                    key={hex}
                    type="button"
                    className={`rm-mm-color-swatch ${isSelected ? 'is-selected' : ''}`}
                    style={{ background: hex }}
                    aria-label={`Pilih warna ${hex}`}
                    aria-pressed={isSelected}
                    onClick={() => setCustomColor(hex)}
                  />
                );
              })}
              <input
                type="color"
                className="rm-mm-color-picker"
                aria-label="Pilih warna livery kustom"
                value={customColor}
                onChange={(e) => setCustomColor(e.target.value)}
              />
            </div>
          </div>

          <div className="rm-mm-field">
            <span className="rm-mm-field-label">Paket Modal Awal Tim</span>
            <div className="rm-mm-tier-grid" role="radiogroup" aria-label="Paket modal awal tim">
              {budgetTiers.map((tier) => {
                const isSelected = customBudgetTier === tier.id;
                const avgPerf = getTeamAvgPerf({ performance: tier.performance });
                return (
                  <button
                    key={tier.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`rm-mm-tier-card ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => setCustomBudgetTier(tier.id)}
                  >
                    <div className="rm-mm-tier-head">
                      <span className="rm-mm-tier-name">{tier.label}</span>
                      <span className="rm-mm-tier-ovr">OVR {avgPerf}</span>
                    </div>
                    <div className="rm-mm-tier-budget">
                      Kas {formatCompactCurrency(tier.initialBudget)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="rm-mm-create-note">
            Masuk grid aktif ke-11 (Privateer) &amp; otomatis merekrut 2 Free Agent perdana.
          </p>

          {createError && (
            <div className="rm-mm-create-error" role="alert">
              {createError}
            </div>
          )}

          <div className="rm-mm-picker-actions">
            <button
              type="submit"
              className="rm-btn rm-btn-primary"
              disabled={customName.trim().length < 2}
            >
              <Icon name="play" size={14} />
              <span>Mulai Karier</span>
            </button>
            <button
              type="button"
              className="rm-mm-item-secondary"
              onClick={() => setStep('team')}
            >
              <Icon name="arrow-left" size={14} />
              <span>Pilih Tim Lain</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (step === 'team') {
    const selectedTeam = activeTeams.find((t) => t.id === selectedTeamId) || activeTeams[0];
    return (
      <div className="rm-mm-picker">
        <p className="rm-mm-picker-eyebrow">New Game · Team Manager</p>
        <h2 className="rm-mm-picker-heading">Pilih Tim yang Dikelola</h2>

        <button
          type="button"
          className="rm-mm-create-trigger"
          onClick={handleOpenCreateTeam}
        >
          <span className="rm-mm-create-trigger-icon" aria-hidden="true">
            <Icon name="plus" size={16} />
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="rm-mm-create-trigger-head">
              <span className="rm-mm-create-trigger-title">Buat Tim Baru</span>
              <span className="rm-mm-create-trigger-tag">PRIVATEER</span>
            </div>
            <div className="rm-mm-create-trigger-desc">
              Bangun tim sendiri dari nol dengan paket modal awal
            </div>
          </div>
        </button>

        <div className="rm-mm-team-grid" role="radiogroup" aria-label="Daftar tim aktif">
          {activeTeams.map((team) => {
            const isSelected = team.id === selectedTeam?.id;
            const avgPerf = getTeamAvgPerf(team);
            return (
              <button
                key={team.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                className={`rm-mm-team-row ${isSelected ? 'is-selected' : ''}`}
                style={{
                  borderLeftColor: isSelected ? '#e10600' : team.color || 'rgba(255,255,255,0.28)',
                }}
                onClick={() => setSelectedTeamId(team.id)}
              >
                <div style={{ minWidth: 0 }}>
                  <div className="rm-mm-team-name">{team.name}</div>
                  <div className="rm-mm-team-meta">
                    {team.base || team.country || 'Tim Grid Aktif'}
                  </div>
                </div>
                <span className="rm-mm-team-ovr">OVR {avgPerf}</span>
              </button>
            );
          })}
        </div>

        <div className="rm-mm-picker-actions">
          <button
            type="button"
            className="rm-btn rm-btn-primary"
            disabled={!selectedTeam}
            onClick={() => selectedTeam && onSelectTeamPrincipal(selectedTeam.id, selectedTeam.name)}
          >
            <Icon name="play" size={14} />
            <span>Mulai Karier</span>
          </button>
          <button
            type="button"
            className="rm-mm-item-secondary"
            onClick={() => setStep('role')}
          >
            <Icon name="arrow-left" size={14} />
            <span>Ganti Peran</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rm-mm-picker">
      <p className="rm-mm-picker-eyebrow">New Game · Mode Karier</p>
      <h2 className="rm-mm-picker-heading">Pilih Kursi Komando</h2>

      <button
        type="button"
        className="rm-mm-role-card"
        onClick={onSelectRaceControl}
      >
        <div className="rm-mm-role-head">
          <div className="rm-mm-role-meta">
            <span className="rm-mm-role-index">01</span>
            <span className="rm-mm-role-kicker">Komisioner Liga</span>
          </div>
          <span className="rm-mm-role-arrow" aria-hidden="true">→</span>
        </div>
        <div className="rm-mm-role-title">Race Manager</div>
        <div className="rm-mm-role-desc">
          Atur kalender, tegakkan regulasi, dan kendalikan jalannya seluruh kejuaraan.
        </div>
      </button>

      <button
        type="button"
        className="rm-mm-role-card"
        onClick={() => setStep('team')}
      >
        <div className="rm-mm-role-head">
          <div className="rm-mm-role-meta">
            <span className="rm-mm-role-index">02</span>
            <span className="rm-mm-role-kicker">Kepala Tim</span>
          </div>
          <span className="rm-mm-role-arrow" aria-hidden="true">→</span>
        </div>
        <div className="rm-mm-role-title">Team Manager</div>
        <div className="rm-mm-role-desc">
          Pimpin satu tim dari garasi hingga podium — kembangkan mobil, kelola strategi, dan kejar gelar konstruktor.
        </div>
      </button>

      <button
        type="button"
        className="rm-mm-item-secondary"
        onClick={onBack}
        style={{ marginTop: '4px' }}
      >
        <Icon name="arrow-left" size={14} />
        <span>Kembali</span>
      </button>
    </div>
  );
}
