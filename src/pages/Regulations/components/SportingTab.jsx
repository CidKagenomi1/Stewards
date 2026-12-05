import React from 'react';
import Icon from '../../../components/common/Icon.jsx';

export default function SportingTab({ regulations, updateRegulation }) {
  return (
    <div className="rm-grid-2">
      <div className="rm-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', borderBottom: '1px solid var(--clr-border-subtle)', paddingBottom: '10px' }}>
          <Icon name="flag" size={18} className="rm-text-red" />
          <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)' }}>
            REGULASI BAN &amp; KEPATUHAN PIT STOP
          </h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: 600 }}>
              Model Pemasok Ban Resmi
            </label>
            <select
              value={regulations.tireSupplierRule}
              onChange={(e) => updateRegulation('tireSupplierRule', e.target.value)}
              className="rm-select"
            >
              <option value="Single Supplier (Pirelli-style)">
                Pemasok Tunggal Resmi — Ban terstandarisasi, wajib menggunakan minimal 2 jenis kompon saat balapan kering
              </option>
              <option value="Single Supplier Bebas Kompon">
                Pemasok Tunggal Bebas Kompon — Tim bebas menyelesaikan balapan dengan 1 set ban tanpa paksaan pit stop
              </option>
              <option value="Open Tire War (Multi-Brand Michelin vs Pirelli)">
                Perang Ban Terbuka (Tire War) — Pabrikan ban Michelin, Pirelli, Goodyear bebas bersaing performa
              </option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: 600 }}>
              Ketegasan Razia Teknis Pengawas (Scrutineering Strictness)
            </label>
            <select
              value={regulations.scrutineeringStrictness}
              onChange={(e) => updateRegulation('scrutineeringStrictness', e.target.value)}
              className="rm-select"
            >
              <option value="Lenient">Longgar (Lenient) — Celah abu-abu ditoleransi, inovasi batas ekstrem diperbolehkan</option>
              <option value="Balanced">Seimbang (Balanced) — Razia acak kualifikasi, denda dijatuhkan saat ada protes resmi tim lawan</option>
              <option value="Strict">Ketat (Strict) — Uji defleksi laser dan verifikasi aliran bahan bakar digital berkala</option>
              <option value="Zero-Tolerance">Nol Toleransi (Zero-Tolerance) — Diskualifikasi otomatis atas pelanggaran sekecil apa pun</option>
            </select>
          </div>
        </div>
      </div>

      <div className="rm-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', borderBottom: '1px solid var(--clr-border-subtle)', paddingBottom: '10px' }}>
          <Icon name="trophy" size={18} className="rm-text-purple" />
          <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)' }}>
            SISTEM POIN &amp; FORMAT AKHIR PEKAN
          </h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: 600 }}>
              Distribusi Poin Kejuaraan Dunia
            </label>
            <select
              value={regulations.pointsSystem}
              onChange={(e) => updateRegulation('pointsSystem', e.target.value)}
              className="rm-select"
            >
              <option value="Top 10 (25-18-15-12-10-8-6-4-2-1)">Standar FIA Modern (Top 10: 25-18-15-12-10-8-6-4-2-1)</option>
              <option value="Klasik Top 6 (10-6-4-3-2-1)">Sistem Klasik Era Emas Top 6 (10-6-4-3-2-1)</option>
              <option value="Americas All-Points">All-Points Grid (Setiap mobil yang finis berhak mengumpulkan poin kejuaraan)</option>
            </select>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderTop: '1px solid var(--clr-border-subtle)' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>Sprint Race dengan Reverse Grid</div>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                Membalikkan posisi start top-10 pada balapan sprint hari Sabtu untuk tontonan manuver agresif.
              </div>
            </div>
            <input
              type="checkbox"
              checked={regulations.reverseGridSprints || false}
              onChange={(e) => updateRegulation('reverseGridSprints', e.target.checked)}
              className="rm-checkbox"
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderTop: '1px solid var(--clr-border-subtle)' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>Bonus 1 Poin Fastest Lap</div>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                Memberikan tambahan +1 poin kejuaraan bagi pembalap yang mencetak rekor putaran tercepat di balapan.
              </div>
            </div>
            <input
              type="checkbox"
              checked={regulations.bonusFastestLapPoint !== false}
              onChange={(e) => updateRegulation('bonusFastestLapPoint', e.target.checked)}
              className="rm-checkbox"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
