import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useSearchParams } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import RMLogo from '../common/RMLogo.jsx';
import Icon from '../common/Icon.jsx';
import TeamLogo from '../common/TeamLogo.jsx';
import { formatCurrency, formatCompactCurrency } from '../../utils/formatters.js';
import { getTeamPrincipalTeamState } from '../../domain/teamPrincipalState.js';
import {
  ALL_RD_DEPARTMENTS,
  MAX_PERFORMANCE_STAT,
  getTeamRdAllocationStatus,
  MAX_ACTIVE_TEAM_SPONSORS,
} from '../../engine/teamPrincipalEngine.js';
import {
  ensureTeamCarDesign,
  evaluateCarDesign,
  isEngineRdAllowedByRegulations,
} from '../../engine/rdDesignEngine.js';
import { buildTeamHqTabs, normalizeTeamHqTab } from './teamHqTabs.js';

function useNavData() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const store = useRaceManagerStore(
    useShallow((state) => ({
      funds: state.funds,
      reputation: state.reputation,
      issues: state.issues,
      isRacing: state.liveRace.isRacing,
      lap: state.liveRace.lap,
      totalLaps: state.liveRace.totalLaps,
      teams: state.teams || [],
      regulations: state.regulations || {},
      season: state.season || 1,
      teamPrincipalState: state.teamPrincipalState || {},
      constructorStandings: state.constructorStandings || [],
      setManagedTeam: state.setManagedTeam,
      managedTeam:
        (state.teams || []).find(
          (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
        ) || null,
      boardConfidence: state.managedTeamId
        ? getTeamPrincipalTeamState(state.teamPrincipalState, state.managedTeamId).boardConfidence
        : 80,
      rdQueueCount: (state.teamPrincipalState?.rdQueue || []).filter(
        (p) => !state.managedTeamId || p.teamId === state.managedTeamId
      ).length,
    }))
  );

  const isTeamPrincipal = Boolean(store.managedTeam);
  const teamScope = isTeamPrincipal
    ? getTeamPrincipalTeamState(store.teamPrincipalState, store.managedTeam.id)
    : null;
  const rdAlloc = isTeamPrincipal
    ? getTeamRdAllocationStatus(store.managedTeam, store.regulations, store.teams, store.season, teamScope)
    : { maxConcurrentSlots: 1 };
  const teamSponsorCount = isTeamPrincipal
    ? (store.teamPrincipalState.activeSponsors || []).filter((s) => s.teamId === store.managedTeam.id).length
    : 0;
  const lastRaceSummary = teamScope?.lastRaceSummary || null;
  const pressPending = Boolean(
    lastRaceSummary && (teamScope?.lastPressRound || 0) < lastRaceSummary.round
  );
  const activeIssuesCount = store.issues.filter((i) => i.status === 'investigating').length;
  const activeTeamHqTab = normalizeTeamHqTab(searchParams.get('tab'));
  const ownedTeams = store.teams.filter((t) => t.isOwnedByPlayer);
  const standingIdx = isTeamPrincipal
    ? store.constructorStandings.findIndex((c) => c.teamId === store.managedTeam.id)
    : -1;
  const standingEntry = standingIdx >= 0 ? store.constructorStandings[standingIdx] : null;
  const standingLabel =
    standingIdx >= 0 ? `P${standingIdx + 1} (${standingEntry?.points ?? 0} pts)` : 'Cadangan';
  const suspendedRaces = store.teamPrincipalState?.raceControlSuspendedRaces ?? 0;

  const tpItems = buildTeamHqTabs({
    academyDriverCount: (store.managedTeam?.academy?.drivers || []).length,
    academyMaxSlots: store.managedTeam?.academy?.maxSlots || 3,
    teamSponsorCount,
    maxSponsors: MAX_ACTIVE_TEAM_SPONSORS,
    rdQueueCount: store.rdQueueCount,
    rdMaxSlots: rdAlloc.maxConcurrentSlots,
    pressPending,
  }).map((tab) => ({
    key: tab.id,
    to: tab.to,
    label: tab.label,
    shortLabel: tab.shortLabel,
    iconName: tab.icon,
    badge: tab.badge,
    tier: ['overview', 'standings-specs', 'contracts', 'laboratory'].includes(tab.id)
      ? 'primary'
      : 'secondary',
    isActive:
      tab.id === 'standings-specs'
        ? location.pathname === '/tp/standings-specs'
        : location.pathname === '/hq' && activeTeamHqTab === tab.id,
  }));

  const rcItems = [
    {
      key: 'race-week',
      to: '/hq?hq=race',
      label: 'Race Week',
      shortLabel: store.isRacing ? 'Live GP' : 'Race Week',
      iconName: 'race-control',
      badge: null,
      tier: 'primary',
      isActive: location.pathname === '/hq',
    },
    {
      key: 'standings',
      to: '/standings',
      label: 'Klasemen',
      shortLabel: 'Klasemen',
      iconName: 'trophy',
      badge: null,
      tier: 'primary',
      isActive: location.pathname === '/standings',
    },
    {
      key: 'circuits',
      to: '/circuits',
      label: 'Sirkuit',
      shortLabel: 'Sirkuit',
      iconName: 'globe',
      badge: null,
      tier: 'primary',
      isActive: location.pathname === '/circuits',
    },
    {
      key: 'regulations',
      to: '/regulations',
      label: 'Regulasi',
      shortLabel: 'Regulasi',
      iconName: 'book',
      badge: null,
      tier: 'primary',
      isActive: location.pathname === '/regulations',
    },
    {
      key: 'specs',
      to: '/car-driver-specs',
      label: 'Spek',
      shortLabel: 'Spek',
      iconName: 'car',
      badge: null,
      tier: 'primary',
      isActive: location.pathname === '/car-driver-specs',
    },
    {
      key: 'teams',
      to: '/teams',
      label: 'Tim & Bursa',
      shortLabel: 'Tim',
      iconName: 'teams',
      badge: null,
      tier: 'secondary',
      isActive: location.pathname === '/teams',
    },
    {
      key: 'investigations',
      to: '/investigations',
      label: 'Scrutineering',
      shortLabel: 'Sidang',
      iconName: 'scrutineering',
      badge: activeIssuesCount > 0 ? activeIssuesCount : null,
      tier: 'secondary',
      isActive: location.pathname === '/investigations',
    },
    {
      key: 'finance',
      to: '/finance',
      label: 'Finansial',
      shortLabel: 'Finansial',
      iconName: 'finance',
      badge: null,
      tier: 'secondary',
      isActive: location.pathname === '/finance',
    },
  ];

  const navItems = isTeamPrincipal ? tpItems : rcItems;
  const primaryItems = navItems.filter((item) => item.tier === 'primary');
  const secondaryItems = navItems.filter((item) => item.tier === 'secondary');

  return {
    ...store,
    location,
    searchParams,
    setSearchParams,
    activeTeamHqTab,
    isTeamPrincipal,
    ownedTeams,
    standingLabel,
    suspendedRaces,
    activeIssuesCount,
    navItems,
    primaryItems,
    secondaryItems,
  };
}

