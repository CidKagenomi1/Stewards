import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import Icon from '../../components/common/Icon.jsx';
import { formatCurrency } from '../../utils/formatters.js';

export default function FinancePage() {
  const { funds, finances, teams } = useRaceManagerStore(
    useShallow((state) => ({
      funds: state.funds,
      finances: state.finances,
      teams: state.teams,
    }))
  );

  const totalWeeklyRevenue = finances.tvBroadcastDeal +
                             finances.titleSponsorDeal +
                             finances.hostSanctionFees +
                             (teams.filter(t => t.licenseActive).length * 300_000);

  const totalWeeklyExpenses = finances.stewardsOperatingCost + finances.safetyAndLogistics;
  const netWeekly = totalWeeklyRevenue - totalWeeklyExpenses;

  return (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="rm-page-header">
        <div>
          <h1 className="rm-page-title">
            <Icon name="finance" size={22} className="rm-text-red" />
            <span>KEUANGAN &amp; ARUS PENDAPATAN ASOSIASI</span>
          </h1>
          <p className="rm-page-desc">
            Pengelolaan arus kas kejuaraan: hak siar global, sponsor utama seri, biaya izin sirkuit (<em>sanctioning fees</em>), dan biaya operasional tim pengawas.
          </p>
        </div>
        <div>
          <span className="rm-tag rm-tag-success" style={{ fontFeatureSettings: "'tnum' 1" }}>
            Kas Likuid: {formatCurrency(funds)}
          </span>
        </div>
      </div>

      {/* Ringkasan Arus Kas */}
      <div className="rm-grid-3" style={{ marginBottom: '20px' }}>
        <div className="rm-stat-card">
          <div className="rm-stat-chip-label">Pemasukan Mingguan (Inflow)</div>
          <div className="rm-text-green" style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'var(--font-heading)', fontFeatureSettings: "'tnum' 1" }}>
            +{formatCurrency(totalWeeklyRevenue)}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
            Hak Siar, Sponsor &amp; Biaya Izin
          </div>
        </div>

        <div className="rm-stat-card">
          <div className="rm-stat-chip-label">Beban Operasional (Outflow)</div>
          <div className="rm-text-red" style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'var(--font-heading)', fontFeatureSettings: "'tnum' 1" }}>
            -{formatCurrency(totalWeeklyExpenses)}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
            Inspeksi Stewards &amp; Safety Car
          </div>
        </div>

        <div className="rm-stat-card">
          <div className="rm-stat-chip-label">Laba Bersih Mingguan (Net Margin)</div>
          <div className={netWeekly >= 0 ? 'rm-text-yellow' : 'rm-text-red'} style={{ fontSize: '22px', fontWeight: 700, fontFamily: 'var(--font-heading)', fontFeatureSettings: "'tnum' 1" }}>
            {netWeekly >= 0 ? '+' : ''}{formatCurrency(netWeekly)}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
            Margin bersih per putaran kalender
          </div>
        </div>
      </div>

      <div className="rm-grid-2">
        {/* Kolom 1: Sumber Pendapatan */}
        <div className="rm-card">
          <h2 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '14px', color: 'var(--clr-heading)' }}>
            SALURAN PENDAPATAN RESMI ASOSIASI
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '10px 12px', background: 'var(--clr-bg-elevated)', borderRadius: 'var(--rm-radius-sharp)' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>Hak Siar TV &amp; Streaming Global</div>
                <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>Distribusi siaran internasional di 140+ negara</div>
              </div>
              <div className="rm-text-green" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '15px', fontFeatureSettings: "'tnum' 1", flexShrink: 0 }}>
                +{formatCurrency(finances.tvBroadcastDeal)}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '10px 12px', background: 'var(--clr-bg-elevated)', borderRadius: 'var(--rm-radius-sharp)' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>Sponsor Utama Seri (Title Sponsor)</div>
                <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>Hak penamaan resmi kejuaraan dunia</div>
              </div>
              <div className="rm-text-green" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '15px', fontFeatureSettings: "'tnum' 1", flexShrink: 0 }}>
                +{formatCurrency(finances.titleSponsorDeal)}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '10px 12px', background: 'var(--clr-bg-elevated)', borderRadius: 'var(--rm-radius-sharp)' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>Biaya Izin Tuan Rumah (Sanctioning Fees)</div>
                <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>Hak penyelenggaraan resmi Grand Prix</div>
              </div>
              <div className="rm-text-green" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '15px', fontFeatureSettings: "'tnum' 1", flexShrink: 0 }}>
                +{formatCurrency(finances.hostSanctionFees)}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '10px 12px', background: 'var(--clr-bg-elevated)', borderRadius: 'var(--rm-radius-sharp)' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>Iuran Lisensi Waralaba Tim</div>
                <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>${(300_000).toLocaleString()} per tim aktif di grid</div>
              </div>
              <div className="rm-text-green" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '15px', fontFeatureSettings: "'tnum' 1", flexShrink: 0 }}>
                +{formatCurrency(teams.filter(t => t.licenseActive).length * 300_000)}
              </div>
            </div>
          </div>
        </div>

        {/* Kolom 2: Buku Kas / Catatan Mutasi */}
        <div className="rm-card">
          <h2 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '14px', color: 'var(--clr-heading)' }}>
            BUKU BESAR TRANSAKSI (AUDIT LEDGER)
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto' }}>
            {finances.recentTransactions.map(tx => (
              <div key={tx.id} style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                padding: '9px 12px',
                borderRadius: 'var(--rm-radius-sharp)',
                border: '1px solid var(--clr-border-subtle)',
                background: 'var(--clr-bg-elevated)'
              }}>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--clr-heading)' }}>{tx.label}</div>
                  <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)' }}>Pekan {tx.week}</div>
                </div>

                <div
                  className={tx.type === 'income' ? 'rm-text-green' : 'rm-text-red'}
                  style={{
                    fontWeight: 700,
                    fontFamily: 'var(--font-heading)',
                    fontSize: '14px',
                    fontFeatureSettings: "'tnum' 1",
                    flexShrink: 0
                  }}
                >
                  {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
