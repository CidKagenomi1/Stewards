import React from 'react';
import Icon from '../../../components/common/Icon.jsx';
import OptionCardGroup from './OptionCardGroup.jsx';

const TIRE_OPTIONS = [
  {
    value: 'Single Supplier (Pirelli-style)',
    title: 'Single Supplier (Wajib 2 Kompon)',
    desc: 'Ban terstandarisasi; wajib mengganti ke kompon berbeda bila ada pit stop wajib di trek kering.',
    badges: [{ text: 'Strategi Klasik', tone: 'info' }],
  },
  {
    value: 'Single Supplier Bebas Kompon',
    title: 'Single Supplier Bebas',
    desc: 'Tim bebas menuntaskan lomba tanpa paksaan pergantian kompon ban.',
    badges: [{ text: '-20% Aus Ban', tone: 'pos' }],
  },
  {
    value: 'Open Tire War (Multi-Brand Michelin vs Pirelli)',
    title: 'Open Tire War (Perang Ban)',
    desc: 'Pabrikan ban bersaing bebas: grip ekstrem tapi degradasi lebih cepat (+18% Wear).',
    badges: [{ text: '+18% Aus Ban', tone: 'warn' }],
  },
];

const POINTS_OPTIONS = [
  {
    value: 'Top 10 (25-18-15-12-10-8-6-4-2-1)',
    title: 'Standar Modern Top 10',
    desc: '25-18-15-12-10-8-6-4-2-1. Seimbang untuk papan atas dan tengah.',
  },
  {
    value: 'Klasik Top 6 (10-6-4-3-2-1)',
    title: 'Klasik Top 6',
    desc: '10-6-4-3-2-1. Hanya enam terbaik yang mendapat poin berharga.',
  },
  {
    value: 'Americas All-Points',
    title: 'All-Points Grid',
    desc: 'Semua pembalap yang finis berhak mengumpulkan poin kejuaraan.',
  },
  {
    value: 'Custom',
    title: 'Custom Points Builder',
    desc: 'Atur manual nilai poin untuk posisi P1 hingga P10 sesuai seleramu.',
    badges: [{ text: 'Kustom Penuh', tone: 'info' }],
  },
];

const SCRUTINEERING_OPTIONS = [
  {
    value: 'Lenient',
    title: 'Longgar (Lenient)',
    desc: 'Celah abu-abu ditoleransi demi inovasi batas ekstrem.',
    badges: [{ text: '-10% Insiden', tone: 'pos' }],
  },
  {
    value: 'Balanced',
    title: 'Seimbang (Balanced)',
    desc: 'Razia acak setelah kualifikasi dan merespons protes resmi.',
    badges: [{ text: 'Moderat', tone: 'info' }],
  },
  {
    value: 'Strict',
    title: 'Ketat (Strict)',
    desc: 'Uji defleksi laser dan verifikasi sensor digital berkala.',
    badges: [{ text: '+5% Insiden', tone: 'warn' }],
  },
  {
    value: 'Zero-Tolerance',
    title: 'Nol Toleransi',
    desc: 'Diskualifikasi otomatis atas pelanggaran teknis sekecil apa pun.',
    badges: [{ text: '+12% Insiden', tone: 'neg' }],
  },
];

const TRACK_LIMITS_OPTIONS = [
  {
    value: 'Zero-Tolerance Track Limits',
    title: 'Zero-Tolerance Limits',
    desc: 'Melewati garis putih sedikit langsung kena penalti waktu.',
    badges: [{ text: 'Ketat', tone: 'info' }],
  },
  {
    value: 'Standard Stewards',
    title: 'Standard Stewards',
    desc: '3 kali peringatan sebelum penalti 5 detik dijatuhkan.',
    badges: [{ text: 'Standar', tone: 'info' }],
  },
  {
    value: 'Let Them Race (Bebas Duel)',
    title: 'Let Them Race (Bebas Duel)',
    desc: 'Duel fisik roda-ke-roda & melebar ditoleransi penuh (+Overtake, +Insiden).',
    controversial: true,
    badges: [
      { text: '+Overtake', tone: 'pos' },
      { text: '+Fans', tone: 'pos' },
      { text: '+Insiden', tone: 'neg' },
    ],
  },
];

const PIT_STOPS_OPTIONS = [
  { value: 0, title: '0 Pit Wajib (No-Stop OK)', desc: 'Boleh finis tanpa masuk pit jika ban kuat.' },
  { value: 1, title: '1 Pit Wajib (Standar)', desc: 'Minimal 1 kali pit stop selama balapan.' },
  { value: 2, title: '2 Pit Wajib (Sprinter)', desc: 'Memaksa minimal 2 pit stop demi variasi strategi.' },
];

const PIT_SPEED_OPTIONS = [
  { value: 60, title: '60 km/h (Ultra Aman)', desc: 'Waktu pit lebih lambat (+2.5s), aman bagi kru.', badges: [{ text: '+2.5s Pit', tone: 'warn' }] },
  { value: 80, title: '80 km/h (Standar FIA)', desc: 'Batas standar pit lane dunia.', badges: [{ text: 'Standar', tone: 'info' }] },
  { value: 100, title: '100 km/h (Pit Ngebut)', desc: 'Pit lebih singkat (-2.5s), tapi bahayakan mekanik!', controversial: true, badges: [{ text: '-2.5s Pit', tone: 'pos' }, { text: '+Insiden', tone: 'neg' }] },
];

