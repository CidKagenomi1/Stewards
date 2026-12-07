import React from 'react';
import Icon from '../../../components/common/Icon.jsx';
import OptionCardGroup from './OptionCardGroup.jsx';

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
    value: 'Fan Car / Active Suction Floor',
    title: 'Fan Car (Active Suction)',
    desc: 'Kipas hisap ala Brabham BT46B! Kecepatan tikungan ekstrem, tapi ban cepat hancur & rival protes.',
    controversial: true,
    badges: [
      { text: '+++Cornering', tone: 'pos' },
      { text: '+22% Aus Ban', tone: 'neg' },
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
    desc: 'Tim papan bawah mendapat waktu terowongan angin 2x lebih banyak untuk mengejar.',
    badges: [{ text: '+BoP Balance', tone: 'pos' }],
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
          <OptionCardGroup
            label="Konsep Lantai & Downforce"
            value={regulations.aeroConcept}
            options={AERO_CONCEPTS}
            onChange={(val) => updateRegulation('aeroConcept', val)}
            columns={2}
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
                TOLERANSI AERO, ATR &amp; ELEKTRONIK
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', fontWeight: 700 }}>
                    Toleransi Kelenturan Sayap (Flexi-Wing):
                  </span>
                  <span className="rm-text-yellow" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)' }}>
                    Maks {regulations.flexiWingToleranceMm || 8} mm
                  </span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="25"
                  step="1"
                  value={regulations.flexiWingToleranceMm || 8}
                  onChange={(e) => updateRegulation('flexiWingToleranceMm', Number(e.target.value))}
                  className="rm-range"
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                  <span>2 mm (Ultra Ketat)</span>
                  <span>8 mm (Standar)</span>
                  <span>25 mm (Celah Fleksibel)</span>
                </div>
              </div>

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
                <Icon name="alert-triangle" size={18} className="rm-text-yellow" />
                <h2 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                  RAW COCKPIT &amp; KONTROL PEMBALAP
                </h2>
              </div>
              <span className="rm-tag rm-tag-warning">Kontroversial</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label className="rm-toggle-row" style={{ borderTop: 'none', paddingTop: 0 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--clr-heading)' }}>
                    Manual Gearbox Wajib (H-Pattern &amp; Kopling)
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                    Larang paddle-shift semiotomatis! Bobot skill pembalap naik +12%, rawan miss-shift &amp; spin (+6% Insiden, +10% Fans).
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(regulations.manualGearboxRequired)}
                  onChange={(e) => updateRegulation('manualGearboxRequired', e.target.checked)}
                  className="rm-checkbox"
                />
              </label>

              <label className="rm-toggle-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--clr-heading)' }}>
                    Cockpit Manual Override (Boost &amp; Sayap Bebas)
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                    Pembalap memegang tombol boost &amp; sudut sayap secara manual dari kokpit! Pace lebih cepat, risiko DNF &amp; crash naik.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(regulations.cockpitManualOverride)}
                  onChange={(e) => updateRegulation('cockpitManualOverride', e.target.checked)}
                  className="rm-checkbox"
                />
              </label>

              <label className="rm-toggle-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--clr-heading)' }}>
                    Larangan Instruksi Radio (Total Radio Coaching Ban)
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                    Insinyur dilarang mendikte strategi &amp; manajemen ban. Pembalap putuskan sendiri (+8% Driver Weight, picu drama pit stop!).
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(regulations.radioCoachingBan)}
                  onChange={(e) => updateRegulation('radioCoachingBan', e.target.checked)}
                  className="rm-checkbox"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
