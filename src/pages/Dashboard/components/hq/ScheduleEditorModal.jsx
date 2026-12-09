import React, { useEffect, useId } from 'react';
import Icon from '../../../../components/common/Icon.jsx';
import { SEASON_CALENDAR_PRESETS } from '../../../../engine/championshipEngine.js';

/**
 * Modal Editor Jadwal Musim: preset, acak sisa urutan, tambah/hapus/reorder seri, ganti sirkuit.
 * Menutup lewat Escape, klik backdrop, atau tombol X.
 */
export default function ScheduleEditorModal({
  isOpen,
  onClose,
  season,
  calendar = [],
  circuits = [],
  currentRoundIndex,
  seasonFinished,
  calendarPresetId,
  activePreset,
  applyCalendarPreset,
  reorderCalendarRound,
  setCalendarRoundCircuit,
  addCalendarRound,
  removeCalendarRound,
  shuffleUpcomingCalendar,
}) {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="rm-modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="rm-modal-dialog rm-modal-dialog--wide rm-hq-schedule-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rm-modal-header">
          <div>
            <h2 id={titleId} className="rm-modal-title">
              Jadwal Musim {season} ({calendar.length} Seri)
            </h2>
            {activePreset?.desc && <div className="rm-season-schedule-sub">{activePreset.desc}</div>}
          </div>
          <button
            type="button"
            className="rm-modal-close-btn"
            onClick={onClose}
            aria-label="Tutup editor jadwal"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="rm-modal-body">
          <div className="rm-schedule-editor-bar">
            <div className="rm-schedule-preset-wrap">
              <label htmlFor="hq-calendar-preset" className="rm-field-label">
                Format Urutan Musim
              </label>
              <select
                id="hq-calendar-preset"
                value={calendarPresetId}
                onChange={(e) => applyCalendarPreset?.(e.target.value)}
                className="rm-select"
              >
                {SEASON_CALENDAR_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="rm-schedule-editor-actions">
              <button
                type="button"
                className="rm-btn rm-btn-outline"
                onClick={() => shuffleUpcomingCalendar?.()}
                title="Acak urutan seri yang belum digelar"
              >
                <Icon name="sliders" size={13} />
                <span>Acak Urutan Tersisa</span>
              </button>
              <button
                type="button"
                className="rm-btn rm-btn-outline"
                onClick={() => addCalendarRound?.()}
                disabled={calendar.length >= circuits.length}
                title="Tambah 1 seri sirkuit baru ke kalender musim"
              >
                <Icon name="play" size={13} />
                <span>
                  + Tambah Seri ({calendar.length}/{circuits.length})
                </span>
              </button>
            </div>
          </div>

          <div className="rm-schedule-rows">
            {calendar.map((entry, idx) => {
              const isDone = entry.status === 'completed';
              const isCurrent = !seasonFinished && idx === currentRoundIndex && !isDone;
              const prevDone = idx > 0 && calendar[idx - 1]?.status === 'completed';
              return (
                <div
                  key={`${entry.round}-${entry.circuitId}`}
                  className={`rm-schedule-row ${isCurrent ? 'is-current' : ''} ${
                    isDone ? 'is-done' : ''
                  }`}
                >
                  <span className="rm-schedule-round-badge">SERI {entry.round}</span>

                  <select
                    aria-label={`Pilih sirkuit untuk seri ${entry.round}`}
                    value={entry.circuitId}
                    disabled={isDone}
                    onChange={(e) => setCalendarRoundCircuit?.(idx, e.target.value)}
                    className="rm-select rm-schedule-circuit-select"
                  >
                    {circuits.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.flag} {c.name} ({c.layouts?.[0]?.laps || 53} Laps)
                      </option>
                    ))}
                  </select>

                  <span className="rm-schedule-laps-tag">{entry.defaultLaps || 53} Laps</span>

                  <div className="rm-schedule-row-btns">
                    {isDone ? (
                      <span className="rm-tag rm-tag-success">Selesai</span>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="rm-btn rm-btn-outline rm-icon-btn"
                          disabled={idx === 0 || prevDone}
                          onClick={() => reorderCalendarRound?.(idx, idx - 1)}
                          title="Naikkan urutan seri"
                        >
                          ▲
                        </button>
                        <button
                          type="button"
                          className="rm-btn rm-btn-outline rm-icon-btn"
                          disabled={idx >= calendar.length - 1}
                          onClick={() => reorderCalendarRound?.(idx, idx + 1)}
                          title="Turunkan urutan seri"
                        >
                          ▼
                        </button>
                        <button
                          type="button"
                          className="rm-btn rm-btn-danger rm-icon-btn"
                          disabled={calendar.length <= 1}
                          onClick={() => removeCalendarRound?.(idx)}
                          title="Hapus seri ini dari kalender"
                        >
                          ✕
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
