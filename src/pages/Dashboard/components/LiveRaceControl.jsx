import React, { useEffect, useRef, useState } from 'react';
import { useRaceTimerStore } from '../../../store/useRaceTimerStore.js';
import { useAudioStore } from '../../../store/useAudioStore.js';
import Icon from '../../../components/common/Icon.jsx';
import TeamLogo from '../../../components/common/TeamLogo.jsx';
import ConfirmModal from '../../../components/common/ConfirmModal.jsx';
import PitWallPanel from './PitWallPanel.jsx';
import RaceCircuitVisual from '../../../components/common/RaceCircuitVisual.jsx';
import { formatLapTime, formatPreciseLapTime, formatTimeGap } from '../../../utils/formatters.js';
import { getRedFlagFinishRule } from '../../../engine/raceSimulationEngine.js';
import { buildIncidentBriefing } from '../../../engine/raceAssistantEngine.js';

function getTyreCode(tyre) {
  if (tyre === 'Soft') return { letter: 'S', modifier: 'soft' };
  if (tyre === 'Medium') return { letter: 'M', modifier: 'medium' };
  if (tyre === 'Wet') return { letter: 'W', modifier: 'wet' };
  return { letter: 'H', modifier: 'hard' };
}

function getWearLevel(wear) {
  if (wear > 60) return 'good';
  if (wear > 35) return 'warn';
  return 'crit';
}

function getLiveSectorState(sectorNum, flagStatus) {
  if (flagStatus === 'Red Flag' || flagStatus === 'Safety Car') {
    return { cls: 'red', label: flagStatus === 'Red Flag' ? 'RED' : 'SC' };
  }
  if (flagStatus === 'Virtual Safety Car') {
    return { cls: 'yellow', label: 'VSC' };
  }
  if (typeof flagStatus === 'string' && flagStatus.includes(`Sector ${sectorNum}`)) {
    return { cls: 'yellow', label: flagStatus.startsWith('Double') ? 'DBL YEL' : 'YELLOW' };
  }
  return { cls: 'green', label: 'CLEAR' };
}

function getDriverTrackPosition(lap, progressPct, gapToLeader, lapDuration) {
  const safeDur = Math.max(20, lapDuration || 72);
  const continuousLap = (lap - 1) + progressPct / 100 - (gapToLeader || 0) / safeDur;
  const lapBucket = Math.floor(continuousLap);
  const trackPct = Math.min(100, Math.max(0, (continuousLap - lapBucket) * 100));
  return { trackPct, lapBucket };
}

function getDriverShortCode(name) {
  const parts = String(name || 'DRV').trim().split(/\s+/);
  const last = parts[parts.length - 1] || 'DRV';
  return last.replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'DRV';
}

function SegmentedGauge({ value = 0, variant = 'green', segments = 12 }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const activeCount = Math.round((clamped / 100) * segments);
  return (
    <div className="rm-seg-bar" aria-hidden="true">
      {Array.from({ length: segments }).map((_, idx) => (
        <span
          key={idx}
          className={`rm-seg-tick ${idx < activeCount ? `is-active rm-seg-tick--${variant}` : ''}`.trim()}
        />
      ))}
    </div>
  );
}

