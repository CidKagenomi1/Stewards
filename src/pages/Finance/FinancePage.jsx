import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import Icon from '../../components/common/Icon.jsx';
import TeamLogo from '../../components/common/TeamLogo.jsx';
import { formatCurrency, formatCompactCurrency } from '../../utils/formatters.js';
import { calculateGrandPrixFinancials } from '../../engine/regulationModifiers.js';
import { getTeamResaleInfo } from '../../engine/raceSimulationEngine.js';
import { RD_DEPARTMENTS } from '../../engine/teamPrincipalEngine.js';
import {
  getTeamPrincipalTeamState,
  getTeamLoanRegulationRule,
  TEAM_LOAN_INTEREST_RATE,
  TEAM_LOAN_PRESETS,
} from '../../domain/teamPrincipalState.js';

export default function FinancePage() {
  const {
    funds,
    finances,
    teams,
    managedTeamId,
    teamPrincipalState,
    regulations,
    characteristics,
    fans,
    reputation,
    season,
    calendar,
    racesCompleted,
    constructorStandings,
    issues,
    takeTeamLoan,
    repayTeamLoan,
  } = useRaceManagerStore(
    useShallow((state) => ({
      funds: state.funds,
      finances: state.finances,
      teams: state.teams,
      managedTeamId: state.managedTeamId,
      teamPrincipalState: state.teamPrincipalState || {},
      regulations: state.regulations,
      characteristics: state.characteristics,
      fans: state.fans,
      reputation: state.reputation,
      season: state.season,
      calendar: state.calendar,
      racesCompleted: state.racesCompleted,
      constructorStandings: state.constructorStandings,
      issues: state.issues,
      takeTeamLoan: state.takeTeamLoan,
      repayTeamLoan: state.repayTeamLoan,
    }))
  );

  const [ledgerFilter, setLedgerFilter] = useState('all'); // 'all' | 'income' | 'expense'
  const [loanAmountMillions, setLoanAmountMillions] = useState(10);
  const [loanFeedback, setLoanFeedback] = useState(null);

  const managedTeam =
    (teams || []).find((t) => t.id === managedTeamId && t.isOwnedByPlayer) || null;

  if (managedTeam) {
    const resale = getTeamResaleInfo(managedTeam, racesCompleted, constructorStandings);
    const activeSponsors = (teamPrincipalState.activeSponsors || []).filter(
      (s) => s.teamId === managedTeam.id
    );
    const sponsorPerRaceTotal = activeSponsors.reduce(
      (sum, s) => sum + (s.basePerRace || 0),
      0
    );
    const sponsorMaxBonusTotal = activeSponsors.reduce(
      (sum, s) => sum + (s.targetBonus || 0),
      0
    );
    const driverSalariesTotal = (managedTeam.drivers || []).reduce(
      (sum, d) => sum + (d.salary || 0),
      0
    );
    const teamScope = getTeamPrincipalTeamState(teamPrincipalState, managedTeam.id);
    const loanBalance = teamScope.loanBalance || 0;
    const loanRule = getTeamLoanRegulationRule(regulations);
    const requestedLoanAmount = Math.max(0, Math.round(Number(loanAmountMillions || 0) * 1_000_000));
    const projectedLoanRepayment = Math.round(requestedLoanAmount * (1 + TEAM_LOAN_INTEREST_RATE));
    const withinDebtCap =
      !Number.isFinite(loanRule.maxDebt) || loanBalance + projectedLoanRepayment <= loanRule.maxDebt;
    const canTakeLoan =
      loanRule.allowed &&
      withinDebtCap &&
      requestedLoanAmount >= 1_000_000 &&
      (funds ?? 0) >= requestedLoanAmount;
    const activeRdCount = (teamPrincipalState.rdQueue || []).filter(
      (p) => p.teamId === managedTeam.id
    ).length;
    const partSuppliers = managedTeam.partSuppliers || {};
    const teamTransactions = teamScope.teamTransactions || [];
    const filteredTeamTxs = teamTransactions.filter((tx) =>
      ledgerFilter === 'all' ? true : tx.type === ledgerFilter
    );
    const teamInflow = teamTransactions
      .filter((tx) => tx.type === 'income')
      .reduce((sum, tx) => sum + (tx.amount || 0), 0);
    const teamOutflow = teamTransactions
      .filter((tx) => tx.type === 'expense')
      .reduce((sum, tx) => sum + (tx.amount || 0), 0);

    return (
      <div className="animate-fadeIn">
        <div className="rm-page-header">
          <div>
            <div className="rm-page-eyebrow">Finansial · Anggaran</div>
            <h1 className="rm-page-title">
              <Icon name="finance" size={22} className="rm-text-red" />
              <span>KEUANGAN &amp; EKONOMI TIM — {managedTeam.name.toUpperCase()} (MUSIM {season})</span>
            </h1>
            <p className="rm-page-desc">
              Laporan arus kas operasional tim, kontrak sponsor musiman, pemasok pabrikan, gaji pembalap, dan kepatuhan Cost Cap FIA.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <span className="rm-tag rm-tag-success" style={{ fontFeatureSettings: "'tnum' 1" }}>
              Kas Tim: {formatCurrency(managedTeam.budget ?? 0)}
            </span>
            <span className="rm-tag rm-tag-warning" style={{ fontFeatureSettings: "'tnum' 1" }}>
              Valuasi Tim: {formatCurrency(resale.resalePrice || 0)}
            </span>
          </div>
        </div>

        <div className="rm-grid-4" style={{ marginBottom: '16px' }}>
          <div className="rm-stat-card">
            <div className="rm-stat-chip-label">Kas Operasional Tim</div>
            <div className="rm-text-green" style={{ fontSize: '21px', fontWeight: 700, fontFamily: 'var(--font-heading)', fontFeatureSettings: "'tnum' 1" }}>
              {formatCompactCurrency(managedTeam.budget ?? 0)}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
              Likuiditas siap R&amp;D &amp; kontrak
            </div>
          </div>

          <div className="rm-stat-card">
            <div className="rm-stat-chip-label">Sponsor Aktif / GP</div>
            <div className="rm-text-yellow" style={{ fontSize: '21px', fontWeight: 700, fontFamily: 'var(--font-heading)', fontFeatureSettings: "'tnum' 1" }}>
              +{formatCompactCurrency(sponsorPerRaceTotal)}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
              {activeSponsors.length} kontrak • Bonus maks +{formatCompactCurrency(sponsorMaxBonusTotal)}
            </div>
          </div>

          <div className="rm-stat-card">
            <div className="rm-stat-chip-label">Gaji Pembalap / Musim</div>
            <div className="rm-text-red" style={{ fontSize: '21px', fontWeight: 700, fontFamily: 'var(--font-heading)', fontFeatureSettings: "'tnum' 1" }}>
              -{formatCompactCurrency(driverSalariesTotal)}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
              Antrean R&amp;D aktif: {activeRdCount} proyek
            </div>
          </div>

          <div className="rm-stat-card">
            <div className="rm-stat-chip-label">Batas Cost Cap FIA</div>
            <div className="rm-text-blue" style={{ fontSize: '21px', fontWeight: 700, fontFamily: 'var(--font-heading)', fontFeatureSettings: "'tnum' 1" }}>
              ${regulations.budgetCapMillions ?? 135}M
            </div>
            <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
              {regulations.costCapModel || 'Soft Cost Cap + Luxury Tax'}
            </div>
          </div>
        </div>

        {/* Pinjaman Bank (Sumber Saldo Race Manager) */}
        <div className="rm-card-featured" style={{ marginBottom: '16px' }}>
          <div className="rm-section-head">
            <div>
              <h2 className="rm-section-title" style={{ margin: 0 }}>
                FASILITAS PINJAMAN BANK (DANA RACE MANAGER)
              </h2>
              <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)', marginTop: '2px' }}>
                Regulasi Cost Cap: <strong style={{ color: 'var(--clr-heading)' }}>{loanRule.label}</strong> • Bunga tetap 5% • Cicilan otomatis 25% pasca-GP
              </div>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
              <span className={`rm-tag ${loanRule.allowed ? 'rm-tag-info' : 'rm-tag-danger'}`}>
                {loanRule.allowed
                  ? Number.isFinite(loanRule.maxDebt)
                    ? `Plafon Utang: ${formatCompactCurrency(loanRule.maxDebt)}`
                    : 'Tanpa Plafon'
                  : 'Dilarang Regulasi'}
              </span>
              <span
                className={`rm-tag ${loanBalance > 0 ? 'rm-tag-warning' : 'rm-tag-success'}`}
                style={{ fontFeatureSettings: "'tnum' 1" }}
              >
                Utang Aktif: {formatCompactCurrency(loanBalance)}
              </span>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
              gap: '14px',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <span style={{ color: 'var(--clr-text-secondary)' }}>Saldo Race Manager Tersedia</span>
                <strong className="rm-text-green" style={{ fontFeatureSettings: "'tnum' 1" }}>
                  {formatCurrency(funds ?? 0)}
                </strong>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                {TEAM_LOAN_PRESETS.map((preset) => {
                  const presetM = preset / 1_000_000;
                  const activePreset = Number(loanAmountMillions) === presetM;
                  return (
                    <button
                      key={preset}
                      type="button"
                      className={`rm-btn ${activePreset ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                      style={{ padding: '5px 10px', fontSize: '11px', fontFeatureSettings: "'tnum' 1" }}
                      onClick={() => setLoanAmountMillions(presetM)}
                    >
                      +${presetM}M
                    </button>
                  );
                })}
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
                  <span>$</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    aria-label="Nominal pinjaman dalam juta dolar"
                    className="rm-input"
                    value={loanAmountMillions}
                    onChange={(e) => setLoanAmountMillions(Number(e.target.value || 0))}
                    style={{ width: '74px', padding: '5px 8px', fontSize: '12px' }}
                  />
                  <span>M</span>
                </label>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <span style={{ color: 'var(--clr-text-secondary)' }}>Total Kewajiban (+5% Bunga)</span>
                <strong style={{ fontFeatureSettings: "'tnum' 1", color: 'var(--clr-heading)' }}>
                  {formatCompactCurrency(projectedLoanRepayment)}
                </strong>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="rm-btn rm-btn-primary"
                  disabled={!canTakeLoan}
                  style={{ flex: '1 1 160px', opacity: canTakeLoan ? 1 : 0.55 }}
                  onClick={() => {
                    const res = takeTeamLoan(requestedLoanAmount);
                    if (res?.ok) {
                      setLoanFeedback({
                        ok: true,
                        text: `Pinjaman ${formatCompactCurrency(res.amount)} cair dari Saldo Race Manager! Total kewajiban tim: ${formatCompactCurrency(res.nextLoanBalance)}.`,
                      });
                    } else {
                      setLoanFeedback({
                        ok: false,
                        text: res?.reason || 'Gagal mengajukan pinjaman bank.',
                      });
                    }
                  }}
                >
                  <Icon name="dollar" size={14} />
                  <span>Cairkan Pinjaman ({formatCompactCurrency(requestedLoanAmount)})</span>
                </button>
                {loanBalance > 0 && (
                  <>
                    <button
                      type="button"
                      className="rm-btn rm-btn-outline"
                      disabled={(managedTeam.budget ?? 0) < Math.min(5_000_000, loanBalance)}
                      onClick={() => {
                        const res = repayTeamLoan(Math.min(5_000_000, loanBalance));
                        if (res?.ok) {
                          setLoanFeedback({
                            ok: true,
                            text: `Cicilan ${formatCompactCurrency(res.paid)} dikembalikan ke Saldo Race Manager. Sisa utang: ${formatCompactCurrency(res.remainingLoan)}.`,
                          });
                        } else {
                          setLoanFeedback({ ok: false, text: res?.reason || 'Gagal membayar cicilan.' });
                        }
                      }}
                    >
                      Cicil {formatCompactCurrency(Math.min(5_000_000, loanBalance))}
                    </button>
                    <button
                      type="button"
                      className="rm-btn rm-btn-outline"
                      disabled={(managedTeam.budget ?? 0) < loanBalance}
                      onClick={() => {
                        const res = repayTeamLoan(null);
                        if (res?.ok) {
                          setLoanFeedback({
                            ok: true,
                            text: `Pinjaman ${formatCompactCurrency(res.paid)} lunas! Dana dikembalikan ke Saldo Race Manager.`,
                          });
                        } else {
                          setLoanFeedback({ ok: false, text: res?.reason || 'Gagal melunasi pinjaman.' });
                        }
                      }}
                    >
                      Lunasi Semua
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {loanFeedback && (
            <div
              style={{
                marginTop: '10px',
                padding: '8px 10px',
                borderRadius: 'var(--rm-radius-sharp)',
                fontSize: '12px',
                background: loanFeedback.ok ? 'rgba(0, 210, 106, 0.12)' : 'rgba(255, 59, 48, 0.12)',
                border: `1px solid ${loanFeedback.ok ? 'var(--clr-status-green)' : 'var(--clr-status-red)'}`,
                color: loanFeedback.ok ? 'var(--clr-status-green)' : 'var(--clr-status-red)',
              }}
            >
              {loanFeedback.text}
            </div>
          )}
        </div>

        <div className="rm-grid-2">
          <div className="rm-card">
            <div className="rm-section-head">
              <h2 className="rm-section-title">KONTRAK SPONSOR &amp; PEMASOK MUSIM {season}</h2>
              <Link to="/hq?hq=team&tab=contracts&sub=sponsors" className="rm-inline-link">
                <span>Kelola di Kontrak &amp; Sponsor</span>
                <Icon name="arrow-right" size={12} />
              </Link>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '14px' }}>
              {activeSponsors.length === 0 ? (
                <div className="rm-fin-row" style={{ color: 'var(--clr-text-muted)', fontSize: '12px' }}>
                  Belum ada sponsor tim yang dikontrak untuk musim ini.
                </div>
              ) : (
                activeSponsors.map((sp) => (
                  <div key={sp.id} className="rm-fin-row">
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--clr-heading)' }}>{sp.name}</div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                        {sp.contractUnit === 'season'
                          ? `Sisa ${sp.seasonsRemaining ?? 1} Musim`
                          : `Sisa ${sp.racesRemaining ?? 0} Seri`}{' '}
                        • Target: {sp.targetLabel}
                      </div>
                    </div>
                    <span className="rm-text-green" style={{ fontWeight: 700, fontFamily: 'var(--font-heading)' }}>
                      +{formatCompactCurrency(sp.basePerRace)}/GP
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="rm-section-title" style={{ fontSize: '12px', marginBottom: '8px', color: 'var(--clr-text-secondary)' }}>
              PEMASOK KOMPONEN PABRIKAN
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {RD_DEPARTMENTS.map((dept) => {
                const sup = partSuppliers[dept.id];
                return (
                  <div key={dept.id} className="rm-fin-row">
                    <span style={{ fontSize: '12px', color: 'var(--clr-text-secondary)' }}>{dept.shortLabel}</span>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: sup ? 'var(--clr-heading)' : 'var(--clr-text-muted)' }}>
                      {sup
                        ? `${sup.supplierName} (Spec ${sup.specStat} • Musim ${sup.contractSeason || season})`
                        : 'In-House / Bawaan'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rm-card">
            <div className="rm-section-head">
              <h2 className="rm-section-title">BUKU BESAR TRANSAKSI TIM</h2>
              <div style={{ display: 'flex', gap: '4px' }}>
                {[
                  { id: 'all', label: 'Semua' },
                  { id: 'income', label: 'Masuk' },
                  { id: 'expense', label: 'Keluar' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLedgerFilter(f.id)}
                    className={`rm-btn ${ledgerFilter === f.id ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                    style={{ padding: '4px 10px', fontSize: '11px' }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', fontSize: '12px', marginBottom: '10px', color: 'var(--clr-text-secondary)' }}>
              <span>
                Total Masuk: <strong className="rm-text-green">{formatCompactCurrency(teamInflow)}</strong>
              </span>
              <span>
                Total Keluar: <strong className="rm-text-red">{formatCompactCurrency(teamOutflow)}</strong>
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '320px', overflowY: 'auto' }}>
              {filteredTeamTxs.length === 0 ? (
                <div className="rm-fin-row" style={{ color: 'var(--clr-text-muted)', fontSize: '12px' }}>
                  Belum ada transaksi tim tercatat.
                </div>
              ) : (
                filteredTeamTxs.map((tx) => (
                  <div key={tx.id} className="rm-fin-row">
                    <div>
                      <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--clr-heading)' }}>{tx.label}</div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>Pekan {tx.week}</div>
                    </div>
                    <span
                      className={tx.type === 'income' ? 'rm-text-green' : 'rm-text-red'}
                      style={{ fontWeight: 700, fontFamily: 'var(--font-heading)', fontFeatureSettings: "'tnum' 1" }}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCompactCurrency(tx.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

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
          <div className="rm-page-eyebrow">Finansial · Anggaran</div>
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