export default function SportingTab({ regulations, updateRegulation, isAdvanced }) {
  const customTable = Array.isArray(regulations.customPointsTable)
    ? regulations.customPointsTable
    : [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

  const handlePointChange = (idx, rawVal) => {
    const val = Math.max(0, Math.min(100, Number(rawVal) || 0));
    const next = [...customTable];
    next[idx] = val;
    updateRegulation('customPointsTable', next);
  };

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
          <Icon name="flag" size={18} className="rm-text-red" />
          <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)' }}>
            REGULASI BAN, POIN &amp; FORMAT LOMBA
          </h2>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <OptionCardGroup
            label="Model Pemasok Ban Resmi"
            value={regulations.tireSupplierRule}
            options={TIRE_OPTIONS}
            onChange={(val) => updateRegulation('tireSupplierRule', val)}
            columns={3}
          />

          <OptionCardGroup
            label="Distribusi Poin Kejuaraan Dunia"
            value={regulations.pointsSystem}
            options={POINTS_OPTIONS}
            onChange={(val) => updateRegulation('pointsSystem', val)}
            columns={2}
          />

          {regulations.pointsSystem === 'Custom' && (
            <div style={{ padding: '12px', background: 'var(--rm-carbon-deep)', borderRadius: '6px', border: '1px solid var(--clr-border-default)' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--clr-heading)', marginBottom: '4px' }}>
                Custom Points Table (P1 – P10)
              </div>
              <div className="rm-custom-pts-grid">
                {customTable.slice(0, 10).map((pts, idx) => (
                  <div key={idx} className="rm-pt-cell">
                    <span style={{ fontSize: '10px', color: 'var(--clr-text-muted)', fontWeight: 700 }}>
                      POS P{idx + 1}
                    </span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={pts}
                      onChange={(e) => handlePointChange(idx, e.target.value)}
                      className="rm-pt-input"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rm-grid-2">
            <label className="rm-toggle-row">
              <div>
                <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>
                  Sprint Race Reverse Grid
                </div>
                <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                  Membalikkan posisi start top-10 demi aksi salip-menyalip (+12% Fans).
                </div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(regulations.reverseGridSprints)}
                onChange={(e) => updateRegulation('reverseGridSprints', e.target.checked)}
                className="rm-checkbox"
              />
            </label>

            <label className="rm-toggle-row">
              <div>
                <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>
                  Bonus +1 Poin Fastest Lap
                </div>
                <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                  Tambahan +1 poin untuk pencetak putaran tercepat yang finis di zona poin.
                </div>
              </div>
              <input
                type="checkbox"
                checked={regulations.bonusFastestLapPoint !== false}
                onChange={(e) => updateRegulation('bonusFastestLapPoint', e.target.checked)}
                className="rm-checkbox"
              />
            </label>
          </div>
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
              <Icon name="trophy" size={18} className="rm-text-yellow" />
              <h2 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                MODE LANJUTAN: PIT STOP, PENGAWASAN &amp; DRAMA SIRKUIT
              </h2>
            </div>
            <span className="rm-tag rm-tag-warning">Advanced Sporting</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div className="rm-grid-2">
              <OptionCardGroup
                label="Aturan Pit Stop Wajib"
                value={regulations.mandatoryPitStops ?? 1}
                options={PIT_STOPS_OPTIONS}
                onChange={(val) => updateRegulation('mandatoryPitStops', val)}
                columns={3}
              />

              <OptionCardGroup
                label="Batas Kecepatan Pit Lane"
                value={regulations.pitLaneSpeedLimitKmh ?? 80}
                options={PIT_SPEED_OPTIONS}
                onChange={(val) => updateRegulation('pitLaneSpeedLimitKmh', val)}
                columns={3}
              />
            </div>

            <OptionCardGroup
              label="Ketegasan Razia Teknis (Scrutineering)"
              value={regulations.scrutineeringStrictness}
              options={SCRUTINEERING_OPTIONS}
              onChange={(val) => updateRegulation('scrutineeringStrictness', val)}
              columns={2}
            />

            <OptionCardGroup
              label="Kebijakan Track Limits & Duel Fisik"
              value={regulations.trackLimitsPolicy || 'Standard Stewards'}
              options={TRACK_LIMITS_OPTIONS}
              onChange={(val) => updateRegulation('trackLimitsPolicy', val)}
              columns={3}
            />

            <div className="rm-grid-3">
              <label className="rm-toggle-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>
                    Bonus +1 Poin Pole Position
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                    Start P1 mendapat +1 poin jika berhasil finis.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(regulations.polePositionBonusPoint)}
                  onChange={(e) => updateRegulation('polePositionBonusPoint', e.target.checked)}
                  className="rm-checkbox"
                />
              </label>

              <label className="rm-toggle-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>
                    Double Points Final Musim
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                    Seri penutup bernilai poin 2x lipat!
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(regulations.doublePointsFinale)}
                  onChange={(e) => updateRegulation('doublePointsFinale', e.target.checked)}
                  className="rm-checkbox"
                />
              </label>

              <label className="rm-toggle-row">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13px', color: '#fcd34d' }}>
                    Track Sprinklers (Hujan Buatan)
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                    Kontroversial: penyiram air menyala di pertengahan lomba kering!
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(regulations.artificialRainEnabled)}
                  onChange={(e) => updateRegulation('artificialRainEnabled', e.target.checked)}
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
