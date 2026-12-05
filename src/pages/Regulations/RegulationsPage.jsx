import React, { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import Icon from '../../components/common/Icon.jsx';
import { REGULATION_PRESETS } from './regulationPresets.js';
import PowertrainTab from './components/PowertrainTab.jsx';
import AeroChassisTab from './components/AeroChassisTab.jsx';
import FinanceBoPTab from './components/FinanceBoPTab.jsx';
import SportingTab from './components/SportingTab.jsx';

const TABS = [
  { id: 'powertrain', label: '1. Powertrain & Mesin', icon: 'zap' },
  { id: 'aero', label: '2. Aerodinamika & Sasis', icon: 'car' },
  { id: 'finance', label: '3. Anggaran, Cost Cap & BoP', icon: 'finance' },
  { id: 'sporting', label: '4. Format Balapan & Ban', icon: 'flag' },
];

export default function RegulationsPage() {
  const { regulations, season, updateRegulation, updateRegulations } = useRaceManagerStore(
    useShallow((state) => ({
      regulations: state.regulations,
      season: state.season,
      updateRegulation: state.updateRegulation,
      updateRegulations: state.updateRegulations,
    }))
  );
  const [activeTab, setActiveTab] = useState('powertrain');

  const isOpenFormula = regulations.engineFormula?.includes('Open') || regulations.engineFormula?.includes('Bebas');
  const isV10 = regulations.engineFormula?.includes('V10') || regulations.rpmLimit?.includes('18,000') || regulations.rpmLimit?.includes('Tanpa');
  const isGroundEffect = regulations.aeroConcept?.includes('Ground Effect');
  const isRefueling = regulations.refuelingPermitted;

  const fanExcitement = Math.min(99, 70 + (isV10 ? 15 : 0) + (isRefueling ? 6 : 0) + (isOpenFormula ? 8 : 0));
  const overtakePotential = isGroundEffect ? 'Sangat Tinggi (Dirty Air Minim)' : regulations.aeroActiveWings?.includes('Active') ? 'Tinggi (Active Aero)' : 'Moderat';
  const loopholeRisk = (regulations.flexiWingToleranceMm || 8) > 12 ? 'Tinggi (Banyak Celah Aero)' : (regulations.costCapModel?.includes('Luxury') ? 'Moderat' : 'Terkontrol');

  return (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="rm-page-header">
        <div>
          <h1 className="rm-page-title">
            <Icon name="book" size={22} className="rm-text-red" />
            <span>BUKU KETETAPAN REGULASI DUNIA (TECHNICAL &amp; SPORTING CODE)</span>
          </h1>
          <p className="rm-page-desc">
            Sebagai World Motorsport Commissioner, kamu memiliki wewenang penuh menetapkan arsitektur mesin, kebebasan aerodinamika, model pembatasan anggaran, dan format sportivitas liga. Aturan tidak kaku dan dapat disesuaikan secara fleksibel.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="rm-tag rm-tag-info">Ketetapan Musim {season}</span>
        </div>
      </div>

      {/* Preset Filosofi Cepat */}
      <div
        className="rm-card"
        style={{
          marginBottom: '20px',
          background: 'var(--clr-bg-card)',
          border: '1px solid var(--clr-border-subtle)',
          padding: '14px 18px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Icon name="sliders" size={16} className="rm-text-red" />
          <span style={{ fontSize: '13px', fontWeight: 700, fontFamily: 'var(--font-heading)', color: 'var(--clr-heading)' }}>
            PRESET FILOSOFI REGULASI CEPAT:
          </span>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {REGULATION_PRESETS.map((preset) => (
            <button
              key={preset.id}
              className="rm-btn rm-btn-outline"
              style={{ fontSize: '12px', padding: '6px 12px' }}
              onClick={() => updateRegulations(preset.patch)}
              title={preset.title}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Baris Ringkasan Dampak Regulasi */}
      <div className="rm-grid-4" style={{ marginBottom: '20px' }}>
        <div className="rm-stat-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--clr-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
            <Icon name="trophy" size={13} className="rm-text-yellow" />
            <span>Indeks Antusiasme Fans</span>
          </div>
          <div className="rm-text-yellow" style={{ fontSize: '20px', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>
            {fanExcitement}% Rating
          </div>
          <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
            {isV10 ? 'Fans tergila-gila dengan suara raungan mesin' : 'Tontonan stabil dan kompetitif'}
          </div>
        </div>

        <div className="rm-stat-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--clr-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
            <Icon name="car" size={13} className="rm-text-green" />
            <span>Peluang Aksi Menyalip</span>
          </div>
          <div className="rm-text-green" style={{ fontSize: '16px', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>
            {overtakePotential}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
            Dipengaruhi konsep ground effect &amp; regulasi sayap
          </div>
        </div>

        <div className="rm-stat-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--clr-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
            <Icon name="finance" size={13} className="rm-text-blue" />
            <span>Model Batasan Finansial</span>
          </div>
          <div style={{ fontSize: '15px', fontWeight: 800, fontFamily: 'var(--font-heading)', color: 'var(--clr-heading)' }}>
            {regulations.costCapModel || 'Soft Cost Cap'}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
            Plafon: ${regulations.budgetCapMillions}M / Musim
          </div>
        </div>

        <div className="rm-stat-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--clr-text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
            <Icon name="alert-triangle" size={13} className={loopholeRisk.includes('Tinggi') ? 'rm-text-red' : 'rm-text-blue'} />
            <span>Potensi Celah Regulasi</span>
          </div>
          <div className={loopholeRisk.includes('Tinggi') ? 'rm-text-red' : 'rm-text-blue'} style={{ fontSize: '16px', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>
            {loopholeRisk}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
            Toleransi kelenturan &amp; ketegasan scrutineering
          </div>
        </div>
      </div>

      {/* Tabs Kategori Regulasi */}
      <div className="rm-tabs-bar" role="tablist" aria-label="Kategori regulasi kejuaraan">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            id={`reg-tab-${tab.id}`}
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

      <div role="tabpanel" id={`reg-panel-${activeTab}`} aria-labelledby={`reg-tab-${activeTab}`}>
        {activeTab === 'powertrain' && <PowertrainTab regulations={regulations} updateRegulation={updateRegulation} />}
        {activeTab === 'aero' && <AeroChassisTab regulations={regulations} updateRegulation={updateRegulation} />}
        {activeTab === 'finance' && <FinanceBoPTab regulations={regulations} updateRegulation={updateRegulation} />}
        {activeTab === 'sporting' && <SportingTab regulations={regulations} updateRegulation={updateRegulation} />}
      </div>
    </div>
  );
}
