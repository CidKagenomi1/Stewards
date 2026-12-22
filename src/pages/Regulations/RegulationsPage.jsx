import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import Icon from '../../components/common/Icon.jsx';
import {
  evaluatePaddockReaction,
  evaluateRegulationTelemetry,
} from '../../engine/regulationModifiers.js';
import {
  REGULATION_PRESETS,
  generateChaosRegulations,
} from './regulationPresets.js';
import RegulationTelemetryPanel from './components/RegulationTelemetryPanel.jsx';
import PowertrainTab from './components/PowertrainTab.jsx';
import AeroChassisTab from './components/AeroChassisTab.jsx';
import FinanceBoPTab from './components/FinanceBoPTab.jsx';
import SportingTab from './components/SportingTab.jsx';
import '../../styles/regulations.css';

const TABS = [
  { id: 'powertrain', label: '1. Powertrain & Mesin', icon: 'zap' },
  { id: 'aero', label: '2. Aero, Sasis & Kokpit', icon: 'car' },
  { id: 'finance', label: '3. Anggaran, Cost Cap & BoP', icon: 'finance' },
  { id: 'sporting', label: '4. Format Balapan & Ban', icon: 'flag' },
];

function computeChangedKeys(draft, active) {
  const keys = new Set([
    ...Object.keys(draft || {}),
    ...Object.keys(active || {}),
  ]);
  const changed = [];
  keys.forEach((k) => {
    const a = draft?.[k];
    const b = active?.[k];
    if (Array.isArray(a) || Array.isArray(b)) {
      if (JSON.stringify(a) !== JSON.stringify(b)) changed.push(k);
    } else if (a !== b) {
      changed.push(k);
    }
  });
  return changed;
}

