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
          <div className="rm-u-flex-wrap">
            <span className="rm-tag rm-tag-success rm-u-tnum">
              Kas Tim: {formatCurrency(managedTeam.budget ?? 0)}
            </span>
            <span className="rm-tag rm-tag-warning rm-u-tnum">
              Valuasi Tim: {formatCurrency(resale.resalePrice || 0)}
            </span>
          </div>
        </div>

        <div className="rm-grid-4 rm-u-mb-16">
          <div className="rm-stat-card rm-work-panel">
            <div className="rm-stat-chip-label">Kas Operasional Tim</div>
            <div className="rm-text-green rm-u-stat-val-lg rm-u-tnum">
              {formatCompactCurrency(managedTeam.budget ?? 0)}
            </div>
            <div className="rm-u-text-meta">
              Likuiditas siap R&amp;D &amp; kontrak
            </div>
          </div>

          <div className="rm-stat-card rm-work-panel">
            <div className="rm-stat-chip-label">Sponsor Aktif / GP</div>
            <div className="rm-text-yellow rm-u-stat-val-lg rm-u-tnum">
              +{formatCompactCurrency(sponsorPerRaceTotal)}
            </div>
            <div className="rm-u-text-meta rm-u-tnum">
              {activeSponsors.length} kontrak • Bonus maks +{formatCompactCurrency(sponsorMaxBonusTotal)}
            </div>
          </div>

          <div className="rm-stat-card rm-work-panel">
            <div className="rm-stat-chip-label">Gaji Pembalap / Musim</div>
            <div className="rm-text-red rm-u-stat-val-lg rm-u-tnum">
              -{formatCompactCurrency(driverSalariesTotal)}
            </div>
            <div className="rm-u-text-meta rm-u-tnum">
              Antrean R&amp;D aktif: {activeRdCount} proyek
            </div>
          </div>

          <div className="rm-stat-card rm-work-panel">
            <div className="rm-stat-chip-label">Batas Cost Cap FIA</div>
            <div className="rm-text-blue rm-u-stat-val-lg rm-u-tnum">
              ${regulations.budgetCapMillions ?? 135}M
            </div>
            <div className="rm-u-text-meta">
              {regulations.costCapModel || 'Soft Cost Cap + Luxury Tax'}
            </div>
          </div>
        </div>

        {/* Pinjaman Bank (Sumber Saldo Race Manager) */}
        <div className="rm-card rm-work-panel rm-u-mb-16">
          <div className="rm-section-head">
            <div>
              <h2 className="rm-section-title rm-fin-title-flush">
                FASILITAS PINJAMAN BANK (DANA RACE MANAGER)
              </h2>
              <div className="rm-fin-sub">
                Regulasi Cost Cap: <strong className="rm-u-heading">{loanRule.label}</strong> • Bunga tetap 5% • Cicilan otomatis 25% pasca-GP
              </div>
            </div>
            <div className="rm-u-flex-row-sm-wrap rm-u-tnum">
              <span className={`rm-tag ${loanRule.allowed ? 'rm-tag-info' : 'rm-tag-danger'}`}>
                {loanRule.allowed
                  ? Number.isFinite(loanRule.maxDebt)
                    ? `Plafon Utang: ${formatCompactCurrency(loanRule.maxDebt)}`
                    : 'Tanpa Plafon'
                  : 'Dilarang Regulasi'}
              </span>
              <span className={`rm-tag ${loanBalance > 0 ? 'rm-tag-warning' : 'rm-tag-success'}`}>
                Utang Aktif: {formatCompactCurrency(loanBalance)}
              </span>
            </div>
          </div>

          <div className="rm-fin-loan-grid">
            <div className="rm-u-flex-col-md">
              <div className="rm-u-flex-between rm-u-text-meta">
                <span className="rm-u-text-secondary">Saldo Race Manager Tersedia</span>
                <strong className="rm-text-green rm-u-tnum">
                  {formatCurrency(funds ?? 0)}
                </strong>
              </div>
              <div className="rm-u-flex-row-sm-wrap">
                {TEAM_LOAN_PRESETS.map((preset) => {
                  const presetM = preset / 1_000_000;
                  const activePreset = Number(loanAmountMillions) === presetM;
                  return (
                    <button
                      key={preset}
                      type="button"
                      className={`rm-btn ${activePreset ? 'rm-btn-primary' : 'rm-btn-outline'} rm-u-btn-xs rm-u-tnum`}
                      onClick={() => setLoanAmountMillions(presetM)}
                    >
                      +${presetM}M
                    </button>
                  );
                })}
                <label className="rm-fin-input-unit">
                  <span>$</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    aria-label="Nominal pinjaman dalam juta dolar"
                    className="rm-input rm-fin-loan-input rm-u-tnum"
                    value={loanAmountMillions}
                    onChange={(e) => setLoanAmountMillions(Number(e.target.value || 0))}
                  />
                  <span>M</span>
                </label>
              </div>
            </div>

            <div className="rm-u-flex-col-md">
              <div className="rm-u-flex-between rm-u-text-meta">
                <span className="rm-u-text-secondary">Total Kewajiban (+5% Bunga)</span>
                <strong className="rm-u-heading rm-u-tnum">
                  {formatCompactCurrency(projectedLoanRepayment)}
                </strong>
              </div>
              <div className="rm-u-flex-wrap">
                <button
                  type="button"
                  className={`rm-btn rm-btn-primary rm-fin-loan-cta${canTakeLoan ? '' : ' is-dim'}`}
                  disabled={!canTakeLoan}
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
            <div className={`rm-fin-feedback ${loanFeedback.ok ? 'is-ok' : 'is-err'}`}>
              {loanFeedback.text}
            </div>
          )}
        </div>

        <div className="rm-grid-2">
          <div className="rm-card rm-work-panel">
            <div className="rm-section-head">
              <h2 className="rm-section-title">KONTRAK SPONSOR &amp; PEMASOK MUSIM {season}</h2>
              <Link to="/hq?hq=team&tab=contracts&sub=sponsors" className="rm-inline-link">
                <span>Kelola di Kontrak &amp; Sponsor</span>
                <Icon name="arrow-right" size={12} />
              </Link>
            </div>

            <div className="rm-u-flex-col-md rm-u-mb-14">
              {activeSponsors.length === 0 ? (
                <div className="rm-fin-row rm-u-text-sub-muted">
                  Belum ada sponsor tim yang dikontrak untuk musim ini.
                </div>
              ) : (
                activeSponsors.map((sp) => (
                  <div key={sp.id} className="rm-fin-row">
                    <div>
                      <div className="rm-fin-row-title">{sp.name}</div>
                      <div className="rm-u-text-meta">
                        {sp.contractUnit === 'season'
                          ? `Sisa ${sp.seasonsRemaining ?? 1} Musim`
                          : `Sisa ${sp.racesRemaining ?? 0} Seri`}{' '}
                        • Target: {sp.targetLabel}
                      </div>
                    </div>
                    <span className="rm-text-green rm-fin-amt-sm rm-u-tnum">
                      +{formatCompactCurrency(sp.basePerRace)}/GP
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="rm-section-title rm-fin-subhead">
              PEMASOK KOMPONEN PABRIKAN
            </div>
            <div className="rm-u-flex-col-sm">
              {RD_DEPARTMENTS.map((dept) => {
                const sup = partSuppliers[dept.id];
                return (
                  <div key={dept.id} className="rm-fin-row">
                    <span className="rm-u-text-sub">{dept.shortLabel}</span>
                    <span className={`rm-fin-supplier-val ${sup ? 'rm-u-heading' : 'rm-u-text-sub-muted'}`}>
                      {sup
                        ? `${sup.supplierName} (Spec ${sup.specStat} • Musim ${sup.contractSeason || season})`
                        : 'In-House / Bawaan'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rm-card rm-work-panel">
            <div className="rm-section-head">
              <h2 className="rm-section-title">BUKU BESAR TRANSAKSI TIM</h2>
              <div className="rm-u-flex-row-sm">
                {[
                  { id: 'all', label: 'Semua' },
                  { id: 'income', label: 'Masuk' },
                  { id: 'expense', label: 'Keluar' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLedgerFilter(f.id)}
                    className={`rm-btn ${ledgerFilter === f.id ? 'rm-btn-primary' : 'rm-btn-outline'} rm-u-btn-xs`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rm-fin-totals rm-u-tnum">
              <span>
                Total Masuk: <strong className="rm-text-green">{formatCompactCurrency(teamInflow)}</strong>
              </span>
              <span>
                Total Keluar: <strong className="rm-text-red">{formatCompactCurrency(teamOutflow)}</strong>
              </span>
            </div>

            <div className="rm-fin-ledger-list is-compact">
              {filteredTeamTxs.length === 0 ? (
                <div className="rm-fin-row rm-u-text-sub-muted">
                  Belum ada transaksi tim tercatat.
                </div>
              ) : (
                filteredTeamTxs.map((tx) => (
                  <div key={tx.id} className="rm-fin-row">
                    <div className="rm-u-min-w-0">
                      <div className="rm-fin-tx-label">{tx.label}</div>
                      <div className="rm-u-text-meta">Pekan {tx.week}</div>
                    </div>
                    <span className={`${tx.type === 'income' ? 'rm-text-green' : 'rm-text-red'} rm-fin-amt-sm rm-u-tnum`}>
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
        <div className="rm-u-flex-wrap">
          <span className="rm-tag rm-tag-success rm-u-tnum">
            Kas Likuid: {formatCurrency(funds)}
          </span>
          <span className="rm-tag rm-tag-warning rm-u-tnum">
            Total Net Worth: {formatCurrency(totalNetWorth)}
          </span>
        </div>
      </div>

      {/* 4-Column Synchronized Cashflow KPIs */}
      <div className="rm-grid-4 rm-u-mb-16">
        <div className="rm-stat-card rm-work-panel">
          <div className="rm-stat-chip-label">Proyeksi Inflow / Seri GP</div>
          <div className="rm-text-green rm-fin-kpi-val rm-u-tnum">
            +{formatCurrency(gpFin.grossRevenue)}
          </div>
          <div className="rm-u-text-sub">
            Izin, Tiket, Hak Siar, Grid &amp; Luxury Tax
          </div>
        </div>

        <div className="rm-stat-card rm-work-panel">
          <div className="rm-stat-chip-label">Beban Operasional / Seri GP</div>
          <div className="rm-text-red rm-fin-kpi-val rm-u-tnum">
            -{formatCurrency(gpFin.operatingCost)}
          </div>
          <div className="rm-u-text-sub">
            Stewards ({regulations.scrutineeringStrictness || 'Strict'}) &amp; Logistik {gpFin.activeTeamsCount} Tim
          </div>
        </div>

        <div className="rm-stat-card rm-work-panel">
          <div className="rm-stat-chip-label">Estimasi Laba Bersih / Seri</div>
          <div className={`${gpFin.netProfit >= 0 ? 'rm-text-yellow' : 'rm-text-red'} rm-fin-kpi-val rm-u-tnum`}>
            {gpFin.netProfit >= 0 ? '+' : ''}
            {formatCurrency(gpFin.netProfit)}
          </div>
          <div className="rm-u-text-sub">
            Margin per seri Season Race tuntas
          </div>
        </div>

        <div className="rm-stat-card rm-work-panel">
          <div className="rm-stat-chip-label">
            Proyeksi Sisa Musim ({remainingRounds}/{totalRounds} Seri)
          </div>
          <div className="rm-text-blue rm-fin-kpi-val rm-u-tnum">
            {projectedSeasonRemainingNet >= 0 ? '+' : ''}
            {formatCompactCurrency(projectedSeasonRemainingNet)}
          </div>
          <div className="rm-u-text-sub">
            Berdasarkan kalender Musim {season} aktif
          </div>
        </div>
      </div>

      {/* Active Gameplay Economic Drivers Strip */}
      <div className="rm-card rm-work-panel rm-fin-drivers-strip">
        <div className="rm-fin-drivers-list rm-u-tnum">
          <span>
            Reputasi: <strong className="rm-u-heading">{reputation}%</strong>
          </span>
          <span>
            Basis Fans: <strong className="rm-u-heading">{(fans || 0).toLocaleString()}</strong>{' '}
            ({gpFin.audienceFactor}x Tiket/TV)
          </span>
          <span>
            TV Regulasi: <strong className="rm-u-heading">{gpFin.tvBonusMultiplier}x</strong>
          </span>
          <span>
            Cost Cap: <strong className="rm-u-heading">{regulations.costCapModel}</strong>
          </span>
          <span>
            Grid Aktif: <strong className="rm-u-heading">{gpFin.activeTeamsCount} Tim</strong>
          </span>
        </div>
        <span className="rm-tag rm-tag-info">
          Single Race &amp; Test Session tidak mengubah kas liga
        </span>
      </div>

      <div className="rm-grid-2">
        {/* Kolom 1: Rincian Arus Kas per Seri, Portofolio Tim & Denda Scrutineering */}
        <div className="rm-u-flex-col-lg">
          <div className="rm-card rm-work-panel">
            <div className="rm-section-head">
              <h2 className="rm-section-title">PROYEKSI ARUS KAS PER SERI SEASON RACE</h2>
              <Link to="/regulations" className="rm-inline-link">
                <span>Atur Regulasi</span>
                <Icon name="arrow-right" size={12} />
              </Link>
            </div>

            <div className="rm-u-flex-col-md">
              <div className="rm-fin-row">
                <div>
                  <div className="rm-u-card-title-sm">
                    Biaya Izin Tuan Rumah (Sanctioning Fee)
                  </div>
                  <div className="rm-u-text-meta">
                    Kontrak penyelenggaraan sirkuit (terpotong jika Red Flag &lt;50% jarak)
                  </div>
                </div>
                <div className="rm-text-green rm-u-amount-md">
                  +{formatCurrency(gpFin.sanctionFee)}
                </div>
              </div>

              <div className="rm-fin-row">
                <div>
                  <div className="rm-u-card-title-sm">
                    Hak Siar TV &amp; Streaming Global
                  </div>
                  <div className="rm-u-text-meta">
                    Skala mesin/regulasi ({gpFin.tvBonusMultiplier}x) × penonton ({gpFin.audienceFactor}x)
                  </div>
                </div>
                <div className="rm-text-green rm-u-amount-md">
                  +{formatCurrency(gpFin.tvBonus)}
                </div>
              </div>

              <div className="rm-fin-row">
                <div>
                  <div className="rm-u-card-title-sm">
                    Bagi Hasil Tiket Penonton
                  </div>
                  <div className="rm-u-text-meta">
                    Mengikuti pertumbuhan basis penggemar &amp; reputasi asosiasi ({gpFin.audienceFactor}x)
                  </div>
                </div>
                <div className="rm-text-green rm-u-amount-md">
                  +{formatCurrency(gpFin.ticketGate)}
                </div>
              </div>

              <div className="rm-fin-row">
                <div>
                  <div className="rm-u-card-title-sm">
                    Iuran Lisensi Grid Tim
                  </div>
                  <div className="rm-u-text-meta">
                    $300,000 × {gpFin.activeTeamsCount} tim aktif di grid
                  </div>
                </div>
                <div className="rm-text-green rm-u-amount-md">
                  +{formatCurrency(gpFin.franchiseFee)}
                </div>
              </div>

              <div className="rm-fin-row">
                <div>
                  <div className="rm-u-card-title-sm">
                    Pajak Kemewahan (Luxury Tax 15%)
                  </div>
                  <div className="rm-u-text-meta">
                    {gpFin.luxuryTax > 0
                      ? `Aktif atas tim melebihi batas $${regulations.budgetCapMillions ?? 135}M`
                      : 'Nol — aktifkan Soft Cost Cap atau turunkan batas budget'}
                  </div>
                </div>
                <div className={`${gpFin.luxuryTax > 0 ? 'rm-text-green' : 'rm-u-text-sub-muted'} rm-u-amount-md rm-u-tnum`}>
                  +{formatCurrency(gpFin.luxuryTax)}
                </div>
              </div>

              <div className="rm-fin-row">
                <div>
                  <div className="rm-u-card-title-sm">
                    Operasional Stewards &amp; Logistik Safety
                  </div>
                  <div className="rm-u-text-meta">
                    Stewards {formatCompactCurrency(gpFin.stewardsCost)} + Safety/Grid {formatCompactCurrency(gpFin.safetyLogisticsCost)}
                  </div>
                </div>
                <div className="rm-text-red rm-u-amount-md">
                  -{formatCurrency(gpFin.operatingCost)}
                </div>
              </div>
            </div>
          </div>

          {/* Portofolio Aset Waralaba Tim & Potensi Denda Investigasi */}
          <div className="rm-card rm-work-panel">
            <div className="rm-section-head">
              <h2 className="rm-section-title">ASET TIM &amp; POTENSI DENDA SIDANG</h2>
              <Link to="/teams" className="rm-inline-link">
                <span>Kelola Tim</span>
                <Icon name="arrow-right" size={12} />
              </Link>
            </div>

            {ownedPortfolio.length === 0 ? (
              <div className="rm-report-box rm-u-mb-12">
                Asosiasi belum memiliki franchise tim sendiri. Akuisisi tim di halaman <strong>Tim &amp; Grid</strong> untuk membangun ekuitas aset.
              </div>
            ) : (
              <div className="rm-u-flex-col-md rm-u-mb-12">
                {ownedPortfolio.map(({ team, resale }) => (
                  <div
                    key={team.id}
                    className="rm-hairline-row"
                  >
                    <div className="rm-fin-portfolio-left">
                      <TeamLogo teamId={team.id} teamName={team.name} color={team.color} size={30} />
                      <div className="rm-u-min-w-0">
                        <div className="rm-u-card-title-sm">
                          {team.name}
                        </div>
                        <div className="rm-u-text-meta">
                          {resale.canSell
                            ? `Siap Divestasi${resale.standingBonusPct > 0 ? ` (+${resale.standingBonusPct}% Bonus Klasemen)` : ''}`
                            : `Masa Tahan Anti-Flip: ${resale.cooldownRemaining} seri lagi`}
                        </div>
                      </div>
                    </div>
                    <div className="rm-text-yellow rm-fin-amt-sm rm-u-tnum">
                      {formatCurrency(resale.resalePrice)}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="rm-fin-fines-row">
              <div>
                <div className="rm-u-card-title-sm">
                  Potensi Denda Sidang Scrutineering ({openIssues.length} Kasus Aktif)
                </div>
                <div className="rm-u-text-meta">
                  Dapat ditagih saat menjatuhkan vonis denda di halaman Investigasi
                </div>
              </div>
              <div className="rm-fin-fines-right">
                <span className="rm-text-green rm-u-amount-md rm-u-tnum">
                  +{formatCompactCurrency(potentialFinesPool)}
                </span>
                <Link to="/investigations" className="rm-btn rm-btn-outline rm-u-btn-xs">
                  Sidang
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Kolom 2: Buku Besar Transaksi */}
        <div className="rm-card rm-work-panel">
          <div className="rm-section-head">
            <h2 className="rm-section-title">BUKU BESAR TRANSAKSI (AUDIT LEDGER)</h2>
            <span className="rm-tag rm-tag-info rm-u-tnum">{allTransactions.length} Mutasi</span>
          </div>

          <div className="rm-fin-filter-bar">
            <div className="rm-fin-totals-inline rm-u-tnum">
              <span>
                Total Masuk: <strong className="rm-text-green">+{formatCompactCurrency(cumulativeRecordedInflow)}</strong>
              </span>
              <span>
                Total Keluar: <strong className="rm-text-red">-{formatCompactCurrency(cumulativeRecordedOutflow)}</strong>
              </span>
            </div>

            <div className="rm-u-flex-row-sm">
              {[
                { id: 'all', label: 'Semua' },
                { id: 'income', label: 'Pemasukan' },
                { id: 'expense', label: 'Pengeluaran' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLedgerFilter(tab.id)}
                  className={`rm-btn ${ledgerFilter === tab.id ? 'rm-btn-primary' : 'rm-btn-outline'} rm-u-btn-xs`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rm-fin-ledger-list">
            {filteredTransactions.length === 0 ? (
              <div className="rm-report-box">
                Belum ada transaksi tercatat pada filter ini.
              </div>
            ) : (
              filteredTransactions.map((tx) => (
                <div key={tx.id} className="rm-hairline-row">
                  <div className="rm-u-min-w-0">
                    <div className="rm-fin-tx-label">
                      {tx.label}
                    </div>
                    <div className="rm-u-text-meta">
                      Pekan {tx.week}
                    </div>
                  </div>

                  <div className={`${tx.type === 'income' ? 'rm-text-green' : 'rm-text-red'} rm-u-amount-md rm-u-tnum`}>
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
