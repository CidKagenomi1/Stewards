import React from 'react';
import Icon from '../../../../components/common/Icon.jsx';
import { MIN_ACTIVE_GRID_TEAMS, MAX_ACTIVE_GRID_TEAMS } from '../../../../store/initialState.js';

const MODES = [
  { id: 'season', label: 'Season Race', icon: 'trophy', hint: 'Klasemen resmi, jadwal berurutan & pemasukan liga' },
  { id: 'single', label: 'Single Race', icon: 'flag', hint: 'Balapan tunggal di sirkuit mana saja tanpa ubah klasemen' },
  { id: 'test', label: 'Test Session', icon: 'sliders', hint: 'Sesi pendek (5–25 lap) untuk uji cuaca, ban & regulasi' },
];

/**
 * Bar tipis di atas 3 kolom: pemilih mode sesi (kiri) + status grid & musim (kanan).
 */
export default function HQCommandBar({
  sessionMode,
  setSessionMode,
  isGridValid,
  activeTeamsCount,
  gridHeat,
  season,
  currentRoundNum,
  totalRounds,
}) {
  return (
    <div className="rm-hq-commandbar">
      <div className="rm-hq-mode-pills" role="tablist" aria-label="Pilih mode sesi balap">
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
              className={`rm-hq-mode-pill ${active ? 'active' : ''}`}
            >
              <Icon name={mode.icon} size={13} />
              <span>{mode.label}</span>
            </button>
          );
        })}
      </div>

      <div className="rm-hq-commandbar-status">
        {sessionMode === 'season' && (
          <span className="rm-tag rm-tag-warning">
            Musim {season} • Seri {currentRoundNum}/{totalRounds}
          </span>
        )}
        <span className={`rm-tag ${isGridValid ? 'rm-tag-success' : 'rm-tag-danger'}`}>
          {isGridValid
            ? `Grid Siap (${activeTeamsCount}/${MAX_ACTIVE_GRID_TEAMS} Tim)`
            : `Butuh ${MIN_ACTIVE_GRID_TEAMS}–${MAX_ACTIVE_GRID_TEAMS} Tim Aktif (${activeTeamsCount})`}
        </span>
        {isGridValid && gridHeat && (
          <span
            className="rm-tag rm-tag-purple"
            title="Semakin sedikit tim di grid, semakin panas balapannya"
          >
            {gridHeat.label}
          </span>
        )}
      </div>
    </div>
  );
}
