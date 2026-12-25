import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import Icon from '../../components/common/Icon.jsx';
import TeamLogo from '../../components/common/TeamLogo.jsx';
import DriverPeekTrigger from '../../components/common/DriverPeekTrigger.jsx';
import DriverDetailModal from '../../components/common/DriverDetailModal.jsx';
import OptionCardGroup from '../../components/common/OptionCardGroup.jsx';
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
  if (
    regulations.trackLimitsPolicy === 'Let Them Race (Bebas Duel)' &&
    driver.aggression >= 88
  ) {
    return { label: 'Petarung Duel Bebas', tone: 'warn' };
  }
  return null;
}

export default function CarDriverSpecsPage({ embedded = false } = {}) {
  const navigate = useNavigate();
  const { characteristics, updateCharacteristic, regulations, teams, managedTeamId } = useRaceManagerStore(
    useShallow((state) => ({
      characteristics: state.characteristics,
      updateCharacteristic: state.updateCharacteristic,
      regulations: state.regulations,
      teams: state.teams,
      managedTeamId: state.managedTeamId,
    }))
  );

  const isTeamManager = Boolean(managedTeamId);

  const [gridFilter, setGridFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('skill');
  const [selectedDriver, setSelectedDriver] = useState(null);

  const FIXED_SAFETY_STANDARD = 'FIA Grade 1 Halo & Titanium Cell';
  const FIXED_SUPERLICENSE_THRESHOLD = 40;
  const FIXED_MIN_DRIVER_AGE = 18;

  const telemetry = useMemo(
    () =>
      evaluateRegulationTelemetry(
        regulations,
        isTeamManager
          ? {
              ...characteristics,
              carDisparity: 'Medium',
              driverAggressionPenalty: 'Lenient (Hard Racing)',
              safetyStandard: FIXED_SAFETY_STANDARD,
              driverSuperlicenseThreshold: FIXED_SUPERLICENSE_THRESHOLD,
              minDriverAge: FIXED_MIN_DRIVER_AGE,
            }
          : {
              ...characteristics,
              safetyStandard: FIXED_SAFETY_STANDARD,
              driverSuperlicenseThreshold: FIXED_SUPERLICENSE_THRESHOLD,
              minDriverAge: FIXED_MIN_DRIVER_AGE,
            }
      ),
    [regulations, characteristics, isTeamManager]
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
      {!embedded && (
        <div className="rm-page-header">
          <div>
            <div className="rm-page-eyebrow">Race Manager · Spek &amp; Standar</div>
            <h1 className="rm-page-title">
              <Icon name="car" size={22} className="rm-text-red" />
              <span>KARAKTERISTIK KELAS MOBIL &amp; STANDAR PEMBALAP</span>
            </h1>
            <p className="rm-page-desc">
              Selaraskan keseimbangan bobot antara performa sasis dan skill pembalap, kebijakan duel stewards, serta syarat lisensi resmi liga (keselamatan kokpit tetap FIA Grade 1).
            </p>
          </div>
          <div className="rm-reg-header-actions">
            <span className="rm-tag rm-tag-info">Tersinkron dengan Regulasi</span>
            <button
              type="button"
              className="rm-btn rm-btn-outline rm-u-btn-sm"
              onClick={() => navigate('/regulations')}
            >
              <Icon name="sliders" size={14} />
              <span>Buka Studio Regulasi</span>
            </button>
          </div>
        </div>
      )}

      {/* Synchronized Telemetry & Balance Strip */}
      <div className="rm-specs-overview-grid">
        <div className="rm-stat-card rm-work-panel">
          <div className="rm-tele-label">Spesifikasi Mobil Aktif</div>
          <div className="rm-tele-value rm-text-yellow rm-specs-tele-sm">
            {telemetry.displacementLabel}
          </div>
          <div className="rm-tele-sub">
            Bobot Min {regulations.minCarWeightKg} kg • {regulations.aeroConcept?.split('(')[0].trim()}
          </div>
        </div>

        <div className="rm-stat-card rm-work-panel">
          <div className="rm-tele-label">Estimasi Performa Trek</div>
          <div className="rm-tele-value rm-text-blue rm-u-tnum">
            {telemetry.topSpeedKmh} km/h
          </div>
          <div className="rm-tele-sub rm-u-tnum">
            Lap Monza {telemetry.estimatedMonzaLapFormatted} • {telemetry.corneringG} G
          </div>
        </div>

        <div className="rm-stat-card rm-work-panel">
          <div className="rm-tele-label">Keselamatan &amp; Insiden</div>
          <div
            className={`rm-tele-value rm-u-tnum ${telemetry.incidentRiskPct >= 44 ? 'rm-text-red' : 'rm-u-heading'}`}
          >
            {telemetry.incidentRiskPct}% Risiko
          </div>
          <div className="rm-tele-sub">
            {FIXED_SAFETY_STANDARD}
          </div>
        </div>

        <div className="rm-stat-card rm-work-panel">
          <div className="rm-tele-label">Bobot Skill vs Mobil</div>
          <div className="rm-tele-value rm-specs-tele-sm rm-u-tnum">
            <span className="rm-text-yellow">{telemetry.driverWeightPct}% Driver</span>
            <span className="rm-specs-slash">/</span>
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
        <div className="rm-alert-box danger rm-specs-alert">
          <Icon name="alert-triangle" size={16} />
          <span>{telemetry.safetyAlert}</span>
        </div>
      )}

      {/* Main Configuration Grid */}
      <div className={isTeamManager ? 'rm-specs-main-grid' : 'rm-grid-2 rm-specs-main-grid'}>
        {!isTeamManager && (
          <div className="rm-card rm-work-panel">
            <div className="rm-specs-card-head">
              <Icon name="specs" size={18} className="rm-text-red" />
              <h2 className="rm-specs-card-title">
                DISPARITAS &amp; KEBIJAKAN DUEL
              </h2>
            </div>

            <div className="rm-specs-group-stack">
              <OptionCardGroup
                label="Tingkat Disparitas Performa Mobil"
                value={characteristics.carDisparity}
                options={DISPARITY_OPTIONS}
                onChange={(val) => updateCharacteristic('carDisparity', val)}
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
        )}

        <div className="rm-card rm-work-panel">
          <div className="rm-specs-card-head">
            <Icon name="teams" size={18} className="rm-text-blue" />
            <h2 className="rm-specs-card-title">
              LISENSI PEMBALAP &amp; SINKRONISASI KOKPIT
            </h2>
          </div>

          <div className="rm-specs-group-stack">
            <div className="rm-specs-info-grid">
              <div className="rm-specs-info-item">
                <div className="rm-tele-label">Ambang Batas Poin Superlicense</div>
                <div className="rm-specs-info-val rm-text-yellow rm-u-tnum">
                  {FIXED_SUPERLICENSE_THRESHOLD} Poin
                </div>
                <div className="rm-specs-info-note">
                  Standar kompetisi FIA: keseimbangan talenta muda dan veteran.
                </div>
              </div>

              <div className="rm-specs-info-item">
                <div className="rm-tele-label">Usia Minimum Pembalap</div>
                <div className="rm-specs-info-val rm-text-blue rm-u-tnum">
                  {FIXED_MIN_DRIVER_AGE} Tahun
                </div>
                <div className="rm-specs-info-note">
                  Standar usia minimum FIA untuk kursi balap resmi liga.
                </div>
              </div>
            </div>

            <div className="rm-specs-directive-box">
              <div className="rm-specs-directive-head">
                <span className="rm-tele-label rm-specs-directive-label">
                  Direktif Kokpit dari Studio Regulasi
                </span>
                <span className="rm-tag rm-tag-info rm-u-tnum">{activeCockpitDirectives.length} Aktif</span>
              </div>
              {activeCockpitDirectives.length > 0 ? (
                <div className="rm-flag-chips rm-specs-chips">
                  {activeCockpitDirectives.map((item) => (
                    <span key={item} className="rm-flag-chip">
                      {item}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="rm-u-text-meta">
                  Standar modern tanpa modifikasi kokpit kontroversial (paddle-shift standar, radio tim terbuka).
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Roster Pembalap */}
      <div className="rm-card rm-work-panel">
        <div className="rm-driver-controls">
          <div>
            <h2 className="rm-specs-card-title">
              DATABASE PEMBALAP TERDAFTAR ({filteredDrivers.length} / {allDrivers.length} PEMBALAP)
            </h2>
            <div className="rm-u-text-meta">
              Pantau profil pembalap, spesialisasi cuaca/ban, dan kecocokan dengan regulasi kokpit aktif.
            </div>
          </div>

          <div className="rm-specs-toolbar">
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
              className="rm-pt-input rm-specs-search"
            />

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rm-select rm-specs-sort"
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
              <DriverPeekTrigger
                key={driver.id}
                driver={driver}
                onOpenDetail={setSelectedDriver}
                className="rm-driver-card"
              >
                <div className="rm-specs-driver-head">
                  <div>
                    <div className="rm-specs-driver-name">
                      {driver.name}
                    </div>
                    <div className="rm-specs-driver-meta">
                      <TeamLogo teamId={driver.teamId} teamName={driver.teamName} color={driver.teamColor} size={18} />
                      <span>{driver.teamName}</span>
                      <span>• {driver.nationality}</span>
                    </div>
                  </div>
                  <span className={`rm-tag ${driver.teamActive ? 'rm-tag-success' : 'rm-tag-info'}`}>
                    {driver.teamActive ? 'Aktif' : 'Non-Grid'}
                  </span>
                </div>

                <div className="rm-driver-stats-row rm-u-tnum">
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

                <div className="rm-specs-driver-foot">
                  <div className="rm-specs-badges">
                    {driver.trait && <span className="rm-eff-badge info">{driver.trait}</span>}
                    {synergy && <span className={`rm-eff-badge ${synergy.tone}`}>{synergy.label}</span>}
                  </div>
                  <span className="rm-specs-salary rm-u-tnum">
                    ${(driver.salary / 1_000_000).toFixed(1)}M / musim
                  </span>
                </div>
              </DriverPeekTrigger>
            );
          })}
        </div>
      </div>

      <DriverDetailModal
        isOpen={Boolean(selectedDriver)}
        driver={selectedDriver}
        onClose={() => setSelectedDriver(null)}
      />
    </div>
  );
}
