import React, { useMemo, useState } from 'react';
import Icon from '../../components/common/Icon.jsx';
import { INITIAL_TEAMS } from '../../store/initialState.js';

function getTeamAvgPerf(team) {
  const perf = team?.performance || {};
  const vals = [perf.engine ?? 80, perf.aero ?? 80, perf.reliability ?? 80, perf.chassis ?? 80];
  return Math.round(vals.reduce((sum, v) => sum + v, 0) / vals.length);
}

export default function RolePickerPanel({ onSelectRaceControl, onSelectTeamPrincipal, onBack }) {
  const [step, setStep] = useState('role'); // 'role' | 'team'
  const activeTeams = useMemo(
    () => INITIAL_TEAMS.filter((t) => t.licenseActive),
    []
  );
  const [selectedTeamId, setSelectedTeamId] = useState(activeTeams[0]?.id || null);

  if (step === 'team') {
    const selectedTeam = activeTeams.find((t) => t.id === selectedTeamId) || activeTeams[0];
    return (
      <div className="rm-mm-picker">
        <p className="rm-mm-picker-eyebrow">New Game · Team Principal</p>
        <h2 className="rm-mm-picker-heading">Pilih Tim yang Dikelola</h2>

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
      <p className="rm-mm-picker-eyebrow">New Game · Pilih Peran</p>
      <h2 className="rm-mm-picker-heading">Tentukan Jalur Karier</h2>

      <button
        type="button"
        className="rm-mm-role-card"
        onClick={onSelectRaceControl}
      >
        <div className="rm-mm-role-title">Play as Race Control</div>
        <div className="rm-mm-role-desc">
          Race Week, Klasemen, Sirkuit, Regulasi, Spek, dan tata kelola liga.
        </div>
      </button>

      <button
        type="button"
        className="rm-mm-role-card"
        onClick={() => setStep('team')}
      >
        <div className="rm-mm-role-title">Play as Team Principal</div>
        <div className="rm-mm-role-desc">
          Overview, Klasemen &amp; Spek, Kontrak &amp; Sponsor, Laboratory, Academy, Politik, Finance.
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
