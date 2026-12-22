import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import { useAudioStore } from '../../store/useAudioStore.js';
import Icon from '../../components/common/Icon.jsx';
import ConfirmModal from '../../components/common/ConfirmModal.jsx';

export default function SettingsPage({ fromMainMenu = false } = {}) {
  const { leagueName, commissionerName, season, updateProfile, resetGame } = useRaceManagerStore(
    useShallow((state) => ({
      leagueName: state.leagueName,
      commissionerName: state.commissionerName,
      season: state.season || 1,
      updateProfile: state.updateProfile,
      resetGame: state.resetGame,
    }))
  );
  const { isMuted, raceVolume, toggleMute, setRaceVolume } = useAudioStore(
    useShallow((state) => ({
      isMuted: state.isMuted,
      raceVolume: state.raceVolume,
      toggleMute: state.toggleMute,
      setRaceVolume: state.setRaceVolume,
    }))
  );
  const [leagueInput, setLeagueInput] = useState(leagueName);
  const [commInput, setCommInput] = useState(commissionerName);
  const [savedMsg, setSavedMsg] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(display-mode: standalone)').matches
  );

  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setIsInstalled(true);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallPrompt(null);
      setIsInstalled(true);
    }
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    updateProfile({
      leagueName: leagueInput,
      commissionerName: commInput
    });
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2500);
  };

  const content = (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="rm-page-header">
        <div>
          <div className="rm-page-eyebrow">Steward · Pengaturan</div>
          <h1 className="rm-page-title">
            <Icon name="settings" size={22} className="rm-text-red" />
            <span>PENGATURAN &amp; KREDENSIAL PENYELENGGARA</span>
          </h1>
          <p className="rm-page-desc">
            Konfigurasi profil asosiasi, verifikasi status penyimpanan lokal (<em>Local Storage</em>), dan manajemen data kejuaraan.
          </p>
        </div>
        {fromMainMenu && (
          <Link to="/" className="rm-btn rm-btn-outline">
            <Icon name="arrow-left" size={14} />
            <span>Kembali ke Main Menu</span>
          </Link>
        )}
      </div>

      <div className="rm-grid-2">
        {/* Panel Profil Asosiasi */}
        <div className="rm-card">
          <h2 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '14px', color: 'var(--clr-heading)' }}>
            IDENTITAS ASOSIASI &amp; KOMISIONER
          </h2>

          <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label htmlFor="settings-league-name" style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: 600 }}>
                Nama Seri Kejuaraan / Liga
              </label>
              <input
                id="settings-league-name"
                type="text"
                value={leagueInput}
                onChange={(e) => setLeagueInput(e.target.value)}
                className="rm-input"
              />
            </div>

            <div>
              <label htmlFor="settings-comm-name" style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', display: 'block', marginBottom: '6px', fontWeight: 600 }}>
                Nama Komisioner Penyelenggara
              </label>
              <input
                id="settings-comm-name"
                type="text"
                value={commInput}
                onChange={(e) => setCommInput(e.target.value)}
                className="rm-input"
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button type="submit" className="rm-btn rm-btn-primary">
                <Icon name="check" size={14} />
                <span>Simpan Perubahan</span>
              </button>
              {savedMsg && (
                <span className="rm-text-green" style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                  <Icon name="check" size={12} />
                  <span>Profil Berhasil Disimpan</span>
                </span>
              )}
            </div>
          </form>
        </div>

        {/* Panel Manajemen Data */}
        <div className="rm-card">
          <h2 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '14px', color: 'var(--clr-heading)' }}>
            STATUS PENYIMPANAN DATA
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ background: 'var(--clr-bg-elevated)', padding: '12px', borderRadius: 'var(--rm-radius-sharp)', border: '1px solid var(--clr-border-subtle)' }}>
              <div className="rm-text-green" style={{ fontWeight: 600, fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Icon name="check" size={14} />
                <span>Auto-Save Aktif (Zustand Persist)</span>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginTop: '4px', lineHeight: '1.5' }}>
                Perubahan regulasi teknis, putusan vonis sidang stewards, dan transaksi kas tersimpan secara otomatis di LocalStorage browser tanpa perlu tombol simpan manual.
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--clr-border-subtle)', paddingTop: '14px' }}>
              <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '4px', color: 'var(--clr-heading)' }}>
                Instalasi Aplikasi (PWA)
              </div>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)', marginBottom: '10px', lineHeight: '1.5' }}>
                {isInstalled
                  ? 'Aplikasi sudah terpasang di perangkat Anda dan dapat dijalankan secara offline.'
                  : installPrompt
                    ? 'Pasang Steward Race Manager ke perangkat Anda agar bisa dibuka seperti aplikasi native dan berjalan offline.'
                    : 'Buka menu browser (ikon Install di address bar atau Add to Home Screen) untuk memasang aplikasi. Pastikan menjalankan versi build (npm run preview) atau HTTPS.'}
              </div>
              {installPrompt && !isInstalled && (
                <button
                  type="button"
                  onClick={handleInstallApp}
                  className="rm-btn rm-btn-primary"
                >
                  <Icon name="download" size={14} />
                  <span>Install Aplikasi</span>
                </button>
              )}
            </div>

            <div style={{ borderTop: '1px solid var(--clr-border-subtle)', paddingTop: '14px' }}>
              <div style={{ fontWeight: 700, fontSize: '13px', marginBottom: '4px', color: 'var(--clr-heading)' }}>
                Audio Live Race
              </div>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)', marginBottom: '10px', lineHeight: '1.5' }}>
                Atur volume suara mesin &amp; atmosfer lintasan saat balapan berlangsung.
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={toggleMute}
                  className="rm-btn rm-btn-outline"
                  aria-label={isMuted ? 'Nyalakan Suara' : 'Bisukan Suara'}
                >
                  <Icon name={isMuted ? 'volume-x' : 'volume-2'} size={14} />
                  <span>{isMuted ? 'Muted' : 'Aktif'}</span>
                </button>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--clr-text-secondary)', flex: 1, minWidth: '160px' }}>
                  <span>Volume</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={Math.round((isMuted ? 0 : raceVolume) * 100)}
                    onChange={(e) => setRaceVolume(Number(e.target.value) / 100)}
                    style={{ flex: 1, accentColor: 'var(--clr-red, #e10600)' }}
                  />
                  <span style={{ minWidth: '34px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    {Math.round((isMuted ? 0 : raceVolume) * 100)}%
                  </span>
                </label>
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--clr-border-subtle)', paddingTop: '14px' }}>
              <div className="rm-text-red" style={{ fontWeight: 700, fontSize: '13px', marginBottom: '4px' }}>
                Zona Tindakan Kritis: Reset Data Game
              </div>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)', marginBottom: '10px' }}>
                Tindakan ini akan mengembalikan seluruh kas asosiasi, grid tim, dan regulasi ke konfigurasi awal kejuaraan baru.
              </div>
              <button
                type="button"
                className="rm-btn rm-btn-danger"
                onClick={() => setConfirmResetOpen(true)}
              >
                <Icon name="x" size={14} />
                <span>Reset Data Game ke Awal</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmResetOpen}
        title="Reset Seluruh Data Game?"
        message="Tindakan ini akan menghapus penyimpanan lokal dan mengembalikan kas asosiasi, grid tim, regulasi, serta riwayat balapan ke pengaturan awal."
        confirmLabel="Ya, Reset Data"
        cancelLabel="Batal"
        onConfirm={() => {
          setConfirmResetOpen(false);
          resetGame();
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );

  if (fromMainMenu) {
    return (
      <div className="rm-app-wrapper theme-motorsport-carbon">
        <aside className="rm-app-rail" aria-hidden="true">
          <span className="rm-app-rail-label" translate="no">STEWARD</span>
          <span className="rm-app-rail-bar" />
          <span className="rm-app-rail-label">{`S${String(season).padStart(2, '0')}`}</span>
        </aside>
        <div className="rm-app-main-col">
          <main className="rm-page-body">{content}</main>
        </div>
      </div>
    );
  }

  return content;
}
