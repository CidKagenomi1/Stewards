import React from 'react';
import Icon from '../../../components/common/Icon.jsx';
import OptionCardGroup from '../../../components/common/OptionCardGroup.jsx';
import ArrowCarouselSelect from './ArrowCarouselSelect.jsx';
import RpmTachometer from './RpmTachometer.jsx';
import { formatEngineFormulaLabel } from '../regulationPresets.js';

const ENGINE_OPTIONS = [
  {
    value: 'Open Formula (BoP Equivalent)',
    layout: 'Open',
    aspiration: 'Twin-Turbo',
    displacementL: 3.0,
    title: 'Open Formula (BoP)',
    desc: 'Pabrikan bebas memilih arsitektur I6/V6/V8 dengan penyetaraan BoP.',
    badges: [
      { text: '+Fans', tone: 'pos' },
      { text: '+TV Bonus', tone: 'pos' },
    ],
  },
  {
    value: 'Hybrid-Turbo V6 (1.6L)',
    layout: 'V6',
    aspiration: 'Single Turbo',
    displacementL: 1.6,
    title: 'Hybrid-Turbo V6 1.6L',
    desc: 'Standar efisiensi modern dengan sistem pemulihan energi MGU-K.',
    badges: [
      { text: 'Seimbang', tone: 'info' },
      { text: 'Reliabel', tone: 'pos' },
    ],
  },
  {
    value: 'Hybrid-Turbo V8 (2.0L)',
    layout: 'V8',
    aspiration: 'Single Turbo',
    displacementL: 2.0,
    title: 'Hybrid-Turbo V8 2.0L',
    desc: 'V8 ringkas turbo-hybrid yang lincah, efisiensi tinggi, dan karakter raungan tajam.',
    badges: [
      { text: '+Top Speed', tone: 'pos' },
      { text: 'Seimbang', tone: 'info' },
    ],
  },
  {
    value: 'Naturally Aspirated V10 (3.0L)',
    layout: 'V10',
    aspiration: 'Naturally Aspirated',
    displacementL: 3.0,
    title: 'V10 Screamer 3.0L',
    desc: 'Raungan klasik high-rev tanpa turbo. Favorit penggemar sejati.',
    badges: [
      { text: '+Pace', tone: 'pos' },
      { text: '+25% Fans', tone: 'pos' },
    ],
  },
  {
    value: 'Naturally Aspirated V12 Screamer (3.5L)',
    layout: 'V12',
    aspiration: 'Naturally Aspirated',
    displacementL: 3.5,
    title: 'V12 Screamer 3.5L',
    desc: '12 silinder paling buas & nyaring. Boros BBM & picu protes sponsor Eco.',
    controversial: true,
    badges: [
      { text: '++Pace', tone: 'pos' },
      { text: '+132 dB', tone: 'warn' },
      { text: '+DNF', tone: 'neg' },
    ],
  },
  {
    value: 'Twin-Turbo V8 (3.0L)',
    layout: 'V8',
    aspiration: 'Twin-Turbo',
    displacementL: 3.0,
    title: 'Twin-Turbo V8 3.0L',
    desc: 'Torsi brutal dan kecepatan puncak tertinggi di trek lurus panjang.',
    badges: [
      { text: '+Top Speed', tone: 'pos' },
      { text: '+Pace', tone: 'pos' },
    ],
  },
  {
    value: 'Turbocharged Inline-4 (2.0L)',
    layout: 'Inline-4',
    aspiration: 'Single Turbo',
    displacementL: 2.0,
    title: 'Compact Turbo I4 2.0L',
    desc: 'Mesin ringkas dan murah, sangat ramah bagi tim independen kecil.',
    badges: [
      { text: '+Privateer', tone: 'pos' },
      { text: '-Pace', tone: 'neg' },
    ],
  },
  {
    value: 'Full Electric E-Drive',
    layout: 'Electric',
    aspiration: 'Electric',
    displacementL: 0,
    title: 'All-Electric Dual-Motor',
    desc: 'Nol emisi & akselerasi instan, namun suara mesin nyaris senyap.',
    badges: [
      { text: '86 dB', tone: 'info' },
      { text: '-Pace', tone: 'neg' },
    ],
  },
];

