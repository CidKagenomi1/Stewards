import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import RMLogo from '../common/RMLogo.jsx';
import Icon from '../common/Icon.jsx';
import { formatCurrency, formatCompactCurrency } from '../../utils/formatters.js';
import { getTeamPrincipalTeamState } from '../../domain/teamPrincipalState.js';
import {
  getTeamRdAllocationStatus,
  MAX_ACTIVE_TEAM_SPONSORS,
} from '../../engine/teamPrincipalEngine.js';
import { buildTeamHqTabs, normalizeTeamHqTab } from './teamHqTabs.js';

export default function Navbar({ isTpScrolled = false }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    funds,
    reputation,
    issues,
    isRacing,
    lap,
    totalLaps,
    teams,
    regulations,
    season,
    teamPrincipalState,
    managedTeam,
    boardConfidence,
    rdQueueCount,
  } = useRaceManagerStore(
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

  const isTeamPrincipal = Boolean(managedTeam);
  const teamScope = isTeamPrincipal
    ? getTeamPrincipalTeamState(teamPrincipalState, managedTeam.id)
    : null;
  const rdAlloc = isTeamPrincipal
    ? getTeamRdAllocationStatus(managedTeam, regulations, teams, season, teamScope)
    : { maxConcurrentSlots: 1 };
  const teamSponsorCount = isTeamPrincipal
    ? (teamPrincipalState.activeSponsors || []).filter((s) => s.teamId === managedTeam.id).length
    : 0;
  const lastRaceSummary = teamScope?.lastRaceSummary || null;
  const pressPending = Boolean(
    lastRaceSummary && (teamScope?.lastPressRound || 0) < lastRaceSummary.round
  );
  const teamHqTabs = buildTeamHqTabs({
    academyDriverCount: (managedTeam?.academy?.drivers || []).length,
    academyMaxSlots: managedTeam?.academy?.maxSlots || 3,
    teamSponsorCount,
    maxSponsors: MAX_ACTIVE_TEAM_SPONSORS,
    rdQueueCount,
    rdMaxSlots: rdAlloc.maxConcurrentSlots,
    pressPending,
  });
  const hqParam = searchParams.get('hq');
  const isOnTeamHq =
    location.pathname === '/' &&
    (hqParam === 'team' || (hqParam !== 'race' && isTeamPrincipal));
  const activeTeamHqTab = normalizeTeamHqTab(searchParams.get('tab'));

  const handleSelectTeamHqTab = (tabId) => {
    const normalized = normalizeTeamHqTab(tabId);
    if (isOnTeamHq) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set('hq', 'team');
      nextParams.set('tab', normalized);
      setSearchParams(nextParams, { replace: true });
      const anchor = document.getElementById('rm-thq-tabs-anchor');
      if (anchor) {
        const topOffset = anchor.getBoundingClientRect().top + window.scrollY - 88;
        if (window.scrollY > topOffset + 40) {
          window.scrollTo({ top: Math.max(130, topOffset), behavior: 'smooth' });
        }
      }
      return;
    }
    navigate(`/?hq=team&tab=${normalized}`);
  };
  const topCashLabel = isTeamPrincipal ? 'Kas Tim' : 'Kas Asosiasi';
  const topCashValue = isTeamPrincipal ? managedTeam.budget ?? 0 : funds;
  const topTrustLabel = isTeamPrincipal ? 'Dewan Tim' : 'Integritas';
  const topTrustValue = isTeamPrincipal ? boardConfidence : reputation;
  const topTrustHealthy = isTeamPrincipal ? boardConfidence >= 70 : reputation >= 75;

  const activeIssuesCount = issues.filter(i => i.status === 'investigating').length;

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const navLinks = [
    {
      to: '/',
      label: 'Markas HQ',
      shortLabel: isRacing ? 'Live GP' : 'Markas HQ',
      iconName: isTeamPrincipal ? 'sliders' : 'race-control',
      badge: isTeamPrincipal && rdQueueCount > 0 ? rdQueueCount : null,
    },
    { to: '/standings', label: 'Klasemen', shortLabel: 'Klasemen', iconName: 'trophy' },
    { to: '/circuits', label: 'Lokasi Sirkuit', shortLabel: 'Sirkuit', iconName: 'globe' },
    { to: '/regulations', label: 'Buku Regulasi', shortLabel: 'Regulasi', iconName: 'book' },
    { to: '/car-driver-specs', label: 'Karakteristik & Spek', shortLabel: 'Spek', iconName: 'car' },
    { to: '/teams', label: 'Grid Tim & Bursa', shortLabel: 'Tim', iconName: 'teams' },
    { to: '/investigations', label: 'Scrutineering', shortLabel: 'Sidang', iconName: 'scrutineering', badge: activeIssuesCount > 0 ? activeIssuesCount : null },
    { to: '/finance', label: isTeamPrincipal ? 'Finansial Tim' : 'Finansial Liga', shortLabel: 'Finansial', iconName: 'finance' },
    { to: '/settings', label: 'Pengaturan', shortLabel: 'Setelan', iconName: 'settings' },
  ];

  const primaryBottomRoutes = ['/', '/standings', '/regulations', '/teams'];
  const bottomNavItems = primaryBottomRoutes
    .map((route) => navLinks.find((n) => n.to === route))
    .filter(Boolean);
  const secondaryRoutesActive = ['/circuits', '/car-driver-specs', '/investigations', '/finance', '/settings'].includes(
    location.pathname
  );

  return (
    <>
      <header className="rm-header-topbar">
        <div className="rm-topbar-inner">
          {/* Logo & Brand (STEWARD Race Manager) */}
          <NavLink to="/" className="rm-topbar-brand" aria-label="STEWARD Race Manager — Beranda">
            <RMLogo size={42} variant="emblem" tone="racing" />
            <div className="rm-brand-text-block">
              <RMLogo size={30} variant="wordmark" tone="chrome" />
            </div>
          </NavLink>

          {/* Horizontal Navigation Menu (morphs into Team HQ tabs when scrolled in Team Principal mode) */}
          {isTpScrolled ? (
            <nav className="rm-top-nav rm-top-nav--teamhq" aria-label="Navigasi Team HQ">
              <span className="rm-top-nav-hq-tag">TEAM HQ</span>
              {teamHqTabs.map((tab) => {
                const isActive = isOnTeamHq && activeTeamHqTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectTeamHqTab(tab.id)}
                    className={`rm-top-navlink ${isActive ? 'active' : ''}`}
                    title={tab.label}
                  >
                    <span className="rm-nav-icon-wrap">
                      <Icon name={tab.icon} size={15} />
                    </span>
                    <span className="rm-nav-label">{tab.shortLabel}</span>
                    {tab.badge !== null && <span className="rm-nav-badge">{tab.badge}</span>}
                  </button>
                );
              })}
            </nav>
          ) : (
            <nav className="rm-top-nav" aria-label="Navigasi utama">
              {navLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) => `rm-top-navlink ${isActive ? 'active' : ''}`}
                  title={item.label}
                >
                  <span className="rm-nav-icon-wrap">
                    <Icon name={item.iconName} size={15} />
                  </span>
                  <span className="rm-nav-label">{item.shortLabel}</span>
                  {item.badge && <span className="rm-nav-badge">{item.badge}</span>}
                </NavLink>
              ))}
            </nav>
          )}

          {/* Right League Metrics & Live Status */}
          <div className="rm-topbar-stats">
            {isRacing && (
              <div className="rm-live-badge">
                <span className="rm-live-dot" />
                <span>
                  <span className="rm-hide-mobile">LIVE GP: </span>LAP {lap}/{totalLaps}
                </span>
              </div>
            )}

            {/* Kas Asosiasi / Kas Tim */}
            <div className="rm-stat-chip">
              <Icon name="dollar" size={15} style={{ color: 'var(--clr-status-green)' }} />
              <div>
                <div className="rm-stat-chip-label">{topCashLabel}</div>
                <div className="rm-stat-chip-val" style={{ color: 'var(--clr-status-green)' }}>
                  <span className="rm-hide-mobile">{formatCurrency(topCashValue)}</span>
                  <span className="rm-show-mobile">{formatCompactCurrency(topCashValue)}</span>
                </div>
              </div>
            </div>

            {/* Integritas / Dewan Tim */}
            <div className="rm-stat-chip">
              <Icon name="shield" size={15} style={{ color: topTrustHealthy ? 'var(--clr-status-blue)' : 'var(--clr-status-red)' }} />
              <div>
                <div className="rm-stat-chip-label">{topTrustLabel}</div>
                <div className="rm-stat-chip-val" style={{ color: topTrustHealthy ? 'var(--clr-status-blue)' : 'var(--clr-status-red)' }}>
                  {topTrustValue}%
                </div>
              </div>
            </div>

            {/* Mobile Drawer Toggle (tablet 769px–960px; hidden <=768px where bottom nav Menu lives) */}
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

      {/* Left Navigation Rail (Team Principal mode when scrolled on desktop) */}
      {isTpScrolled && (
        <aside className="rm-left-nav-rail" aria-label="Navigasi utama kiri">
          <div className="rm-left-nav-list">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `rm-left-navlink ${isActive ? 'active' : ''}`}
                aria-label={item.label}
              >
                <span className="rm-left-nav-icon">
                  <Icon name={item.iconName} size={16} />
                  {item.badge && <span className="rm-left-nav-dot" />}
                </span>
                <span className="rm-left-nav-flyout" aria-hidden="true">
                  <span className="rm-left-nav-label">{item.shortLabel}</span>
                  {item.badge && <span className="rm-nav-badge">{item.badge}</span>}
                </span>
              </NavLink>
            ))}
          </div>
        </aside>
      )}

      {/* Backdrop behind mobile drawer (outside header so backdrop-filter does not trap fixed positioning) */}
      {mobileMenuOpen && (
        <div
          className="rm-mobile-drawer-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Collapsible Mobile Navigation Drawer */}
      <nav
        className={`rm-mobile-nav-drawer ${mobileMenuOpen ? 'open' : ''}`}
        aria-label="Menu navigasi mobile"
      >
        <div className="rm-mobile-drawer-header">
          <span className="rm-mobile-drawer-title">Menu Navigasi</span>
          <button
            type="button"
            className="rm-mobile-drawer-close"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu navigasi"
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <div className="rm-mobile-drawer-section-label">Menu Lainnya</div>
        {navLinks
          .filter((item) => !primaryBottomRoutes.includes(item.to))
          .map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) => `rm-mobile-navlink ${isActive ? 'active' : ''}`}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                <Icon name={item.iconName} size={16} />
                <span>{item.label}</span>
              </span>
              {item.badge && <span className="rm-nav-badge">{item.badge}</span>}
            </NavLink>
          ))}

        <div className="rm-mobile-drawer-section-label">Navigasi Utama</div>
        <div className="rm-mobile-drawer-primary-grid">
          {bottomNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) => `rm-mobile-navlink-chip ${isActive ? 'active' : ''}`}
            >
              <Icon name={item.iconName} size={15} />
              <span>{item.shortLabel}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      {/* Thumb-Friendly Fixed Bottom Tab Bar (Mobile <= 768px) */}
      <nav className="rm-mobile-bottom-nav" aria-label="Navigasi cepat mobile">
        {bottomNavItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) => `rm-bottom-nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="rm-bottom-nav-icon">
              <Icon name={item.iconName} size={18} />
              {item.to === '/' && isRacing && <span className="rm-bottom-live-pip" />}
            </span>
            <span className="rm-bottom-nav-label">{item.shortLabel}</span>
          </NavLink>
        ))}

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className={`rm-bottom-nav-item ${mobileMenuOpen || secondaryRoutesActive ? 'active' : ''}`}
          aria-expanded={mobileMenuOpen}
          aria-label="Menu lainnya"
        >
          <span className="rm-bottom-nav-icon">
            <Icon name={mobileMenuOpen ? 'x' : 'menu'} size={18} />
            {activeIssuesCount > 0 && (
              <span className="rm-bottom-nav-badge">{activeIssuesCount}</span>
            )}
          </span>
          <span className="rm-bottom-nav-label">Menu</span>
        </button>
      </nav>
    </>
  );
}
