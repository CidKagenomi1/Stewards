import React from 'react';
import Icon from '../../../../components/common/Icon.jsx';
import { MIN_ACTIVE_GRID_TEAMS, MAX_ACTIVE_GRID_TEAMS } from '../../../../store/initialState.js';

const MODES = [
  { id: 'season', label: 'Season Race', icon: 'trophy', hint: 'Klasemen resmi, jadwal berurutan & pemasukan liga' },
  { id: 'single', label: 'Single Race', icon: 'flag', hint: 'Balapan tunggal di sirkuit mana saja tanpa ubah klasemen' },
  { id: 'test', label: 'Test Session', icon: 'sliders', hint: 'Sesi pendek (5–25 lap) untuk uji cuaca, ban & regulasi' },
];

/**
 * Bar komando Broadcast Kinetic v3.1:
 * pemilih mode sesi berbentuk pill (kiri) + indikator status grid ringkas (kanan).
 */
export default function HQCommandBar({
  sessionMode,
  setSessionMode,
  isGridValid,
  activeTeamsCount,
  gridHeat,
}) {
  const cleanHeatLabel = gridHeat?.label
    ? String(gridHeat.label).replace(/^[^\p{L}\p{N}]+/u, '').trim()
    : '';

  return (
    <div className="rm-rc-commandbar">
      <div className="rm-rc-mode-pills" role="tablist" aria-label="Pilih mode sesi balap">
        {MODES.map((mode) => {
          const active = sessionMode === mode.id;
          return (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={active}
              title={mode.hint}
              onClick={() => setSessionMode?.(mode.id)}
              className={`rm-rc-mode-pill ${active ? 'active' : ''}`}
            >
              <Icon name={mode.icon} size={13} />
              <span>{mode.label}</span>
            </button>
          );
        })}
      </div>

      <div className="rm-rc-commandbar-status">
        <span className={`rm-rc-status-pill ${isGridValid ? 'is-valid' : 'is-invalid'}`}>
          <span className="rm-rc-status-dot" aria-hidden="true" />
          <span>
            {isGridValid
              ? `Grid Siap · ${activeTeamsCount}/${MAX_ACTIVE_GRID_TEAMS} Tim`
              : `Butuh ${MIN_ACTIVE_GRID_TEAMS}–${MAX_ACTIVE_GRID_TEAMS} Tim (${activeTeamsCount})`}
          </span>
        </span>
        {isGridValid && cleanHeatLabel && (
          <span
            className="rm-rc-status-pill"
            title="Semakin sedikit tim di grid, semakin panas balapannya"
          >
            <Icon name="zap" size={12} />
            <span>{cleanHeatLabel}</span>
          </span>
        )}
      </div>
    </div>
  );
}
