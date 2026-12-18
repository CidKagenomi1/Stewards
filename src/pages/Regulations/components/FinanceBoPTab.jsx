import React from 'react';
import Icon from '../../../components/common/Icon.jsx';
import OptionCardGroup from '../../../components/common/OptionCardGroup.jsx';

const COST_CAP_OPTIONS = [
  {
    value: 'Hard Cost Cap (Ketat)',
    title: 'Hard Cost Cap (Ketat)',
    desc: 'Batas mutlak. Pelanggaran anggaran berujung pengurangan poin & sanksi keras.',
    badges: [
      { text: '+Privateer', tone: 'pos' },
      { text: '-Factory', tone: 'neg' },
    ],
  },
  {
    value: 'Soft Cost Cap + Luxury Tax (Fleksibel)',
    title: 'Soft Cap + Luxury Tax',
    desc: 'Tim kaya boleh melampaui plafon dengan membayar pajak denda 15% ke kas liga.',
    badges: [
      { text: '+Kas Liga', tone: 'pos' },
      { text: 'Fleksibel', tone: 'info' },
    ],
  },
  {
    value: 'Open Spending (Bebas Belanja Konglomerat)',
    title: 'Open Spending (Tanpa Batas)',
    desc: 'Tidak ada pembatasan anggaran. Tim kaya bebas membakar uang untuk R&D.',
    controversial: true,
    badges: [
      { text: '++Factory', tone: 'pos' },
      { text: '--Privateer', tone: 'neg' },
    ],
  },
];

const BOP_OPTIONS = [
  {
    value: 'Tanpa BoP (Kebebasan Murni)',
    title: 'Tanpa BoP (Murni)',
    desc: 'Tim tercepat berhak mendominasi tanpa penalti pemberat apa pun.',
    badges: [{ text: '+Factory', tone: 'pos' }],
  },
  {
    value: 'Success Ballast (+15kg per Menang)',
    title: 'Success Ballast (+15kg)',
    desc: 'Pemenang lomba mendapat pemberat agar persaingan papan atas tetap rapat.',
    badges: [{ text: '25% Kompresi', tone: 'info' }],
  },
  {
    value: 'Equalization Power/Weight AI',
    title: 'AI Equalization',
    desc: 'Penyesuaian tenaga & bobot dinamis setiap 3 seri untuk memangkas jarak grid.',
    badges: [
      { text: '45% Kompresi', tone: 'pos' },
      { text: '-Factory', tone: 'neg' },
    ],
  },
];

const LOAN_POLICY_OPTIONS = [
  {
    value: 'Dilarang (Anti-Utang FIA)',
    title: 'Dilarang (Anti-Utang)',
    desc: 'Tim tidak boleh meminjam dari Kas Race Manager. Wajib mengandalkan sponsor & hadiah GP.',
    badges: [
      { text: 'Ketat', tone: 'neg' },
      { text: '+Kas Liga', tone: 'pos' },
    ],
  },
  {
    value: 'Terbatas (Maks $25M • Dihitung Cost Cap)',
    title: 'Terbatas (Maks $25M)',
    desc: 'Utang aktif dibatasi maks $25M per tim dan pencairannya dihitung ke beban Cost Cap.',
    badges: [
      { text: 'Standar FIA', tone: 'info' },
      { text: 'Masuk Cap', tone: 'pos' },
    ],
  },
  {
    value: 'Bebas (Tanpa Plafon • Bebas Cost Cap)',
    title: 'Bebas (Tanpa Plafon)',
    desc: 'Pinjaman bank dari Kas Race Manager tanpa batas plafon dan dikecualikan dari Cost Cap.',
    controversial: true,
    badges: [
      { text: '++Privateer', tone: 'pos' },
      { text: 'Bebas Cap', tone: 'info' },
    ],
  },
];

const RD_ALLOCATION_OPTIONS = [
  {
    value: 'Engine Equalization',
    title: 'Engine Equalization',
    desc: 'Penyetaraan performa unit tenaga bagi pabrikan yang tertinggal — memicu perdebatan keras di paddock. Non-mesin bebas slot R&D aktif; mesin maks 1 slot/week.',
    controversial: true,
    badges: [
      { text: 'Non-Mesin Bebas', tone: 'pos' },
      { text: 'Mesin 1/Week', tone: 'info' },
    ],
  },
  {
    value: 'Upgrade Token',
    title: 'Sistem Upgrade Token',
    desc: 'Setiap tim mendapat jatah 5 Upgrade Token per musim (maks 2 slot aktif). Semua departemen bisa langsung di-R&D musim ini, namun risiko DNF mekanis meningkat.',
    badges: [
      { text: '5 Token / Musim', tone: 'info' },
      { text: '+Risiko DNF', tone: 'neg' },
    ],
  },
  {
    value: 'ADUO (Catch-Up)',
    title: 'Sistem ADUO (Catch-Up)',
    desc: 'Tim di luar Top 3 performa mendapat +1 slot R&D aktif (3 slot; Top 3 maks 2 slot). R&D Mesin & Reliabilitas tetap bisa jalan, tapi hasilnya berlaku musim depan.',
    badges: [
      { text: '+1 Slot Catch-Up', tone: 'pos' },
      { text: 'Mesin/Rel -> Next Season', tone: 'info' },
    ],
  },
];