export default function RegulationsPage() {
  const {
    regulations,
    characteristics,
    teams,
    season,
    managedTeamId,
    customRegulationPresets,
    ratifyRegulations,
    saveCustomRegulationPreset,
    deleteCustomRegulationPreset,
  } = useRaceManagerStore(
    useShallow((state) => ({
      regulations: state.regulations,
      characteristics: state.characteristics,
      teams: state.teams,
      season: state.season,
      managedTeamId: state.managedTeamId,
      customRegulationPresets: state.customRegulationPresets || [],
      ratifyRegulations: state.ratifyRegulations,
      saveCustomRegulationPreset: state.saveCustomRegulationPreset,
      deleteCustomRegulationPreset: state.deleteCustomRegulationPreset,
    }))
  );

  const [mode, setMode] = useState('standard');
  const [activeTab, setActiveTab] = useState('powertrain');
  const [draft, setDraft] = useState(() => ({ ...regulations }));
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [ratifyNotice, setRatifyNotice] = useState('');
  const telemetryPanelRef = useRef(null);

  useEffect(() => {
    setDraft({ ...regulations });
  }, [regulations]);

  const isTpControlMode = Boolean(managedTeamId);

  const updateDraftField = (key, value) => {
    if (isTpControlMode) return;
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const applyDraftPatch = (patch) => {
    if (isTpControlMode) return;
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const changedKeys = useMemo(
    () => computeChangedKeys(draft, regulations),
    [draft, regulations]
  );
  const isDirty = changedKeys.length > 0;

  const telemetry = useMemo(
    () => evaluateRegulationTelemetry(draft, characteristics),
    [draft, characteristics]
  );
  const baselineTelemetry = useMemo(
    () => evaluateRegulationTelemetry(regulations, characteristics),
    [regulations, characteristics]
  );
  const paddock = useMemo(
    () => evaluatePaddockReaction(draft, teams),
    [draft, teams]
  );
  const baselinePaddock = useMemo(
    () => evaluatePaddockReaction(regulations, teams),
    [regulations, teams]
  );

  const hasControversialDraft = telemetry.controversialFlags.length > 0;
  const ratifyBlockedReason = isTpControlMode
    ? 'Buku regulasi terkunci oleh FIA selama Mode Team Principal.'
    : isTpControlMode && hasControversialDraft
      ? 'FIA bermain aman saat memegang kendali: aturan kontroversial tidak dapat disahkan.'
      : '';

  const handleRatify = (forceVeto = false) => {
    if (isTpControlMode || !isDirty) return;
    if (ratifyBlockedReason) {
      setRatifyNotice(ratifyBlockedReason);
      window.setTimeout(() => setRatifyNotice(''), 4000);
      return;
    }
    const controversyCount = telemetry.controversialFlags.length;
    const vetoUsed = Boolean(forceVeto && paddock.needsVeto);
    const ok = ratifyRegulations(draft, {
      vetoUsed,
      changedCount: changedKeys.length,
      controversyCount,
    });
    if (!ok) {
      setRatifyNotice('FIA menolak pengesahan regulasi kontroversial.');
      window.setTimeout(() => setRatifyNotice(''), 4000);
      return;
    }
    setRatifyNotice(
      vetoUsed
        ? 'Executive Veto disahkan! Regulasi dipaksakan ke grid (-4 Reputasi).'
        : `Paket ${changedKeys.length} perubahan regulasi resmi disahkan untuk Musim ${season}!`
    );
    window.setTimeout(() => setRatifyNotice(''), 4000);
  };

  const handleSavePreset = (e) => {
    e.preventDefault();
    if (!presetName.trim()) return;
    const ok = saveCustomRegulationPreset(presetName, draft);
    if (ok) {
      setPresetName('');
      setShowSaveForm(false);
    }
  };

  return (
    <div>
      {/* Header + Mode Switcher */}
      <div className="rm-page-header">
        <div>
          <div className="rm-page-eyebrow">Race Control · Regulasi</div>
          <h1 className="rm-page-title">
            <Icon name="book" size={22} className="rm-text-red" />
            <span>BUKU KETETAPAN REGULASI &amp; BLUEPRINT MOBIL</span>
          </h1>
          <p className="rm-page-desc">
            Racik aturan teknis dan sportivitas liga sebagai Commissioner. Gunakan{' '}
            <strong>Mode Standar</strong> untuk pengaturan cepat, atau buka{' '}
            <strong>Mode Advanced (Pro)</strong> untuk meracik volume mesin, konfigurasi silinder, &amp; aturan kontroversial.
          </p>
        </div>

        <div className="rm-reg-header-actions">
          <span className="rm-tag rm-tag-info">Musim {season}</span>
          <div className="rm-mode-toggle" role="group" aria-label="Mode editor regulasi">
            <button
              type="button"
              onClick={() => setMode('standard')}
              className={`rm-mode-btn ${mode === 'standard' ? 'active' : ''}`}
            >
              <Icon name="sliders" size={13} />
              <span>Mode Standar</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('advanced')}
              className={`rm-mode-btn ${mode === 'advanced' ? 'active-pro' : ''}`}
            >
              <Icon name="zap" size={13} />
              <span>Mode Advanced (Pro)</span>
            </button>
          </div>
        </div>
      </div>

      {isTpControlMode && (
        <div
          className="rm-card"
          style={{
            marginBottom: '14px',
            padding: '10px 16px',
            borderColor: 'var(--clr-status-blue)',
            background: 'rgba(56, 189, 248, 0.1)',
            color: 'var(--clr-text-primary)',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <Icon name="shield" size={16} className="rm-text-blue" />
          <span>
            <strong>Buku Regulasi Terkunci (Mode Team Principal):</strong> Seluruh regulasi teknis &amp; finansial dikendalikan penuh oleh FIA (hanya-baca). Untuk mengusulkan perubahan aturan, gunakan fitur <strong>Lobi Regulasi</strong> di Team HQ.
          </span>
        </div>
      )}

      {ratifyNotice && (
        <div
          className="rm-card"
          style={{
            marginBottom: '14px',
            padding: '10px 16px',
            borderColor: 'var(--clr-status-green)',
            background: 'rgba(0, 210, 106, 0.12)',
            color: '#6ee7b7',
            fontWeight: 700,
            fontSize: '13px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <Icon name="check" size={16} />
          <span>{ratifyNotice}</span>
        </div>
      )}

      {/* Preset Bar & Chaos / Save (disembunyikan saat regulasi terkunci di Mode Team Principal) */}
      {!isTpControlMode && (
      <div className="rm-preset-bar">
        <div className="rm-preset-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Icon name="sliders" size={16} className="rm-text-red" />
            <span
              style={{
                fontSize: '13px',
                fontWeight: 700,
                fontFamily: 'var(--font-heading)',
                color: 'var(--clr-heading)',
              }}
            >
              PRESET FILOSOFI REGULASI &amp; EKSPERIMEN:
            </span>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className="rm-btn rm-btn-outline"
              disabled={isTpControlMode}
              style={{ fontSize: '12px', padding: '5px 10px', opacity: isTpControlMode ? 0.45 : 1 }}
              onClick={() => {
                setMode('advanced');
                applyDraftPatch(generateChaosRegulations());
              }}
              title={
                isTpControlMode
                  ? 'Dinonaktifkan saat FIA bermain aman di Mode Team Principal'
                  : 'Acak parameter teknis & kontroversial secara otomatis'
              }
            >
              <Icon name="zap" size={13} />
              <span>Acak Chaos</span>
            </button>

            <button
              type="button"
              className="rm-btn rm-btn-outline"
              style={{ fontSize: '12px', padding: '5px 10px' }}
              onClick={() => setShowSaveForm((prev) => !prev)}
            >
              <Icon name="book" size={13} />
              <span>Simpan Preset</span>
            </button>
          </div>
        </div>

        <div className="rm-preset-list">
          {REGULATION_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`rm-preset-pill ${preset.isControversial ? 'controversial' : ''}`}
              onClick={() => {
                if (preset.isControversial) setMode('advanced');
                applyDraftPatch(preset.patch);
              }}
              title={preset.title}
            >
              <span>{preset.label}</span>
              <span
                className={`rm-eff-badge ${
                  preset.isControversial ? 'warn' : 'info'
                }`}
              >
                {preset.badge}
              </span>
            </button>
          ))}

          {customRegulationPresets.map((cp) => (
            <div
              key={cp.id}
              className="rm-preset-pill"
              style={{ borderColor: 'rgba(56, 189, 248, 0.45)' }}
            >
              <button
                type="button"
                onClick={() => applyDraftPatch(cp.patch)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'inherit',
                  font: 'inherit',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                {cp.label}
              </button>
              <button
                type="button"
                className="rm-preset-del"
                onClick={() => deleteCustomRegulationPreset(cp.id)}
                title="Hapus preset kustom"
                aria-label={`Hapus preset ${cp.label}`}
              >
                ×
              </button>
            </div>
          ))}
        </div>

        {showSaveForm && (
          <form
            onSubmit={handleSavePreset}
            style={{
              display: 'flex',
              gap: '8px',
              alignItems: 'center',
              flexWrap: 'wrap',
              paddingTop: '6px',
              borderTop: '1px solid var(--clr-border-subtle)',
            }}
          >
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Nama preset (mis. W16 Chaos 5.5L)..."
              maxLength={36}
              className="rm-pt-input"
              style={{ maxWidth: '280px', padding: '6px 10px' }}
            />
            <button type="submit" className="rm-btn rm-btn-primary" style={{ fontSize: '12px', padding: '6px 12px' }}>
              Simpan ke Daftar
            </button>
            <button
              type="button"
              className="rm-btn rm-btn-ghost"
              style={{ fontSize: '12px', padding: '6px 10px' }}
              onClick={() => setShowSaveForm(false)}
            >
              Batal
            </button>
          </form>
        )}
      </div>
      )}

      {/* Compact sticky strip on narrow/mobile screens */}
      <div className="rm-mobile-tele-strip">
        <button
          type="button"
          className="rm-mobile-tele-summary-btn"
          onClick={() => telemetryPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          title="Lihat panel lengkap Telemetri & Politik Paddock"
        >
          <span className="rm-text-yellow">Top Speed {telemetry.topSpeedKmh} km/h</span>
          <span>Akustik {telemetry.acousticDb} dB</span>
          <span>DNF {telemetry.dnfRiskPct}%</span>
          <span>Konsensus {paddock.overallConsensus}%</span>
          <span className="rm-mobile-tele-jump">Detail ↓</span>
        </button>
        {!isTpControlMode && isDirty && (
          <button
            type="button"
            className={`rm-btn ${paddock.needsVeto ? 'rm-btn-danger' : 'rm-btn-primary'}`}
            disabled={Boolean(ratifyBlockedReason)}
            style={{
              fontSize: '12px',
              padding: '6px 12px',
              minHeight: '36px',
              opacity: ratifyBlockedReason ? 0.5 : 1,
            }}
            onClick={() => handleRatify(paddock.needsVeto)}
          >
            {ratifyBlockedReason
              ? 'Kontroversi Diblokir'
              : paddock.needsVeto
              ? 'Executive Veto'
              : `Sahkan (${changedKeys.length})`}
          </button>
        )}
      </div>

      {/* Two-Column Sticky Workspace */}
      <div className="rm-reg-workspace">
        <div className="rm-reg-main">
          <div className="rm-tabs-bar" role="tablist" aria-label="Kategori regulasi kejuaraan">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                id={`reg-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                aria-controls={`reg-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`rm-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              >
                <Icon name={tab.icon} size={15} />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          <div
            role="tabpanel"
            id={`reg-panel-${activeTab}`}
            aria-labelledby={`reg-tab-${activeTab}`}
            aria-disabled={isTpControlMode || undefined}
            style={isTpControlMode ? { pointerEvents: 'none', opacity: 0.72 } : undefined}
          >
            {activeTab === 'powertrain' && (
              <PowertrainTab
                regulations={draft}
                updateRegulation={updateDraftField}
                applyPatch={applyDraftPatch}
                isAdvanced={mode === 'advanced'}
              />
            )}
            {activeTab === 'aero' && (
              <AeroChassisTab
                regulations={draft}
                updateRegulation={updateDraftField}
                isAdvanced={mode === 'advanced'}
              />
            )}
            {activeTab === 'finance' && (
              <FinanceBoPTab
                regulations={draft}
                updateRegulation={updateDraftField}
                isAdvanced={mode === 'advanced'}
              />
            )}
            {activeTab === 'sporting' && (
              <SportingTab
                regulations={draft}
                updateRegulation={updateDraftField}
                isAdvanced={mode === 'advanced'}
              />
            )}
          </div>
        </div>

        {/* Sticky Live Telemetry & Paddock Politics Sidebar */}
        <div ref={telemetryPanelRef} className="rm-detail-scroll-target">
          <RegulationTelemetryPanel
            telemetry={telemetry}
            baselineTelemetry={baselineTelemetry}
            paddock={paddock}
            baselinePaddock={baselinePaddock}
            regulations={draft}
            isDirty={isTpControlMode ? false : isDirty}
            changedCount={isTpControlMode ? 0 : changedKeys.length}
            onRatify={handleRatify}
            onResetDraft={() => setDraft({ ...regulations })}
            ratifyBlockedReason={ratifyBlockedReason}
          />
        </div>
      </div>
    </div>
  );
}