const LAYOUT_OPTIONS = [
  { value: 'Open', title: 'Open (Bebas)', desc: 'Pabrikan bebas memilih konfigurasi silinder.', badges: [{ text: 'BoP', tone: 'info' }] },
  { value: 'Inline-4', title: 'Inline-4', desc: '4 silinder segaris, ringan & hemat biaya.', badges: [{ text: '+Privateer', tone: 'pos' }] },
  { value: 'V6', title: 'V6', desc: 'Arsitektur 6 silinder ringkas modern.', badges: [{ text: 'Efisien', tone: 'info' }] },
  { value: 'V8', title: 'V8', desc: '8 silinder torsi tinggi & bertenaga.', badges: [{ text: '+Top Speed', tone: 'pos' }] },
  { value: 'V10', title: 'V10', desc: '10 silinder klasik F1 era 2000-an.', badges: [{ text: '+Fans', tone: 'pos' }] },
  { value: 'V12', title: 'V12', desc: '12 silinder mekik nyaring & boros BBM.', controversial: true, badges: [{ text: '+132 dB', tone: 'warn' }] },
  { value: 'W16', title: 'W16 Monster', desc: '16 silinder hiper-eksotis, torsi & panas ekstrem.', controversial: true, badges: [{ text: '++Speed', tone: 'pos' }, { text: '++DNF', tone: 'neg' }] },
  { value: 'Rotary', title: 'Rotary Wankel', desc: 'Tanpa piston, RPM liar & raungan unik.', controversial: true, badges: [{ text: '+20% Fans', tone: 'pos' }, { text: '+DNF', tone: 'neg' }] },
  { value: 'Electric', title: 'Electric EV', desc: 'Dual-motor listrik penuh, nol silinder.', badges: [{ text: '86 dB', tone: 'info' }] },
];

const ASPIRATION_OPTIONS = [
  { value: 'Naturally Aspirated', title: 'Naturally Aspirated', desc: 'Tanpa turbo: respons spontan & raungan murni (+5 dB).', badges: [{ text: '+5 dB', tone: 'warn' }] },
  { value: 'Single Turbo', title: 'Single Turbo', desc: 'Satu turbocharger seimbang untuk efisiensi & torsi.', badges: [{ text: 'Seimbang', tone: 'info' }] },
  { value: 'Twin-Turbo', title: 'Twin-Turbo', desc: 'Dua turbo paralel untuk tenaga puncak & top speed tinggi.', badges: [{ text: '+Pace', tone: 'pos' }] },
  { value: 'Supercharged', title: 'Supercharged', desc: 'Kompresor mekanik instan dengan lengkingan khas (+4 dB).', badges: [{ text: '+4 dB', tone: 'warn' }] },
  { value: 'Quad-Turbo', title: 'Quad-Turbo', desc: '4 turbocharger brutal! Kecepatan ekstrem, rawan overheat.', controversial: true, badges: [{ text: '++Speed', tone: 'pos' }, { text: '++DNF', tone: 'neg' }] },
];

const QUICK_DISPLACEMENTS = [1.4, 1.6, 2.0, 2.4, 3.0, 3.5, 4.0, 5.0, 6.0];