export default function FinanceBoPTab({ regulations, updateRegulation, isAdvanced }) {
  const isOpenSpending = (regulations.costCapModel || '').includes('Open Spending');
  const loanMaxMillions = Math.max(
    1,
    Math.min(200, Math.round(Number(regulations.teamLoanMaxDebtMillions || 25)))
  );
  const loanPolicyOptions = LOAN_POLICY_OPTIONS.map((opt) => {
    if (!opt.value.includes('Terbatas')) return opt;
    return {
      ...opt,
      title: `Terbatas (Maks $${loanMaxMillions}M)`,
      desc: `Utang aktif dibatasi maks $${loanMaxMillions}M per tim dan pencairannya dihitung ke beban Cost Cap.`,
      customContent: (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            padding: '6px 8px',
            borderRadius: '6px',
            background: 'rgba(15, 23, 42, 0.55)',
            border: '1px solid var(--clr-border-subtle)',
          }}
        >
          <span style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', fontWeight: 700 }}>
            Batas Maks ($M)
          </span>
          <input
            type="number"
            min={1}
            max={200}
            step={1}
            value={loanMaxMillions}
            onFocus={() => updateRegulation('teamLoanPolicy', opt.value)}
            onChange={(e) => {
              const raw = Number(e.target.value);
              const clamped = Number.isFinite(raw)
                ? Math.max(1, Math.min(200, Math.round(raw)))
                : 25;
              updateRegulation('teamLoanPolicy', opt.value);
              updateRegulation('teamLoanMaxDebtMillions', clamped);
            }}
            className="rm-input"
            style={{
              width: '74px',
              padding: '3px 6px',
              fontSize: '12px',
              fontWeight: 700,
              textAlign: 'right',
            }}
            aria-label="Batas maksimal pinjaman tim dalam juta USD"
          />
        </div>
      ),
    };
  });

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
          <Icon name="finance" size={18} className="rm-text-red" />
          <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)' }}>
            MODEL BATASAN ANGGARAN &amp; PENYEIMBANG PERFORMA (BoP)
          </h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <OptionCardGroup
            label="Filosofi Pembatasan Finansial Liga"
            value={regulations.costCapModel || 'Soft Cost Cap + Luxury Tax (Fleksibel)'}
            options={COST_CAP_OPTIONS}
            onChange={(val) => updateRegulation('costCapModel', val)}
            columns={3}
          />

          <div className={isOpenSpending ? 'rm-section-disabled' : ''}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
              <span style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', fontWeight: 700 }}>
                Plafon Anggaran Operasional Tim:
              </span>
              <span
                className="rm-text-yellow"
                style={{ fontWeight: 800, fontFamily: 'var(--font-heading)', fontSize: '16px' }}
              >
                {isOpenSpending
                  ? 'Tanpa Batas (Open Spending)'
                  : `$${regulations.budgetCapMillions} Juta / Musim`}
              </span>
            </div>
            <input
              type="range"
              min="80"
              max="280"
              step="5"
              disabled={isOpenSpending}
              value={regulations.budgetCapMillions}
              onChange={(e) => updateRegulation('budgetCapMillions', Number(e.target.value))}
              className="rm-range"
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', fontSize: '11px', color: 'var(--clr-text-muted)' }}>
              <span>$80M (Hemat)</span>
              <span>$135M (Standar FIA)</span>
              <span>$280M (Konglomerat)</span>
            </div>
          </div>

          <OptionCardGroup
            label="Sistem Jatah & Penyetaraan Pengembangan R&D"
            value={regulations.rdAllocationSystem || 'ADUO (Catch-Up)'}
            options={RD_ALLOCATION_OPTIONS}
            onChange={(val) => updateRegulation('rdAllocationSystem', val)}
            columns={3}
          />

          <OptionCardGroup
            label="Kebijakan Pinjaman Bank Tim (Dana Race Manager)"
            value={regulations.teamLoanPolicy || 'Terbatas (Maks $25M • Dihitung Cost Cap)'}
            options={loanPolicyOptions}
            onChange={(val) => updateRegulation('teamLoanPolicy', val)}
            columns={3}
          />

          <OptionCardGroup
            label="Kebijakan Penyetaraan Performa (Balance of Performance)"
            value={regulations.balanceOfPerformance || 'Success Ballast (+15kg per Menang)'}
            options={BOP_OPTIONS}
            onChange={(val) => updateRegulation('balanceOfPerformance', val)}
            columns={3}
          />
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
              marginBottom: '12px',
              borderBottom: '1px solid var(--clr-border-subtle)',
              paddingBottom: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Icon name="shield" size={18} className="rm-text-green" />
              <h2 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                PENGECUALIAN ANGGARAN &amp; AUDIT KOMPONEN
              </h2>
            </div>
            <span className="rm-tag rm-tag-warning">Advanced Finance</span>
          </div>

          <label className="rm-toggle-row" style={{ borderTop: 'none', paddingTop: 0 }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>
                Pengecualian Gaji Pembalap dari Cost Cap
              </div>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                Gaji pembalap bintang tidak memakan jatah riset sasis tim.
              </div>
            </div>
            <input
              type="checkbox"
              checked={regulations.excludeDriverSalaries !== false}
              onChange={(e) => updateRegulation('excludeDriverSalaries', e.target.checked)}
              className="rm-checkbox"
            />
          </label>

          <label className="rm-toggle-row">
            <div>
              <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>
                Pengecualian R&amp;D Powertrain Mesin
              </div>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                Pabrikan bebas meriset mesin di luar batas Cost Cap (+8% kepuasan tim Pabrikan).
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(regulations.excludeEngineRnD)}
              onChange={(e) => updateRegulation('excludeEngineRnD', e.target.checked)}
              className="rm-checkbox"
            />
          </label>
        </div>
      )}
    </div>
  );
}
