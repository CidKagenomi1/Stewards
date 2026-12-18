import React from 'react';
import Icon from '../../../components/common/Icon.jsx';
import OptionCardGroup from '../../../components/common/OptionCardGroup.jsx';
import ArrowCarouselSelect from './ArrowCarouselSelect.jsx';
import RideHeightRulerVisualizer from './RideHeightRulerVisualizer.jsx';

const AERO_CONCEPTS = [
  {
    value: 'Ground Effect Venturi (Minim Dirty Air)',
    title: 'Ground Effect Venturi',
    desc: 'Terowongan lantai menghisap mobil ke aspal, turbulensi belakang sangat minim.',
    badges: [
      { text: '++Overtake', tone: 'pos' },
      { text: '+Grip', tone: 'pos' },
    ],
  },
  {
    value: 'Flat Bottom Klasik + High Wings',
    title: 'Flat Bottom + High Wings',
    desc: 'Mengandalkan sayap besar atas. Downforce tinggi tapi dirty air tebal.',
    badges: [
      { text: 'Klasik', tone: 'info' },
      { text: '-Overtake', tone: 'neg' },
    ],
  },
  {
    value: 'Open Aero Freedom (Inovasi Terbuka)',
    title: 'Open Aero Freedom',
    desc: 'Diffuser bertingkat, bargeboard, dan vortex generator bebas dikembangkan.',
    badges: [
      { text: '+Cornering', tone: 'pos' },
      { text: '+Biaya R&D', tone: 'warn' },
    ],
  },
  {
    value: 'Blown Diffuser (Exhaust-Assisted Floor)',
    title: 'Blown Diffuser',
    desc: 'Gas buang dialirkan ke diffuser untuk grip belakang ekstra saat akselerasi, namun suhu & risiko DNF naik.',
    badges: [
      { text: '++Cornering', tone: 'pos' },
      { text: '+Pace', tone: 'pos' },
      { text: '+Panas', tone: 'warn' },
    ],
  },
  {
    value: 'Low-Drag Slipstream Spec',
    title: 'Low-Drag Slipstream Spec',
    desc: 'Sayap ramping & hambatan udara minim: top speed melesat dan duel slipstream super rapat.',
    badges: [
      { text: '++Top Speed', tone: 'pos' },
      { text: '++Overtake', tone: 'pos' },
      { text: '-Cornering', tone: 'neg' },
    ],
  },
];

const ACTIVE_WING_OPTIONS = [
  {
    value: 'Dilarang Sayap Bergerak (Statis)',
    title: 'Sayap Statis 100%',
    desc: 'Semua elemen sayap wajib kaku tanpa bagian bergerak.',
    badges: [{ text: 'Murni Mekanik', tone: 'info' }],
  },
  {
    value: 'Hanya DRS Belakang (Gap <1.0s)',
    title: 'DRS Belakang (<1.0s)',
    desc: 'Flap belakang hanya terbuka di zona DRS saat mengejar lawan.',
    badges: [{ text: '+Overtake', tone: 'pos' }],
  },
  {
    value: 'Active Aerodynamics Bebas (Depan & Belakang Dinamis)',
    title: 'Active Aero Depan & Belakang',
    desc: 'Sayap depan-belakang menyesuaikan sudut otomatis untuk kecepatan puncak brutal.',
    badges: [
      { text: '++Top Speed', tone: 'pos' },
      { text: '++Overtake', tone: 'pos' },
    ],
  },
];

const ATR_OPTIONS = [
  {
    value: 'Off (Bebas Terowongan Angin)',
    title: 'Off (Bebas Wind Tunnel)',
    desc: 'Tim kaya bebas menguji terowongan angin tanpa batas jam.',
    badges: [{ text: '+Factory', tone: 'warn' }],
  },
  {
    value: 'Balanced (ATR Standar)',
    title: 'Balanced (ATR Standar)',
    desc: 'Alokasi terowongan angin disesuaikan secara moderat.',
    badges: [{ text: 'Standar', tone: 'info' }],
  },
  {
    value: 'Aggressive Catch-Up (ATR)',
    title: 'Aggressive Catch-Up',
    desc: 'Tim papan bawah mendapat waktu wind tunnel jauh lebih besar.',
    badges: [{ text: '+Privateer', tone: 'pos' }],
  },
];

const WING_COMPLEXITY_OPTIONS = [
  {
    value: 'Single/Dual Element Klasik',
    title: 'Single/Dual Element Klasik',
    desc: 'Sayap sederhana minim winglet: dirty air tipis & top speed lebih kencang.',
    badges: [
      { text: '+Overtake', tone: 'pos' },
      { text: '+Top Speed', tone: 'pos' },
      { text: '-Cornering', tone: 'neg' },
    ],
  },
  {
    value: 'Multi-Element Modern',
    title: 'Multi-Element Modern',
    desc: 'Kombinasi 3–4 elemen sayap terstandarisasi untuk keseimbangan grip dan duel.',
    badges: [{ text: 'Seimbang', tone: 'info' }],
  },
  {
    value: 'Bebas Winglet & Endplate',
    title: 'Bebas Winglet & Endplate',
    desc: 'Kebebasan penuh membentuk cascade winglet dan endplate kompleks demi downforce puncak.',
    badges: [
      { text: '++Cornering', tone: 'pos' },
      { text: '-Overtake', tone: 'neg' },
    ],
  },
];