const FUEL_OPTIONS = [
  {
    value: '100% Sustainable E-Fuel (Zero Net Fossil)',
    title: '100% Sustainable E-Fuel',
    desc: 'Nol emisi fosil, menarik sponsor korporat global (+12% TV Bonus).',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" fill="rgba(34, 197, 94, 0.18)" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
      </svg>
    ),
    badges: [{ text: '+12% TV Bonus', tone: 'pos' }],
  },
  {
    value: 'Standard Racing Fuel (102 RON)',
    title: 'Racing Fuel 102 RON',
    desc: 'Bensin balap murni performa tinggi tanpa tuntutan komposisi sintetis.',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 4h6l4 4v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" fill="rgba(245, 158, 11, 0.16)" />
        <path d="M9 4V2h4v2" />
        <path d="M14 4l3 3" />
        <path d="M9 11l4 4" />
        <path d="M13 11l-4 4" />
      </svg>
    ),
    badges: [{ text: 'Netral', tone: 'info' }],
  },
  {
    value: 'Formula Bebas Tanpa Batas / Aditif Terbuka',
    title: 'Kimiawi Bebas / Aditif',
    desc: 'Tim bebas meracik oktan dan aditif eksotis di laboratorium.',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#a855f7" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 3h6" />
        <path d="M10 3v5.5L4.5 18a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 8.5V3" fill="rgba(168, 85, 247, 0.16)" />
        <path d="M7 15h10" />
      </svg>
    ),
    badges: [{ text: 'Inovasi Tinggi', tone: 'warn' }],
  },
];

const RPM_OPTIONS = [
  {
    value: '12,000 RPM (Ekonomis & Tahan Banting)',
    title: '12.000 RPM (Endurance)',
    desc: 'Irit BBM dan risiko kerusakan mesin sangat kecil.',
    badges: [{ text: '--DNF', tone: 'pos' }, { text: '-Pace', tone: 'neg' }],
  },
  {
    value: '15,000 RPM (Standar Kompetisi)',
    title: '15.000 RPM (Standar FIA)',
    desc: 'Keseimbangan performa dan daya tahan komponen.',
    badges: [{ text: 'Standar', tone: 'info' }],
  },
  {
    value: '18,000 RPM (Screaming High-Rev)',
    title: '18.000 RPM (High-Rev)',
    desc: 'Raungan agresif dan tenaga puncak tinggi.',
    badges: [{ text: '+Pace', tone: 'pos' }, { text: '+DNF', tone: 'neg' }],
  },
  {
    value: '22,000 RPM (Ultra-Screamer)',
    title: '22.000 RPM (Ultra-Screamer)',
    desc: 'Batas ekstrem metalurgi: suara memekakkan & rawan DNF mekanis.',
    controversial: true,
    badges: [{ text: '++Pace', tone: 'pos' }, { text: '++DNF', tone: 'neg' }],
  },
  {
    value: 'Tanpa Batas RPM (Unlimited Free RPM)',
    title: 'Unlimited Free RPM',
    desc: 'Tim bebas memeras RPM mesin tanpa batas regulasi.',
    controversial: true,
    badges: [{ text: '++Pace', tone: 'pos' }, { text: '++DNF', tone: 'neg' }],
  },
];

const ERS_OPTIONS = [
  {
    value: 'Dilarang (Pure ICE Murni)',
    title: 'Pure ICE (Tanpa Hybrid)',
    desc: 'Murni pembakaran internal, bobot lebih ringan & suara mekanikal murni.',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f97316" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2c.5 4-3 6-3 10a5 5 0 0 0 10 0c0-3-2-5-2.5-7-.5 1.5-1.5 2.5-2.5 2.5C13.5 5.5 13 3.5 12 2Z" />
        <path d="M9.5 14.5a2.5 2.5 0 0 0 5 0c0-1.5-1-2.5-2.5-3.5-1.5 1-2.5 2-2.5 3.5Z" />
      </svg>
    ),
    badges: [{ text: '-Pace', tone: 'neg' }],
  },
  {
    value: 'Standar 160 kW MGU-K',
    title: 'Standar 160 kW MGU-K',
    desc: 'Dorongan listrik terstandarisasi untuk efisiensi keluar tikungan.',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="7" width="16" height="10" rx="2" />
        <path d="M22 11v2" />
        <path d="M6 11h4v2H6z" fill="#38bdf8" stroke="none" />
        <path d="M11 11h3v2h-3z" fill="#38bdf8" stroke="none" opacity="0.65" />
      </svg>
    ),
    badges: [{ text: 'Standar', tone: 'info' }],
  },
  {
    value: 'Bebas KERS Unlimited (>350 kW)',
    title: 'Unlimited KERS (>350 kW)',
    desc: 'Pengembangan baterai & motor listrik bebas tanpa batas tenaga.',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#facc15" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" fill="rgba(250, 204, 21, 0.2)" />
      </svg>
    ),
    badges: [{ text: '+Pace', tone: 'pos' }],
  },
];

