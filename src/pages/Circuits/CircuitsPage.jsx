import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useShallow } from 'zustand/react/shallow';
import { useRaceManagerStore } from '../../store/useRaceManagerStore.js';
import Icon from '../../components/common/Icon.jsx';
import circuitExpansionPool from '../../data/circuitExpansionPool.json';
import {
  getAvailableExpansionCircuits,
  rollRandomCircuitProposal,
} from '../../engine/circuitGeneratorEngine.js';
import { formatCurrency } from '../../utils/formatters.js';
import { SEASON_CALENDAR_PRESETS } from '../../engine/championshipEngine.js';
import ScheduleEditorModal from '../../components/common/ScheduleEditorModal.jsx';

const CATEGORIES = [
  { id: 'ALL', label: 'Semua Kategori' },
  { id: 'Proyek & Rencana Baru', label: 'Proyek & Rencana Baru (Qiddiya, Madring, Bintan, dll.)' },
  { id: 'Non-F1 Modern', label: 'Non-F1 Modern (Mandalika, Assen, dll.)' },
  { id: 'Eks-F1 Klasik', label: 'Eks-F1 Klasik (Hockenheim, Istanbul, dll.)' },
  { id: 'Sirkuit Heritage', label: 'Sirkuit Heritage' },
];

const REGIONS = ['ALL', 'Asia-Pacific', 'Europe', 'Americas', 'Middle East', 'Africa'];