/**
 * Stacked vertical broadcast menu (matching Main Menu hierarchy) rendered beside page content on desktop.
 */
export function SidebarMenu() {
  const {
    location,
    isTeamPrincipal,
    managedTeam,
    ownedTeams,
    standingLabel,
    suspendedRaces,
    setManagedTeam,
    primaryItems,
    secondaryItems,
  } = useNavData();

  return (
    <aside
      className="rm-side-menu"
      aria-label={isTeamPrincipal ? 'Menu Team Manager' : 'Menu Race Manager'}
    >
      <div className="rm-side-menu-top">
        {isTeamPrincipal && managedTeam ? (
          <div
            className="rm-side-team-crest"
            style={{ '--side-team-accent': managedTeam.color || 'var(--rm-red)' }}
          >
            <div className="rm-side-team-row">
              <TeamLogo
                teamId={managedTeam.id}
                teamName={managedTeam.name}
                color={managedTeam.color}
                size={34}
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="rm-side-team-name">{managedTeam.name}</div>
                <div className="rm-side-team-sub">
                  Tier {managedTeam.tier} · {standingLabel}
                </div>
              </div>
            </div>
            {suspendedRaces > 0 && (
              <span className="rm-side-team-alert">
                RC dibekukan ({suspendedRaces} seri)
              </span>
            )}
            {ownedTeams.length > 1 && (
              <select
                className="rm-input rm-side-team-select"
                aria-label="Pilih tim yang dikelola"
                value={managedTeam.id}
                onChange={(e) => setManagedTeam(e.target.value)}
              >
                {ownedTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
            <Link
              to="/hq?hq=team&tab=finance&sub=portfolio"
              className="rm-side-portfolio-link"
            >
              <Icon name="teams" size={13} />
              <span>
                {ownedTeams.length > 1
                  ? `Portofolio (${ownedTeams.length} Tim)`
                  : '+ Akuisisi / Jual Tim'}
              </span>
            </Link>
          </div>
        ) : (
          <div className="rm-side-menu-eyebrow">Race Manager</div>
        )}

        <nav className="rm-side-menu-group" aria-label="Menu Utama">
          {primaryItems.map((item) => (
            <Link
              key={item.key}
              to={item.to}
              className={`rm-side-item-primary ${item.isActive ? 'active' : ''}`}
              title={item.label}
            >
              <span className="rm-side-item-dot" aria-hidden="true" />
              <span className="rm-side-item-label">{item.label}</span>
              {item.badge !== null && <span className="rm-side-item-badge">{item.badge}</span>}
            </Link>
          ))}
        </nav>

        <div className="rm-side-menu-divider" aria-hidden="true" />

        <nav className="rm-side-menu-group rm-side-menu-group--secondary" aria-label="Menu Sekunder">
          {secondaryItems.map((item) => (
            <Link
              key={item.key}
              to={item.to}
              className={`rm-side-item-secondary ${item.isActive ? 'active' : ''}`}
              title={item.label}
            >
              <span className="rm-side-item-dot" aria-hidden="true" />
              <span className="rm-side-item-label">{item.label}</span>
              {item.badge !== null && <span className="rm-side-item-badge">{item.badge}</span>}
            </Link>
          ))}
        </nav>
      </div>

      <div className="rm-side-menu-footer" aria-label="Utilitas">
        <Link
          to="/settings"
          className={`rm-side-item-secondary ${location.pathname === '/settings' ? 'active' : ''}`}
        >
          <span className="rm-side-item-dot" aria-hidden="true" />
          <Icon name="settings" size={14} />
          <span className="rm-side-item-label">Setting</span>
        </Link>
        <Link to="/" className="rm-side-item-secondary">
          <span className="rm-side-item-dot" aria-hidden="true" />
          <Icon name="home" size={14} />
          <span className="rm-side-item-label">Main Menu</span>
        </Link>
      </div>
    </aside>
  );
}

/**
 * Slim top bar (brand + season badge on left, status chips on right) + mobile drawer & bottom tab bar.
 */
export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const {
    funds,
    reputation,
    isRacing,
    lap,
    totalLaps,
    season,
    managedTeam,
    ownedTeams,
    setManagedTeam,
    boardConfidence,
    standingLabel,
    location,
    searchParams,
    setSearchParams,
    activeTeamHqTab,
    regulations,
    teamPrincipalState,
    isTeamPrincipal,
    activeIssuesCount,
    navItems,
    primaryItems,
    secondaryItems,
  } = useNavData();

  const isOnLaboratory =
    isTeamPrincipal &&
    Boolean(managedTeam) &&
    location.pathname === '/hq' &&
    activeTeamHqTab === 'laboratory';

  const labDeptPills = useMemo(() => {
    if (!isOnLaboratory || !managedTeam) return [];
    const committedEval = evaluateCarDesign(ensureTeamCarDesign(managedTeam), regulations);
    const engineAllowed = isEngineRdAllowedByRegulations(regulations);
    const keys = engineAllowed
      ? ['aero', 'engine', 'reliability', 'system']
      : ['aero', 'reliability', 'system'];
    const activeLabView = searchParams.get('view');
    const isWorkbenchView = !activeLabView || activeLabView === 'workbench';
    const rawDept = searchParams.get('dept');
    const activeKey =
      rawDept === 'chassis'
        ? 'aero'
        : keys.includes(rawDept)
        ? rawDept
        : 'aero';
    const queue = (teamPrincipalState?.rdQueue || []).filter(
      (p) => p.teamId === managedTeam.id
    );

    return keys.map((deptId) => {
      const isAeroCombo = deptId === 'aero';
      const meta = ALL_RD_DEPARTMENTS.find((d) => d.id === deptId);
      const stat = isAeroCombo
        ? `${committedEval.dominantStats.aero ?? 0}/${committedEval.dominantStats.chassis ?? 0}`
        : deptId === 'system'
        ? `${committedEval.systemTelemetry.systemRating}/${MAX_PERFORMANCE_STAT}`
        : `${committedEval.dominantStats[deptId] ?? 0}/${MAX_PERFORMANCE_STAT}`;
      const busy = isAeroCombo
        ? queue.some((p) => p.department === 'aero' || p.department === 'chassis')
        : queue.some((p) => p.department === deptId);
      const hasGrey = isAeroCombo
        ? committedEval.greyAreaViolations.some(
            (v) => v.department === 'aero' || v.department === 'chassis'
          )
        : committedEval.greyAreaViolations.some((v) => v.department === deptId);

      return {
        id: deptId,
        label: isAeroCombo ? 'Aero & Sasis' : meta?.shortLabel || deptId,
        stat,
        busy,
        hasGrey,
        active: isWorkbenchView && activeKey === deptId,
      };
    });
  }, [isOnLaboratory, managedTeam, regulations, searchParams, teamPrincipalState?.rdQueue]);

  const handleSelectLabDept = (deptId) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('hq', 'team');
    nextParams.set('tab', 'laboratory');
    nextParams.set('dept', deptId);
    nextParams.set('view', 'workbench');
    setSearchParams(nextParams, { replace: true });
  };

  const topCashLabel = isTeamPrincipal ? 'Kas Tim' : 'Kas Asosiasi';
  const topCashValue = isTeamPrincipal ? managedTeam.budget ?? 0 : funds;
  const topTrustLabel = isTeamPrincipal ? 'Dewan Tim' : 'Integritas';
  const topTrustValue = isTeamPrincipal ? boardConfidence : reputation;
  const topTrustHealthy = isTeamPrincipal ? boardConfidence >= 70 : reputation >= 75;

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const primaryBottomKeys = isTeamPrincipal
    ? ['overview', 'standings-specs', 'laboratory', 'finance']
    : ['race-week', 'standings', 'regulations', 'teams'];
  const bottomNavItems = primaryBottomKeys
    .map((key) => navItems.find((n) => n.key === key))
    .filter(Boolean);
  const secondaryDrawerActive =
    secondaryItems.some((item) => item.isActive) || location.pathname === '/settings';
  const hasSecondaryAlert =
    isTeamPrincipal && secondaryItems.some((item) => item.badge === '!');

  return (
    <>
      <header className="rm-header-topbar">
        <div className="rm-topbar-inner">
          <NavLink to="/hq" className="rm-topbar-brand" aria-label="STEWARD Race Manager — Markas HQ">
            <RMLogo size={40} variant="emblem" tone="racing" />
            <div className="rm-brand-text-block">
              <RMLogo size={28} variant="wordmark" tone="chrome" />
            </div>
            <span className="rm-season-badge">{`S${String(season).padStart(2, '0')}`}</span>
          </NavLink>

          {isOnLaboratory && labDeptPills.length > 0 && (
            <nav
              className="rm-topbar-lab-nav"
              aria-label="Departemen Laboratory"
            >
              {labDeptPills.map((dept) => (
                <button
                  key={dept.id}
                  type="button"
                  aria-pressed={dept.active}
                  onClick={() => handleSelectLabDept(dept.id)}
                  className={`rm-topbar-lab-pill${dept.active ? ' is-active' : ''}`}
                  title={`${dept.label} (${dept.stat})${dept.busy ? ' — Riset aktif' : ''}${dept.hasGrey ? ' — Grey Area' : ' — Legal'}`}
                >
                  <span
                    className={`rm-topbar-lab-pip ${
                      dept.hasGrey
                        ? 'rm-topbar-lab-pip--grey'
                        : dept.busy
                        ? 'rm-topbar-lab-pip--busy'
                        : 'rm-topbar-lab-pip--legal'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{dept.label}</span>
                  <span className="rm-topbar-lab-stat">{dept.stat}</span>
                </button>
              ))}
            </nav>
          )}

          <div className="rm-topbar-stats">
            {isRacing && (
              <div className="rm-live-badge">
                <span className="rm-live-dot" />
                <span>
                  <span className="rm-hide-mobile">LIVE GP: </span>LAP {lap}/{totalLaps}
                </span>
              </div>
            )}

            <div className="rm-stat-chip">
              <Icon name="dollar" size={15} style={{ color: 'var(--clr-status-green)' }} />
              <div>
                <div className="rm-stat-chip-label">{topCashLabel}</div>
                <div
                  className="rm-stat-chip-val"
                  style={{ color: 'var(--clr-status-green)', fontVariantNumeric: 'tabular-nums' }}
                >
                  <span className="rm-hide-mobile">{formatCurrency(topCashValue)}</span>
                  <span className="rm-show-mobile">{formatCompactCurrency(topCashValue)}</span>
                </div>
              </div>
            </div>

            {isTeamPrincipal ? (
              <Link
                to="/hq?hq=team&tab=politics"
                className="rm-stat-chip rm-stat-chip--link"
                title="Kepercayaan Dewan — buka Politik"
                aria-label={`Kepercayaan Dewan ${topTrustValue}%, buka halaman Politik`}
              >
                <Icon
                  name="shield"
                  size={15}
                  style={{ color: topTrustHealthy ? 'var(--clr-status-blue)' : 'var(--clr-status-red)' }}
                />
                <div>
                  <div className="rm-stat-chip-label">{topTrustLabel}</div>
                  <div
                    className="rm-stat-chip-val"
                    style={{
                      color: topTrustHealthy ? 'var(--clr-status-blue)' : 'var(--clr-status-red)',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {topTrustValue}%
                  </div>
                </div>
              </Link>
            ) : (
              <div className="rm-stat-chip">
                <Icon
                  name="shield"
                  size={15}
                  style={{ color: topTrustHealthy ? 'var(--clr-status-blue)' : 'var(--clr-status-red)' }}
                />
                <div>
                  <div className="rm-stat-chip-label">{topTrustLabel}</div>
                  <div
                    className="rm-stat-chip-val"
                    style={{
                      color: topTrustHealthy ? 'var(--clr-status-blue)' : 'var(--clr-status-red)',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {topTrustValue}%
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              className="rm-mobile-menu-btn"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            >
              <Icon name={mobileMenuOpen ? 'x' : 'menu'} size={20} />
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div
          className="rm-mobile-drawer-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <nav
        className={`rm-mobile-nav-drawer ${mobileMenuOpen ? 'open' : ''}`}
        aria-label="Menu navigasi mobile"
      >
        <div className="rm-mobile-drawer-header">
          {isTeamPrincipal && managedTeam ? (
            <div className="rm-side-team-row" style={{ flex: 1 }}>
              <TeamLogo
                teamId={managedTeam.id}
                teamName={managedTeam.name}
                color={managedTeam.color}
                size={28}
              />
              <div style={{ minWidth: 0 }}>
                <div className="rm-side-team-name">{managedTeam.name}</div>
                <div className="rm-side-team-sub">
                  Tier {managedTeam.tier} · {standingLabel}
                </div>
              </div>
            </div>
          ) : (
            <span className="rm-mobile-drawer-title">Race Manager</span>
          )}
          <button
            type="button"
            className="rm-mobile-drawer-close"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu navigasi"
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        {isTeamPrincipal && managedTeam && (
          <div className="rm-mobile-drawer-team-tools">
            {ownedTeams.length > 1 && (
              <select
                className="rm-input rm-side-team-select"
                aria-label="Pilih tim yang dikelola"
                value={managedTeam.id}
                onChange={(e) => {
                  setManagedTeam(e.target.value);
                  setMobileMenuOpen(false);
                }}
              >
                {ownedTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
            <Link
              to="/hq?hq=team&tab=finance&sub=portfolio"
              className="rm-side-portfolio-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              <Icon name="teams" size={13} />
              <span>
                {ownedTeams.length > 1
                  ? `Portofolio (${ownedTeams.length} Tim)`
                  : '+ Akuisisi / Jual Tim'}
              </span>
            </Link>
          </div>
        )}

        <div className="rm-side-menu-group">
          {primaryItems.map((item) => (
            <Link
              key={item.key}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={`rm-side-item-primary ${item.isActive ? 'active' : ''}`}
            >
              <span className="rm-side-item-dot" aria-hidden="true" />
              <span className="rm-side-item-label">{item.label}</span>
              {item.badge !== null && <span className="rm-side-item-badge">{item.badge}</span>}
            </Link>
          ))}
        </div>

        <div className="rm-side-menu-divider" aria-hidden="true" />

        <div className="rm-side-menu-group rm-side-menu-group--secondary">
          {secondaryItems.map((item) => (
            <Link
              key={item.key}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={`rm-side-item-secondary ${item.isActive ? 'active' : ''}`}
            >
              <span className="rm-side-item-dot" aria-hidden="true" />
              <span className="rm-side-item-label">{item.label}</span>
              {item.badge !== null && <span className="rm-side-item-badge">{item.badge}</span>}
            </Link>
          ))}

          <Link
            to="/settings"
            onClick={() => setMobileMenuOpen(false)}
            className={`rm-side-item-secondary ${location.pathname === '/settings' ? 'active' : ''}`}
          >
            <span className="rm-side-item-dot" aria-hidden="true" />
            <Icon name="settings" size={14} />
            <span className="rm-side-item-label">Setting</span>
          </Link>

          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="rm-side-item-secondary"
          >
            <span className="rm-side-item-dot" aria-hidden="true" />
            <Icon name="home" size={14} />
            <span className="rm-side-item-label">Main Menu</span>
          </Link>
        </div>
      </nav>

      <nav className="rm-mobile-bottom-nav" aria-label="Navigasi cepat mobile">
        {bottomNavItems.map((item) => (
          <Link
            key={item.key}
            to={item.to}
            className={`rm-bottom-nav-item ${item.isActive ? 'active' : ''}`}
          >
            <span className="rm-bottom-nav-icon">
              <Icon name={item.iconName} size={18} />
              {(item.key === 'race-week' || item.key === 'overview') && isRacing && (
                <span className="rm-bottom-live-pip" />
              )}
            </span>
            <span className="rm-bottom-nav-label">{item.shortLabel}</span>
          </Link>
        ))}

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className={`rm-bottom-nav-item ${mobileMenuOpen || secondaryDrawerActive ? 'active' : ''}`}
          aria-expanded={mobileMenuOpen}
          aria-label="Menu lainnya"
        >
          <span className="rm-bottom-nav-icon">
            <Icon name={mobileMenuOpen ? 'x' : 'menu'} size={18} />
            {!isTeamPrincipal && activeIssuesCount > 0 && (
              <span className="rm-bottom-nav-badge">{activeIssuesCount}</span>
            )}
            {hasSecondaryAlert && <span className="rm-bottom-live-pip" />}
          </span>
          <span className="rm-bottom-nav-label">Menu</span>
        </button>
      </nav>
    </>
  );
}
