import React, { useState } from 'react';
import Icon from '../../../components/common/Icon.jsx';
import TeamLogo from '../../../components/common/TeamLogo.jsx';
import { formatTimeGap } from '../../../utils/formatters.js';
import { getRegulationPitWallCapabilities } from '../../../engine/teamPrincipalEngine.js';

const PACE_OPTIONS = [
  { key: 'conserve', label: 'Conserve', short: 'Save', activeCls: 'rm-btn-outline' },
  { key: 'balanced', label: 'Balanced', short: 'Bal', activeCls: 'rm-btn-primary' },
  { key: 'push', label: 'Push', short: 'Push', activeCls: 'rm-btn-danger' },
];

const ERS_OPTIONS = [
  { key: 'harvest', label: 'Harvest', short: 'Harv' },
  { key: 'balanced', label: 'Balanced', short: 'Bal' },
  { key: 'deploy', label: 'Deploy', short: 'Dep' },
];

const COMPOUND_OPTIONS = [
  { key: 'Soft', short: 'S' },
  { key: 'Medium', short: 'M' },
  { key: 'Hard', short: 'H' },
  { key: 'Wet', short: 'W' },
];

export default function PitWallPanel({
  liveRace,
  managedTeam,
  regulations,
  setDriverPaceMode,
  setDriverErsMode,
  triggerDriverPushToPass,
  requestDriverPitStop,
  issueTeamOrder,
  compact = false,
}) {
  const [feedback, setFeedback] = useState(null); // { ok, text }
  const [openTyreDriverIds, setOpenTyreDriverIds] = useState({});

  if (!managedTeam) return null;

  const teamDrivers = (liveRace.drivers || [])
    .filter((d) => d.teamId === managedTeam.id)
    .sort((a, b) => (a.dnf ? 999 : a.position || 99) - (b.dnf ? 999 : b.position || 99));

  if (teamDrivers.length === 0) return null;

  const caps = getRegulationPitWallCapabilities(regulations);
  const runningTeamDrivers = teamDrivers.filter((d) => !d.dnf);
  const currentTeamOrder = liveRace.teamOrder || 'free';

  const handlePaceChange = (driverId, mode) => {
    const res = setDriverPaceMode?.(driverId, mode);
    if (res && !res.ok) {
      setFeedback({ ok: false, text: res.reason });
    } else {
      setFeedback(null);
    }
  };

  const handleErsChange = (driverId, mode) => {
    const res = setDriverErsMode?.(driverId, mode);
    if (res && !res.ok) {
      setFeedback({ ok: false, text: res.reason });
    } else {
      setFeedback(null);
    }
  };

  const handlePushToPass = (driverId) => {
    const res = triggerDriverPushToPass?.(driverId);
    if (res && !res.ok) {
      setFeedback({ ok: false, text: res.reason });
    } else {
      setFeedback({ ok: true, text: 'Push-to-Pass diaktifkan untuk lap ini!' });
    }
  };

  const toggleTyreSelector = (driverId) => {
    setOpenTyreDriverIds((prev) => ({ ...prev, [driverId]: !prev[driverId] }));
  };

  const handlePitRequest = (driverId, compound) => {
    const res = requestDriverPitStop?.(driverId, compound);
    if (res && !res.ok) {
      setFeedback({ ok: false, text: res.reason });
    } else {
      setOpenTyreDriverIds((prev) => ({ ...prev, [driverId]: false }));
      setFeedback(
        compound
          ? { ok: true, text: `Perintah Box Now (${compound}) terkirim ke garasi.` }
          : { ok: true, text: 'Perintah pit stop dibatalkan.' }
      );
    }
  };

  const handleTeamOrder = (order) => {
    const res = issueTeamOrder?.(order);
    if (!res) return;
    if (res.rebelled) {
      setFeedback({ ok: false, text: `PEMBANGKANGAN RADIO: ${res.message}` });
    } else if (!res.ok) {
      setFeedback({ ok: false, text: res.reason });
    } else {
      setFeedback({ ok: true, text: res.message });
    }
  };

  return (
    <div
      className={`rm-card-featured rm-pitwall-card ${compact ? 'rm-pitwall-card--compact' : ''}`.trim()}
      style={{
        marginBottom: compact ? 0 : '16px',
        padding: compact ? '10px 12px' : '14px 16px',
        borderLeft: `4px solid ${managedTeam.color || 'var(--rm-red)'}`,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap',
          marginBottom: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <TeamLogo
            teamId={managedTeam.id}
            teamName={managedTeam.name}
            color={managedTeam.color}
            size={28}
          />
          <div>
            <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--clr-heading)', letterSpacing: '0.04em' }}>
              PIT WALL CONSOLE — {managedTeam.name.toUpperCase()}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
              Pit Wajib Regulasi: {caps.mandatoryPitStops}x
              {caps.requireTwoCompounds ? ' • Wajib 2 Kompon Kering Berbeda' : ''}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
          <span className={`rm-tag ${caps.ersEnabled ? 'rm-tag-info' : 'rm-tag-warning'}`}>
            {caps.ersLabel}
          </span>
          {caps.pushToPassEnabled && (
            <span className="rm-tag rm-tag-purple">Push-to-Pass Aktif</span>
          )}
          {caps.radioCoachingRestricted && (
            <span className="rm-tag rm-tag-danger" title="Cooldown 2 lap antar perubahan pace mode">
              Radio Coaching Dibatasi (2 Lap)
            </span>
          )}
        </div>
      </div>

      {/* Team Orders Bar */}
      {runningTeamDrivers.length === 2 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            background: 'var(--clr-bg-elevated)',
            border: '1px solid var(--clr-border-subtle)',
            borderRadius: 'var(--rm-radius-sharp)',
            padding: '8px 10px',
            marginBottom: '10px',
          }}
        >
          <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--clr-text-secondary)', textTransform: 'uppercase' }}>
            Team Orders:
          </span>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`rm-btn ${currentTeamOrder === 'free' ? 'rm-btn-primary' : 'rm-btn-outline'}`}
              style={{ padding: '4px 10px', fontSize: '11px' }}
              onClick={() => handleTeamOrder('free')}
            >
              Free to Race
            </button>
            <button
              type="button"
              className={`rm-btn ${currentTeamOrder === 'hold' ? 'rm-btn-primary' : 'rm-btn-outline'}`}
              style={{ padding: '4px 10px', fontSize: '11px' }}
              onClick={() => handleTeamOrder('hold')}
            >
              Hold Position
            </button>
            <button
              type="button"
              className={`rm-btn ${currentTeamOrder === 'swap' ? 'rm-btn-danger' : 'rm-btn-outline'}`}
              style={{ padding: '4px 10px', fontSize: '11px' }}
              onClick={() => handleTeamOrder('swap')}
            >
              Swap Positions
            </button>
          </div>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          style={{
            marginBottom: '10px',
            padding: '7px 10px',
            borderRadius: 'var(--rm-radius-sharp)',
            border: `1px solid ${feedback.ok ? 'var(--clr-status-green)' : 'var(--clr-status-red)'}`,
            background: 'var(--clr-bg-elevated)',
            fontSize: '12px',
            fontWeight: 600,
            color: feedback.ok ? 'var(--clr-status-green)' : 'var(--clr-status-red)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            className="rm-btn rm-btn-ghost"
            style={{ padding: '2px 6px', fontSize: '10px' }}
            onClick={() => setFeedback(null)}
          >
            Tutup
          </button>
        </div>
      )}

      {/* 2 Driver Strategy Cards */}
      <div className="rm-pitwall-drivers-grid">
        {teamDrivers.map((d) => {
          const ersCharge = Math.round(d.ersCharge ?? 80);
          const paceMode = d.paceMode || 'balanced';
          const ersMode = d.ersMode || 'balanced';
          const isTyreOpen = Boolean(openTyreDriverIds[d.id]);
          const gapText = d.dnf
            ? 'DNF'
            : d.position === 1
            ? 'LEADER'
            : `+${formatTimeGap(d.gapToLeader)}`;

          return (
            <div
              key={d.id}
              className={`rm-pitwall-driver-card ${d.dnf ? 'is-dnf' : ''}`.trim()}
            >
              {/* Driver Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '4px' }}>
                <div style={{ minWidth: 0 }}>
                  <div className="rm-pitwall-driver-name" title={d.name}>
                    {d.dnf ? 'OUT' : `P${d.position}`} • {d.name}
                  </div>
                  <div className="rm-pitwall-driver-meta">
                    {gapText} • <strong>{d.tyre}</strong> ({d.tyreWear}%) • Pit {d.pitStops || 0}x
                  </div>
                </div>
                {d.pitRequest && !d.dnf && (
                  <span className="rm-tag rm-tag-warning" style={{ fontSize: '9px', padding: '1px 5px', flexShrink: 0 }}>
                    BOX: {d.pitRequest[0]}
                  </span>
                )}
              </div>

              {d.dnf ? (
                <div style={{ fontSize: '11px', color: 'var(--clr-status-red)' }}>
                  Tersingkir: {d.dnfReason || 'Gagal Finis'}
                </div>
              ) : (
                <>
                  {/* Pace Mode */}
                  <div className="rm-pitwall-row">
                    <span className="rm-pitwall-label">Pace:</span>
                    <div className="rm-pitwall-btn-group">
                      {PACE_OPTIONS.map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          className={`rm-btn rm-pitwall-btn ${paceMode === opt.key ? opt.activeCls : 'rm-btn-ghost'}`}
                          style={{
                            border: paceMode === opt.key ? undefined : '1px solid var(--clr-border-subtle)',
                          }}
                          onClick={() => handlePaceChange(d.id, opt.key)}
                        >
                          <span className="rm-pw-lbl-full">{opt.label}</span>
                          <span className="rm-pw-lbl-short">{opt.short}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* ERS / KERS / EV (Regulasi-dinamis) */}
                  {caps.ersEnabled ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <div className="rm-pitwall-row">
                        <span className="rm-pitwall-label">ERS ({ersCharge}%):</span>
                        <div className="rm-pitwall-btn-group">
                          {ERS_OPTIONS.map((opt) => (
                            <button
                              key={opt.key}
                              type="button"
                              className={`rm-btn rm-pitwall-btn ${ersMode === opt.key ? 'rm-btn-primary' : 'rm-btn-ghost'}`}
                              style={{
                                border: ersMode === opt.key ? undefined : '1px solid var(--clr-border-subtle)',
                              }}
                              onClick={() => handleErsChange(d.id, opt.key)}
                            >
                              <span className="rm-pw-lbl-full">{opt.label}</span>
                              <span className="rm-pw-lbl-short">{opt.short}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                      <div style={{ height: '5px', background: 'var(--clr-bg-primary)', borderRadius: '999px', overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${ersCharge}%`,
                            height: '100%',
                            background: ersCharge > 35 ? 'var(--clr-status-blue)' : 'var(--clr-status-yellow)',
                            transition: 'width 0.25s ease',
                          }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)' }}>
                      Pure ICE — Tanpa ERS
                    </div>
                  )}

                  {/* Push-to-Pass (jika aktif di regulasi) */}
                  {caps.pushToPassEnabled && (
                    <button
                      type="button"
                      className={`rm-btn ${d.p2pActive ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                      disabled={Boolean(d.p2pActive) || (d.p2pRemaining ?? 0) <= 0}
                      onClick={() => handlePushToPass(d.id)}
                      style={{ padding: '4px 8px', fontSize: '10px', width: '100%' }}
                    >
                      <Icon name="zap" size={11} />
                      <span>
                        {d.p2pActive
                          ? 'P2P Aktif!'
                          : `P2P Boost (${d.p2pRemaining ?? 0}x)`}
                      </span>
                    </button>
                  )}

                  {/* Box Now / Collapsible Tyre Selector */}
                  <div className="rm-pitwall-tyre-fold">
                    <button
                      type="button"
                      className={`rm-btn rm-pitwall-tyre-toggle ${d.pitRequest ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                      onClick={() => toggleTyreSelector(d.id)}
                      aria-expanded={isTyreOpen}
                    >
                      <span>
                        {d.pitRequest ? `Box: ${d.pitRequest}` : 'Box Now (Ban)'}
                      </span>
                      <span aria-hidden="true">{isTyreOpen ? '▴' : '▾'}</span>
                    </button>

                    {isTyreOpen && (
                      <div className="rm-pitwall-compounds">
                        {COMPOUND_OPTIONS.map((c) => {
                          const isQueued = d.pitRequest === c.key;
                          return (
                            <button
                              key={c.key}
                              type="button"
                              className={`rm-btn rm-pitwall-btn ${isQueued ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                              title={`Panggil masuk pit ganti ke ban ${c.key}`}
                              onClick={() => handlePitRequest(d.id, c.key)}
                            >
                              {c.short}
                            </button>
                          );
                        })}
                        {d.pitRequest && (
                          <button
                            type="button"
                            className="rm-btn rm-btn-ghost rm-pitwall-cancel"
                            onClick={() => handlePitRequest(d.id, null)}
                          >
                            Batal
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