export default function CircuitsPage() {
  const navigate = useNavigate();
  const {
    circuits,
    selectedCircuitId,
    selectCircuit,
    funds,
    acquireGeneratedCircuit,
    managedTeamId,
    season,
    calendar,
    currentRoundIndex,
    seasonFinished,
    raceSetup,
    applyCalendarPreset,
    reorderCalendarRound,
    setCalendarRoundCircuit,
    addCalendarRound,
    removeCalendarRound,
    shuffleUpcomingCalendar,
  } = useRaceManagerStore(
    useShallow((state) => ({
      circuits: state.circuits,
      selectedCircuitId: state.selectedCircuitId,
      selectCircuit: state.selectCircuit,
      funds: state.funds,
      acquireGeneratedCircuit: state.acquireGeneratedCircuit,
      managedTeamId: state.managedTeamId,
      season: state.season,
      calendar: state.calendar,
      currentRoundIndex: state.currentRoundIndex,
      seasonFinished: state.seasonFinished,
      raceSetup: state.raceSetup,
      applyCalendarPreset: state.applyCalendarPreset,
      reorderCalendarRound: state.reorderCalendarRound,
      setCalendarRoundCircuit: state.setCalendarRoundCircuit,
      addCalendarRound: state.addCalendarRound,
      removeCalendarRound: state.removeCalendarRound,
      shuffleUpcomingCalendar: state.shuffleUpcomingCalendar,
    }))
  );
  const isTeamPrincipal = Boolean(managedTeamId);
  const [showScheduleEditor, setShowScheduleEditor] = useState(false);

  const sessionMode = raceSetup?.sessionMode || 'season';
  const isSeasonMode = sessionMode === 'season';
  const totalRounds = calendar?.length || 0;
  const calendarPresetId = raceSetup?.calendarPreset || 'classic_10';
  const activePreset =
    SEASON_CALENDAR_PRESETS.find((p) => p.id === calendarPresetId) || SEASON_CALENDAR_PRESETS[0];

  const [searchQuery, setSearchQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [genCategory, setGenCategory] = useState('ALL');
  const [genRegion, setGenRegion] = useState('ALL');
  const [activeProposal, setActiveProposal] = useState(null);
  const [builtCircuitBanner, setBuiltCircuitBanner] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const availablePool = useMemo(
    () =>
      getAvailableExpansionCircuits(circuitExpansionPool, circuits, {
        category: genCategory,
        region: genRegion,
      }),
    [circuits, genCategory, genRegion]
  );

  const totalRemainingCount = useMemo(
    () => getAvailableExpansionCircuits(circuitExpansionPool, circuits).length,
    [circuits]
  );

  const filteredCircuits = circuits.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.country.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.location.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesGrade =
      gradeFilter === 'ALL' ||
      (gradeFilter === 'GENERATED'
        ? Boolean(c.isGenerated)
        : c.grade.includes(gradeFilter));

    return matchesSearch && matchesGrade;
  });

  const handleSelectAndRace = (circuitId) => {
    if (isTeamPrincipal) return;
    selectCircuit(circuitId);
    navigate('/hq?hq=race');
  };

  const handleRollProposal = () => {
    setErrorMsg('');
    setBuiltCircuitBanner(null);
    const rolled = rollRandomCircuitProposal(circuitExpansionPool, circuits, {
      category: genCategory,
      region: genRegion,
      excludeId: activeProposal?.circuit?.id || null,
    });
    if (!rolled) {
      setActiveProposal(null);
      setErrorMsg('Tidak ada kandidat tersisa untuk kombinasi kategori & wilayah ini.');
      return;
    }
    setActiveProposal(rolled);
  };

  const handleAcquire = () => {
    if (!activeProposal) return;
    const result = acquireGeneratedCircuit(activeProposal.circuit, activeProposal.proposal);
    if (!result?.ok) {
      setErrorMsg(result?.reason || 'Gagal mendanai proyek sirkuit.');
      return;
    }
    setBuiltCircuitBanner({
      id: activeProposal.circuit.id,
      name: activeProposal.circuit.name,
      projectType: activeProposal.proposal.projectType,
      cost: activeProposal.proposal.totalCost,
    });
    setActiveProposal(null);
    setErrorMsg('');
  };

  const canAfford = activeProposal ? funds >= activeProposal.proposal.totalCost : false;

  return (
    <div className="animate-fadeIn">
      {/* Page Header */}
      <div className="rm-page-header">
        <div>
          <div className="rm-page-eyebrow">Race Control · Sirkuit</div>
          <h1 className="rm-page-title">
            <Icon name="globe" size={22} className="rm-text-red" />
            <span>LOKASI SIRKUIT DUNIA (WORLD RACE LOCATIONS)</span>
          </h1>
          <p className="rm-page-desc">
            Pangkalan data resmi <strong>{circuits.length} sirkuit balap internasional</strong> berstandar FIA. Tambah lokasi baru secara acak dari database sirkuit real-life melalui Generator Sirkuit.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span className="rm-tag rm-tag-success">{circuits.length} Sirkuit Aktif</span>
          {!isTeamPrincipal && (
            <button
              type="button"
              className={`rm-btn ${generatorOpen ? 'rm-btn-outline' : 'rm-btn-primary'}`}
              style={{ fontSize: '13px', padding: '7px 14px' }}
              onClick={() => setGeneratorOpen((prev) => !prev)}
            >
              <Icon name="zap" size={15} />
              <span>
                {generatorOpen
                  ? 'Tutup Generator Sirkuit'
                  : `Generator Sirkuit (${totalRemainingCount} Tersedia)`}
              </span>
            </button>
          )}
        </div>
      </div>

      {isTeamPrincipal && (
        <div
          className="rm-card"
          style={{
            marginBottom: '14px',
            padding: '10px 16px',
            borderColor: 'var(--clr-status-blue)',
            background: 'rgba(56, 189, 248, 0.1)',
            color: 'var(--clr-text-primary)',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <Icon name="shield" size={16} className="rm-text-blue" />
          <span>
            <strong>Kalender &amp; Tuan Rumah Ditentukan FIA (Mode Team Principal):</strong> Halaman ini bersifat referensi teknis. Pemilihan tuan rumah GP dan ekspansi sirkuit terkunci saat mengelola tim.
          </span>
        </div>
      )}

      {/* Confirmation Banner after building */}
      {builtCircuitBanner && (
        <div
          className="rm-card"
          style={{
            marginBottom: '16px',
            padding: '12px 16px',
            borderColor: 'var(--clr-status-green)',
            background: 'rgba(0, 210, 106, 0.12)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#6ee7b7', fontSize: '13px', fontWeight: 700 }}>
            <Icon name="check" size={16} />
            <span>
              Proyek {builtCircuitBanner.projectType} {builtCircuitBanner.name} selesai (
              {formatCurrency(builtCircuitBanner.cost)}) dan resmi masuk daftar FIA Grade 1!
            </span>
          </div>
          <button
            type="button"
            className="rm-btn rm-btn-primary"
            style={{ fontSize: '12px', padding: '6px 12px' }}
            onClick={() => handleSelectAndRace(builtCircuitBanner.id)}
          >
            Pilih &amp; Balap di Sirkuit Ini
          </button>
        </div>
      )}

      {/* Circuit Generator Studio */}
      {!isTeamPrincipal && generatorOpen && (
        <div
          className="rm-card-featured"
          style={{ marginBottom: '20px', padding: '18px' }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
              paddingBottom: '12px',
              marginBottom: '14px',
              borderBottom: '1px solid var(--clr-border-subtle)',
            }}
          >
            <div>
              <h2 style={{ fontSize: '17px', fontWeight: 800, color: 'var(--clr-heading)', fontFamily: 'var(--font-heading)' }}>
                CIRCUIT GENERATOR &amp; EKSPANSI REAL-LIFE
              </h2>
              <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)' }}>
                Acak sirkuit nyata di luar kalender utama (termasuk proyek baru seperti Qiddiya, Madring, Bintan, hingga trek eks-F1 legendaris). Setiap sirkuit membawa tagihan proyek Revitalisasi, Ekspansi, atau Rekonstruksi.
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                Kas Liga Tersedia
              </div>
              <div className="rm-text-green" style={{ fontSize: '16px', fontWeight: 800, fontFamily: 'var(--font-heading)', fontFeatureSettings: "'tnum' 1" }}>
                {formatCurrency(funds)}
              </div>
            </div>
          </div>

          {/* Generator Filters + Roll Button */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', flex: '1 1 260px', minWidth: 0 }}>
              <select
                value={genCategory}
                onChange={(e) => {
                  setGenCategory(e.target.value);
                  setActiveProposal(null);
                }}
                className="rm-select"
                style={{ flex: '1 1 220px', minWidth: 0 }}
                aria-label="Filter kategori sirkuit"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>

              <select
                value={genRegion}
                onChange={(e) => {
                  setGenRegion(e.target.value);
                  setActiveProposal(null);
                }}
                className="rm-select"
                style={{ flex: '1 1 150px', minWidth: 0 }}
                aria-label="Filter wilayah sirkuit"
              >
                {REGIONS.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg === 'ALL' ? 'Semua Wilayah' : reg}
                  </option>
                ))}
              </select>

              <span className="rm-tag rm-tag-info">
                {availablePool.length} Kandidat Tersedia
              </span>
            </div>

            <button
              type="button"
              className="rm-btn rm-btn-primary"
              disabled={availablePool.length === 0}
              onClick={handleRollProposal}
              style={{ flex: '1 1 200px', fontSize: '13px', padding: '9px 16px' }}
            >
              <Icon name="zap" size={15} />
              <span>{activeProposal ? 'Acak Ulang Kandidat' : 'Acak Sirkuit Real-Life'}</span>
            </button>
          </div>

          {errorMsg && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--rm-radius-control)',
                background: 'var(--rm-red-tint)',
                border: '1px solid rgba(255, 59, 48, 0.45)',
                color: '#fecaca',
                fontSize: '12px',
                marginBottom: '10px',
              }}
            >
              {errorMsg}
            </div>
          )}

          {/* Rolled Proposal Card */}
          {activeProposal ? (
            <div className="rm-grid-2" style={{ gap: '16px' }}>
              {/* Left: Circuit Dossier */}
              <div
                style={{
                  background: 'var(--rm-carbon-deep)',
                  border: '1px solid var(--clr-border-subtle)',
                  borderRadius: 'var(--rm-radius-control)',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '26px' }}>{activeProposal.circuit.flag}</span>
                    <div>
                      <h3 style={{ fontSize: '17px', fontWeight: 800, color: 'var(--clr-heading)', fontFamily: 'var(--font-heading)' }}>
                        {activeProposal.circuit.name}
                      </h3>
                      <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)' }}>
                        {activeProposal.circuit.location}, {activeProposal.circuit.country} ({activeProposal.circuit.region})
                      </div>
                    </div>
                  </div>
                  <span className="rm-tag rm-tag-warning">{activeProposal.circuit.eraStatus}</span>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', fontSize: '11px' }}>
                  <span className="rm-tag rm-tag-info">
                    Status Awal: {activeProposal.circuit.currentGrade} → FIA Grade 1
                  </span>
                  <span className="rm-tag rm-tag-success">
                    {activeProposal.circuit.lengthKm} km • {activeProposal.circuit.turns} Tikungan • {activeProposal.circuit.layouts.length} Layout
                  </span>
                </div>

                <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', lineHeight: 1.45 }}>
                  <strong style={{ color: 'var(--clr-heading)' }}>Karakteristik:</strong>{' '}
                  {activeProposal.circuit.characteristics}
                </div>

                <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', lineHeight: 1.45 }}>
                  <strong style={{ color: 'var(--clr-heading)' }}>Lingkup Proyek ({activeProposal.proposal.projectType}):</strong>{' '}
                  {activeProposal.proposal.brief}
                </div>

                <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)', fontFeatureSettings: "'tnum' 1" }}>
                  Rekor Referensi: {activeProposal.circuit.lapRecord}
                </div>
              </div>

              {/* Right: Project Billing Breakdown */}
              <div
                style={{
                  background: 'var(--rm-carbon-deep)',
                  border: '1px solid var(--clr-border-strong)',
                  borderRadius: 'var(--rm-radius-control)',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px', paddingBottom: '8px', borderBottom: '1px solid var(--clr-border-subtle)' }}>
                    <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '14px', color: 'var(--clr-heading)' }}>
                      TAGIHAN PROYEK {activeProposal.proposal.projectType.toUpperCase()}
                    </span>
                    <span className="rm-tag rm-tag-danger">Rencana Anggaran</span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px', fontFeatureSettings: "'tnum' 1" }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--clr-text-secondary)' }}>Aspal, Barrier &amp; Zona Run-Off</span>
                      <strong style={{ color: 'var(--clr-heading)' }}>
                        {formatCurrency(activeProposal.proposal.resurfacingAndSafetyCost)}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--clr-text-secondary)' }}>Ekspansi Pit Building &amp; Paddock</span>
                      <strong style={{ color: 'var(--clr-heading)' }}>
                        {formatCurrency(activeProposal.proposal.paddockAndPitCost)}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: 'var(--clr-text-secondary)' }}>Inspeksi &amp; Homologasi FIA Grade 1</span>
                      <strong style={{ color: 'var(--clr-heading)' }}>
                        {formatCurrency(activeProposal.proposal.fiaHomologationFee)}
                      </strong>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingTop: '10px',
                        marginTop: '4px',
                        borderTop: '1px solid var(--clr-border-strong)',
                      }}
                    >
                      <span style={{ fontWeight: 800, color: 'var(--clr-heading)', fontFamily: 'var(--font-heading)' }}>
                        TOTAL TAGIHAN PROYEK
                      </span>
                      <span className="rm-text-yellow" style={{ fontSize: '19px', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>
                        {formatCurrency(activeProposal.proposal.totalCost)}
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                      <span className="rm-tag rm-tag-success">
                        +{activeProposal.proposal.reputationBonus} Reputasi Liga
                      </span>
                      <span className="rm-tag rm-tag-info">
                        +{activeProposal.proposal.fanHypeBonus.toLocaleString('en-US')} Fans Baru
                      </span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="rm-btn rm-btn-outline"
                    onClick={handleRollProposal}
                    style={{ fontSize: '12px', padding: '8px 12px' }}
                  >
                    Acak Ulang
                  </button>
                  <button
                    type="button"
                    className="rm-btn rm-btn-primary"
                    disabled={!canAfford}
                    onClick={handleAcquire}
                    style={{ flex: 1, fontSize: '13px', padding: '8px 14px', justifyContent: 'center' }}
                  >
                    <Icon name="finance" size={15} />
                    <span>
                      {canAfford
                        ? `Danai ${activeProposal.proposal.projectType} & Buka Sirkuit`
                        : 'Kas Liga Tidak Mencukupi'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              style={{
                padding: '16px',
                textAlign: 'center',
                background: 'var(--rm-carbon-deep)',
                border: '1px dashed var(--clr-border-default)',
                borderRadius: 'var(--rm-radius-control)',
                color: 'var(--clr-text-secondary)',
                fontSize: '13px',
              }}
            >
              Klik <strong>Acak Sirkuit Real-Life</strong> untuk menarik proposal sirkuit acak lengkap dengan rincian tagihan proyeknya.
            </div>
          )}
        </div>
      )}

      {/* Jadwal Musim */}
      {calendar?.length > 0 && (
        <section className="rm-card rm-hq-card" style={{ marginBottom: '20px' }}>
          <div className="rm-hq-card-head">
            <div>
              <h2 className="rm-hq-card-title">
                Jadwal Musim {season} ({totalRounds} Seri)
              </h2>
              {activePreset?.label && (
                <div className="rm-season-schedule-sub">{activePreset.label}</div>
              )}
            </div>
            {!isTeamPrincipal && (
              <button
                type="button"
                className="rm-btn rm-btn-outline rm-btn-sm"
                onClick={() => setShowScheduleEditor(true)}
              >
                <Icon name="calendar" size={14} />
                <span>Atur Jadwal</span>
              </button>
            )}
          </div>

          <div className="rm-season-track-pills">
            {calendar.map((entry, idx) => {
              const isDone = entry.status === 'completed';
              const isCurrent = isSeasonMode && !seasonFinished && idx === currentRoundIndex && !isDone;
              return (
                <div
                  key={`${entry.round}-${entry.circuitId}`}
                  className={`rm-track-order-pill ${isCurrent ? 'is-current' : ''} ${
                    isDone ? 'is-done' : ''
                  }`}
                  title={`Seri ${entry.round}: ${entry.circuitName} (${entry.defaultLaps || 53} Laps)`}
                >
                  <span className="rm-track-order-num">R{entry.round}</span>
                  <span>{entry.flag}</span>
                  <span className="rm-track-order-name">
                    {entry.circuitName.replace(/^(Autodromo Nazionale |Autódromo |Circuit de )/i, '')}
                  </span>
                  <span className="rm-track-order-laps">{entry.defaultLaps || 53}L</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Filter & Search Bar */}
      <div className="rm-filter-bar">
        <div style={{ flexGrow: 1, position: 'relative', display: 'flex', alignItems: 'center' }}>
          <span style={{ position: 'absolute', left: '12px', color: 'var(--clr-text-muted)', display: 'flex', alignItems: 'center' }}>
            <Icon name="search" size={16} />
          </span>
          <input
            type="text"
            aria-label="Cari sirkuit berdasarkan nama, negara, atau kota"
            placeholder="Cari sirkuit, negara, atau kota…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="rm-input"
            style={{ paddingLeft: '36px' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            className={`rm-btn ${gradeFilter === 'ALL' ? 'rm-btn-primary' : 'rm-btn-outline'}`}
            onClick={() => setGradeFilter('ALL')}
            style={{ flex: '1 1 auto', padding: '7px 14px', fontSize: '13px' }}
          >
            Semua ({circuits.length})
          </button>
          <button
            className={`rm-btn ${gradeFilter === 'Grade 1' ? 'rm-btn-primary' : 'rm-btn-outline'}`}
            onClick={() => setGradeFilter('Grade 1')}
            style={{ flex: '1 1 auto', padding: '7px 14px', fontSize: '13px' }}
          >
            FIA Grade 1
          </button>
          <button
            className={`rm-btn ${gradeFilter === 'GENERATED' ? 'rm-btn-primary' : 'rm-btn-outline'}`}
            onClick={() => setGradeFilter('GENERATED')}
            style={{ flex: '1 1 auto', padding: '7px 14px', fontSize: '13px' }}
          >
            Ekspansi Baru
          </button>
        </div>
      </div>

      {/* Circuits Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))',
          gap: '16px'
        }}
      >
        {filteredCircuits.map((circuit) => {
          const isSelected = selectedCircuitId === circuit.id;

          return (
            <div
              key={circuit.id}
              className={`rm-circuit-card ${isSelected ? 'rm-selected-card' : ''}`}
            >
              <div>
                {/* Header Card */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '20px' }}>{circuit.flag}</span>
                    <div>
                      <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--clr-heading)', lineHeight: '1.2' }}>
                        {circuit.name}
                      </h2>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '2px' }}>
                        {circuit.location}, {circuit.country}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px', flexShrink: 0 }}>
                    <span className="rm-tag rm-tag-info" style={{ fontSize: '10px' }}>
                      {circuit.grade}
                    </span>
                    {circuit.isGenerated && (
                      <span className="rm-tag rm-tag-warning" style={{ fontSize: '10px' }}>
                        {circuit.projectType || 'Ekspansi Baru'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Specs Pill */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '6px',
                    margin: '10px 0',
                    background: 'var(--rm-carbon-deep)',
                    border: '1px solid var(--clr-border-subtle)',
                    padding: '8px',
                    borderRadius: 'var(--rm-radius-sharp)'
                  }}
                >
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', textTransform: 'uppercase' }}>Panjang</div>
                    <div className="rm-text-yellow" style={{ fontWeight: 700, fontSize: '13px', fontFeatureSettings: "'tnum' 1" }}>
                      {circuit.lengthKm} km
                    </div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', textTransform: 'uppercase' }}>Tikungan</div>
                    <div className="rm-text-blue" style={{ fontWeight: 700, fontSize: '13px', fontFeatureSettings: "'tnum' 1" }}>
                      {circuit.turns}
                    </div>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', textTransform: 'uppercase' }}>Layout</div>
                    <div className="rm-text-green" style={{ fontWeight: 700, fontSize: '13px', fontFeatureSettings: "'tnum' 1" }}>
                      {circuit.layouts.length} Opsi
                    </div>
                  </div>
                </div>

                {/* Karakteristik */}
                <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginBottom: '8px', lineHeight: '1.4' }}>
                  <strong style={{ color: 'var(--clr-heading)' }}>Karakter:</strong> {circuit.characteristics}
                </div>

                {/* Pilihan Layout */}
                <div style={{ marginTop: '8px', marginBottom: '10px' }}>
                  <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', textTransform: 'uppercase', marginBottom: '4px', fontWeight: 700 }}>
                    Layout Tersedia:
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    {circuit.layouts.map((l, idx) => (
                      <div
                        key={idx}
                        style={{
                          fontSize: '11px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '4px 8px',
                          background: 'var(--rm-carbon-deep)',
                          borderRadius: 'var(--rm-radius-sharp)',
                          fontFeatureSettings: "'tnum' 1"
                        }}
                      >
                        <span style={{ color: 'var(--clr-text-primary)', fontWeight: 500, minWidth: 0 }}>• {l.name}</span>
                        <span style={{ color: 'var(--clr-text-muted)', flexShrink: 0 }}>{l.lengthKm} km</span>
                      </div>
                    ))}
                  </div>
                </div>

                {circuit.lapRecord && (
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)', marginBottom: '14px', fontFeatureSettings: "'tnum' 1" }}>
                    Rekor Lap: <span style={{ color: 'var(--clr-text-secondary)' }}>{circuit.lapRecord}</span>
                  </div>
                )}
              </div>

              {/* Tombol Pilih (tersembunyi pada Mode Team Principal) */}
              {!isTeamPrincipal ? (
                <div>
                  <button
                    className={`rm-btn ${isSelected ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                    onClick={() => handleSelectAndRace(circuit.id)}
                    style={{ width: '100%', padding: '8px' }}
                  >
                    {isSelected ? (
                      <>
                        <Icon name="check" size={14} />
                        <span>Sirkuit Terpilih (Ke Race Control)</span>
                      </>
                    ) : (
                      <span>Pilih Sebagai Tuan Rumah GP</span>
                    )}
                  </button>
                </div>
              ) : isSelected ? (
                <div className="rm-tag rm-tag-info" style={{ justifyContent: 'center', width: '100%', padding: '7px' }}>
                  <Icon name="flag" size={13} />
                  <span>Tuan Rumah GP Berikutnya</span>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {!isTeamPrincipal && (
        <ScheduleEditorModal
          isOpen={showScheduleEditor}
          onClose={() => setShowScheduleEditor(false)}
          season={season}
          calendar={calendar}
          circuits={circuits}
          currentRoundIndex={currentRoundIndex}
          seasonFinished={seasonFinished}
          calendarPresetId={calendarPresetId}
          activePreset={activePreset}
          applyCalendarPreset={applyCalendarPreset}
          reorderCalendarRound={reorderCalendarRound}
          setCalendarRoundCircuit={setCalendarRoundCircuit}
          addCalendarRound={addCalendarRound}
          removeCalendarRound={removeCalendarRound}
          shuffleUpcomingCalendar={shuffleUpcomingCalendar}
        />
      )}
    </div>
  );
}
