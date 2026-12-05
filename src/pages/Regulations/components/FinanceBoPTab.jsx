import React from 'react';
import Icon from '../../../components/common/Icon.jsx';

export default function FinanceBoPTab({ regulations, updateRegulation }) {
  return (
    <div className="rm-grid-2">
      <div className="rm-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', borderBottom: '1px solid var(--clr-border-subtle)', paddingBottom: '10px' }}>
          <Icon name="finance" size={18} className="rm-text-red" />
          <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)' }}>
            MODEL BATASAN ANGGARAN (COST CAP)
          </h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: 600 }}>
              Filosofi Pembatasan Finansial Liga
            </label>
            <select
              value={regulations.costCapModel || 'Soft Cost Cap + Luxury Tax (Fleksibel)'}
              onChange={(e) => updateRegulation('costCapModel', e.target.value)}
              className="rm-select"
            >
              <option value="Hard Cost Cap (Ketat)">
                Hard Cost Cap — Batas keras mutlak. Kelebihan belanja di atas limit berujung diskualifikasi poin
              </option>
              <option value="Soft Cost Cap + Luxury Tax (Fleksibel)">
                Soft Cost Cap + Luxury Tax — Tim kaya boleh melebihi batas, namun wajib membayar pajak denda 150% yang disetor ke kas liga
              </option>
              <option value="Open Spending (Bebas Belanja Konglomerat)">
                Open Spending — Bebas tanpa batasan anggaran sama sekali. Siapa yang paling kaya memenangkan riset
              </option>
            </select>
            <span style={{ fontSize: '11px', color: 'var(--clr-text-muted)', marginTop: '4px', display: 'block' }}>
              Model Soft Cost Cap memberi kebebasan tim berbelanja sambil memperkaya kas liga.
            </span>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', fontWeight: 600 }}>
                Nominal Batas Anggaran Operasional Tim:
              </span>
              <span className="rm-text-yellow" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '16px', fontFeatureSettings: "'tnum' 1" }}>
                ${regulations.budgetCapMillions} Juta / Musim
              </span>
            </div>
            <input
              type="range"
              min="80"
              max="280"
              step="5"
              value={regulations.budgetCapMillions}
              onChange={(e) => updateRegulation('budgetCapMillions', Number(e.target.value))}
              className="rm-range"
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--clr-text-muted)' }}>
              <span>$80M (Papan Bawah Seimbang)</span>
              <span>$135M (Standar FIA)</span>
              <span>$280M (Bebas Belanja Besar)</span>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderTop: '1px solid var(--clr-border-subtle)' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>Pengecualian Gaji Pembalap dari Cost Cap</div>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                Bila dicentang, gaji pembalap bintang tidak memakan jatah riset dan pengembangan sasis mobil.
              </div>
            </div>
            <input
              type="checkbox"
              checked={regulations.excludeDriverSalaries !== false}
              onChange={(e) => updateRegulation('excludeDriverSalaries', e.target.checked)}
              className="rm-checkbox"
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderTop: '1px solid var(--clr-border-subtle)' }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>Pengecualian R&amp;D Powertrain Mesin</div>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                Pabrikan mesin boleh mengembangkan teknologi mesin ramah lingkungan tanpa tercekik aturan cost cap.
              </div>
            </div>
            <input
              type="checkbox"
              checked={regulations.excludeEngineRnD || false}
              onChange={(e) => updateRegulation('excludeEngineRnD', e.target.checked)}
              className="rm-checkbox"
            />
          </div>
        </div>
      </div>

      <div className="rm-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px', borderBottom: '1px solid var(--clr-border-subtle)', paddingBottom: '10px' }}>
          <Icon name="shield" size={18} className="rm-text-green" />
          <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)' }}>
            PENYEIMBANG PERFORMA (BOP &amp; SUCCESS BALLAST)
          </h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: 600 }}>
              Kebijakan Penyetaraan Performa (Balance of Performance)
            </label>
            <select
              value={regulations.balanceOfPerformance || 'Success Ballast (+15kg per Menang)'}
              onChange={(e) => updateRegulation('balanceOfPerformance', e.target.value)}
              className="rm-select"
            >
              <option value="Tanpa BoP (Kebebasan Murni)">
                Tanpa BoP — Murni keunggulan rekayasa. Tim terbaik berhak mendominasi tanpa hukuman penalti
              </option>
              <option value="Success Ballast (+15kg per Menang)">
                Success Ballast — Tim pemenang balapan mendapat bobot pemberat +15 kg untuk menjaga persaingan tetap sengit
              </option>
              <option value="Equalization Power/Weight AI">
                AI Equalization — Penyesuaian boost turbo dan bobot secara dinamis setiap 3 seri balapan
              </option>
            </select>
            <span style={{ fontSize: '11px', color: 'var(--clr-text-muted)', marginTop: '4px', display: 'block' }}>
              Success Ballast mencegah 1 tim memenangkan semua balapan berturut-turut tanpa perlawanan.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
