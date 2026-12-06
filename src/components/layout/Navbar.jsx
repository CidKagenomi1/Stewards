import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import RMLogo from '../common/RMLogo.jsx';
import Icon from '../common/Icon.jsx';
import { formatCurrency, formatCompactCurrency } from '../../utils/formatters.js';

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { funds, reputation, issues, isRacing, lap, totalLaps } = useRaceManagerStore(
    useShallow((state) => ({
      funds: state.funds,
      reputation: state.reputation,
      issues: state.issues,
      isRacing: state.liveRace.isRacing,
      lap: state.liveRace.lap,
      totalLaps: state.liveRace.totalLaps,
    }))
  );

  const activeIssuesCount = issues.filter(i => i.status === 'investigating').length;

  const navLinks = [
    { to: '/', label: 'Race Control HQ', iconName: 'race-control' },
    { to: '/standings', label: 'Klasemen', iconName: 'trophy' },
    { to: '/circuits', label: 'Lokasi Sirkuit', iconName: 'globe' },
    { to: '/regulations', label: 'Buku Regulasi', iconName: 'book' },
    { to: '/car-driver-specs', label: 'Karakteristik & Spek', iconName: 'car' },
    { to: '/teams', label: 'Grid Tim & Bursa', iconName: 'teams' },
    { to: '/investigations', label: 'Scrutineering', iconName: 'scrutineering', badge: activeIssuesCount > 0 ? activeIssuesCount : null },
    { to: '/finance', label: 'Finansial Liga', iconName: 'finance' },
    { to: '/settings', label: 'Pengaturan', iconName: 'settings' },
  ];

  return (
    <header className="rm-header-topbar">
      <div className="rm-topbar-inner">
        {/* Logo & Brand (FIA-Inspired Crest) */}
        <NavLink to="/" className="rm-topbar-brand">
          <RMLogo size={42} />
          <div className="rm-brand-text-block">
            <span className="rm-brand-title">RACE MANAGER</span>
            <span className="rm-brand-sub">World Motorsport Commission</span>
          </div>
        </NavLink>

        {/* Horizontal Navigation Menu */}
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
                <Icon name={item.iconName} size={16} />
                {item.badge && <span className="rm-nav-badge">{item.badge}</span>}
              </span>
              <span className="rm-nav-label">{item.label}</span>
            </NavLink>
          ))}
        </nav>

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

          {/* Kas Asosiasi */}
          <div className="rm-stat-chip">
            <Icon name="dollar" size={15} style={{ color: 'var(--clr-status-green)' }} />
            <div>
              <div className="rm-stat-chip-label">Kas Asosiasi</div>
              <div className="rm-stat-chip-val" style={{ color: 'var(--clr-status-green)' }}>
                <span className="rm-hide-mobile">{formatCurrency(funds)}</span>
                <span className="rm-show-mobile">{formatCompactCurrency(funds)}</span>
              </div>
            </div>
          </div>

          {/* Integritas */}
          <div className="rm-stat-chip">
            <Icon name="shield" size={15} style={{ color: reputation >= 75 ? 'var(--clr-status-blue)' : 'var(--clr-status-red)' }} />
            <div>
              <div className="rm-stat-chip-label">Integritas</div>
              <div className="rm-stat-chip-val" style={{ color: reputation >= 75 ? 'var(--clr-status-blue)' : 'var(--clr-status-red)' }}>
                {reputation}%
              </div>
            </div>
          </div>

          {/* Mobile Drawer Toggle */}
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

      {/* Collapsible Mobile Navigation Drawer */}
      <nav
        className={`rm-mobile-nav-drawer ${mobileMenuOpen ? 'open' : ''}`}
        aria-label="Menu navigasi mobile"
      >
        <div className="rm-mobile-drawer-stats">
          <div className="rm-mobile-drawer-stat-box">
            <div className="rm-stat-chip-label">Kas Asosiasi</div>
            <div className="rm-stat-chip-val" style={{ color: 'var(--clr-status-green)' }}>
              {formatCurrency(funds)}
            </div>
          </div>
          <div className="rm-mobile-drawer-stat-box">
            <div className="rm-stat-chip-label">Integritas</div>
            <div
              className="rm-stat-chip-val"
              style={{ color: reputation >= 75 ? 'var(--clr-status-blue)' : 'var(--clr-status-red)' }}
            >
              {reputation}%
            </div>
          </div>
        </div>
        {navLinks.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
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
      </nav>
    </header>
  );
}