const EXHAUST_OPTIONS = [
  {
    value: 'Standard Silenced',
    title: 'Standard Silenced',
    desc: 'Knalpot teredam standar sirkuit modern dan regulasi kebisingan.',
    badges: [{ text: 'Aman Sponsor', tone: 'pos' }],
  },
  {
    value: 'Open Exhaust (No Muffler)',
    title: 'Open Exhaust (Tanpa Muffler)',
    desc: 'Suara knalpot lepas penuh! Fans antusias (+15%), sponsor Eco protes (-5% TV).',
    controversial: true,
    badges: [
      { text: '+6 dB', tone: 'warn' },
      { text: '+15% Fans', tone: 'pos' },
      { text: '-5% TV', tone: 'neg' },
    ],
  },
];

const OVERTAKE_OPTIONS = [
  {
    value: 'Pure Racing (Tanpa Bantuan)',
    title: 'Pure Racing (No Aid)',
    desc: 'Tanpa DRS atau tombol boost — murni duel slipstream.',
    badges: [{ text: '-Overtake', tone: 'neg' }],
  },
  {
    value: 'DRS Konvensional',
    title: 'DRS Konvensional',
    desc: 'Sayap belakang terbuka di zona DRS saat jarak di bawah 1 detik.',
    badges: [{ text: 'Standar', tone: 'info' }],
  },
  {
    value: 'Push-to-Pass (Kuota Boost)',
    title: 'Push-to-Pass (Boost Kuota)',
    desc: 'Pembalap bebas pakai kuota tenaga ekstra untuk menyerang atau bertahan.',
    badges: [{ text: '+Overtake', tone: 'pos' }],
  },
  {
    value: 'Active Aero Override',
    title: 'Active Aero Override',
    desc: 'Bebas meratakan sayap untuk menembus 370+ km/h kapan saja saat menyerang.',
    controversial: true,
    badges: [
      { text: '++Overtake', tone: 'pos' },
      { text: '+Insiden', tone: 'neg' },
    ],
  },
];

