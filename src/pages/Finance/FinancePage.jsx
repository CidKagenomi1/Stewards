import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import Icon from '../../components/common/Icon.jsx';
import TeamLogo from '../../components/common/TeamLogo.jsx';
import { formatCurrency, formatCompactCurrency } from '../../utils/formatters.js';
import { calculateGrandPrixFinancials } from '../../engine/regulationModifiers.js';
import { getTeamResaleInfo } from '../../engine/raceSimulationEngine.js';

export default function FinancePage() {
  const {
    funds,
    finances,
    teams,
    regulations,
    characteristics,
    fans,
    reputation,
    season,
    calendar,
    racesCompleted,
    constructorStandings,
    issues,
  } = useRaceManagerStore(
    useShallow((state) => ({
      funds: state.funds,
      finances: state.finances,
      teams: state.teams,
      regulations: state.regulations,
      characteristics: state.characteristics,
      fans: state.fans,
      reputation: state.reputation,
      season: state.season,
      calendar: state.calendar,
      racesCompleted: state.racesCompleted,
      constructorStandings: state.constructorStandings,
      issues: state.issues,
    }))
  );

  const [ledgerFilter, setLedgerFilter] = useState('all'); // 'all' | 'income' | 'expense'

  const gpFin = calculateGrandPrixFinancials({
    regulations,
    characteristics,
    teams,
    fans,
    reputation,
    raceExcitement: 78,
    activeCondition: 'Dry',
  });

  const remainingRounds = (calendar || []).filter((r) => r.status !== 'completed').length;
  const totalRounds = (calendar || []).length || 10;
  const projectedSeasonRemainingNet = gpFin.netProfit * remainingRounds;

  const ownedTeams = (teams || []).filter((t) => t.isOwnedByPlayer);
  const ownedPortfolio = ownedTeams.map((team) => ({
    team,
    resale: getTeamResaleInfo(team, racesCompleted, constructorStandings),
  }));
  const totalPortfolioEquity = ownedPortfolio.reduce(
    (sum, item) => sum + (item.resale.resalePrice || 0),
    0
  );
  const totalNetWorth = (funds || 0) + totalPortfolioEquity;

  const openIssues = (issues || []).filter((i) => i.status === 'investigating');
  const potentialFinesPool = openIssues.reduce((sum, i) => sum + (i.fineAmount || 0), 0);

  const allTransactions = finances?.recentTransactions || [];
  const filteredTransactions = allTransactions.filter((tx) =>
    ledgerFilter === 'all' ? true : tx.type === ledgerFilter
  );
  const cumulativeRecordedInflow = allTransactions
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + (tx.amount || 0), 0);
  const cumulativeRecordedOutflow = allTransactions
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + (tx.amount || 0), 0);

  return (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="rm-page-header">
        <div>
          <h1 className="rm-page-title">
            <Icon name="finance" size={22} className="rm-text-red" />
            <span>KEUANGAN &amp; EKONOMI LIGA (MUSIM {season})</span>
          </h1>
          <p className="rm-page-desc">
            Tersinkronisasi langsung dengan regulasi aktif, jumlah grid tim, basis penggemar, reputasi liga, portofolio waralaba, dan temuan scrutineering.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <span className="rm-tag rm-tag-success" style={{ fontFeatureSettings: "'tnum' 1" }}>
            Kas Likuid: {formatCurrency(funds)}
          </span>
          <span className="rm-tag rm-tag-warning" style={{ fontFeatureSettings: "'tnum' 1" }}>
            Total Net Worth: {formatCurrency(totalNetWorth)}
          </span>
        </div>
      </div>

      {/* 4-Column Synchronized Cashflow KPIs */}
      <div className="rm-grid-4" style={{ marginBottom: '16px' }}>
        <div className="rm-stat-card">
          <div className="rm-stat-chip-label">Proyeksi Inflow / Seri GP</div>
          <div
            className="rm-text-green"
            style={{
              fontSize: '21px',
              fontWeight: 700,
              fontFamily: 'var(--font-heading)',
              fontFeatureSettings: "'tnum' 1",
            }}
          >
            +{formatCurrency(gpFin.grossRevenue)}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
            Izin, Tiket, Hak Siar, Grid &amp; Luxury Tax
          </div>
        </div>

        <div className="rm-stat-card">
          <div className="rm-stat-chip-label">Beban Operasional / Seri GP</div>
          <div
            className="rm-text-red"
            style={{
              fontSize: '21px',
              fontWeight: 700,
              fontFamily: 'var(--font-heading)',
              fontFeatureSettings: "'tnum' 1",
            }}
          >
            -{formatCurrency(gpFin.operatingCost)}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
            Stewards ({regulations.scrutineeringStrictness || 'Strict'}) &amp; Logistik {gpFin.activeTeamsCount} Tim
          </div>
        </div>

        <div className="rm-stat-card">
          <div className="rm-stat-chip-label">Estimasi Laba Bersih / Seri</div>
          <div
            className={gpFin.netProfit >= 0 ? 'rm-text-yellow' : 'rm-text-red'}
            style={{
              fontSize: '21px',
              fontWeight: 700,
              fontFamily: 'var(--font-heading)',
              fontFeatureSettings: "'tnum' 1",
            }}
          >
            {gpFin.netProfit >= 0 ? '+' : ''}
            {formatCurrency(gpFin.netProfit)}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
            Margin per seri Season Race tuntas
          </div>
        </div>

        <div className="rm-stat-card">
          <div className="rm-stat-chip-label">
            Proyeksi Sisa Musim ({remainingRounds}/{totalRounds} Seri)
          </div>
          <div
            className="rm-text-blue"
            style={{
              fontSize: '21px',
              fontWeight: 700,
              fontFamily: 'var(--font-heading)',
              fontFeatureSettings: "'tnum' 1",
            }}
          >
            {projectedSeasonRemainingNet >= 0 ? '+' : ''}
            {formatCompactCurrency(projectedSeasonRemainingNet)}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
            Berdasarkan kalender Musim {season} aktif
          </div>
        </div>
      </div>

      {/* Active Gameplay Economic Drivers Strip */}
      <div
        className="rm-card"
        style={{
          marginBottom: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
          padding: '12px 16px',
        }}
      >
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '12px', color: 'var(--clr-text-secondary)' }}>
          <span>
            Reputasi: <strong style={{ color: 'var(--clr-heading)' }}>{reputation}%</strong>
          </span>
          <span>
            Basis Fans: <strong style={{ color: 'var(--clr-heading)' }}>{(fans || 0).toLocaleString()}</strong>{' '}
            ({gpFin.audienceFactor}x Tiket/TV)
          </span>
          <span>
            TV Regulasi: <strong style={{ color: 'var(--clr-heading)' }}>{gpFin.tvBonusMultiplier}x</strong>
          </span>
          <span>
            Cost Cap: <strong style={{ color: 'var(--clr-heading)' }}>{regulations.costCapModel}</strong>
          </span>
          <span>
            Grid Aktif: <strong style={{ color: 'var(--clr-heading)' }}>{gpFin.activeTeamsCount} Tim</strong>
          </span>
        </div>
        <span className="rm-tag rm-tag-info">
          Single Race &amp; Test Session tidak mengubah kas liga
        </span>
      </div>

      <div className="rm-grid-2">
        {/* Kolom 1: Rincian Arus Kas per Seri, Portofolio Tim & Denda Scrutineering */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="rm-card">
            <div className="rm-section-head">
              <h2 className="rm-section-title">PROYEKSI ARUS KAS PER SERI SEASON RACE</h2>
              <Link to="/regulations" className="rm-inline-link">
                <span>Atur Regulasi</span>
                <Icon name="arrow-right" size={12} />
              </Link>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div className="rm-fin-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>
                    Biaya Izin Tuan Rumah (Sanctioning Fee)
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                    Kontrak penyelenggaraan sirkuit (terpotong jika Red Flag &lt;50% jarak)
                  </div>
                </div>
                <div className="rm-text-green" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '14px', fontFeatureSettings: "'tnum' 1", flexShrink: 0 }}>
                  +{formatCurrency(gpFin.sanctionFee)}
                </div>
              </div>

              <div className="rm-fin-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>
                    Hak Siar TV &amp; Streaming Global
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                    Skala mesin/regulasi ({gpFin.tvBonusMultiplier}x) × penonton ({gpFin.audienceFactor}x)
                  </div>
                </div>
                <div className="rm-text-green" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '14px', fontFeatureSettings: "'tnum' 1", flexShrink: 0 }}>
                  +{formatCurrency(gpFin.tvBonus)}
                </div>
              </div>

              <div className="rm-fin-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>
                    Bagi Hasil Tiket Penonton
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                    Mengikuti pertumbuhan basis penggemar &amp; reputasi asosiasi ({gpFin.audienceFactor}x)
                  </div>
                </div>
                <div className="rm-text-green" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '14px', fontFeatureSettings: "'tnum' 1", flexShrink: 0 }}>
                  +{formatCurrency(gpFin.ticketGate)}
                </div>
              </div>

              <div className="rm-fin-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>
                    Iuran Lisensi Grid Tim
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                    $300,000 × {gpFin.activeTeamsCount} tim aktif di grid
                  </div>
                </div>
                <div className="rm-text-green" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '14px', fontFeatureSettings: "'tnum' 1", flexShrink: 0 }}>
                  +{formatCurrency(gpFin.franchiseFee)}
                </div>
              </div>

              <div className="rm-fin-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>
                    Pajak Kemewahan (Luxury Tax 15%)
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                    {gpFin.luxuryTax > 0
                      ? `Aktif atas tim melebihi batas $${regulations.budgetCapMillions ?? 135}M`
                      : 'Nol — aktifkan Soft Cost Cap atau turunkan batas budget'}
                  </div>
                </div>
                <div
                  className={gpFin.luxuryTax > 0 ? 'rm-text-green' : ''}
                  style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '14px', fontFeatureSettings: "'tnum' 1", flexShrink: 0, color: gpFin.luxuryTax > 0 ? undefined : 'var(--clr-text-muted)' }}
                >
                  +{formatCurrency(gpFin.luxuryTax)}
                </div>
              </div>

              <div className="rm-fin-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--clr-heading)' }}>
                    Operasional Stewards &amp; Logistik Safety
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                    Stewards {formatCompactCurrency(gpFin.stewardsCost)} + Safety/Grid {formatCompactCurrency(gpFin.safetyLogisticsCost)}
                  </div>
                </div>
                <div className="rm-text-red" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '14px', fontFeatureSettings: "'tnum' 1", flexShrink: 0 }}>
                  -{formatCurrency(gpFin.operatingCost)}
                </div>
              </div>
            </div>
          </div>

          {/* Portofolio Aset Waralaba Tim & Potensi Denda Investigasi */}
          <div className="rm-card">
            <div className="rm-section-head">
              <h2 className="rm-section-title">ASET TIM &amp; POTENSI DENDA SIDANG</h2>
              <Link to="/teams" className="rm-inline-link">
                <span>Kelola Tim</span>
                <Icon name="arrow-right" size={12} />
              </Link>
            </div>

            {ownedPortfolio.length === 0 ? (
              <div className="rm-report-box" style={{ marginBottom: '12px' }}>
                Asosiasi belum memiliki franchise tim sendiri. Akuisisi tim di halaman <strong>Tim &amp; Grid</strong> untuk membangun ekuitas aset.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                {ownedPortfolio.map(({ team, resale }) => (
                  <div
                    key={team.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '8px 12px',
                      background: 'var(--clr-bg-elevated)',
                      borderRadius: 'var(--rm-radius-sharp)',
                      borderLeft: `3px solid ${team.color}`,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <TeamLogo teamId={team.id} teamName={team.name} color={team.color} size={30} />
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--clr-heading)' }}>
                          {team.name}
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                          {resale.canSell
                            ? `Siap Divestasi${resale.standingBonusPct > 0 ? ` (+${resale.standingBonusPct}% Bonus Klasemen)` : ''}`
                            : `Masa Tahan Anti-Flip: ${resale.cooldownRemaining} seri lagi`}
                        </div>
                      </div>
                    </div>
                    <div className="rm-text-yellow" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '13px', fontFeatureSettings: "'tnum' 1" }}>
                      {formatCurrency(resale.resalePrice)}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                padding: '10px 12px',
                background: 'var(--clr-bg-elevated)',
                borderRadius: 'var(--rm-radius-sharp)',
                border: '1px solid var(--clr-border-subtle)',
              }}
            >
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--clr-heading)' }}>
                  Potensi Denda Sidang Scrutineering ({openIssues.length} Kasus Aktif)
                </div>
                <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                  Dapat ditagih saat menjatuhkan vonis denda di halaman Investigasi
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span className="rm-text-green" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '14px', fontFeatureSettings: "'tnum' 1" }}>
                  +{formatCompactCurrency(potentialFinesPool)}
                </span>
                <Link to="/investigations" className="rm-btn rm-btn-outline" style={{ padding: '5px 10px', fontSize: '11px' }}>
                  Sidang
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Kolom 2: Buku Besar Transaksi */}
        <div className="rm-card">
          <div className="rm-section-head">
            <h2 className="rm-section-title">BUKU BESAR TRANSAKSI (AUDIT LEDGER)</h2>
            <span className="rm-tag rm-tag-info">{allTransactions.length} Mutasi</span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              marginBottom: '12px',
              padding: '8px 10px',
              background: 'var(--clr-bg-elevated)',
              borderRadius: 'var(--rm-radius-sharp)',
              fontSize: '11px',
            }}
          >
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <span>
                Total Masuk: <strong className="rm-text-green">+{formatCompactCurrency(cumulativeRecordedInflow)}</strong>
              </span>
              <span>
                Total Keluar: <strong className="rm-text-red">-{formatCompactCurrency(cumulativeRecordedOutflow)}</strong>
              </span>
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              {[
                { id: 'all', label: 'Semua' },
                { id: 'income', label: 'Pemasukan' },
                { id: 'expense', label: 'Pengeluaran' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLedgerFilter(tab.id)}
                  className={`rm-btn ${ledgerFilter === tab.id ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                  style={{ padding: '4px 10px', fontSize: '11px' }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '470px', overflowY: 'auto' }}>
            {filteredTransactions.length === 0 ? (
              <div className="rm-report-box">
                Belum ada transaksi tercatat pada filter ini.
              </div>
            ) : (
              filteredTransactions.map((tx) => (
                <div
                  key={tx.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '9px 12px',
                    borderRadius: 'var(--rm-radius-sharp)',
                    border: '1px solid var(--clr-border-subtle)',
                    background: 'var(--clr-bg-elevated)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--clr-heading)' }}>
                      {tx.label}
                    </div>
                    <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)' }}>
                      Pekan {tx.week}
                    </div>
                  </div>

                  <div
                    className={tx.type === 'income' ? 'rm-text-green' : 'rm-text-red'}
                    style={{
                      fontWeight: 700,
                      fontFamily: 'var(--font-heading)',
                      fontSize: '14px',
                      fontFeatureSettings: "'tnum' 1",
                      flexShrink: 0,
                    }}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatCurrency(tx.amount)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