export default function LiveRaceControl({
  liveRace,
  layoutName,
  assistantMode = 'consult',
  autoPauseOnIncident = true,
  setAssistantMode,
  toggleAutoPauseOnIncident,
  setSimSpeed,
  togglePauseRace,
  tickLiveRace,
  skipCurrentSession,
  skipAllThisWeek,
  exitRaceView,
  setSafetyCar,
  resumeFromRedFlag,
  callRedFlagFinish,
  resolveLiveIncident,
  managedTeam = null,
  regulations = {},
  setDriverPaceMode,
  setDriverErsMode,
  triggerDriverPushToPass,
  requestDriverPitStop,
  issueTeamOrder,
  resolvePendingFlagProposal,
  dismissFlagProposalNotice,
  raceControlSuspendedRaces = 0,
}) {
  const lapElapsed = useRaceTimerStore((state) => state.lapElapsed);
  const startCountdown = useRaceTimerStore((state) => state.startCountdown);
  const skipStartCountdown = useRaceTimerStore((state) => state.skipStartCountdown);
  const isMuted = useAudioStore((state) => state.isMuted);
  const toggleMute = useAudioStore((state) => state.toggleMute);
  const syncRaceAudio = useAudioStore((state) => state.syncRaceAudio);
  const seekToRaceLoopStart = useAudioStore((state) => state.seekToRaceLoopStart);
  const [selectedSector, setSelectedSector] = useState(1);
  const [confirmAction, setConfirmAction] = useState(null); // 'abort' | 'red_flag_finish' | null
  const [rightLogTab, setRightLogTab] = useState('radio'); // 'radio' | 'pit' | 'stewards'
  const [mobileSection, setMobileSection] = useState('timing'); // 'timing' | 'controls'
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const [timingView, setTimingView] = useState('time'); // 'time' | 'tyre'
  const menuAnchorRef = useRef(null);

  const isTeamPrincipal = Boolean(managedTeam);
  const isRaceControlSuspended = isTeamPrincipal && raceControlSuspendedRaces > 0;

  useEffect(() => {
    syncRaceAudio({
      active: !liveRace.isFinished,
      paused: Boolean(liveRace.isPaused),
      safetyCar: liveRace.safetyCar,
      inCountdown: startCountdown > 0,
    });
  }, [liveRace.isFinished, liveRace.isPaused, liveRace.safetyCar, startCountdown, syncRaceAudio]);

  useEffect(() => {
    return () => {
      syncRaceAudio({ active: false, paused: true });
    };
  }, [syncRaceAudio]);

  useEffect(() => {
    if (!actionsMenuOpen) return undefined;
    const handlePointerDown = (e) => {
      if (menuAnchorRef.current && !menuAnchorRef.current.contains(e.target)) {
        setActionsMenuOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setActionsMenuOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [actionsMenuOpen]);

  useEffect(() => {
    if (!liveRace.pendingFlagProposal || !resolvePendingFlagProposal) return undefined;
    const timer = window.setTimeout(() => {
      resolvePendingFlagProposal();
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [liveRace.pendingFlagProposal, resolvePendingFlagProposal]);

  const activeIncident = liveRace.incidentsQueue[0];

  useEffect(() => {
    if (!isTeamPrincipal || !activeIncident || !resolveLiveIncident) return undefined;
    const timer = window.setTimeout(() => {
      resolveLiveIncident(activeIncident.id, 'delegate_assistant');
    }, 600);
    return () => window.clearTimeout(timer);
  }, [isTeamPrincipal, activeIncident, resolveLiveIncident]);
  const radioFeed = liveRace.radioFeed || [];
  const timeRemainingSec = Math.max(0, Math.round((liveRace.lapDuration || 72) - (lapElapsed || 0)));
  const progressPct = Math.min(100, Math.max(0, ((lapElapsed || 0) / (liveRace.lapDuration || 72)) * 100));

  const flagProgressVariant =
    liveRace.safetyCar === 'Safety Car' || liveRace.safetyCar === 'Red Flag'
      ? 'red'
      : liveRace.safetyCar === 'Virtual Safety Car' ||
        liveRace.safetyCar?.startsWith('Yellow') ||
        liveRace.safetyCar?.startsWith('Double Yellow')
      ? 'yellow'
      : 'green';

  const sessionMode = liveRace.sessionMode || 'season';
  const trackCondition = liveRace.trackCondition || (liveRace.weather === 'Wet' ? 'Wet' : 'Dry');
  const rainIntensityPct =
    liveRace.rainIntensityPct ?? (trackCondition === 'Wet' ? 76 : trackCondition === 'Damp' ? 30 : 0);
  const trackWetnessPct =
    liveRace.trackWetnessPct ?? (trackCondition === 'Wet' ? 78 : trackCondition === 'Damp' ? 35 : 0);
  const debrisPct = liveRace.debrisPct ?? 0;
  const debrisSector = liveRace.debrisSector ?? null;
  const trackGripPct =
    liveRace.trackGripPct ?? (trackCondition === 'Wet' ? 48 : trackCondition === 'Damp' ? 70 : 88);
  const hazardLevel = liveRace.trackHazardLevel ?? 0;
  const raceExcitement = liveRace.raceExcitement ?? 78;
  const unnecessaryNeutralizationLaps = liveRace.unnecessaryNeutralizationLaps ?? 0;
  const pitStopHistory = liveRace.pitStopHistory || [];
  const rfRule = getRedFlagFinishRule(liveRace.lap, liveRace.totalLaps);
  const isNeutralized =
    liveRace.safetyCar === 'Safety Car' || liveRace.safetyCar === 'Virtual Safety Car';
  const showBroadcastWarn =
    sessionMode === 'season' &&
    isNeutralized &&
    hazardLevel === 0 &&
    trackCondition !== 'Wet' &&
    unnecessaryNeutralizationLaps >= 1;

  const runningDrivers = (liveRace.drivers || []).filter((d) => !d.dnf);
  const leader = runningDrivers[0];

  const activeBriefing = activeIncident
    ? activeIncident.briefing ||
      buildIncidentBriefing(activeIncident, {
        lap: activeIncident.lap,
        totalLaps: liveRace.totalLaps,
        trackCondition,
        safetyCar: liveRace.safetyCar,
      })
    : null;

  const flagPaceNote =
    liveRace.safetyCar === 'Green Flag'
      ? `Pace: Normal (~${liveRace.lapDuration || 72}s/lap)`
      : liveRace.safetyCar === 'Red Flag'
      ? 'SESI DITANGGUHKAN (Mobil di Jalur Pit)'
      : liveRace.safetyCar === 'Virtual Safety Car'
      ? `Pace: VSC Delta (~${liveRace.lapDuration || 105}s Lebih Pelan)`
      : liveRace.safetyCar === 'Safety Car'
      ? `Pace: SC Konvoi (~${liveRace.lapDuration || 135}s Sangat Pelan)`
      : liveRace.safetyCar?.startsWith('Double Yellow')
      ? `Pace: Bahaya Besar (~${liveRace.lapDuration}s Pelan)`
      : liveRace.safetyCar?.startsWith('Yellow Flag')
      ? `Pace: Kuning Sektor (~${liveRace.lapDuration}s)`
      : '';

  const flagIndicatorClass =
    liveRace.safetyCar === 'Green Flag'
      ? 'rm-flag-green'
      : liveRace.safetyCar === 'Red Flag'
      ? 'rm-flag-red'
      : liveRace.safetyCar === 'Virtual Safety Car'
      ? 'rm-flag-vsc'
      : liveRace.safetyCar === 'Safety Car'
      ? 'rm-flag-sc'
      : liveRace.safetyCar?.startsWith('Double Yellow')
      ? 'rm-flag-double-yellow'
      : 'rm-flag-yellow';

  return (
    <div className={`animate-fadeIn rm-live-shell rm-live-shell--v2 ${liveRace.isPaused ? 'is-paused' : ''}`}>
      {/* 1. Minimalist Top Utility Bar */}
      <header className="rm-lr-topbar">
        <div className="rm-lr-topbar-left">
          <button
            type="button"
            className="rm-lr-icon-btn rm-lr-icon-btn--danger"
            onClick={() => setConfirmAction('abort')}
            title="Hentikan Sesi (Abort)"
            aria-label="Hentikan Sesi (Abort)"
          >
            <Icon name="x" size={16} />
          </button>

          <div className="rm-lr-circuit-id">
            <span className="rm-lr-circuit-name" title={liveRace.circuit?.name}>
              {liveRace.circuit?.name.toUpperCase()}
            </span>
            <div className="rm-lr-circuit-meta">
              <span className="rm-flag-chip rm-lr-flag-mini">{liveRace.circuit?.flag}</span>
              <span
                className={`rm-tag ${
                  sessionMode === 'test'
                    ? 'rm-tag-info'
                    : liveRace.raceType === 'sprint'
                    ? 'rm-tag-danger'
                    : sessionMode === 'single'
                    ? 'rm-tag-purple'
                    : 'rm-tag-warning'
                }`}
              >
                {sessionMode === 'test'
                  ? 'TEST SESSION'
                  : liveRace.raceType === 'sprint'
                  ? `SPRINT RACE${sessionMode === 'season' ? ` • R${liveRace.roundNumber || 1}` : ''}`
                  : sessionMode === 'single'
                  ? 'SINGLE RACE'
                  : `SEASON R${liveRace.roundNumber || 1}`}
              </span>
            </div>
          </div>
        </div>

        <div className="rm-lr-topbar-center">
          <div className={`rm-flag-indicator ${flagIndicatorClass}`}>
            <Icon name="flag" size={14} />
            <span>{liveRace.safetyCar}</span>
          </div>
          <div className="rm-lr-lap-pill">
            <span>LAP</span>
            <strong>{liveRace.lap}</strong>
            <span className="rm-lr-lap-pill-total">/ {liveRace.totalLaps}</span>
          </div>
        </div>

        <div className="rm-lr-topbar-controls">
          <div className="rm-speed-group">
            {[1, 2, 4, 8, 16].map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setSimSpeed(spd)}
                className={`rm-speed-btn ${(liveRace.simSpeed || 1) === spd ? 'active' : ''}`}
                title={spd === 1 ? 'Kecepatan Realistis (>1 menit per lap)' : `Percepat simulasi ${spd}x`}
              >
                {spd}x
              </button>
            ))}
          </div>

          <button
            type="button"
            className="rm-btn rm-btn-outline rm-lr-top-btn"
            onClick={togglePauseRace}
            aria-label={liveRace.isPaused ? 'Lanjutkan Balapan' : 'Jeda Balapan'}
            title="Jeda waktu agar leluasa berpikir"
          >
            <Icon name={liveRace.isPaused ? 'play' : 'pause'} size={14} />
            <span>{liveRace.isPaused ? 'Lanjutkan' : 'Jeda'}</span>
          </button>

          <button
            type="button"
            className="rm-btn rm-btn-outline rm-lr-top-btn"
            onClick={() => {
              if (startCountdown > 0) {
                skipStartCountdown();
                seekToRaceLoopStart();
              }
              tickLiveRace();
            }}
            aria-label="Majukan 1 Lap"
            title="Lewati / Majukan 1 Lap Langsung"
          >
            <Icon name="fast-forward" size={14} />
            <span>+1 Lap</span>
          </button>

          <button
            type="button"
            className="rm-lr-icon-btn"
            onClick={toggleMute}
            aria-label={isMuted ? 'Nyalakan Suara Balapan' : 'Bisukan Suara Balapan'}
            title={isMuted ? 'Nyalakan Suara Balapan' : 'Bisukan Suara Balapan'}
          >
            <Icon name={isMuted ? 'volume-x' : 'volume-2'} size={16} />
          </button>
        </div>

        <div className="rm-lr-menu-anchor" ref={menuAnchorRef}>
          <button
            type="button"
            className={`rm-lr-icon-btn ${actionsMenuOpen ? 'is-open' : ''}`}
            onClick={() => setActionsMenuOpen((v) => !v)}
            aria-expanded={actionsMenuOpen}
            aria-label="Menu Sesi & Pengawasan"
            title="Menu Sesi & Pengawasan"
          >
            <Icon name="menu" size={16} />
          </button>

          {actionsMenuOpen && (
            <div className="rm-lr-actions-menu" role="menu">
              <div className="rm-lr-menu-meta">
                Layout: <strong>{layoutName}</strong> • Mode Cuaca: <strong>{liveRace.weatherMode || liveRace.weather}</strong>
              </div>

              <div className="rm-lr-menu-section">
                <button
                  type="button"
                  className="rm-btn rm-btn-outline rm-lr-menu-btn"
                  onClick={() => {
                    setActionsMenuOpen(false);
                    skipCurrentSession();
                  }}
                  title="Simulasikan cepat sesi ini sampai bendera finis"
                >
                  <Icon name="fast-forward" size={14} />
                  <span>Skip Session</span>
                </button>

                {sessionMode !== 'test' && (
                  <button
                    type="button"
                    className="rm-btn rm-btn-outline rm-lr-menu-btn"
                    onClick={() => {
                      setActionsMenuOpen(false);
                      skipAllThisWeek();
                    }}
                    title="Simulasikan cepat seluruh sisa pekan balap minggu ini"
                  >
                    <Icon name="zap" size={14} />
                    <span>Skip All This Week</span>
                  </button>
                )}
              </div>

              {!isTeamPrincipal && (
                <div className="rm-lr-menu-section">
                  <div className="rm-lr-menu-label">
                    <Icon name="shield" size={13} className="rm-text-blue" />
                    <span>Mode Pengawasan &amp; Asisten Deputy</span>
                  </div>
                  <div className="rm-assist-switch rm-lr-menu-assist" role="group" aria-label="Pilih mode asisten race control">
                    <button
                      type="button"
                      onClick={() => setAssistantMode?.('consult')}
                      className={`rm-assist-mode-btn ${assistantMode === 'consult' ? 'active' : ''}`}
                    >
                      Diskusi Radio (Kontrol Penuh)
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssistantMode?.('auto')}
                      className={`rm-assist-mode-btn ${assistantMode === 'auto' ? 'active' : ''}`}
                    >
                      Mode Santai (Asisten Otomatis)
                    </button>
                  </div>
                  {assistantMode === 'consult' ? (
                    <button
                      type="button"
                      onClick={toggleAutoPauseOnIncident}
                      className={`rm-btn rm-btn-outline rm-autopause-btn rm-lr-menu-btn ${autoPauseOnIncident ? 'active' : ''}`}
                      title="Jeda otomatis jam balap setiap ada laporan radio dari Deputy agar diskusi tenang tanpa panik"
                    >
                      <Icon name={autoPauseOnIncident ? 'pause' : 'clock'} size={13} />
                      <span>Auto-Jeda Diskusi: {autoPauseOnIncident ? 'AKTIF' : 'NONAKTIF'}</span>
                    </button>
                  ) : (
                    <span className="rm-tag rm-tag-success">
                      Deputy Elena Mengawal Insiden • Nikmati Live Timing
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* 2. Slim Leader & Telemetry Strip */}
      <div className="rm-lr-substrip">
        <div className="rm-lr-substrip-row">
          <div className="rm-lr-sub-leader">
            <span className="rm-pos-badge rm-pos-badge--p1">P1</span>
            <strong className="rm-lr-sub-name">{leader ? leader.name : '-'}</strong>
            <span className="rm-lr-sub-meta">
              ({Math.round(progressPct)}%) • {runningDrivers.length} Mobil
            </span>
          </div>

          <div className="rm-lr-sub-timer">
            <Icon name="clock" size={13} className="rm-lap-timer-icon" />
            <span>
              {formatLapTime(lapElapsed)} / {formatLapTime(liveRace.lapDuration)}
            </span>
            <span className={`rm-lap-remaining ${timeRemainingSec <= 15 ? 'rm-lap-remaining--urgent' : ''}`}>
              (Sisa {timeRemainingSec}s)
            </span>
          </div>

          <div className="rm-lr-sub-pace">
            <span>{flagPaceNote}</span>
          </div>
        </div>

        <div className="rm-lap-progress-track rm-lr-sub-progress">
          <div
            key={`prog-${liveRace.lap}`}
            className={`rm-lap-progress-fill rm-lap-progress-fill--${flagProgressVariant}`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* 3. Critical Alert Banners */}
      {startCountdown > 0 && (
        <div className="rm-start-lights-banner" role="status" aria-live="polite">
          <div className="rm-start-lights-left">
            <div className="rm-start-lights-gantry" aria-hidden="true">
              {[5, 4, 3, 2, 1].map((threshold, idx) => (
                <span
                  key={idx}
                  className={`rm-start-light-pod ${startCountdown <= threshold ? 'is-lit' : ''}`}
                />
              ))}
            </div>
            <div className="rm-start-lights-text">
              <strong>START COUNTDOWN • {startCountdown}s</strong>
              <span>
                {liveRace.isPaused
                  ? 'Balapan dijeda — tekan Lanjutkan untuk meneruskan hitung mundur start.'
                  : 'Semua mobil bersiap di grid — balapan dimulai saat lampu padam.'}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="rm-btn rm-btn-outline rm-btn-sm"
            onClick={() => {
              skipStartCountdown();
              seekToRaceLoopStart();
            }}
          >
            <Icon name="fast-forward" size={14} />
            <span>Mulai Langsung</span>
          </button>
        </div>
      )}

      {showBroadcastWarn && (
        <div className="rm-broadcast-warn" role="status">
          <Icon name="alert-triangle" size={16} className="rm-text-yellow" />
          <span>
            <strong>PERINGATAN SIARAN:</strong> Netralisasi ({liveRace.safetyCar}) aktif pada lintasan bersih ({unnecessaryNeutralizationLaps} lap) — antusiasme penonton dan rating TV terus menurun! Segera kembali ke Green Flag jika aman.
          </span>
        </div>
      )}

      {liveRace.safetyCar === 'Red Flag' && (
        <div className="rm-redflag-panel">
          <div className="rm-redflag-info">
            <span className="rm-live-dot" />
            <div>
              <div className="rm-redflag-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span>
                  BENDERA MERAH (RED FLAG)
                  {sessionMode === 'season' ? ` — ${rfRule.label}` : ''}
                </span>
                <span className="rm-tag rm-tag-warning">
                  Durasi: {Math.floor(liveRace.redFlagElapsedSec || 0)}s
                </span>
                {(liveRace.redFlagElapsedSec || 0) >= 20 && (
                  <span className="rm-tag rm-tag-danger">
                    Antusiasme Menurun!
                  </span>
                )}
              </div>
              <div className="rm-redflag-sub">
                Lap {liveRace.lap}/{liveRace.totalLaps}:{' '}
                {sessionMode !== 'season'
                  ? `Mode ${sessionMode === 'test' ? 'Test Session' : 'Single Race'} — tidak memengaruhi poin kejuaraan maupun kas liga. Waktu penundaan terus berjalan.`
                  : rfRule.tier === 'aborted_under_25'
                  ? 'Mengakhiri balapan di bawah 25% jarak berakibat 0 poin kejuaraan dan penalti refund tiket -$1.5M. Waktu penundaan terus berjalan.'
                  : rfRule.tier === 'half_distance'
                  ? 'Mengakhiri di 25%–49% jarak hanya memberikan setengah poin kejuaraan dan 50% pendapatan. Waktu penundaan terus berjalan.'
                  : 'Jarak >=50% tercapai: poin penuh dan pendapatan resmi disahkan bila diakhiri sekarang.'}
              </div>
            </div>
          </div>

          <div className="rm-redflag-actions">
            {isTeamPrincipal ? (
              <button
                type="button"
                className="rm-btn rm-btn-restart-green"
                onClick={() => resumeFromRedFlag('Green Flag')}
                title="Lanjutkan balapan setelah restart disahkan FIA"
              >
                <Icon name="play" size={14} />
                <span>Lanjutkan Balapan (Restart FIA)</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="rm-btn rm-btn-restart-green"
                  onClick={() => resumeFromRedFlag('Green Flag')}
                  title="Mulai kembali balapan dengan Standing Restart di trek bersih"
                >
                  <Icon name="play" size={14} />
                  <span>Standing Restart (Green Flag)</span>
                </button>

                <button
                  type="button"
                  className="rm-btn rm-btn-restart-sc"
                  onClick={() => resumeFromRedFlag('Safety Car')}
                  title="Mulai kembali balapan berbaris di belakang Safety Car"
                >
                  <Icon name="flag" size={14} />
                  <span>Rolling Restart (Behind SC)</span>
                </button>

                <button
                  type="button"
                  className="rm-btn rm-btn-danger"
                  onClick={() => setConfirmAction('red_flag_finish')}
                  title={
                    sessionMode === 'season'
                      ? 'Akhiri balapan permanen dan bagikan hadiah poin/keuangan'
                      : 'Akhiri sesi dan tampilkan hasil akhir'
                  }
                >
                  <Icon name="trophy" size={14} />
                  <span>{sessionMode === 'season' ? 'Sahkan Hasil & Akhiri GP' : 'Sahkan Hasil & Akhiri Sesi'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {(liveRace.pendingFlagProposal || liveRace.flagProposalNotice) && (
        <div
          className="rm-lr-proposal-notice"
          role="status"
          aria-live="polite"
          style={{
            borderColor: liveRace.pendingFlagProposal
              ? 'var(--clr-status-yellow)'
              : liveRace.flagProposalNotice?.approved
              ? 'var(--clr-status-green)'
              : 'var(--clr-status-red)',
          }}
        >
          {liveRace.pendingFlagProposal ? (
            <span style={{ color: 'var(--clr-status-yellow)' }}>
              Mengajukan usulan <strong>{liveRace.pendingFlagProposal.status}</strong> ke Race Control… menunggu evaluasi kondisi lintasan.
            </span>
          ) : (
            <>
              <span
                style={{
                  color: liveRace.flagProposalNotice.approved
                    ? 'var(--clr-status-green)'
                    : 'var(--clr-status-red)',
                }}
              >
                {liveRace.flagProposalNotice.text}
              </span>
              <button
                type="button"
                className="rm-btn rm-btn-ghost"
                style={{ padding: '2px 8px', fontSize: '11px' }}
                onClick={() => dismissFlagProposalNotice?.()}
              >
                Tutup
              </button>
            </>
          )}
        </div>
      )}

      {/* 4. 3-Column Pit-Wall Workspace (Mobile: Track always visible + 2-Tab Capsule below) */}
      <div
        className={`rm-lr-workspace rm-lr-tab-${mobileSection} ${
          activeIncident && activeBriefing ? 'has-active-incident' : ''
        }`.trim()}
      >
        {/* Column 1: Timing Tower */}
        <div className="rm-lr-col-timing">
          <div className="rm-table-wrapper rm-live-timing-col">
            <div className="rm-timing-header">
              <div className="rm-timing-title">
                TELEMETRI GRID ({liveRace.drivers.length})
              </div>
              <div className="rm-timing-view-switch" role="tablist" aria-label="Mode kolom live timing">
                <button
                  type="button"
                  role="tab"
                  aria-selected={timingView === 'time'}
                  onClick={() => setTimingView('time')}
                  className={`rm-timing-view-btn ${timingView === 'time' ? 'active' : ''}`}
                >
                  Time
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={timingView === 'tyre'}
                  onClick={() => setTimingView('tyre')}
                  className={`rm-timing-view-btn ${timingView === 'tyre' ? 'active' : ''}`}
                >
                  Ban
                </button>
              </div>
            </div>

            <div className="rm-table-scroll">
              <table className="rm-table rm-table--compact-timing">
                <thead>
                  <tr>
                    <th className="rm-timing-col-pos">Pos</th>
                    <th className="rm-timing-col-drv">Pembalap</th>
                    {timingView === 'time' ? (
                      <>
                        <th className="rm-timing-col-num">Last</th>
                        <th className="rm-timing-col-gap">Gap</th>
                      </>
                    ) : (
                      <>
                        <th className="rm-timing-col-tyre">Ban</th>
                        <th className="rm-timing-col-wear">Kondisi</th>
                        <th className="rm-timing-col-pit">Pit</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {liveRace.drivers.map((d) => {
                    const tyre = getTyreCode(d.tyre);
                    const wearLevel = getWearLevel(d.tyreWear);
                    const posModifier =
                      d.position === 1
                        ? 'rm-pos-badge--p1'
                        : d.position === 2
                        ? 'rm-pos-badge--p2'
                        : d.position === 3
                        ? 'rm-pos-badge--p3'
                        : '';

                    const isManagedRow = managedTeam && d.teamId === managedTeam.id;
                    const driverTooltip = `${d.name} • ${d.teamName}${d.trait ? ` • ${d.trait}` : ''}`;

                    return (
                      <tr
                        key={d.id}
                        className={`${d.dnf ? 'rm-dnf-row' : ''} ${!d.dnf && d.position === 1 ? 'rm-leader-row' : ''} ${!d.dnf && d.position === 10 ? 'rm-points-cutoff-row' : ''}`.trim()}
                        style={
                          isManagedRow
                            ? {
                                boxShadow: `inset 3px 0 0 ${managedTeam.color || 'var(--rm-red)'}`,
                                background: 'rgba(225, 6, 0, 0.06)',
                              }
                            : undefined
                        }
                      >
                        <td className="rm-timing-col-pos">
                          <div className="rm-pos-cell-wrap">
                            <span className={`rm-pos-badge ${!d.dnf ? posModifier : ''}`}>
                              {d.dnf ? 'OUT' : `P${d.position}`}
                            </span>
                            {!d.dnf && (d.positionDelta || 0) !== 0 && (
                              <span
                                className={`rm-pos-delta ${
                                  d.positionDelta > 0 ? 'rm-pos-delta--up' : 'rm-pos-delta--down'
                                }`}
                                title={
                                  d.positionDelta > 0
                                    ? `Naik ${d.positionDelta} posisi di lap ini`
                                    : `Turun ${Math.abs(d.positionDelta)} posisi di lap ini`
                                }
                              >
                                {d.positionDelta > 0 ? `▲${d.positionDelta}` : `▼${Math.abs(d.positionDelta)}`}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="rm-timing-col-drv">
                          <div className="rm-driver-cell" title={driverTooltip}>
                            <TeamLogo teamId={d.teamId} teamName={d.teamName} color={d.teamColor} size={18} />
                            <div className="rm-driver-name">{d.name}</div>
                          </div>
                        </td>
                        {timingView === 'time' ? (
                          <>
                            <td className="rm-lap-time-cell rm-timing-col-num">
                              {d.dnf ? '-' : formatPreciseLapTime(d.lastLapTimeSec)}
                            </td>
                            <td className="rm-gap-cell rm-timing-col-gap">
                              {d.dnf ? (
                                <span className="rm-tag rm-tag-danger" title={d.dnfReason || 'Retired'}>
                                  DNF
                                </span>
                              ) : d.position === 1 ? (
                                <span className="rm-gap-leader">LEADER</span>
                              ) : (
                                <span>{formatTimeGap(d.gapToLeader)}</span>
                              )}
                              {d.penaltySeconds > 0 && (
                                <span className="rm-pen-mini" title={`Penalti waktu +${d.penaltySeconds}s`}>
                                  +{d.penaltySeconds}s
                                </span>
                              )}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="rm-timing-col-tyre">
                              <span
                                className={`rm-tyre-pill rm-tyre-pill--compact rm-tyre-pill--${tyre.modifier}`}
                                title={d.tyre}
                              >
                                <span className="rm-tyre-ring">{tyre.letter}</span>
                              </span>
                            </td>
                            <td className="rm-timing-col-wear">
                              <div className="rm-tyre-wear-wrap">
                                <div className="rm-tyre-wear-bar">
                                  <div
                                    className={`rm-tyre-wear-fill rm-tyre-wear-fill--${wearLevel}`}
                                    style={{ width: `${d.tyreWear}%` }}
                                  />
                                </div>
                                <span className={`rm-tyre-wear-pct rm-tyre-wear-pct--${wearLevel}`}>
                                  {d.tyreWear}%
                                </span>
                              </div>
                            </td>
                            <td className="rm-timing-col-pit">
                              {d.justPitted ? (
                                <span className="rm-pit-pill rm-pit-pill--live">PIT</span>
                              ) : (d.pitStops || 0) > 0 ? (
                                <span className="rm-pit-pill">{d.pitStops}x</span>
                              ) : (
                                <span className="rm-muted-dash">-</span>
                              )}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Column 2: Hero Track Stage & Bottom Telemetry Dock */}
        <div className="rm-lr-col-stage">
          <div className="rm-lr-stage-canvas">
            <RaceCircuitVisual
              variant="hero"
              circuit={liveRace.circuit}
              activeFlag={liveRace.safetyCar}
              drivers={runningDrivers}
              lap={liveRace.lap}
              progressPct={progressPct}
              lapDuration={liveRace.lapDuration}
              leader={leader}
              debrisPct={debrisPct}
              debrisSector={debrisSector}
            />

            {/* Compact 3-Sector Live Telemetry Strip */}
            <div className="rm-sector-track-strip rm-sector-track-strip--stage">
              <div className="rm-sector-track-head">
                <span>STATUS SEKTOR LINTASAN LIVE</span>
                <span>
                  LEADER: {leader ? leader.name : '-'} ({Math.round(progressPct)}%) • {runningDrivers.length} MOBIL
                </span>
              </div>
              <div className="rm-sector-track-bar">
                {[1, 2, 3].map((secNum) => {
                  const secState = getLiveSectorState(secNum, liveRace.safetyCar);
                  const hasSectorDebris = debrisPct >= 20 && debrisSector === secNum;
                  return (
                    <div key={secNum} className={`rm-sector-seg rm-sector-seg--${secState.cls}`}>
                      <span>
                        SECTOR {secNum}
                        {hasSectorDebris && (
                          <span className="rm-sector-debris-badge">DEBRIS {debrisPct}%</span>
                        )}
                      </span>
                      <span>{secState.label}</span>
                    </div>
                  );
                })}
                <div
                  key={`lead-${liveRace.lap}`}
                  className="rm-sector-lead-marker"
                  style={{ left: `calc(${progressPct}% - 1px)` }}
                  title={`Lead telemetry position: ${Math.round(progressPct)}%`}
                />
              </div>

              <div
                className="rm-sector-drivers-lane"
                aria-label="Posisi pembalap di lintasan berdasarkan time gap"
              >
                <span className="rm-sector-lane-divider" style={{ left: '33.3333%' }} />
                <span className="rm-sector-lane-divider" style={{ left: '66.6667%' }} />

                {[...runningDrivers].reverse().map((d) => {
                  const { trackPct, lapBucket } = getDriverTrackPosition(
                    liveRace.lap,
                    progressPct,
                    d.gapToLeader,
                    liveRace.lapDuration
                  );
                  const sectorNum = trackPct < 33.34 ? 1 : trackPct < 66.67 ? 2 : 3;
                  const isTop3 = d.position <= 3;
                  const gapLabel =
                    d.position === 1 ? 'LEADER' : formatTimeGap(d.gapToLeader);
                  const tooltip = `P${d.position} ${d.name} (${d.teamName}) • ${gapLabel} • Sektor ${sectorNum}`;

                  return (
                    <div
                      key={`${d.id}-${lapBucket}`}
                      className={`rm-track-driver-marker ${
                        isTop3 ? 'rm-track-driver-marker--top' : 'rm-track-driver-marker--dot'
                      } ${d.justPitted ? 'is-pit' : ''}`}
                      style={{
                        left: `${trackPct.toFixed(2)}%`,
                        '--team-color': d.teamColor || '#38BDF8',
                        zIndex: Math.max(2, 40 - (d.position || 20)),
                      }}
                      title={tooltip}
                    >
                      {isTop3 ? (
                        <span>
                          P{d.position} {getDriverShortCode(d.name)}
                        </span>
                      ) : (
                        <span className="rm-track-driver-dot-inner" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Pinned Bottom Telemetry Readout Dock */}
          <div className="rm-lr-bottom-dock">
            <div className="rm-lr-dock-readout">
              <div className="rm-lr-dock-time-block">
                <span className="rm-lr-dock-kicker">CURRENT LAP TIME</span>
                <div className="rm-lr-dock-big-time">{formatLapTime(lapElapsed)}</div>
                <div className="rm-lr-dock-sub">
                  <span>Leader: <strong>{leader ? leader.name : '-'}</strong></span>
                  <span>Last: <strong>{leader ? formatPreciseLapTime(leader.lastLapTimeSec) : '-'}</strong></span>
                </div>
              </div>

              <div className="rm-lr-dock-lap-block">
                <div className="rm-lr-dock-lap-val">
                  <span className="rm-lr-dock-kicker">LAP</span>
                  <div>
                    <strong>{liveRace.lap}</strong>
                    <span>/ {liveRace.totalLaps}</span>
                  </div>
                </div>
                <span className={`rm-flag-indicator rm-lr-dock-flag ${flagIndicatorClass}`}>
                  <Icon name="flag" size={12} />
                  <span>{liveRace.safetyCar}</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile 2-Tab Switcher below Track View (<= 768px) */}
        <div className="rm-live-mobile-tabs" role="tablist" aria-label="Tampilan cepat balapan mobile">
          <button
            type="button"
            role="tab"
            aria-selected={mobileSection === 'timing'}
            onClick={() => setMobileSection('timing')}
            className={`rm-live-mobile-tab ${mobileSection === 'timing' ? 'active' : ''}`}
          >
            <span>Timing ({liveRace.drivers.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileSection === 'controls'}
            onClick={() => setMobileSection('controls')}
            className={`rm-live-mobile-tab ${mobileSection === 'controls' ? 'active' : ''}`}
          >
            <span>Control &amp; Radio</span>
            {(Boolean(activeIncident) || debrisPct >= 20) && <span className="rm-live-tab-alert-dot" />}
          </button>
        </div>

        {/* Column 3: Controls, Segmented Telemetry Intel, Incident Radio & Feed */}
        <div className="rm-lr-col-intel">
          {/* Race Director Flag Control / Team Principal Pit Wall */}
          <div className="rm-lr-control-card">
            {!isTeamPrincipal ? (
              <div className="rm-lr-flag-compact">
                <div className="rm-lr-flag-head">
                  <div className="rm-flag-bar-title">
                    <Icon name="flag" size={14} />
                    <span>
                      {managedTeam && (liveRace.drivers || []).some((d) => d.teamId === managedTeam.id)
                        ? 'USULAN BENDERA (TP)'
                        : 'KONTROL BENDERA'}
                    </span>
                  </div>

                  <div
                    className="rm-sector-group"
                    title="Pilih sektor lintasan untuk menerapkan Yellow Flag atau Double Yellow"
                  >
                    {[1, 2, 3].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setSelectedSector(sec)}
                        className={`rm-sector-btn ${selectedSector === sec ? 'active' : ''}`}
                      >
                        S{sec}
                      </button>
                    ))}
                  </div>
                </div>

                {isRaceControlSuspended && (
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      color: 'var(--clr-status-red)',
                      background: 'rgba(239, 68, 68, 0.12)',
                      border: '1px solid var(--clr-status-red)',
                      borderRadius: 'var(--rm-radius-sharp)',
                      padding: '6px 9px',
                      marginBottom: '8px',
                    }}
                  >
                    Race Control dibekukan Dewan Etik FIA ({raceControlSuspendedRaces} seri tersisa) — usulan bendera diblokir.
                  </div>
                )}

                <div className="rm-lr-flag-grid">
                  <button
                    type="button"
                    disabled={isRaceControlSuspended}
                    className={`rm-btn rm-btn-outline rm-flag-btn rm-flag-btn--green ${liveRace.safetyCar === 'Green Flag' ? 'active' : ''}`}
                    onClick={() => setSafetyCar('Green Flag')}
                    title="Lintasan bersih, balapan kecepatan penuh tanpa larangan overtake"
                  >
                    <span className="rm-flag-dot rm-flag-dot--green" />
                    <span>Green</span>
                  </button>

                  <button
                    type="button"
                    disabled={isRaceControlSuspended}
                    className={`rm-btn rm-btn-outline rm-flag-btn rm-flag-btn--yellow ${liveRace.safetyCar === `Yellow Flag (Sector ${selectedSector})` ? 'active' : ''}`}
                    onClick={() => setSafetyCar(`Yellow Flag (Sector ${selectedSector})`)}
                    title={`Kibarkan bendera kuning di Sektor ${selectedSector}: pembalap dilarang menyalip di sektor ini`}
                  >
                    <span className="rm-flag-dot rm-flag-dot--yellow" />
                    <span>Yellow S{selectedSector}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isRaceControlSuspended}
                    className={`rm-btn rm-btn-outline rm-flag-btn rm-flag-btn--yellow ${liveRace.safetyCar === `Double Yellow (Sector ${selectedSector})` ? 'active' : ''}`}
                    onClick={() => setSafetyCar(`Double Yellow (Sector ${selectedSector})`)}
                    title={`Kibarkan bendera kuning ganda di Sektor ${selectedSector}: bahaya besar / evakuasi di lintasan!`}
                  >
                    <span className="rm-flag-dot rm-flag-dot--double-yellow" />
                    <span>Dbl Yel S{selectedSector}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isRaceControlSuspended}
                    className={`rm-btn rm-btn-outline rm-flag-btn rm-flag-btn--yellow ${liveRace.safetyCar === 'Virtual Safety Car' ? 'active' : ''}`}
                    onClick={() => setSafetyCar('Virtual Safety Car')}
                    title="Virtual Safety Car: Kecepatan delta dibatasi di seluruh lintasan"
                  >
                    <span className="rm-flag-dot rm-flag-dot--vsc" />
                    <span>VSC</span>
                  </button>

                  <button
                    type="button"
                    disabled={isRaceControlSuspended}
                    className={`rm-btn rm-btn-outline rm-flag-btn rm-flag-btn--sc ${liveRace.safetyCar === 'Safety Car' ? 'active' : ''}`}
                    onClick={() => setSafetyCar('Safety Car')}
                    title="Full Safety Car: Mobil pemandu turun ke trek, barisan merapat konvoi"
                  >
                    <span className="rm-flag-dot rm-flag-dot--sc" />
                    <span>Safety Car</span>
                  </button>

                  <button
                    type="button"
                    disabled={isRaceControlSuspended}
                    className="rm-btn rm-btn-danger rm-flag-btn"
                    onClick={() => setSafetyCar('Red Flag')}
                    title="Kibarkan Red Flag: Tangguhkan balapan seketika, seluruh mobil masuk pit lane"
                  >
                    <span className="rm-flag-dot rm-flag-dot--red" />
                    <span>Red Flag</span>
                  </button>
                </div>
              </div>
            ) : (
              <PitWallPanel
                compact
                liveRace={liveRace}
                managedTeam={managedTeam}
                regulations={regulations}
                setDriverPaceMode={setDriverPaceMode}
                setDriverErsMode={setDriverErsMode}
                triggerDriverPushToPass={triggerDriverPushToPass}
                requestDriverPitStop={requestDriverPitStop}
                issueTeamOrder={issueTeamOrder}
              />
            )}
          </div>

          {/* 2x2 Segmented Telemetry Grid */}
          <div className="rm-lr-seg-grid">
            <div className={`rm-director-cell rm-lr-seg-card rm-director-cell--wx-${trackCondition.toLowerCase()}`}>
              <div className="rm-director-cell-label">HUJAN &amp; GENANGAN AIR</div>
              <div className="rm-director-cell-val">
                <span className={`rm-tag ${trackCondition === 'Wet' ? 'rm-tag-info' : trackCondition === 'Damp' ? 'rm-tag-warning' : 'rm-tag-success'}`}>
                  {trackCondition.toUpperCase()}
                </span>
                <span className="rm-director-pct-pair">
                  Hujan: <strong>{rainIntensityPct}%</strong> • Genangan: <strong>{trackWetnessPct}%</strong>
                </span>
              </div>
              <SegmentedGauge value={trackWetnessPct} variant="blue" />
              <span className="rm-director-cell-sub">
                {trackWetnessPct >= 80
                  ? 'Bahaya Aquaplaning — Ban Wet Wajib!'
                  : liveRace.weatherForecast || 'Cerah Stabil'}
              </span>
            </div>

            <div className={`rm-director-cell rm-lr-seg-card ${debrisPct >= 20 ? 'rm-hazard-alert' : ''}`}>
              <div className="rm-director-cell-label">SERPIHAN LINTASAN (DEBRIS)</div>
              <div className="rm-director-cell-val">
                <span className={`rm-director-excitement ${debrisPct >= 50 ? 'rm-text-red' : debrisPct >= 20 ? 'rm-text-yellow' : 'rm-text-green'}`}>
                  {debrisPct}%
                </span>
                {debrisPct >= 20 && debrisSector && (
                  <span className="rm-tag rm-tag-danger">Sektor {debrisSector}</span>
                )}
              </div>
              <SegmentedGauge
                value={debrisPct}
                variant={debrisPct >= 50 ? 'red' : debrisPct >= 20 ? 'yellow' : 'green'}
              />
              <span className="rm-director-cell-sub">
                {debrisPct >= 50
                  ? 'Puing Parah — Segera SC/Red Flag!'
                  : debrisPct >= 20
                  ? 'Serpihan Aktif — Butuh Yellow/VSC'
                  : debrisPct > 0
                  ? 'Kotoran Karet (Marbles) Ringan'
                  : 'Lintasan Bersih (0%)'}
              </span>
            </div>

            <div className="rm-director-cell rm-lr-seg-card">
              <div className="rm-director-cell-label">GRIP ASPAL LINTASAN</div>
              <div className="rm-director-cell-val">
                <span className={`rm-director-excitement ${trackGripPct >= 80 ? 'rm-text-green' : trackGripPct <= 55 ? 'rm-text-red' : 'rm-text-yellow'}`}>
                  {trackGripPct}%
                </span>
                <span className="rm-director-cell-sub">
                  {trackGripPct >= 85 ? 'Cengkeraman Optimal' : trackGripPct <= 55 ? 'Sangat Licin!' : 'Grip Moderat'}
                </span>
              </div>
              <SegmentedGauge
                value={trackGripPct}
                variant={trackGripPct >= 80 ? 'green' : trackGripPct <= 55 ? 'red' : 'yellow'}
              />
              <span className="rm-director-cell-sub">
                Dipengaruhi air, serpihan &amp; rubbering-in
              </span>
            </div>

            <div className="rm-director-cell rm-lr-seg-card">
              <div className="rm-director-cell-label">
                {sessionMode === 'test' ? 'FOKUS TELEMETRI UJI' : 'ANTUSIASME PENONTON LIVE'}
              </div>
              <div className="rm-director-cell-val">
                <span className={`rm-director-excitement ${raceExcitement >= 80 ? 'rm-text-green' : raceExcitement <= 55 ? 'rm-text-red' : 'rm-text-yellow'}`}>
                  {raceExcitement}%
                </span>
                <span className="rm-director-cell-sub">
                  {sessionMode === 'test'
                    ? 'Pengumpulan Data Setup'
                    : raceExcitement >= 80
                    ? 'Pertarungan Ketat'
                    : raceExcitement <= 55
                    ? 'Menurun Akibat SC'
                    : 'Kompetitif'}
                </span>
              </div>
              <SegmentedGauge
                value={raceExcitement}
                variant={raceExcitement >= 80 ? 'green' : raceExcitement <= 55 ? 'red' : 'yellow'}
              />
              <span className="rm-director-cell-sub">
                {sessionMode === 'test'
                  ? 'Tidak memengaruhi reputasi atau kas liga'
                  : 'Menjaga rating siaran langsung'}
              </span>
            </div>
          </div>

          {/* Active Incident Consultation or Track Clear Card */}
          <div className="rm-stewards-col">
            {activeIncident && activeBriefing ? (
              <div className="rm-card-featured rm-radio-brief-card">
                <div className="rm-incident-top">
                  <span className="rm-tag rm-tag-warning">
                    <Icon name="alert-triangle" size={12} />
                    <span>KONSULTASI RADIO • LAP {activeIncident.lap}</span>
                  </span>
                  <span className={`rm-tag ${liveRace.autoPausedByIncident ? 'rm-tag-info' : 'rm-tag-success'}`}>
                    {liveRace.autoPausedByIncident
                      ? 'RUANG DISKUSI — SESI DIJEDA OTOMATIS'
                      : 'DISKUSI TENANG — AMBIL KEPUTUSAN'}
                  </span>
                </div>

                <div className="rm-radio-question">
                  <div className="rm-radio-speaker">
                    <strong>{activeBriefing.speaker}</strong> • <span>{activeBriefing.role}</span>
                  </div>
                  <p className="rm-radio-question-text">&ldquo;{activeBriefing.question}&rdquo;</p>
                </div>

                <div className="rm-crew-opinions">
                  {activeBriefing.crewOpinions.map((op, i) => (
                    <div key={i} className={`rm-crew-opinion rm-crew-opinion--${op.tone}`}>
                      <div className="rm-crew-opinion-head">
                        <strong>{op.speaker}</strong> — {op.role}
                      </div>
                      <div className="rm-crew-opinion-text">{op.text}</div>
                    </div>
                  ))}
                </div>

                {isTeamPrincipal ? (
                  <div
                    className="rm-card"
                    style={{
                      padding: '10px 12px',
                      borderColor: 'var(--clr-status-blue)',
                      background: 'rgba(56, 189, 248, 0.08)',
                      fontSize: '12px',
                      color: 'var(--clr-text-secondary)',
                    }}
                  >
                    Pengawas FIA sedang meninjau insiden dan menjatuhkan putusan otomatis…
                  </div>
                ) : (
                  <>
                    <div className="rm-incident-prompt">ARAHAN CHIEF RACE DIRECTOR:</div>

                    <div className="rm-steward-actions">
                      {activeBriefing.options.map((opt) => {
                        const isRec = opt.key === activeBriefing.recommendedDecision;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            className={`rm-btn ${
                              opt.variant === 'danger'
                                ? 'rm-btn-danger'
                                : 'rm-btn-outline'
                            } rm-steward-action-btn ${
                              opt.variant !== 'danger' ? `rm-steward-action-btn--${opt.variant}` : ''
                            }`}
                            onClick={() => resolveLiveIncident(activeIncident.id, opt.key)}
                          >
                            <div className="rm-opt-content">
                              <div className="rm-opt-title-row">
                                <strong>{opt.label}</strong>
                                {isRec && <span className="rm-tag rm-tag-info">Saran Deputy</span>}
                              </div>
                              <div className="rm-opt-sub">{opt.sublabel}</div>
                            </div>
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        className="rm-btn rm-btn-outline rm-steward-action-btn rm-delegate-btn"
                        onClick={() => resolveLiveIncident(activeIncident.id, 'delegate_assistant')}
                      >
                        <Icon name="check" size={14} />
                        <span>
                          <strong>Serahkan ke Deputy Elena</strong> — Ikuti Rekomendasi Otomatis &amp; Lanjutkan Lomba
                        </span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="rm-card rm-track-clear-card">
                <Icon name="check" size={24} className="rm-track-clear-icon" />
                <div className="rm-track-clear-title">
                  {isTeamPrincipal
                    ? 'Balapan Dipantau FIA • Pit Wall Aktif'
                    : assistantMode === 'auto'
                    ? 'Mode Santai Aktif — Asisten Mengawal'
                    : 'Lintasan Bersih • Radio Siaga'}
                </div>
                <div className="rm-track-clear-sub">
                  {isTeamPrincipal
                    ? 'Seluruh insiden dan bendera ditangani oleh FIA. Fokus atur Pace, ERS, Pit Stop, dan Team Order tim Anda.'
                    : assistantMode === 'auto'
                    ? 'Deputy Elena menindak insiden rutin secara otomatis. Nikmati live timing dan aksi salip-menyalip!'
                    : 'Tidak ada laporan darurat. Deputy Elena siap membuka diskusi radio bila ada insiden atau cuaca ekstrem.'}
                </div>
              </div>
            )}

            {/* Compact Tabbed Feed: Live Radio & Duel / Aktivitas Pit / Log Stewards */}
            <div className="rm-card rm-live-feed-card">
              <div className="rm-right-tabs" role="tablist" aria-label="Panel log race control">
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightLogTab === 'radio'}
                  onClick={() => setRightLogTab('radio')}
                  className={`rm-right-tab-btn ${rightLogTab === 'radio' ? 'active' : ''}`}
                >
                  Live Radio &amp; Duel ({radioFeed.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightLogTab === 'pit'}
                  onClick={() => setRightLogTab('pit')}
                  className={`rm-right-tab-btn ${rightLogTab === 'pit' ? 'active' : ''}`}
                >
                  Pit Lane ({pitStopHistory.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={rightLogTab === 'stewards'}
                  onClick={() => setRightLogTab('stewards')}
                  className={`rm-right-tab-btn ${rightLogTab === 'stewards' ? 'active' : ''}`}
                >
                  Stewards ({liveRace.incidentHistory.length})
                </button>
              </div>

              {rightLogTab === 'radio' && (
                radioFeed.length === 0 ? (
                  <div className="rm-track-clear-sub">Menunggu transmisi radio lintasan…</div>
                ) : (
                  <div className="rm-radio-feed">
                    {radioFeed.slice(0, 16).map((entry) => {
                      const itemMod =
                        entry.category === 'DRAMA'
                          ? 'rm-radio-item--drama'
                          : entry.category === 'CRASH'
                          ? 'rm-radio-item--crash'
                          : entry.category === 'MECHANICAL'
                          ? 'rm-radio-item--mech'
                          : '';
                      const tagCls =
                        entry.category === 'OVERTAKE'
                          ? 'rm-tag-success'
                          : entry.category === 'CUACA' || entry.category === 'TEAM RADIO'
                          ? 'rm-tag-info'
                          : entry.category === 'SAFETY' || entry.category === 'CRASH'
                          ? 'rm-tag-danger'
                          : entry.category === 'DRAMA'
                          ? 'rm-tag-purple'
                          : 'rm-tag-warning';

                      return (
                        <div key={entry.id} className={`rm-radio-item ${itemMod}`.trim()}>
                          <div className="rm-radio-item-head">
                            <span className={`rm-tag ${tagCls}`}>{entry.category}</span>
                            <span className="rm-news-week">Lap {entry.lap}</span>
                          </div>
                          <div className="rm-radio-item-text">{entry.text}</div>
                        </div>
                      );
                    })}
                  </div>
                )
              )}

              {rightLogTab === 'pit' && (
                pitStopHistory.length === 0 ? (
                  <div className="rm-track-clear-sub">Belum ada mobil yang masuk pit stop.</div>
                ) : (
                  <div className="rm-pit-log">
                    {pitStopHistory.slice(0, 12).map((pit) => (
                      <div key={pit.id} className="rm-pit-log-row">
                        <div className="rm-pit-log-left">
                          <span className="rm-livery-bar" style={{ background: pit.teamColor }} />
                          <div>
                            <div className="rm-pit-log-driver">
                              Lap {pit.lap}: {pit.driverName}
                            </div>
                            <div className="rm-pit-log-meta">
                              {pit.fromTyre} → <strong>{pit.toTyre}</strong> • {pit.reason}
                            </div>
                          </div>
                        </div>
                        <span className="rm-pit-pill">+{pit.pitLossSec}s</span>
                      </div>
                    ))}
                  </div>
                )
              )}

              {rightLogTab === 'stewards' && (
                liveRace.incidentHistory.length === 0 ? (
                  <div className="rm-track-clear-sub">Belum ada putusan insiden di seri ini.</div>
                ) : (
                  <div className="rm-log-list">
                    {liveRace.incidentHistory.map((item, idx) => (
                      <div key={idx} className="rm-log-item">
                        <div className="rm-log-item-title">
                          Lap {item.lap}: {item.title}
                        </div>
                        <div className="rm-log-item-desc">{item.decisionLog}</div>
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmAction === 'abort'}
        title="Hentikan Sesi Grand Prix?"
        message="Apakah Anda yakin ingin menghentikan paksa sesi Grand Prix ini dan keluar kembali ke Race Control HQ?"
        confirmLabel="Ya, Hentikan Sesi"
        cancelLabel="Lanjutkan Balapan"
        onConfirm={() => {
          setConfirmAction(null);
          exitRaceView();
        }}
        onCancel={() => setConfirmAction(null)}
      />

      <ConfirmModal
        isOpen={confirmAction === 'red_flag_finish'}
        title={`Sahkan Hasil Resmi Red Flag (${rfRule.label})?`}
        message={
          rfRule.tier === 'aborted_under_25'
            ? `Balapan baru berjalan ${liveRace.lap}/${liveRace.totalLaps} lap (<25%). Mengakhiri permanen sekarang membatalkan poin kejuaraan (0 pts), membebani refund tiket -$1,500,000, dan menurunkan integritas -6%.`
            : rfRule.tier === 'half_distance'
            ? `Balapan berjalan ${liveRace.lap}/${liveRace.totalLaps} lap (25%–49%). Poin kejuaraan & pendapatan penyelenggaraan hanya diberikan setengah (50%), tanpa bonus Fastest Lap.`
            : `Balapan telah melewati >=50% jarak (${liveRace.lap}/${liveRace.totalLaps} lap). Poin penuh dan pendapatan resmi akan disahkan.`
        }
        confirmLabel="Sahkan & Akhiri GP"
        cancelLabel="Batal"
        onConfirm={() => {
          setConfirmAction(null);
          callRedFlagFinish();
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
