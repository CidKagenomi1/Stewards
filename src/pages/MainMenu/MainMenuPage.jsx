import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import RMLogo from '../../components/common/RMLogo.jsx';
import ConfirmModal from '../../components/common/ConfirmModal.jsx';
import MainMenuHero from './MainMenuHero.jsx';
import RolePickerPanel from './RolePickerPanel.jsx';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import { getSavedGameSummary } from '../../infrastructure/persistence/saveInfo.js';
import '../../styles/main-menu.css';

const MENU_ORDER = ['save', 'new', 'setting', 'exit'];

export default function MainMenuPage() {
  const navigate = useNavigate();
  const { startNewGame, markCareerStarted } = useRaceManagerStore(
    useShallow((state) => ({
      startNewGame: state.startNewGame,
      markCareerStarted: state.markCareerStarted,
    }))
  );

  const [savedSummary] = useState(() => getSavedGameSummary());
  const [view, setView] = useState('menu'); // 'menu' | 'roles'
  const [activeId, setActiveId] = useState(() => (savedSummary.exists ? 'save' : 'new'));
  const [statusMessage, setStatusMessage] = useState(() =>
    savedSummary.exists
      ? 'Data tersimpan siap dilanjutkan.'
      : 'Belum ada save data. Mulai permainan baru.'
  );
  const [pendingNewGame, setPendingNewGame] = useState(null); // { role, teamId, label }
  const [exitModalOpen, setExitModalOpen] = useState(false);

  const menuTrackRef = useRef(null);
  const menuItemRefs = useRef(new Map());
  const [menuPill, setMenuPill] = useState({
    visible: false,
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    isSecondary: false,
    isDisabled: false,
    ready: false,
  });

  const measureMenuItem = useCallback((id) => {
    const track = menuTrackRef.current;
    const el = id ? menuItemRefs.current.get(id) : null;
    if (!track || !el) return null;
    const trackRect = track.getBoundingClientRect();
    const itemRect = el.getBoundingClientRect();
    return {
      left: itemRect.left - trackRect.left,
      top: itemRect.top - trackRect.top,
      width: itemRect.width,
      height: itemRect.height,
    };
  }, []);

  const registerMenuItemRef = useCallback(
    (id) => (node) => {
      if (node) {
        menuItemRefs.current.set(id, node);
      } else {
        menuItemRefs.current.delete(id);
      }
    },
    []
  );

  useLayoutEffect(() => {
    if (view !== 'menu') {
      setMenuPill((prev) => (prev.visible ? { ...prev, visible: false, ready: false } : prev));
      return;
    }
    const rect = measureMenuItem(activeId);
    if (!rect) return;
    setMenuPill((prev) => ({
      visible: true,
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      isSecondary: activeId === 'setting' || activeId === 'exit',
      isDisabled: activeId === 'save' && !savedSummary.exists,
      ready: prev.visible,
    }));
  }, [view, activeId, savedSummary.exists, measureMenuItem]);

  useEffect(() => {
    if (view !== 'menu') return undefined;
    const track = menuTrackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver(() => {
      const rect = measureMenuItem(activeId);
      if (!rect) return;
      setMenuPill((prev) => ({
        ...prev,
        visible: true,
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      }));
    });
    observer.observe(track);
    return () => observer.disconnect();
  }, [view, activeId, measureMenuItem]);

  const descriptions = useMemo(
    () => ({
      save: savedSummary.exists
        ? `Lanjutkan Musim ${savedSummary.season} (Ronde ${String(savedSummary.round).padStart(2, '0')}/${savedSummary.totalRounds}) sebagai ${
            savedSummary.role === 'team_principal'
              ? savedSummary.teamName || 'Team Principal'
              : 'Race Control'
          }.`
        : 'Belum ada save data tersimpan. Gunakan New Game untuk memulai musim pertama.',
      new: 'Mulai musim baru dan pilih peran: Play as Race Control atau Play as Team Principal.',
      setting: 'Atur audio, profil penyelenggara, serta manajemen file penyimpanan.',
      exit: 'Keluar dari sesi permainan STEWARD Race Manager.',
    }),
    [savedSummary]
  );

  const executeNewGame = useCallback(
    ({ role, teamId, customTeam = null }) => {
      const res = startNewGame({ role, teamId, customTeam });
      if (res?.ok === false) {
        setStatusMessage(res.reason || 'Gagal memulai permainan baru.');
        return;
      }
      if (role === 'team_principal') {
        navigate('/hq?hq=team&tab=overview');
      } else {
        navigate('/hq?hq=race');
      }
    },
    [startNewGame, navigate]
  );

  const requestNewGame = useCallback(
    (payload) => {
      if (savedSummary.exists) {
        setPendingNewGame(payload);
        return;
      }
      executeNewGame(payload);
    },
    [savedSummary.exists, executeNewGame]
  );

  const handleActivateItem = useCallback(
    (id) => {
      setActiveId(id);
      if (id === 'save') {
        if (!savedSummary.exists) {
          setStatusMessage('Belum ada save data. Pilih New Game untuk memulai.');
          return;
        }
        markCareerStarted();
        if (savedSummary.role === 'team_principal') {
          navigate('/hq?hq=team&tab=overview');
        } else {
          navigate('/hq?hq=race');
        }
        return;
      }
      if (id === 'new') {
        setView('roles');
        setStatusMessage('Pilih peran untuk memulai musim baru.');
        return;
      }
      if (id === 'setting') {
        navigate('/menu-settings');
        return;
      }
      if (id === 'exit') {
        setExitModalOpen(true);
      }
    },
    [savedSummary, markCareerStarted, navigate]
  );

  const handleConfirmExit = useCallback(() => {
    setExitModalOpen(false);
    window.close();
    setStatusMessage('Data tersimpan aman di perangkat. Kamu dapat menutup tab browser ini.');
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (exitModalOpen || pendingNewGame) return;

      if (view === 'roles') {
        if (e.key === 'Escape') {
          setView('menu');
          setStatusMessage(
            savedSummary.exists
              ? 'Data tersimpan siap dilanjutkan.'
              : 'Belum ada save data. Mulai permainan baru.'
          );
        }
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const currentIdx = Math.max(0, MENU_ORDER.indexOf(activeId));
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        let nextIdx = (currentIdx + delta + MENU_ORDER.length) % MENU_ORDER.length;
        if (MENU_ORDER[nextIdx] === 'save' && !savedSummary.exists) {
          nextIdx = (nextIdx + delta + MENU_ORDER.length) % MENU_ORDER.length;
        }
        setActiveId(MENU_ORDER[nextIdx]);
      } else if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
        handleActivateItem(activeId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeId, exitModalOpen, pendingNewGame, savedSummary.exists, view, handleActivateItem]);

  const seasonLabel = `S${String(savedSummary.season || 1).padStart(2, '0')}`;
  const roundLabel = `R${String(savedSummary.round || 1).padStart(2, '0')}`;
  const roleLabel =
    savedSummary.role === 'team_principal'
      ? savedSummary.teamName || 'Team Principal'
      : 'Race Control';

  return (
    <div className="rm-mm-shell">
      <aside className="rm-mm-rail" aria-hidden="true">
        <span className="rm-mm-rail-label" translate="no">STEWARD</span>
        <span className="rm-mm-rail-bar" />
        <span className="rm-mm-rail-label">{seasonLabel}</span>
      </aside>

      <div className="rm-mm-stage">
        <MainMenuHero />

        <header className="rm-mm-topbar">
          <div className="rm-mm-brand" translate="no">
            <RMLogo size={36} variant="horizontal" tone="racing" wordmarkTone="light" />
            <span className="rm-mm-season-badge">{seasonLabel}</span>
          </div>

          <div className="rm-mm-save-chip">
            <span
              className={`rm-mm-save-chip-dot ${
                savedSummary.exists ? 'rm-mm-save-chip-dot--ready' : ''
              }`}
              aria-hidden="true"
            />
            <span className="rm-mm-save-chip-text">
              {savedSummary.exists
                ? `Save Slot 1 / ${roundLabel} · ${roleLabel}`
                : 'Belum Ada Save Data'}
            </span>
          </div>
        </header>

        <main className="rm-mm-main">
          {view === 'menu' ? (
            <div>
              <nav className="rm-mm-nav-track" ref={menuTrackRef} aria-label="Menu Utama">
                <span
                  aria-hidden="true"
                  className={`rm-mm-liquid-pill${menuPill.visible ? ' is-visible' : ''}${
                    menuPill.ready ? ' is-ready' : ''
                  }${menuPill.isSecondary ? ' is-secondary' : ''}${
                    menuPill.isDisabled ? ' is-disabled' : ''
                  }`}
                  style={{
                    width: `${menuPill.width}px`,
                    height: `${menuPill.height}px`,
                    transform: `translate3d(${menuPill.left}px, ${menuPill.top}px, 0)`,
                  }}
                >
                  <span className="rm-mm-liquid-sheen" />
                  <span className="rm-mm-liquid-dot" />
                </span>

                <div className="rm-mm-menu-group">
                  <button
                    ref={registerMenuItemRef('save')}
                    type="button"
                    disabled={!savedSummary.exists}
                    className={`rm-mm-item-primary ${activeId === 'save' ? 'is-active' : ''}`}
                    onMouseEnter={() => setActiveId('save')}
                    onFocus={() => setActiveId('save')}
                    onClick={() => handleActivateItem('save')}
                  >
                    <span className="rm-mm-item-dot" aria-hidden="true" />
                    <span>Save Game</span>
                  </button>

                  <button
                    ref={registerMenuItemRef('new')}
                    type="button"
                    className={`rm-mm-item-primary ${activeId === 'new' ? 'is-active' : ''}`}
                    onMouseEnter={() => setActiveId('new')}
                    onFocus={() => setActiveId('new')}
                    onClick={() => handleActivateItem('new')}
                  >
                    <span className="rm-mm-item-dot" aria-hidden="true" />
                    <span>New Game</span>
                  </button>
                </div>

                <div className="rm-mm-divider" aria-hidden="true" />

                <div className="rm-mm-menu-group rm-mm-menu-group--secondary">
                  <button
                    ref={registerMenuItemRef('setting')}
                    type="button"
                    className={`rm-mm-item-secondary ${activeId === 'setting' ? 'is-active' : ''}`}
                    onMouseEnter={() => setActiveId('setting')}
                    onFocus={() => setActiveId('setting')}
                    onClick={() => handleActivateItem('setting')}
                  >
                    <span className="rm-mm-item-dot" aria-hidden="true" />
                    <span>Setting</span>
                  </button>

                  <button
                    ref={registerMenuItemRef('exit')}
                    type="button"
                    className={`rm-mm-item-secondary ${activeId === 'exit' ? 'is-active' : ''}`}
                    onMouseEnter={() => setActiveId('exit')}
                    onFocus={() => setActiveId('exit')}
                    onClick={() => handleActivateItem('exit')}
                  >
                    <span className="rm-mm-item-dot" aria-hidden="true" />
                    <span>Exit</span>
                  </button>
                </div>
              </nav>

              <p className="rm-mm-desc">{descriptions[activeId]}</p>
            </div>
          ) : (
            <RolePickerPanel
              onBack={() => setView('menu')}
              onSelectRaceControl={() =>
                requestNewGame({
                  role: 'race_control',
                  teamId: null,
                  label: 'Race Control',
                })
              }
              onSelectTeamPrincipal={(teamId, teamName) =>
                requestNewGame({
                  role: 'team_principal',
                  teamId,
                  customTeam: null,
                  label: `Team Principal (${teamName})`,
                })
              }
              onCreateCustomTeam={(customTeam) =>
                requestNewGame({
                  role: 'team_principal',
                  teamId: null,
                  customTeam,
                  label: `Team Principal (${customTeam.name})`,
                })
              }
            />
          )}
        </main>

        <footer className="rm-mm-footer">
          <div className="rm-mm-status-card">
            <div className="rm-mm-status-head">
              <span>Status Sesi</span>
              <span className="rm-mm-status-meta">
                {savedSummary.exists ? `${seasonLabel} · ${roundLabel}` : 'Baru'}
              </span>
            </div>
            <div className="rm-mm-status-body" aria-live="polite">
              {statusMessage}
            </div>
          </div>

          <div className="rm-mm-kbd-hints" aria-hidden="true">
            <span className="rm-mm-kbd-item">
              <kbd className="rm-mm-kbd">↑↓</kbd>
              <span>Navigasi</span>
            </span>
            <span className="rm-mm-kbd-item">
              <kbd className="rm-mm-kbd">ESC</kbd>
              <span>Kembali</span>
            </span>
            <span className="rm-mm-kbd-item">
              <kbd className="rm-mm-kbd rm-mm-kbd--accent">ENTER</kbd>
              <span>Pilih</span>
            </span>
          </div>
        </footer>
      </div>

      <ConfirmModal
        isOpen={Boolean(pendingNewGame)}
        title="Timpa Data Tersimpan?"
        message={`Memulai permainan baru sebagai ${
          pendingNewGame?.label || 'karier baru'
        } akan menimpa save data saat ini (Musim ${savedSummary.season}, Ronde ${savedSummary.round}). Lanjutkan?`}
        confirmLabel="Mulai & Timpa Save"
        cancelLabel="Batal"
        variant="danger"
        onConfirm={() => {
          const payload = pendingNewGame;
          setPendingNewGame(null);
          if (payload) executeNewGame(payload);
        }}
        onCancel={() => setPendingNewGame(null)}
      />

      <ConfirmModal
        isOpen={exitModalOpen}
        title="Keluar dari Permainan?"
        message="Progres permainan tersimpan otomatis di penyimpanan lokal perangkat. Yakin ingin keluar dari sesi ini?"
        confirmLabel="Keluar"
        cancelLabel="Batal"
        variant="warning"
        onConfirm={handleConfirmExit}
        onCancel={() => setExitModalOpen(false)}
      />
    </div>
  );
}
