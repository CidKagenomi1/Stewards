import React, { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../../store/useRaceManagerStore.js';
import { MAX_ACTIVE_GRID_TEAMS } from '../../../store/initialState.js';
import Icon from '../../../components/common/Icon.jsx';
import TeamLogo from '../../../components/common/TeamLogo.jsx';
import ConfirmModal from '../../../components/common/ConfirmModal.jsx';
import { formatCurrency, formatCompactCurrency } from '../../../utils/formatters.js';
import { getTeamResaleInfo } from '../../../engine/raceSimulationEngine.js';
import {
  getSisterTeamRdSynergy,
  CUSTOM_TEAM_FOUNDING_FEE,
  CUSTOM_TEAM_BUDGET_TIERS,
} from '../../../engine/teamPrincipalEngine.js';
import {
  CUSTOM_TEAM_COUNTRIES,
  CUSTOM_TEAM_LIVERY_COLORS,
  pickRandomUnusedTeamName,
  pickRandomCountry,
} from '../../../domain/customTeamPresets.js';

function getAverageCarPerf(team) {
  const perf = team?.performance;
  if (!perf) return 0;
  const vals = [perf.engine, perf.aero, perf.reliability, perf.chassis].filter((v) =>
    Number.isFinite(v)
  );
  if (vals.length === 0) return 0;
  return Math.round(vals.reduce((sum, v) => sum + v, 0) / vals.length);
}

export default function TeamPortfolioTab() {
  const {
    teams,
    managedTeamId,
    funds,
    racesCompleted,
    constructorStandings,
    buyTeam,
    sellTeam,
    foundCustomTeam,
    setManagedTeam,
  } = useRaceManagerStore(
    useShallow((state) => ({
      teams: state.teams || [],
      managedTeamId: state.managedTeamId,
      funds: state.funds ?? 0,
      racesCompleted: state.racesCompleted ?? 0,
      constructorStandings: state.constructorStandings || [],
      buyTeam: state.buyTeam,
      sellTeam: state.sellTeam,
      foundCustomTeam: state.foundCustomTeam,
      setManagedTeam: state.setManagedTeam,
    }))
  );

  const [marketFilter, setMarketFilter] = useState('all'); // 'all' | 'active' | 'reserve'
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [customName, setCustomName] = useState(() =>
    pickRandomUnusedTeamName(teams)
  );
  const [customCountry, setCustomCountry] = useState('Indonesia');
  const [customColor, setCustomColor] = useState(CUSTOM_TEAM_LIVERY_COLORS[0]);
  const [customBudgetTier, setCustomBudgetTier] = useState('standard');
  const [activateOnGrid, setActivateOnGrid] = useState(true);
  const [createError, setCreateError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [confirmState, setConfirmState] = useState(null); // { type: 'buy' | 'sell', team, resale? }

  const ownedTeams = useMemo(
    () => teams.filter((t) => t && t.isOwnedByPlayer),
    [teams]
  );
  const managedTeam =
    ownedTeams.find((t) => t.id === managedTeamId) || ownedTeams[0] || null;
  const activeGridCount = useMemo(
    () => teams.filter((t) => t && t.licenseActive).length,
    [teams]
  );

  const ownedPortfolio = useMemo(
    () =>
      ownedTeams.map((team) => {
        const standingIdx = constructorStandings.findIndex((c) => c.teamId === team.id);
        const standing = standingIdx >= 0 ? constructorStandings[standingIdx] : null;
        return {
          team,
          resale: getTeamResaleInfo(team, racesCompleted, constructorStandings),
          standingLabel:
            standingIdx >= 0 ? `P${standingIdx + 1} · ${standing?.points ?? 0} pts` : 'Cadangan',
          avgPerf: getAverageCarPerf(team),
        };
      }),
    [ownedTeams, racesCompleted, constructorStandings]
  );

  const totalEquity = ownedPortfolio.reduce(
    (sum, item) => sum + (item.resale.resalePrice || 0),
    0
  );
  const totalNetWorth = (funds || 0) + totalEquity;
  const sisterSynergy = getSisterTeamRdSynergy(managedTeam, teams);

  const marketTeams = useMemo(() => {
    const forSale = teams.filter((t) => t && !t.isOwnedByPlayer && t.forSale);
    if (marketFilter === 'active') return forSale.filter((t) => t.licenseActive);
    if (marketFilter === 'reserve') return forSale.filter((t) => !t.licenseActive);
    return forSale;
  }, [teams, marketFilter]);

  const forSaleCounts = useMemo(() => {
    const forSale = teams.filter((t) => t && !t.isOwnedByPlayer && t.forSale);
    return {
      all: forSale.length,
      active: forSale.filter((t) => t.licenseActive).length,
      reserve: forSale.filter((t) => !t.licenseActive).length,
    };
  }, [teams]);

  const selectedTierConfig =
    CUSTOM_TEAM_BUDGET_TIERS[customBudgetTier] || CUSTOM_TEAM_BUDGET_TIERS.standard;
  const customTotalCost = CUSTOM_TEAM_FOUNDING_FEE + selectedTierConfig.initialBudget;
  const canAffordCustomTeam = (funds || 0) >= customTotalCost;
  const canActivateNewOnGrid = activeGridCount < MAX_ACTIVE_GRID_TEAMS;

  const handleToggleCreateForm = () => {
    setCreateError(null);
    if (!showCreateForm) {
      setCustomName((prev) => prev || pickRandomUnusedTeamName(teams));
      setActivateOnGrid(activeGridCount < MAX_ACTIVE_GRID_TEAMS);
    }
    setShowCreateForm((prev) => !prev);
  };

  const handleRandomizeCustomTeam = () => {
    setCustomName(pickRandomUnusedTeamName(teams, customName));
    setCustomCountry(pickRandomCountry(customCountry));
    const nextColors = CUSTOM_TEAM_LIVERY_COLORS.filter((c) => c !== customColor);
    if (nextColors.length > 0) {
      setCustomColor(nextColors[Math.floor(Math.random() * nextColors.length)]);
    }
    setCreateError(null);
  };

  const handleSwitchTeam = (team) => {
    setManagedTeam(team.id);
    setFeedback({
      ok: true,
      text: `Beralih mengelola ${team.name}. Seluruh modul HQ kini menampilkan data tim ini.`,
    });
  };

  const handleCreateCustomTeam = (e) => {
    e.preventDefault();
    setCreateError(null);
    const trimmed = customName.trim();
    if (trimmed.length < 2) {
      setCreateError('Nama tim minimal 2 karakter.');
      return;
    }
    if (!canAffordCustomTeam) {
      setCreateError(
        `Kas Owner tidak cukup. Dibutuhkan ${formatCompactCurrency(customTotalCost)}.`
      );
      return;
    }

    const res = foundCustomTeam({
      name: trimmed,
      country: customCountry,
      color: customColor,
      budgetTier: customBudgetTier,
      activateOnGrid: canActivateNewOnGrid && activateOnGrid,
    });

    if (!res?.ok) {
      setCreateError(res?.reason || 'Gagal mendirikan tim kustom.');
      return;
    }

    setShowCreateForm(false);
    setCustomName(pickRandomUnusedTeamName([...teams, res.team].filter(Boolean)));
    setFeedback({
      ok: true,
      text: res.activatedOnGrid
        ? `${res.team?.name || trimmed} resmi berdiri dan aktif di grid balap!`
        : `${res.team?.name || trimmed} resmi berdiri dan masuk daftar cadangan.`,
    });
  };

  const handleConfirmAction = () => {
    if (!confirmState) return;
    const { type, team, resale } = confirmState;
    setConfirmState(null);

    if (type === 'buy') {
      const ok = buyTeam(team.id);
      if (ok) {
        setFeedback({
          ok: true,
          text: `Akuisisi ${team.name} selesai (${formatCompactCurrency(team.askingPrice || 0)}). Tim aktif berpindah ke ${team.name}.`,
        });
      } else {
        setFeedback({
          ok: false,
          text: `Gagal mengakuisisi ${team.name}. Pastikan Kas Owner mencukupi.`,
        });
      }
      return;
    }

    if (type === 'sell') {
      const ok = sellTeam(team.id);
      if (ok) {
        setFeedback({
          ok: true,
          text: `${team.name} berhasil didivestasi senilai ${formatCompactCurrency(resale?.resalePrice || 0)}. Dana masuk ke Kas Owner.`,
        });
      } else {
        setFeedback({
          ok: false,
          text: `Gagal menjual ${team.name}. Periksa masa tahan anti-flip tim.`,
        });
      }
    }
  };

  return (
    <div className="rm-u-flex-col-lg">
      {/* 4-Column Holding KPI Strip */}
      <div className="rm-grid-4">
        <div className="rm-stat-card rm-work-panel">
          <div className="rm-stat-chip-label">Kas Owner / Korporasi</div>
          <div className="rm-text-green rm-u-stat-val-lg rm-u-tnum">
            {formatCompactCurrency(funds)}
          </div>
          <div className="rm-u-text-meta">
            Dana akuisisi &amp; ekspansi tim
          </div>
        </div>

        <div className="rm-stat-card rm-work-panel">
          <div className="rm-stat-chip-label">Valuasi Aset Tim</div>
          <div className="rm-text-yellow rm-u-stat-val-lg rm-u-tnum">
            {formatCompactCurrency(totalEquity)}
          </div>
          <div className="rm-u-text-meta rm-u-tnum">
            Estimasi nilai jual {ownedTeams.length} waralaba
          </div>
        </div>

        <div className="rm-stat-card rm-work-panel">
          <div className="rm-stat-chip-label">Total Net Worth</div>
          <div className="rm-text-blue rm-u-stat-val-lg rm-u-tnum">
            {formatCompactCurrency(totalNetWorth)}
          </div>
          <div className="rm-u-text-meta">
            Kas Owner + ekuitas tim
          </div>
        </div>

        <div className="rm-stat-card rm-work-panel">
          <div className="rm-stat-chip-label">Kepemilikan &amp; Sinergi</div>
          <div className="rm-u-heading rm-u-stat-val-lg rm-u-tnum">
            {ownedTeams.length} Tim
          </div>
          <div className="rm-u-text-meta">
            {sisterSynergy.active
              ? `Sinergi aktif (diskon R&D -${Math.round(sisterSynergy.costDiscountPct * 100)}%)`
              : 'Miliki ≥ 2 tim aktif untuk sinergi'}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`rm-fin-feedback ${feedback.ok ? 'is-ok' : 'is-err'} rm-pf-feedback`}
          aria-live="polite"
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            className="rm-btn rm-btn-ghost rm-u-btn-xs"
            onClick={() => setFeedback(null)}
          >
            Tutup
          </button>
        </div>
      )}

      {/* Owned Franchise Portfolio */}
      <section className="rm-card rm-work-panel" aria-label="Portofolio Tim Milik Sendiri">
        <div className="rm-section-head">
          <div>
            <h2 className="rm-section-title rm-fin-title-flush">PORTOFOLIO TIM MILIK SENDIRI</h2>
            <div className="rm-fin-sub">
              Beralih tim aktif kapan saja atau divestasi franchise setelah masa tahan anti-flip selesai.
            </div>
          </div>
          <span className="rm-tag rm-tag-info rm-u-tnum">
            {ownedTeams.length} Dimiliki
          </span>
        </div>

        {ownedTeams.length > 1 && sisterSynergy.active && (
          <div className="rm-pf-synergy-box">
            <div className="rm-pf-synergy-title">
              <Icon name="zap" size={14} className="rm-text-yellow" />
              <span>Sister Team Synergy Aktif</span>
            </div>
            <p className="rm-pf-synergy-copy rm-u-tnum">
              Terhubung dengan <strong>{sisterSynergy.sisterTeamNames.join(', ')}</strong>: diskon
              biaya R&amp;D -{Math.round(sisterSynergy.costDiscountPct * 100)}%, korelasi terowongan
              angin +{Math.round(sisterSynergy.correlationBonus * 100)}%
              {sisterSynergy.durationReduction > 0
                ? `, durasi R&D -${sisterSynergy.durationReduction} pekan`
                : ''}
              , diskon <strong>30% Customer Parts</strong> di Laboratory, serta transfer pembalap
              internal di Kontrak &amp; Sponsor.
            </p>
          </div>
        )}

        <div className="rm-pf-list">
          {ownedPortfolio.map(({ team, resale, standingLabel, avgPerf }) => {
            const isActive = managedTeam?.id === team.id;
            return (
              <div
                key={team.id}
                className={`rm-pf-item ${isActive ? 'is-active' : ''}`}
              >
                <div className="rm-pf-item-main">
                  <TeamLogo
                    teamId={team.id}
                    teamName={team.name}
                    color={team.color}
                    size={36}
                  />
                  <div className="rm-u-min-w-0">
                    <div className="rm-pf-item-head">
                      <span className="rm-pf-team-name">{team.name}</span>
                      {isActive && (
                        <span className="rm-tag rm-tag-success">Tim Aktif</span>
                      )}
                      <span className={`rm-tag ${team.licenseActive ? 'rm-tag-info' : 'rm-tag-warning'}`}>
                        {team.licenseActive ? 'Grid Aktif' : 'Cadangan'}
                      </span>
                    </div>
                    <div className="rm-pf-item-meta rm-u-tnum">
                      <span>Tier {team.tier || 'Privateer'}</span>
                      <span>{standingLabel}</span>
                      <span>OVR {avgPerf}</span>
                      <span>Kas Tim {formatCompactCurrency(team.budget ?? 0)}</span>
                    </div>
                  </div>
                </div>

                <div className="rm-pf-item-right">
                  <div className="rm-pf-price-block rm-u-tnum">
                    <span className="rm-pf-price-label">Nilai Jual Kembali</span>
                    <strong className="rm-text-yellow rm-pf-price-val">
                      {formatCurrency(resale.resalePrice)}
                    </strong>
                    <span className="rm-pf-price-sub">
                      {resale.canSell
                        ? resale.standingBonusPct > 0
                          ? `Siap jual (+${resale.standingBonusPct}% bonus)`
                          : 'Siap didivestasi'
                        : `Cooldown ${resale.cooldownRemaining} seri`}
                    </span>
                  </div>

                  <div className="rm-pf-actions">
                    {!isActive && (
                      <button
                        type="button"
                        className="rm-btn rm-btn-outline rm-u-btn-xs"
                        onClick={() => handleSwitchTeam(team)}
                      >
                        Kelola Tim
                      </button>
                    )}
                    <button
                      type="button"
                      className="rm-btn rm-btn-danger rm-u-btn-xs"
                      disabled={!resale.canSell}
                      title={
                        resale.canSell
                          ? `Jual ${team.name}`
                          : `Masa tahan anti-flip tersisa ${resale.cooldownRemaining} seri`
                      }
                      onClick={() => setConfirmState({ type: 'sell', team, resale })}
                    >
                      Jual Tim
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Acquisition Market & Custom Team Founding */}
      <section className="rm-card rm-work-panel" aria-label="Bursa Akuisisi dan Tim Kustom">
        <div className="rm-section-head">
          <div>
            <h2 className="rm-section-title rm-fin-title-flush">
              BURSA AKUISISI &amp; EKSPANSI TIM
            </h2>
            <div className="rm-fin-sub rm-u-tnum">
              Grid aktif terisi {activeGridCount}/{MAX_ACTIVE_GRID_TEAMS} tim • Kas Owner:{' '}
              {formatCompactCurrency(funds)}
            </div>
          </div>

          <button
            type="button"
            className={`rm-btn ${showCreateForm ? 'rm-btn-outline' : 'rm-btn-primary'} rm-u-btn-sm`}
            onClick={handleToggleCreateForm}
          >
            <Icon name={showCreateForm ? 'x' : 'plus'} size={14} />
            <span>{showCreateForm ? 'Tutup Form' : 'Dirikan Tim Kustom'}</span>
          </button>
        </div>

        {showCreateForm && (
          <form className="rm-pf-create-panel" onSubmit={handleCreateCustomTeam}>
            <div className="rm-pf-create-head">
              <div>
                <h3 className="rm-pf-create-title">PENDIRIAN TIM KUSTOM BARU</h3>
                <p className="rm-fin-sub">
                  Biaya lisensi FIA {formatCompactCurrency(CUSTOM_TEAM_FOUNDING_FEE)} ditambah modal
                  awal operasional tim.
                </p>
              </div>
              <button
                type="button"
                className="rm-btn rm-btn-outline rm-u-btn-xs"
                onClick={handleRandomizeCustomTeam}
              >
                <Icon name="dice" size={13} />
                <span>Acak Identitas</span>
              </button>
            </div>

            <div className="rm-pf-form-grid">
              <label className="rm-pf-field">
                <span className="rm-pf-field-label">Nama Tim</span>
                <input
                  type="text"
                  className="rm-input"
                  maxLength={36}
                  placeholder="Contoh: Nusantara GP"
                  value={customName}
                  onChange={(e) => {
                    setCustomName(e.target.value);
                    setCreateError(null);
                  }}
                />
              </label>

              <label className="rm-pf-field">
                <span className="rm-pf-field-label">Negara Asal</span>
                <select
                  className="rm-input"
                  value={customCountry}
                  onChange={(e) => setCustomCountry(e.target.value)}
                >
                  {CUSTOM_TEAM_COUNTRIES.map((country) => (
                    <option key={country} value={country}>
                      {country}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="rm-pf-field">
              <span className="rm-pf-field-label">Warna Livery Utama</span>
              <div className="rm-pf-swatches">
                {CUSTOM_TEAM_LIVERY_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Pilih warna ${hex}`}
                    className={`rm-pf-swatch ${customColor.toLowerCase() === hex.toLowerCase() ? 'is-selected' : ''}`}
                    style={{ backgroundColor: hex }}
                    onClick={() => setCustomColor(hex)}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Pilih warna livery kustom"
                  className="rm-pf-color-input"
                  value={customColor}
                  onChange={(e) => setCustomColor(e.target.value)}
                />
              </div>
            </div>

            <div className="rm-pf-field">
              <span className="rm-pf-field-label">Paket Modal Awal Tim</span>
              <div className="rm-pf-tier-grid">
                {Object.values(CUSTOM_TEAM_BUDGET_TIERS).map((tier) => {
                  const selected = customBudgetTier === tier.id;
                  const tierTotal = CUSTOM_TEAM_FOUNDING_FEE + tier.initialBudget;
                  const tierPerf = Math.round(
                    (tier.performance.engine +
                      tier.performance.aero +
                      tier.performance.reliability +
                      tier.performance.chassis) /
                      4
                  );
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => setCustomBudgetTier(tier.id)}
                      className={`rm-pf-tier-btn ${selected ? 'is-selected' : ''}`}
                    >
                      <div className="rm-pf-tier-head">
                        <strong>{tier.label}</strong>
                        <span className="rm-u-tnum">OVR {tierPerf}</span>
                      </div>
                      <span className="rm-pf-tier-meta rm-u-tnum">
                        Kas Tim {formatCompactCurrency(tier.initialBudget)}
                      </span>
                      <span className="rm-pf-tier-meta rm-u-tnum">
                        Total {formatCompactCurrency(tierTotal)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="rm-pf-checkbox-row">
              <input
                type="checkbox"
                checked={canActivateNewOnGrid && activateOnGrid}
                disabled={!canActivateNewOnGrid}
                onChange={(e) => setActivateOnGrid(e.target.checked)}
              />
              <span>
                {canActivateNewOnGrid
                  ? `Langsung aktifkan ke grid balap (${activeGridCount}/${MAX_ACTIVE_GRID_TEAMS} terisi) & rekrut 2 Free Agent perdana.`
                  : `Grid penuh (${activeGridCount}/${MAX_ACTIVE_GRID_TEAMS}). Tim baru akan masuk daftar cadangan terlebih dahulu.`}
              </span>
            </label>

            <div className="rm-pf-cost-summary rm-u-tnum">
              <div className="rm-pf-cost-row">
                <span>Lisensi Entry FIA</span>
                <strong>{formatCompactCurrency(CUSTOM_TEAM_FOUNDING_FEE)}</strong>
              </div>
              <div className="rm-pf-cost-row">
                <span>Modal Awal Tim</span>
                <strong>{formatCompactCurrency(selectedTierConfig.initialBudget)}</strong>
              </div>
              <div className="rm-pf-cost-row is-total">
                <span>Total Biaya (Saldo {formatCompactCurrency(funds)})</span>
                <strong className={canAffordCustomTeam ? 'rm-text-green' : 'rm-text-red'}>
                  {formatCompactCurrency(customTotalCost)}
                </strong>
              </div>
            </div>

            {createError && (
              <div className="rm-fin-feedback is-err">{createError}</div>
            )}

            <div className="rm-pf-form-actions">
              <button
                type="button"
                className="rm-btn rm-btn-outline rm-u-btn-sm"
                onClick={() => setShowCreateForm(false)}
              >
                Batal
              </button>
              <button
                type="submit"
                className="rm-btn rm-btn-primary rm-u-btn-sm"
                disabled={!canAffordCustomTeam || customName.trim().length < 2}
              >
                <Icon name="check" size={14} />
                <span>Dirikan Tim ({formatCompactCurrency(customTotalCost)})</span>
              </button>
            </div>
          </form>
        )}

        <div className="rm-pf-filter-bar" role="tablist" aria-label="Filter tim dijual">
          {[
            { id: 'all', label: `Semua Dijual (${forSaleCounts.all})` },
            { id: 'active', label: `Grid Aktif (${forSaleCounts.active})` },
            { id: 'reserve', label: `Cadangan (${forSaleCounts.reserve})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={marketFilter === tab.id}
              onClick={() => setMarketFilter(tab.id)}
              className={`rm-btn ${marketFilter === tab.id ? 'rm-btn-primary' : 'rm-btn-outline'} rm-u-btn-xs`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {marketTeams.length === 0 ? (
          <div className="rm-fin-row rm-u-text-sub-muted">
            Tidak ada tim tersedia pada kategori filter ini.
          </div>
        ) : (
          <div className="rm-pf-list">
            {marketTeams.map((team) => {
              const askingPrice = team.askingPrice || 0;
              const canAfford = (funds || 0) >= askingPrice;
              const avgPerf = getAverageCarPerf(team);
              return (
                <div key={team.id} className="rm-pf-item">
                  <div className="rm-pf-item-main">
                    <TeamLogo
                      teamId={team.id}
                      teamName={team.name}
                      color={team.color}
                      size={34}
                    />
                    <div className="rm-u-min-w-0">
                      <div className="rm-pf-item-head">
                        <span className="rm-pf-team-name">{team.name}</span>
                        <span className={`rm-tag ${team.licenseActive ? 'rm-tag-info' : 'rm-tag-warning'}`}>
                          {team.licenseActive ? 'Grid Aktif' : 'Cadangan'}
                        </span>
                      </div>
                      <div className="rm-pf-item-meta rm-u-tnum">
                        <span>{team.country || 'Internasional'}</span>
                        <span>Tier {team.tier || 'Privateer'}</span>
                        <span>OVR {avgPerf}</span>
                        <span>Kas {formatCompactCurrency(team.budget ?? 0)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="rm-pf-item-right">
                    <div className="rm-pf-price-block rm-u-tnum">
                      <span className="rm-pf-price-label">Harga Akuisisi</span>
                      <strong className={canAfford ? 'rm-text-green rm-pf-price-val' : 'rm-text-red rm-pf-price-val'}>
                        {formatCurrency(askingPrice)}
                      </strong>
                      {!canAfford && (
                        <span className="rm-pf-price-sub">
                          Kurang {formatCompactCurrency(askingPrice - (funds || 0))}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      className="rm-btn rm-btn-primary rm-u-btn-xs"
                      disabled={!canAfford}
                      onClick={() => setConfirmState({ type: 'buy', team })}
                    >
                      Akuisisi Tim
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ConfirmModal
        isOpen={Boolean(confirmState)}
        title={
          confirmState?.type === 'sell'
            ? `Konfirmasi Divestasi ${confirmState.team.name}`
            : `Konfirmasi Akuisisi ${confirmState?.team?.name || ''}`
        }
        message={
          confirmState?.type === 'sell'
            ? `Anda akan menjual ${confirmState.team.name} seharga ${formatCurrency(confirmState.resale?.resalePrice || 0)} ke konsorsium swasta.${
                ownedTeams.length === 1
                  ? ' Ini adalah satu-satunya tim milik Anda — menjualnya akan mengembalikan peran Anda ke FIA Commissioner (Race Control).'
                  : ''
              }`
            : `Anda akan mengakuisisi ${confirmState?.team?.name || ''} seharga ${formatCurrency(confirmState?.team?.askingPrice || 0)} dari Kas Owner. Tim aktif di Team HQ akan berpindah ke tim ini.`
        }
        confirmLabel={confirmState?.type === 'sell' ? 'Ya, Jual Tim' : 'Ya, Akuisisi Tim'}
        cancelLabel="Batal"
        variant={confirmState?.type === 'sell' ? 'danger' : 'warning'}
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