const BRAKE_OPTIONS = [
  {
    value: 'Rem Baja Klasik (Steel)',
    title: 'Rem Baja Klasik (Steel)',
    desc: 'Jarak pengereman lebih panjang: peluang late-braking & overtake meningkat, rawan lock-up.',
    badges: [
      { text: '++Overtake', tone: 'pos' },
      { text: '+Insiden', tone: 'neg' },
    ],
  },
  {
    value: 'Carbon-Carbon Modern',
    title: 'Carbon-Carbon Modern',
    desc: 'Standar pengereman F1 modern dengan daya henti konsisten pada suhu tinggi.',
    badges: [{ text: 'Standar', tone: 'info' }],
  },
  {
    value: 'Brake-by-Wire + Regen',
    title: 'Brake-by-Wire + Regen',
    desc: 'Integrasi pengereman elektronik dan regenerasi energi untuk stabilitas masuk tikungan.',
    badges: [
      { text: '+Cornering', tone: 'pos' },
      { text: '-Insiden', tone: 'pos' },
    ],
  },
];

export default function AeroChassisTab({ regulations, updateRegulation, isAdvanced }) {
  const weightKg = regulations.minCarWeightKg ?? 798;
  const isUltraLight = weightKg < 660;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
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
            FILOSOFI AERODINAMIKA &amp; BOBOT SASIS
          </h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <ArrowCarouselSelect
            label="Konsep Lantai & Downforce"
            value={regulations.aeroConcept}
            options={AERO_CONCEPTS}
            onChange={(val) => updateRegulation('aeroConcept', val)}
          />

          <OptionCardGroup
            label="Regulasi Sayap Aktif (Active Wings)"
            value={regulations.aeroActiveWings || 'Hanya DRS Belakang (Gap <1.0s)'}
            options={ACTIVE_WING_OPTIONS}
            onChange={(val) => updateRegulation('aeroActiveWings', val)}
            columns={3}
          />

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
              <span style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', fontWeight: 700 }}>
                Ambang Bobot Minimum Mobil (Termasuk Driver):
              </span>
              <span
                className={isUltraLight ? 'rm-text-red' : 'rm-text-yellow'}
                style={{ fontWeight: 800, fontFamily: 'var(--font-heading)', fontSize: '15px' }}
              >
                {weightKg} kg {isUltraLight ? '— Ultra-Lightweight (Kontroversial)' : ''}
              </span>
            </div>
            <input
              type="range"
              min="580"
              max="850"
              step="4"
              value={weightKg}
              onChange={(e) => updateRegulation('minCarWeightKg', Number(e.target.value))}
              className="rm-range"
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', fontSize: '11px', color: 'var(--clr-text-muted)' }}>
              <span>580 kg (Ultra-Ringan)</span>
              <span>690 kg (Era V10)</span>
              <span>798 kg (Standar Halo)</span>
              <span>850 kg (Struktur Berat)</span>
            </div>
          </div>
        </div>
      </div>

      {isAdvanced && (
        <div className="rm-grid-2">
          <div className="rm-card rm-adv-banner">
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
              <Icon name="sliders" size={18} className="rm-text-yellow" />
              <h2 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                RIDE HEIGHT, ATR &amp; ELEKTRONIK
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <RideHeightRulerVisualizer
                value={regulations.minRideHeightMm ?? 35}
                onChange={(val) => updateRegulation('minRideHeightMm', val)}
              />

              <OptionCardGroup
                label="Pembatasan Terowongan Angin (ATR Handicap)"
                value={regulations.aeroTestingHandicap || 'Balanced (ATR Standar)'}
                options={ATR_OPTIONS}
                onChange={(val) => updateRegulation('aeroTestingHandicap', val)}
                columns={3}
              />

              <label className="rm-toggle-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>
                    Suspensi Aktif (Active Suspension)
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                    Hidrolik komputer menjaga ground clearance stabil (+0.4G cornering, biaya tim naik).
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(regulations.activeSuspensionAllowed)}
                  onChange={(e) => updateRegulation('activeSuspensionAllowed', e.target.checked)}
                  className="rm-checkbox"
                />
              </label>

              <label className="rm-toggle-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>
                    Traction Control Elektronik
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                    Mencegah ban selip saat akselerasi keluar tikungan (-6% Insiden).
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(regulations.tractionControlAllowed)}
                  onChange={(e) => updateRegulation('tractionControlAllowed', e.target.checked)}
                  className="rm-checkbox"
                />
              </label>
            </div>
          </div>

          <div className="rm-card rm-adv-banner">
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
              <Icon name="car" size={18} className="rm-text-yellow" />
              <h2 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                PAKET SASIS, SAYAP &amp; REM
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <ArrowCarouselSelect
                label="Kompleksitas Elemen Sayap"
                value={regulations.wingComplexity || 'Multi-Element Modern'}
                options={WING_COMPLEXITY_OPTIONS}
                onChange={(val) => updateRegulation('wingComplexity', val)}
              />

              <ArrowCarouselSelect
                label="Regulasi Sistem Pengereman"
                value={regulations.brakeRegulation || 'Carbon-Carbon Modern'}
                options={BRAKE_OPTIONS}
                onChange={(val) => updateRegulation('brakeRegulation', val)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
