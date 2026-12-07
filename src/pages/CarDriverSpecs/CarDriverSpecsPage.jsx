import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import Icon from '../../components/common/Icon.jsx';
import TeamLogo from '../../components/common/TeamLogo.jsx';
import OptionCardGroup from '../Regulations/components/OptionCardGroup.jsx';
import { evaluateRegulationTelemetry } from '../../engine/regulationModifiers.js';
import '../../styles/regulations.css';

const DISPARITY_OPTIONS = [
  {
    value: 'Spec-Series',
    title: 'Spec-Series (Sasis Identik)',
    desc: 'Sasis dan aero seragam; hasil balapan hampir sepenuhnya ditentukan oleh skill pembalap.',
    badges: [
      { text: '85% Driver', tone: 'pos' },
      { text: '15% Mobil', tone: 'info' },
    ],
  },
  {
    value: 'Medium',
    title: 'Medium Disparity (Standar)',
    desc: 'Pengembangan sasis bebas dalam koridor regulasi ketat. Seimbang antara mobil dan pembalap.',
    badges: [
      { text: '55% Driver', tone: 'info' },
      { text: '45% Mobil', tone: 'info' },
    ],
  },
  {
    value: 'Open Engineering',
    title: 'Open Engineering (Riset Luas)',
    desc: 'Kebebasan riset sasis tinggi; tim dengan departemen teknik terbaik lebih dominan.',
    badges: [
      { text: '35% Driver', tone: 'warn' },
      { text: '65% Mobil', tone: 'pos' },
    ],
  },
];

const SAFETY_OPTIONS = [
  {
    value: 'FIA Grade 1 Halo & Titanium Cell',
    title: 'Grade 1: Halo Titanium',
    desc: 'Pelindung kokpit Halo titanium penuh dengan sel bahan bakar kevlar standar tertinggi.',
    badges: [{ text: 'Aman Maksimal', tone: 'pos' }],
  },
  {
    value: 'Reinforced Cockpit Standard',
    title: 'Grade 2: Reinforced Cockpit',
    desc: 'Struktur kokpit diperkuat dengan standar uji tabrak 50G tanpa Halo penuh.',
    badges: [{ text: 'Moderat', tone: 'info' }],
  },
  {
    value: 'Classic Open Cockpit',
    title: 'Heritage Open Cockpit',
    desc: 'Kokpit terbuka klasik tanpa Halo. Fans bernostalgia, namun risiko insiden naik tajam.',
    controversial: true,
    badges: [
      { text: '+8% Fans', tone: 'pos' },
      { text: '+5% Insiden', tone: 'neg' },
    ],
  },
];

const AGGRESSION_POLICY_OPTIONS = [
  {
    value: 'Strict (Zero-Contact)',
    title: 'Ketat (Zero-Contact)',
    desc: 'Kontak roda dan manuver agresif langsung diganjar penalti stewards.',
    badges: [
      { text: '-5% Insiden', tone: 'pos' },
      { text: '-Overtake', tone: 'neg' },
    ],
  },
  {
    value: 'Standard Stewards Hearing',
    title: 'Standar Stewards',
    desc: 'Sidang pengawas hanya untuk insiden serius dan pelanggaran batas lintasan.',
    badges: [{ text: 'Seimbang', tone: 'info' }],
  },
  {
    value: 'Lenient (Hard Racing)',
    title: 'Longgar (Hard Racing)',
    desc: 'Duel fisik keras ditoleransi demi tontonan sengit dan drama rivalitas.',
    badges: [
      { text: '+Overtake', tone: 'pos' },
      { text: '+4% Insiden', tone: 'neg' },
    ],
  },
];

function getDriverSynergy(driver, regulations) {
  if (
    (regulations.manualGearboxRequired || regulations.radioCoachingBan) &&
    driver.skill >= 88 &&
    driver.consistency >= 86
  ) {
    return { label: 'Cocok Raw Cockpit', tone: 'pos' };
  }
  if (regulations.artificialRainEnabled && driver.wetSkill >= 88) {
    return { label: 'Spesialis Sprinkler', tone: 'info' };
  }
  if (
    regulations.trackLimitsPolicy === 'Let Them Race (Bebas Duel)' &&
    driver.aggression >= 88
  ) {
    return { label: 'Petarung Duel Bebas', tone: 'warn' };
  }
  return null;
}

