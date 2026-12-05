import React from 'react';
import Icon from '../../../components/common/Icon.jsx';

export default function AeroChassisTab({ regulations, updateRegulation }) {
  return (
    <div className="rm-grid-2">
      <div className="rm-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', borderBottom: '1px solid var(--clr-border-subtle)', paddingBottom: '10px' }}>
          <Icon name="car" size={18} className="rm-text-red" />
          <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)' }}>
            FILOSOFI AERODINAMIKA &amp; SAYAP
          </h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: 600 }}>
              Konsep Lantai & Venturi Tunnels
            </label>
            <select
              value={regulations.aeroConcept}
              onChange={(e) => updateRegulation('aeroConcept', e.target.value)}
              className="rm-select"
            >
              <option value="Ground Effect Venturi (Minim Dirty Air)">
                Ground Effect Venturi — Mengisap mobil ke aspal melalui lantai, turbulensi belakang sangat minim
              </option>
              <option value="Flat Bottom Klasik + High Wings">
                Flat Bottom Klasik — Mengandalkan sayap atas besar, downforce tinggi namun dirty air tebal
              </option>
              <option value="Open Aero Freedom (Inovasi Terbuka)">
                Inovasi Aerodinamika Terbuka — Tim bebas mendesain diffuser bertingkat, bargeboard, dan vortex generator
              </option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: 600 }}>
              Regulasi Aerodinamika Aktif (Active Aero)
            </label>
            <select
              value={regulations.aeroActiveWings || 'Hanya DRS Belakang (Gap <1.0s)'}
              onChange={(e) => updateRegulation('aeroActiveWings', e.target.value)}
              className="rm-select"
            >
              <option value="Dilarang Sayap Bergerak (Statis)">Dilarang — Sayap harus statis dan kaku 100% tanpa bagian bergerak</option>
              <option value="Hanya DRS Belakang (Gap <1.0s)">DRS Terbatas — Sayap belakang hanya boleh terbuka di zona resmi jika jarak &lt;1.0s</option>
              <option value="Active Aerodynamics Bebas (Depan & Belakang Dinamis)">
                Active Aero Bebas — Flap sayap depan dan belakang otomatis menyesuaikan sudut saat pengereman dan trek lurus
              </option>
            </select>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', fontWeight: 600 }}>
                Toleransi Kelenturan Sayap (Flexi-Wing Elasticity):
              </span>
              <span className="rm-text-yellow" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontFeatureSettings: "'tnum' 1" }}>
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
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--clr-text-muted)' }}>
              <span>2 mm (Uji Statis Ultra Ketat)</span>
              <span>8 mm (Standar)</span>
              <span>25 mm (Celah Aero Fleksibel Bebas)</span>
            </div>
          </div>
        </div>
      </div>

      <div className="rm-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', borderBottom: '1px solid var(--clr-border-subtle)', paddingBottom: '10px' }}>
          <Icon name="sliders" size={18} className="rm-text-yellow" />
          <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)' }}>
            SASIS, BOBOT &amp; ELEKTRONIK KONTROL
          </h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', fontWeight: 600 }}>
                Ambang Bobot Minimum Mobil (Termasuk Driver):
              </span>
              <span className="rm-text-yellow" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '15px', fontFeatureSettings: "'tnum' 1" }}>
                {regulations.minCarWeightKg} kg
              </span>
            </div>
            <input
              type="range"
              min="660"
              max="850"
              step="2"
              value={regulations.minCarWeightKg}
              onChange={(e) => updateRegulation('minCarWeightKg', Number(e.target.value))}
              className="rm-range"
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--clr-text-muted)' }}>
              <span>660 kg (Lincah & Ringan)</span>
              <span>798 kg (Standar Halo Titanium)</span>
              <span>850 kg (Struktur Tambahan)</span>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderTop: '1px solid var(--clr-border-subtle)' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>Suspensi Aktif (Computerized Active Suspension)</div>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                Sistem hidrolik terkomputerisasi yang menjaga ground clearance mobil tetap sempurna di semua tikungan.
              </div>
            </div>
            <input
              type="checkbox"
              checked={regulations.activeSuspensionAllowed || false}
              onChange={(e) => updateRegulation('activeSuspensionAllowed', e.target.checked)}
              className="rm-checkbox"
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderTop: '1px solid var(--clr-border-subtle)' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>Bantuan Traksi Elektronik (Traction Control)</div>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                Mencegah ban spin saat keluar tikungan. Mempermudah pembalap pemula namun mengurangi manuver drift terampil.
              </div>
            </div>
            <input
              type="checkbox"
              checked={regulations.tractionControlAllowed || false}
              onChange={(e) => updateRegulation('tractionControlAllowed', e.target.checked)}
              className="rm-checkbox"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
