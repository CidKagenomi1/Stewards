import React from 'react';
import Icon from '../../../components/common/Icon.jsx';

export default function PowertrainTab({ regulations, updateRegulation }) {
  return (
    <div className="rm-grid-2">
      <div className="rm-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', borderBottom: '1px solid var(--clr-border-subtle)', paddingBottom: '10px' }}>
          <Icon name="car" size={18} className="rm-text-red" />
          <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)' }}>
            ARSITEKTUR &amp; FORMULA MESIN UTAMA
          </h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: 600 }}>
              Formula Mesin & Derajat Kebebasan Pabrikan
            </label>
            <select
              value={regulations.engineFormula}
              onChange={(e) => updateRegulation('engineFormula', e.target.value)}
              className="rm-select"
            >
              <option value="Open Formula (BoP Equivalent)">
                🚀 Formula Terbuka (Open BoP) — Pabrikan bebas memilih V6, V8, V10, atau Turbo dengan regulasi Balance of Performance
              </option>
              <option value="Hybrid-Turbo V6 (1.6L)">
                🔋 Hybrid-Turbo V6 (1.6L) — Standar efisiensi F1 modern, sistem MGU-K ganda
              </option>
              <option value="Naturally Aspirated V10 (3.0L)">
                🔊 Naturally Aspirated V10 (3.0L) — Suara klasik menggelegar, tanpa turbo, kepuasan fans +30%
              </option>
              <option value="Twin-Turbo V8 (4.0L)">
                ⚡ Twin-Turbo V8 (4.0L) — Torsi brutal, kecepatan garis lurus tertinggi
              </option>
              <option value="Turbocharged Inline-4 (2.0L)">
                🌱 Compact Turbo I4 (2.0L) — Mesin ringan, biaya perakitan murah untuk tim independen
              </option>
              <option value="Full Electric E-Drive">
                ⚡ All-Electric Dual-Motor — Nol emisi bahan bakar, akselerasi instan
              </option>
            </select>
            <span style={{ fontSize: '11px', color: 'var(--clr-text-muted)', marginTop: '4px', display: 'block' }}>
              Tidak mengunci tim ke satu jenis mesin kaku bila memilih opsi Formula Terbuka (Open BoP).
            </span>
          </div>

          <div>
            <label style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: 600 }}>
              Batas Putaran Mesin Maksimum (RPM Limit)
            </label>
            <select
              value={regulations.rpmLimit || '15,000 RPM (Standar Kompetisi)'}
              onChange={(e) => updateRegulation('rpmLimit', e.target.value)}
              className="rm-select"
            >
              <option value="12,000 RPM (Ekonomis & Tahan Banting)">12,000 RPM — Hemat bahan bakar, keausan mesin rendah, murah</option>
              <option value="15,000 RPM (Standar Kompetisi)">15,000 RPM — Standar kejuaraan dunia modern saat ini</option>
              <option value="18,000 RPM (Screaming High-Rev)">18,000 RPM — Raungan rpm tinggi agresif, keausan mesin meningkat</option>
              <option value="Tanpa Batas RPM (Unlimited Free RPM)">Tanpa Batas RPM (Unlimited) — Tim bebas memeras batas metalurgi mesin</option>
            </select>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', fontWeight: 600 }}>
                Batas Aliran Bahan Bakar (Fuel Flow Rate Limit):
              </span>
              <span className="rm-text-yellow" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontFeatureSettings: "'tnum' 1" }}>
                {regulations.fuelFlowLimitKgH ? `${regulations.fuelFlowLimitKgH} kg/jam` : 'Bebas / Unlimited'}
              </span>
            </div>
            <input
              type="range"
              min="85"
              max="145"
              step="5"
              value={regulations.fuelFlowLimitKgH || 105}
              onChange={(e) => updateRegulation('fuelFlowLimitKgH', Number(e.target.value))}
              className="rm-range"
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--clr-text-muted)' }}>
              <span>85 kg/h (Sangat Irit)</span>
              <span>105 kg/h (Standar FIA)</span>
              <span>145 kg/h (Tenaga Maksimal)</span>
            </div>
          </div>
        </div>
      </div>

      <div className="rm-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', borderBottom: '1px solid var(--clr-border-subtle)', paddingBottom: '10px' }}>
          <Icon name="zap" size={18} className="rm-text-green" />
          <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)' }}>
            BAHAN BAKAR &amp; SISTEM HIBRIDA (ERS)
          </h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: 600 }}>
              Standar Bahan Bakar Kejuaraan
            </label>
            <select
              value={regulations.fuelType || '100% Sustainable E-Fuel (Zero Net Fossil)'}
              onChange={(e) => updateRegulation('fuelType', e.target.value)}
              className="rm-select"
            >
              <option value="100% Sustainable E-Fuel (Zero Net Fossil)">100% Sustainable E-Fuel — Nol emisi fosil, menarik sponsor korporat global</option>
              <option value="Standard Racing Fuel (102 RON)">Bahan Bakar Balap Standar 102 RON — Bensin murni performa tinggi</option>
              <option value="Formula Bebas Tanpa Batas / Aditif Terbuka">Formula Kimiawi Bebas — Tim bebas meracik zat aditif oktan sendiri</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: 600 }}>
              Regulasi Sistem Pemulihan Energi (ERS / KERS)
            </label>
            <select
              value={regulations.ersHybridSystem || 'Standar 160 kW MGU-K'}
              onChange={(e) => updateRegulation('ersHybridSystem', e.target.value)}
              className="rm-select"
            >
              <option value="Dilarang (Pure ICE Murni)">Dilarang — Murni mesin pembakaran internal tanpa motor listrik</option>
              <option value="Standar 160 kW MGU-K">Standar 160 kW (214 HP) — Bantuan dorongan motor listrik terstandarisasi</option>
              <option value="Bebas KERS Unlimited (>350 kW)">Bebas / Unlimited KERS (&gt;350 kW) — Motor listrik tenaga tinggi bebas dikembangkan</option>
            </select>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderTop: '1px solid var(--clr-border-subtle)' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>Refueling Saat Pit Stop</div>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                Memperbolehkan pengisian bahan bakar saat pit stop menambah variasi strategi namun meningkatkan risiko keselamatan.
              </div>
            </div>
            <input
              type="checkbox"
              checked={regulations.refuelingPermitted || false}
              onChange={(e) => updateRegulation('refuelingPermitted', e.target.checked)}
              className="rm-checkbox"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