export default function CarDriverSpecsPage() {
  const navigate = useNavigate();
  const { characteristics, updateCharacteristic, regulations, teams } = useRaceManagerStore(
    useShallow((state) => ({
      characteristics: state.characteristics,
      updateCharacteristic: state.updateCharacteristic,
      regulations: state.regulations,
      teams: state.teams,
    }))
  );

  const [gridFilter, setGridFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('skill');

  const telemetry = useMemo(
    () => evaluateRegulationTelemetry(regulations, characteristics),
    [regulations, characteristics]
  );

  const allDrivers = useMemo(
    () =>
      teams.flatMap((t) =>
        (t.drivers || []).map((d) => ({
          ...d,
          teamId: t.id,
          teamName: t.name,
          teamColor: t.color,
          teamTier: t.tier,
          teamActive: Boolean(t.licenseActive),
        }))
      ),
    [teams]
  );

  const filteredDrivers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allDrivers.filter((d) => {
      if (gridFilter === 'active' && !d.teamActive) return false;
      if (gridFilter === 'reserve' && d.teamActive) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.teamName.toLowerCase().includes(q) ||
        (d.trait || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'consistency') return (b.consistency || 0) - (a.consistency || 0);
      if (sortBy === 'aggression') return (b.aggression || 0) - (a.aggression || 0);
      if (sortBy === 'wetSkill') return (b.wetSkill || 0) - (a.wetSkill || 0);
      if (sortBy === 'salary') return (b.salary || 0) - (a.salary || 0);
      return (b.skill || 0) - (a.skill || 0);
    });
  }, [allDrivers, gridFilter, searchQuery, sortBy]);

  const superlicenseThreshold = characteristics.driverSuperlicenseThreshold ?? 40;
  const superlicenseNote =
    superlicenseThreshold <= 25
      ? 'Terbuka lebar: banyak rookie & pay-driver masuk grid (+3% Insiden, +5% Fans).'
      : superlicenseThreshold >= 45
      ? 'Sangat selektif: hanya pembalap elit berpengalaman (-3% Insiden).'
      : 'Standar kompetisi FIA: keseimbangan talenta muda dan veteran.';

  const activeCockpitDirectives = [
    regulations.manualGearboxRequired && 'Manual Gearbox (H-Pattern)',
    regulations.cockpitManualOverride && 'Cockpit Manual Override',
    regulations.radioCoachingBan && 'Radio Coaching Ban',
    regulations.tractionControlAllowed && 'Traction Control Aktif',
    regulations.activeSuspensionAllowed && 'Suspensi Aktif',
    regulations.trackLimitsPolicy === 'Let Them Race (Bebas Duel)' && 'Let Them Race',
  ].filter(Boolean);

  return (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="rm-page-header">
        <div>
          <h1 className="rm-page-title">
            <Icon name="car" size={22} className="rm-text-red" />
            <span>KARAKTERISTIK KELAS MOBIL &amp; STANDAR PEMBALAP</span>
          </h1>
          <p className="rm-page-desc">
            Selaraskan keseimbangan bobot antara performa sasis dan skill pembalap, standar keselamatan kokpit, kebijakan duel stewards, serta syarat lisensi resmi liga.
          </p>
        </div>
        <div className="rm-reg-header-actions">
          <span className="rm-tag rm-tag-info">Tersinkron dengan Regulasi</span>
          <button
            type="button"
            className="rm-btn rm-btn-outline"
            style={{ fontSize: '12px', padding: '6px 12px' }}
            onClick={() => navigate('/regulations')}
          >
            <Icon name="sliders" size={14} />
            <span>Buka Studio Regulasi</span>
          </button>
        </div>
      </div>

      {/* Synchronized Telemetry & Balance Strip */}
      <div className="rm-specs-overview-grid">
        <div className="rm-stat-card">
          <div className="rm-tele-label">Spesifikasi Mobil Aktif</div>
          <div className="rm-tele-value rm-text-yellow" style={{ fontSize: '15px' }}>
            {telemetry.displacementLabel}
          </div>
          <div className="rm-tele-sub">
            Bobot Min {regulations.minCarWeightKg} kg • {regulations.aeroConcept?.split('(')[0].trim()}
          </div>
        </div>

        <div className="rm-stat-card">
          <div className="rm-tele-label">Estimasi Performa Trek</div>
          <div className="rm-tele-value rm-text-blue">
            {telemetry.topSpeedKmh} km/h
          </div>
          <div className="rm-tele-sub">
            Lap Monza {telemetry.estimatedMonzaLapFormatted} • {telemetry.corneringG} G
          </div>
        </div>

        <div className="rm-stat-card">
          <div className="rm-tele-label">Keselamatan &amp; Insiden</div>
          <div
            className="rm-tele-value"
            style={{ color: telemetry.incidentRiskPct >= 44 ? 'var(--clr-status-red)' : 'var(--clr-heading)' }}
          >
            {telemetry.incidentRiskPct}% Risiko
          </div>
          <div className="rm-tele-sub">
            {characteristics.safetyStandard}
          </div>
        </div>

        <div className="rm-stat-card">
          <div className="rm-tele-label">Bobot Skill vs Mobil</div>
          <div className="rm-tele-value" style={{ fontSize: '15px' }}>
            <span className="rm-text-yellow">{telemetry.driverWeightPct}% Driver</span>
            <span style={{ color: 'var(--clr-text-muted)', margin: '0 6px' }}>/</span>
            <span className="rm-text-blue">{telemetry.carWeightPct}% Mobil</span>
          </div>
          <div className="rm-dual-bar" aria-label="Proporsi bobot driver dibanding mobil">
            <div className="rm-dual-bar-driver" style={{ width: `${telemetry.driverWeightPct}%` }} />
          </div>
          <div className="rm-tele-sub">
            Termasuk efek regulasi kokpit aktif
          </div>
        </div>
      </div>

      {telemetry.safetyAlert && (
        <div className="rm-alert-box danger" style={{ marginTop: 0, marginBottom: '18px' }}>
          <Icon name="alert-triangle" size={16} />
          <span>{telemetry.safetyAlert}</span>
        </div>
      )}

      {/* Main Configuration Grid */}
      <div className="rm-grid-2" style={{ marginBottom: '20px' }}>
        <div className="rm-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '14px',
              borderBottom: '1px solid var(--clr-border-subtle)',
              paddingBottom: '10px',
            }}
          >
            <Icon name="specs" size={18} className="rm-text-red" />
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)' }}>
              DISPARITAS, KESELAMATAN &amp; KEBIJAKAN DUEL
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <OptionCardGroup
              label="Tingkat Disparitas Performa Mobil"
              value={characteristics.carDisparity}
              options={DISPARITY_OPTIONS}
              onChange={(val) => updateCharacteristic('carDisparity', val)}
              columns={3}
            />

            <OptionCardGroup
              label="Standar Keselamatan Kokpit & Sasis"
              value={characteristics.safetyStandard}
              options={SAFETY_OPTIONS}
              onChange={(val) => updateCharacteristic('safetyStandard', val)}
              columns={3}
            />

            <OptionCardGroup
              label="Ketegasan Penalti Agresivitas Pembalap"
              value={characteristics.driverAggressionPenalty || 'Standard Stewards Hearing'}
              options={AGGRESSION_POLICY_OPTIONS}
              onChange={(val) => updateCharacteristic('driverAggressionPenalty', val)}
              columns={3}
            />
          </div>
        </div>

        <div className="rm-card">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '14px',
              borderBottom: '1px solid var(--clr-border-subtle)',
              paddingBottom: '10px',
            }}
          >
            <Icon name="teams" size={18} className="rm-text-blue" />
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)' }}>
              LISENSI PEMBALAP &amp; SINKRONISASI KOKPIT
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
                <label
                  htmlFor="specs-superlicense-threshold"
                  style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', fontWeight: 700 }}
                >
                  Ambang Batas Poin Superlicense:
                </label>
                <span
                  className="rm-text-yellow"
                  style={{ fontWeight: 800, fontFamily: 'var(--font-heading)', fontSize: '16px' }}
                >
                  {superlicenseThreshold} Poin
                </span>
              </div>
              <input
                id="specs-superlicense-threshold"
                type="range"
                min="20"
                max="50"
                step="5"
                value={superlicenseThreshold}
                onChange={(e) => updateCharacteristic('driverSuperlicenseThreshold', Number(e.target.value))}
                className="rm-range"
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                <span>20 Poin (Terbuka / Rookie)</span>
                <span>40 Poin (Standar FIA)</span>
                <span>50 Poin (Elit Dunia)</span>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginTop: '6px' }}>
                {superlicenseNote}
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
                <label
                  htmlFor="specs-min-driver-age"
                  style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', fontWeight: 700 }}
                >
                  Usia Minimum Pembalap:
                </label>
                <span
                  className="rm-text-blue"
                  style={{ fontWeight: 800, fontFamily: 'var(--font-heading)', fontSize: '16px' }}
                >
                  {characteristics.minDriverAge} Tahun
                </span>
              </div>
              <input
                id="specs-min-driver-age"
                type="range"
                min="16"
                max="21"
                step="1"
                value={characteristics.minDriverAge}
                onChange={(e) => updateCharacteristic('minDriverAge', Number(e.target.value))}
                className="rm-range"
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                <span>16 Tahun (Prodigy Muda)</span>
                <span>18 Tahun (Standar)</span>
                <span>21 Tahun (Dewasa)</span>
              </div>
            </div>

            <div
              style={{
                background: 'var(--rm-carbon-deep)',
                border: '1px solid var(--clr-border-subtle)',
                borderRadius: 'var(--rm-radius-control)',
                padding: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                <span className="rm-tele-label" style={{ marginBottom: 0 }}>
                  Direktif Kokpit dari Studio Regulasi
                </span>
                <span className="rm-tag rm-tag-info">{activeCockpitDirectives.length} Aktif</span>
              </div>
              {activeCockpitDirectives.length > 0 ? (
                <div className="rm-flag-chips" style={{ marginTop: 0 }}>
                  {activeCockpitDirectives.map((item) => (
                    <span key={item} className="rm-flag-chip">
                      {item}
                    </span>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                  Standar modern tanpa modifikasi kokpit kontroversial (paddle-shift standar, radio tim terbuka).
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Roster Pembalap */}
      <div className="rm-card">
        <div className="rm-driver-controls">
          <div>
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)' }}>
              DATABASE PEMBALAP TERDAFTAR ({filteredDrivers.length} / {allDrivers.length} PEMBALAP)
            </h2>
            <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
              Pantau profil pembalap, spesialisasi cuaca/ban, dan kecocokan dengan regulasi kokpit aktif.
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="rm-mode-toggle" role="group" aria-label="Filter status grid pembalap">
              {[
                { id: 'all', label: 'Semua' },
                { id: 'active', label: 'Grid Aktif' },
                { id: 'reserve', label: 'Privateer Non-Grid' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGridFilter(tab.id)}
                  className={`rm-mode-btn ${gridFilter === tab.id ? 'active' : ''}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, tim, trait…"
              aria-label="Cari pembalap berdasarkan nama, tim, atau trait"
              className="rm-pt-input"
              style={{ flex: '1 1 180px', minWidth: 0, padding: '6px 10px' }}
            />

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rm-select"
              style={{ width: 'auto', padding: '6px 10px', fontSize: '12px' }}
              aria-label="Urutkan pembalap"
            >
              <option value="skill">Urutkan: Skill</option>
              <option value="consistency">Urutkan: Consistency</option>
              <option value="aggression">Urutkan: Aggression</option>
              <option value="wetSkill">Urutkan: Wet Skill</option>
              <option value="salary">Urutkan: Gaji Kontrak</option>
            </select>
          </div>
        </div>

        <div className="rm-driver-grid">
          {filteredDrivers.map((driver) => {
            const synergy = getDriverSynergy(driver, regulations);
            return (
              <div key={driver.id} className="rm-driver-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--clr-heading)', fontFamily: 'var(--font-heading)' }}>
                      {driver.name}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--clr-text-secondary)', marginTop: '2px' }}>
                      <TeamLogo teamId={driver.teamId} teamName={driver.teamName} color={driver.teamColor} size={18} />
                      <span>{driver.teamName}</span>
                      <span>• {driver.nationality}</span>
                    </div>
                  </div>
                  <span className={`rm-tag ${driver.teamActive ? 'rm-tag-success' : 'rm-tag-info'}`}>
                    {driver.teamActive ? 'Aktif' : 'Non-Grid'}
                  </span>
                </div>

                <div className="rm-driver-stats-row">
                  <div className="rm-driver-stat-box">
                    <span className="rm-driver-stat-k">SKL</span>
                    <span className="rm-driver-stat-v rm-text-yellow">{driver.skill}</span>
                  </div>
                  <div className="rm-driver-stat-box">
                    <span className="rm-driver-stat-k">CON</span>
                    <span className="rm-driver-stat-v">{driver.consistency ?? 80}</span>
                  </div>
                  <div className="rm-driver-stat-box">
                    <span className="rm-driver-stat-k">AGG</span>
                    <span className="rm-driver-stat-v">{driver.aggression ?? 78}</span>
                  </div>
                  <div className="rm-driver-stat-box">
                    <span className="rm-driver-stat-k">WET</span>
                    <span className="rm-driver-stat-v rm-text-blue">{driver.wetSkill ?? 80}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                    {driver.trait && <span className="rm-eff-badge info">{driver.trait}</span>}
                    {synergy && <span className={`rm-eff-badge ${synergy.tone}`}>{synergy.label}</span>}
                  </div>
                  <span style={{ fontSize: '11px', color: 'var(--clr-text-muted)', fontFamily: 'var(--font-heading)', fontWeight: 700 }}>
                    ${(driver.salary / 1_000_000).toFixed(1)}M / musim
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