export default function PowertrainTab({ regulations, updateRegulation, applyPatch, isAdvanced }) {
  const fuelFlow = regulations.fuelFlowLimitKgH ?? 105;
  const layout = regulations.engineLayout || 'Open';
  const aspiration = regulations.engineAspiration || 'Twin-Turbo';
  const dispL = typeof regulations.engineDisplacementL === 'number' ? regulations.engineDisplacementL : 3.0;
  const isElectric = layout === 'Electric';
  const isOpenLayout = layout === 'Open';

  const handleEnginePresetSelect = (formulaVal) => {
    const match = ENGINE_OPTIONS.find((o) => o.value === formulaVal);
    if (match && applyPatch) {
      applyPatch({
        engineFormula: match.value,
        engineLayout: match.layout,
        engineAspiration: match.aspiration,
        engineDisplacementL: match.displacementL,
      });
    } else {
      updateRegulation('engineFormula', formulaVal);
    }
  };

  const handleCustomEngineChange = (nextLayout, nextAspiration, nextDisp) => {
    const safeDisp = nextLayout === 'Electric' ? 0 : nextDisp > 0 ? nextDisp : 3.0;
    const safeAsp =
      nextLayout === 'Electric'
        ? 'Electric'
        : nextAspiration === 'Electric'
        ? 'Naturally Aspirated'
        : nextAspiration;
    const label = formatEngineFormulaLabel(nextLayout, safeAsp, safeDisp);
    if (applyPatch) {
      applyPatch({
        engineLayout: nextLayout,
        engineAspiration: safeAsp,
        engineDisplacementL: safeDisp,
        engineFormula: label,
      });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {!isAdvanced && (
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
            <Icon name="car" size={18} className="rm-text-red" />
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)' }}>
              ARSITEKTUR MESIN CEPAT (MODE STANDAR)
            </h2>
          </div>

          <ArrowCarouselSelect
            label="Pilih Formula Mesin Siap Pakai (Aktifkan Mode Advanced untuk Racik Volume & Silinder Sendiri)"
            value={regulations.engineFormula}
            options={ENGINE_OPTIONS}
            onChange={handleEnginePresetSelect}
          />
        </div>
      )}

      {isAdvanced && (
        <div className="rm-card rm-adv-banner">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              marginBottom: '14px',
              borderBottom: '1px solid var(--clr-border-subtle)',
              paddingBottom: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Icon name="car" size={18} className="rm-text-yellow" />
              <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--clr-heading)' }}>
                CUSTOM ENGINE ARCHITECT — RACIK MESIN SENDIRI
              </h2>
            </div>
            <span className="rm-tag rm-tag-warning">{regulations.engineFormula}</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <ArrowCarouselSelect
              label="1. Konfigurasi Silinder & Tipe Mesin"
              value={layout}
              options={LAYOUT_OPTIONS}
              onChange={(val) => handleCustomEngineChange(val, aspiration, dispL)}
            />

            {isOpenLayout && (
              <div className="rm-alert-box">
                <Icon name="sliders" size={14} />
                <span>
                  Mode Open Formula: pabrikan bebas menentukan volume silinder &amp; induksi sendiri di bawah pengawasan Balance of Performance (BoP).
                </span>
              </div>
            )}

            <div className={isElectric || isOpenLayout ? 'rm-section-disabled' : ''}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '6px',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                <span style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', fontWeight: 700 }}>
                  2. Volume Mesin (Displacement):
                </span>
                <span
                  className={!isElectric && !isOpenLayout && dispL >= 4.5 ? 'rm-text-red' : 'rm-text-yellow'}
                  style={{ fontWeight: 800, fontFamily: 'var(--font-heading)', fontSize: '16px' }}
                >
                  {isElectric
                    ? '0.0 L (All-Electric)'
                    : isOpenLayout
                    ? 'Bebas (Diatur BoP)'
                    : `${dispL.toFixed(1)} Liter (${Math.round(dispL * 1000)} cc)${dispL >= 4.5 ? ' — Ekstrem' : ''}`}
                </span>
              </div>

              <input
                type="range"
                min="1.0"
                max="6.0"
                step="0.1"
                disabled={isElectric || isOpenLayout}
                value={isElectric ? 1.0 : dispL}
                onChange={(e) => handleCustomEngineChange(layout, aspiration, Number(e.target.value))}
                className="rm-range"
              />

              <div className="rm-quick-disp-row">
                {QUICK_DISPLACEMENTS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    disabled={isElectric || isOpenLayout}
                    onClick={() => handleCustomEngineChange(layout, aspiration, val)}
                    className={`rm-disp-chip ${
                      !isElectric && !isOpenLayout && Math.abs(dispL - val) < 0.05 ? 'active' : ''
                    }`}
                  >
                    {val.toFixed(1)}L
                  </button>
                ))}
              </div>
            </div>

            {!isElectric && (
              <div className={isOpenLayout ? 'rm-section-disabled' : ''}>
                <ArrowCarouselSelect
                  label="3. Sistem Induksi & Aspirasi"
                  value={aspiration}
                  options={ASPIRATION_OPTIONS}
                  onChange={(val) => handleCustomEngineChange(layout, val, dispL)}
                  disabled={isOpenLayout}
                />
              </div>
            )}
          </div>
        </div>
      )}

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
          <Icon name="zap" size={18} className="rm-text-green" />
          <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)' }}>
            BAHAN BAKAR &amp; REFUELING
          </h2>
        </div>

        {isElectric && (
          <div className="rm-alert-box" style={{ marginTop: 0, marginBottom: '12px' }}>
            <Icon name="zap" size={14} />
            <span>Tidak berlaku pada powertrain All-Electric (nol bahan bakar fosil/sintetis).</span>
          </div>
        )}

        <div className={isElectric ? 'rm-section-disabled' : ''} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <OptionCardGroup
            label="Standar Bahan Bakar Kejuaraan"
            value={regulations.fuelType || '100% Sustainable E-Fuel (Zero Net Fossil)'}
            options={FUEL_OPTIONS}
            onChange={(val) => updateRegulation('fuelType', val)}
            columns={3}
          />

          <label className="rm-toggle-row">
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>
                Refueling Saat Pit Stop
              </div>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                Memperbolehkan isi ulang bahan bakar saat pit stop (+10% Antusiasme Fans, +8% Aus Ban).
              </div>
            </div>
            <input
              type="checkbox"
              disabled={isElectric}
              checked={Boolean(regulations.refuelingPermitted)}
              onChange={(e) => updateRegulation('refuelingPermitted', e.target.checked)}
              className="rm-checkbox"
            />
          </label>
        </div>
      </div>

      {isAdvanced && (
        <div className="rm-card rm-adv-banner">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              marginBottom: '14px',
              borderBottom: '1px solid var(--clr-border-subtle)',
              paddingBottom: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Icon name="sliders" size={18} className="rm-text-yellow" />
              <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                LIMIT RPM, FUEL FLOW, KNALPOT &amp; OVERTAKE
              </h2>
            </div>
            <span className="rm-tag rm-tag-warning">Advanced Blueprint</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div className={isElectric ? 'rm-section-disabled' : ''}>
              <RpmTachometer
                value={regulations.rpmLimit || '15,000 RPM (Standar Kompetisi)'}
                options={RPM_OPTIONS}
                onChange={(val) => updateRegulation('rpmLimit', val)}
                disabled={isElectric}
              />
            </div>

            <div className={`rm-grid-2 ${isElectric ? 'rm-section-disabled' : ''}`}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', fontWeight: 700 }}>
                    Batas Aliran Bahan Bakar (Fuel Flow)
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="rm-text-yellow" style={{ fontWeight: 800, fontFamily: 'var(--font-heading)' }}>
                      {fuelFlow === 0 ? 'UNLIMITED (Kontroversial)' : `${fuelFlow} kg/h`}
                    </span>
                    <button
                      type="button"
                      disabled={isElectric}
                      className={`rm-btn ${fuelFlow === 0 ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                      style={{ fontSize: '11px', padding: '3px 8px' }}
                      onClick={() => updateRegulation('fuelFlowLimitKgH', fuelFlow === 0 ? 105 : 0)}
                    >
                      {fuelFlow === 0 ? 'Buka Kunci' : 'Set Unlimited'}
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min="85"
                  max="160"
                  step="5"
                  disabled={isElectric || fuelFlow === 0}
                  value={fuelFlow === 0 ? 160 : fuelFlow}
                  onChange={(e) => updateRegulation('fuelFlowLimitKgH', Number(e.target.value))}
                  className="rm-range"
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                  <span>85 kg/h (Irit)</span>
                  <span>105 kg/h (FIA)</span>
                  <span>160 kg/h (Maks)</span>
                </div>
              </div>

              <OptionCardGroup
                label="Regulasi Knalpot & Akustik"
                value={regulations.exhaustRule || 'Standard Silenced'}
                options={EXHAUST_OPTIONS}
                onChange={(val) => updateRegulation('exhaustRule', val)}
                columns={2}
              />
            </div>

            <OptionCardGroup
              label="Sistem Pemulihan Energi (ERS / KERS)"
              value={regulations.ersHybridSystem || 'Standar 160 kW MGU-K'}
              options={ERS_OPTIONS}
              onChange={(val) => updateRegulation('ersHybridSystem', val)}
              columns={3}
            />

            <ArrowCarouselSelect
              label="Mekanisme Bantuan Salip (Overtake System)"
              value={regulations.overtakeSystem || 'DRS Konvensional'}
              options={OVERTAKE_OPTIONS}
              onChange={(val) => updateRegulation('overtakeSystem', val)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
