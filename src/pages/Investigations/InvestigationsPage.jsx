import React, { useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import Icon from '../../components/common/Icon.jsx';
import RaceResultModal from '../../components/common/RaceResultModal.jsx';
import { getActiveScrutineeringTemplates } from '../../engine/scrutineeringEngine.js';
import { getTeamRecentRaceHistory } from '../../engine/championshipEngine.js';

export default function InvestigationsPage() {
  const {
    issues,
    resolveIssue,
    runFiaAiScrutineeringNow,
    regulations,
    season,
    calendar,
    championshipHistory,
    managedTeamId,
    lastTribunalResults,
  } = useRaceManagerStore(
    useShallow((state) => ({
      issues: state.issues,
      resolveIssue: state.resolveIssue,
      runFiaAiScrutineeringNow: state.runFiaAiScrutineeringNow,
      regulations: state.regulations,
      season: state.season,
      calendar: state.calendar,
      championshipHistory: state.championshipHistory,
      managedTeamId: state.managedTeamId,
      lastTribunalResults: state.lastTribunalResults || [],
    }))
  );
  const isTeamPrincipal = Boolean(managedTeamId);
  const activeIssuesCount = useMemo(
    () => issues.filter((i) => i.status === 'investigating').length,
    [issues]
  );
  const { eligibleTemplates, legalizedRules } = useMemo(
    () => getActiveScrutineeringTemplates(regulations),
    [regulations]
  );
  const [selectedIssueId, setSelectedIssueId] = useState(issues[0]?.id);
  const [inspectRoundModal, setInspectRoundModal] = useState(null);
  const listTopRef = useRef(null);
  const detailPanelRef = useRef(null);

  const selectedIssue = issues.find(i => i.id === selectedIssueId) || issues[0];

  const teamRecentRaces = useMemo(
    () =>
      getTeamRecentRaceHistory(selectedIssue?.teamId, {
        season,
        calendar,
        championshipHistory,
        limit: 5,
      }),
    [selectedIssue?.teamId, season, calendar, championshipHistory]
  );

  const handleSelectIssue = (id) => {
    setSelectedIssueId(id);
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 960px)').matches) {
      window.requestAnimationFrame(() => {
        detailPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  return (
    <div className="animate-fadeIn">
      {/* Header */}
      <div className="rm-page-header">
        <div>
          <div className="rm-page-eyebrow">Race Control · Scrutineering</div>
          <h1 className="rm-page-title">
            <Icon name="scrutineering" size={22} className="rm-text-red" />
            <span>SIDANG SCRUTINEERING &amp; PENUTUPAN CELAH REGULASI</span>
          </h1>
          <p className="rm-page-desc">
            Pemeriksaan laporan intelijen pengawas teknis, celah aerodinamika abu-abu, dugaan pelanggaran regulasi, dan penetapan sanksi denda.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span className="rm-tag rm-tag-danger">
            {activeIssuesCount} Kasus Aktif
          </span>
          {isTeamPrincipal && activeIssuesCount > 0 && (
            <button
              type="button"
              className="rm-btn rm-btn-primary"
              style={{ padding: '6px 12px', fontSize: '12px' }}
              onClick={() => runFiaAiScrutineeringNow?.()}
            >
              Minta Putusan Sidang FIA Sekarang
            </button>
          )}
        </div>
      </div>

      {/* Ringkasan Cakupan Razia Scrutineering */}
      <div
        className="rm-card"
        style={{
          marginBottom: '16px',
          padding: '12px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span className="rm-tag rm-tag-info">
            Ketegasan: {regulations?.scrutineeringStrictness || 'Strict'}
          </span>
          <span className="rm-tag rm-tag-warning">
            {eligibleTemplates.length} Area Teknis Diawasi
          </span>
          <span className="rm-tag rm-tag-success">
            {legalizedRules.length} Aturan Dibebaskan
          </span>
        </div>
        <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)' }}>
          {eligibleTemplates.length <= 3
            ? 'Banyak kebebasan inovasi aktif — laporan pelanggaran teknis pasca-balap lebih jarang muncul.'
            : 'Razia teknis pasca-Grand Prix otomatis memindai tim sesuai batas regulasi aktif.'}
        </div>
      </div>

      {/* Panel Sidang Post-Season (FIA Tribunal) */}
      {lastTribunalResults.length > 0 && (
        <div
          className="rm-card-featured"
          style={{
            marginBottom: '16px',
            borderColor: 'var(--clr-status-red)',
          }}
        >
          <div className="rm-section-head" style={{ marginBottom: '10px' }}>
            <h2 className="rm-section-title">PUTUSAN SIDANG POST-SEASON (FIA TRIBUNAL)</h2>
            <span className="rm-tag rm-tag-danger">{lastTribunalResults.length} Tim Tersidang</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '10px' }}>
            {lastTribunalResults.map((v, idx) => (
              <div
                key={`trib_${v.teamId}_${idx}`}
                style={{
                  background: 'var(--clr-bg-elevated)',
                  border: '1px solid var(--clr-border-subtle)',
                  borderRadius: 'var(--rm-radius-sharp)',
                  padding: '10px 12px',
                  fontSize: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                  <strong style={{ color: 'var(--clr-heading)' }}>{v.teamName}</strong>
                  <span className={`rm-tag ${v.verdict === 'cleared' ? 'rm-tag-success' : 'rm-tag-danger'}`}>
                    {v.verdict === 'season_ban'
                      ? 'Ban Musim Depan'
                      : v.verdict === 'points_deduction'
                      ? 'Potong Poin'
                      : v.verdict === 'fine_only'
                      ? 'Denda'
                      : 'Lolos'}
                  </span>
                </div>
                <div style={{ color: 'var(--clr-text-secondary)', fontSize: '11px' }}>
                  Fokus: <strong>{v.primaryPartName}</strong> • Skor Bukti: <strong>{v.totalEvidence}</strong>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                  {v.fineAmount > 0 ? `Denda $${(v.fineAmount / 1_000_000).toFixed(1)}M` : 'Tanpa Denda'}
                  {v.pointsDeduction > 0 ? ` • -${v.pointsDeduction} Poin Konstruktor` : ''}
                  {v.bannedPartName ? ` • Ban ${v.bannedPartName}` : ''}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rm-grid-split-investigations">
        {/* Kolom Kiri: Daftar Kasus */}
        <div ref={listTopRef} className="rm-detail-scroll-target" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {issues.map((issue) => {
            const isSelected = selectedIssue?.id === issue.id;
            const isPending = issue.status === 'investigating';

            return (
              <div
                key={issue.id}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                onClick={() => handleSelectIssue(issue.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelectIssue(issue.id);
                  }
                }}
                className={`rm-card ${isSelected ? 'rm-selected-card' : ''}`}
                style={{
                  cursor: 'pointer',
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                    <span className={`rm-tag ${issue.severity === 'Critical' ? 'rm-tag-danger' : 'rm-tag-warning'}`}>
                      {issue.severity} • {issue.category}
                    </span>
                    {issue.detectionLayer && (
                      <span className="rm-tag rm-tag-purple" style={{ fontSize: '10px' }}>
                        {issue.detectionLayer === 'stealth_protest'
                          ? 'Rival Protest'
                          : issue.detectionLayer === 'conditional_signature'
                          ? 'Signature'
                          : 'Parc Fermé'}
                      </span>
                    )}
                    {issue.dsqOnFail && (
                      <span className="rm-tag rm-tag-danger" style={{ fontSize: '10px' }}>DSQ</span>
                    )}
                  </div>
                  <span style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>Pekan {issue.discoveredWeek}</span>
                </div>

                <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--clr-heading)' }}>
                  {issue.title}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                  <span style={{ color: 'var(--clr-text-secondary)' }}>Terduga: <strong style={{ color: 'var(--clr-text-primary)' }}>{issue.teamName}</strong></span>
                  {isPending ? (
                    <span className="rm-text-red" style={{ fontWeight: 700, fontSize: '11px' }}>Menunggu Putusan</span>
                  ) : (
                    <span className="rm-text-green" style={{ fontWeight: 600, fontSize: '11px' }}>Kasus Ditutup</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Kolom Kanan: Detail Berkas & Tombol Keputusan */}
        {selectedIssue && (
          <div ref={detailPanelRef} className="rm-card-featured rm-sticky-panel rm-detail-scroll-target">
            <button
              type="button"
              className="rm-btn rm-btn-ghost rm-mobile-back-to-list"
              onClick={() => listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              ↑ Kembali ke Daftar Kasus
            </button>
            <div style={{ borderBottom: '1px solid var(--clr-border-subtle)', paddingBottom: '14px', marginBottom: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span className="rm-tag rm-tag-danger">{selectedIssue.category}</span>
                <span style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>
                  Status: {selectedIssue.status === 'investigating' ? 'Sedang Diinvestigasi' : 'Sudah Divonis'}
                </span>
              </div>
              <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--clr-heading)' }}>{selectedIssue.title}</h2>
              <div className="rm-text-yellow" style={{ fontSize: '12px', marginTop: '2px', fontWeight: 600 }}>
                Subjek: Tim {selectedIssue.teamName}
              </div>
            </div>

            {/* Deskripsi Laporan Inspektur */}
            <div style={{ marginBottom: '16px' }}>
              <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)', textTransform: 'uppercase', marginBottom: '6px', fontWeight: 700 }}>
                Laporan Teknis Pengawas (Technical Report):
              </div>
              <div className="rm-report-box">
                {selectedIssue.description}
              </div>
            </div>

            {/* Jejak Performa Posisi Tim di Balapan Terakhir */}
            <div className="rm-scrut-history-box">
              <div className="rm-scrut-history-head">
                <span>Jejak Posisi Tim di Balapan Terakhir</span>
                <span className="rm-tag rm-tag-info">
                  {teamRecentRaces.length > 0
                    ? `${teamRecentRaces.length} Seri Terekam`
                    : 'Belum Ada Data'}
                </span>
              </div>
              {teamRecentRaces.length === 0 ? (
                <div className="rm-scrut-history-empty">
                  Belum ada riwayat hasil balapan terekam untuk {selectedIssue.teamName}. Setelah
                  Grand Prix musim selesai, jejak posisi start dan finis tim akan tampil di sini.
                </div>
              ) : (
                <div className="rm-scrut-history-list">
                  {teamRecentRaces.map((race) => (
                    <button
                      key={`${race.seasonNumber}-${race.round}-${race.roundEntry.circuitId}`}
                      type="button"
                      className="rm-scrut-history-item"
                      onClick={() =>
                        setInspectRoundModal({
                          roundEntry: race.roundEntry,
                          seasonNumber: race.seasonNumber,
                        })
                      }
                    >
                      <div className="rm-scrut-history-top">
                        <span className="rm-scrut-history-circuit">
                          <strong>
                            M{race.seasonNumber} Seri {race.round}
                          </strong>{' '}
                          • {race.flag} {race.circuitName}
                        </span>
                        <span className="rm-scrut-history-open">
                          <span>Lihat Grid</span>
                          <Icon name="arrow-right" size={12} />
                        </span>
                      </div>
                      <div className="rm-scrut-history-drivers">
                        {race.driverResults.map((drv) => {
                          const delta =
                            !drv.dnf && drv.gridPosition != null && drv.position != null
                              ? drv.gridPosition - drv.position
                              : null;
                          return (
                            <span key={drv.driverId} className="rm-scrut-driver-chip">
                              <span className="rm-scrut-driver-name">{drv.name}:</span>
                              {drv.dnf ? (
                                <span className="rm-text-red" style={{ fontWeight: 700 }}>
                                  {drv.gridPosition != null ? `Grid P${drv.gridPosition} → ` : ''}
                                  DNF
                                </span>
                              ) : (
                                <>
                                  <strong>
                                    {drv.gridPosition != null
                                      ? `Grid P${drv.gridPosition} → P${drv.position}`
                                      : `P${drv.position}`}
                                  </strong>
                                  {delta !== null && (
                                    <span
                                      className={`rm-grid-delta ${
                                        delta > 0
                                          ? 'rm-grid-delta--up'
                                          : delta < 0
                                          ? 'rm-grid-delta--down'
                                          : 'rm-grid-delta--flat'
                                      }`}
                                    >
                                      {delta > 0 ? `+${delta}` : delta < 0 ? `${delta}` : '='}
                                    </span>
                                  )}
                                </>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Putusan */}
            {selectedIssue.status !== 'investigating' ? (
              <div className="rm-resolved-box">
                <div style={{ fontWeight: 700, marginBottom: '2px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span>Putusan Resmi Diberlakukan:</span>
                  {selectedIssue.resolvedBy === 'FIA AI' && (
                    <span className="rm-tag rm-tag-info">Putusan FIA AI</span>
                  )}
                </div>
                <div>{selectedIssue.resolvedNotes}</div>
              </div>
            ) : isTeamPrincipal ? (
              <div
                className="rm-card"
                style={{
                  padding: '12px 14px',
                  borderColor: 'var(--clr-status-blue)',
                  background: 'rgba(56, 189, 248, 0.08)',
                  fontSize: '12px',
                  color: 'var(--clr-text-secondary)',
                  lineHeight: 1.5,
                }}
              >
                <div style={{ fontWeight: 700, color: 'var(--clr-heading)', marginBottom: '4px' }}>
                  Mode Team Principal (Ditangani FIA AI)
                </div>
                <p style={{ margin: '0 0 10px' }}>
                  Kasus sedang ditangani Dewan Pengawas FIA dan akan diputuskan otomatis usai Grand Prix. Anda juga dapat memicu sidang putusan FIA sekarang.
                </p>
                <button
                  type="button"
                  className="rm-btn rm-btn-primary"
                  style={{ padding: '6px 12px', fontSize: '12px' }}
                  onClick={() => runFiaAiScrutineeringNow?.()}
                >
                  Minta Putusan Sidang FIA Sekarang
                </button>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)', textTransform: 'uppercase', marginBottom: '10px', fontWeight: 700 }}>
                  Pilih Tindakan Komisioner Balap:
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <button
                    className="rm-btn rm-btn-outline"
                    onClick={() => resolveIssue(selectedIssue.id, 'close_loophole')}
                    style={{ textAlign: 'left', padding: '10px 12px', justifyContent: 'flex-start' }}
                  >
                    <div>
                      <div className="rm-text-yellow" style={{ fontWeight: 700, fontSize: '13px' }}>
                        1. Tutup Celah Regulasi (Technical Directive)
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '2px', whiteSpace: 'normal' }}>
                        Tutup celah abu-abu. Reputasi liga naik (+4), tim diwajibkan memodifikasi part tanpa denda.
                      </div>
                    </div>
                  </button>

                  <button
                    className="rm-btn rm-btn-danger"
                    onClick={() => resolveIssue(selectedIssue.id, 'fine_and_penalty')}
                    style={{ textAlign: 'left', padding: '10px 12px', justifyContent: 'flex-start' }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '13px' }}>
                        2. Denda Finansial (+${(selectedIssue.fineAmount / 1_000_000).toFixed(1)}M ke Kas Liga)
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '2px', whiteSpace: 'normal' }}>
                        Jatuhkan sanksi denda finansial berat yang disetor ke kas liga. Integritas liga naik signifikan (+7).
                      </div>
                    </div>
                  </button>

                  <button
                    className="rm-btn rm-btn-danger"
                    onClick={() => resolveIssue(selectedIssue.id, 'ban_team')}
                    style={{ textAlign: 'left', padding: '10px 12px', justifyContent: 'flex-start', borderColor: '#ef4444' }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '13px' }}>
                        4. Ban Tim dari Grid (Bekukan Lisensi &amp; Diskualifikasi Poin)
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '2px', whiteSpace: 'normal' }}>
                        Coret tim dari grid aktif, lepas pembalap ke Free Agent, dan hapus seluruh poin konstruktor. Integritas liga naik (+10).
                      </div>
                    </div>
                  </button>

                  <button
                    className="rm-btn rm-btn-ghost"
                    onClick={() => resolveIssue(selectedIssue.id, 'ignore_drama')}
                    style={{ textAlign: 'left', padding: '8px 12px', justifyContent: 'flex-start' }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, color: 'var(--clr-text-secondary)', fontSize: '13px' }}>
                        3. Tolak Protes &amp; Biarkan Rivalitas Memanas
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)', marginTop: '2px', whiteSpace: 'normal' }}>
                        Tingkatkan tensi drama paddock di media sosial. Integritas sedikit berkurang (-5).
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <RaceResultModal
        isOpen={Boolean(inspectRoundModal)}
        roundEntry={inspectRoundModal?.roundEntry || null}
        seasonNumber={inspectRoundModal?.seasonNumber}
        highlightTeamId={selectedIssue?.teamId || null}
        onClose={() => setInspectRoundModal(null)}
      />
    </div>
  );
}
