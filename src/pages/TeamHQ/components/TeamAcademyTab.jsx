import React, { useState } from 'react';
import Icon from '../../../components/common/Icon.jsx';
import DriverPeekTrigger from '../../../components/common/DriverPeekTrigger.jsx';
import DriverDetailModal from '../../../components/common/DriverDetailModal.jsx';
import { formatCompactCurrency } from '../../../utils/formatters.js';
import { TRAIT_CATALOG } from '../../../engine/driverTraitsCatalog.js';
import { PERSONALITY_CATALOG } from '../../../engine/driverPersonalityEngine.js';
import {
  ACADEMY_MAX_AGE,
  ACADEMY_TRAINING_FOCUSES,
  getScoutedPotentialEstimate,
} from '../../../engine/academyEngine.js';

export default function TeamAcademyTab({
  activeTeam,
  minDriverAge = 18,
  setAcademyDriverFocus,
  trainTeamAcademyDriver,
  promoteAcademyDriver,
  releaseAcademyDriver,
  recruitAcademyProspect,
  onFeedback,
}) {
  const [targetSeat, setTargetSeat] = useState(0);
  const [selectedDriver, setSelectedDriver] = useState(null);

  const academy = activeTeam?.academy || { maxSlots: 3, facilityLevel: 1, drivers: [] };
  const academyDrivers = academy.drivers || [];
  const maxSlots = academy.maxSlots || 3;
  const teamDrivers = activeTeam?.drivers || [];

  const handleRecruit = () => {
    const res = recruitAcademyProspect?.();
    if (res?.ok) {
      onFeedback?.({
        ok: true,
        text: `Prospek baru ${res.prospect.name} (${res.prospect.age} thn, OVR ${res.prospect.ovr}) resmi bergabung ke Akademi ${activeTeam.name}!`,
      });
    } else if (res?.reason) {
      onFeedback?.({ ok: false, text: res.reason });
    }
  };

  const handleTrain = (driver) => {
    const focusId = driver.academyStatus?.trainingFocus || 'pace_sprint';
    const res = trainTeamAcademyDriver?.(driver.id, focusId);
    if (res?.ok) {
      const traitMsg =
        res.newlyDiscoveredTraits?.length > 0
          ? ` • Trait Baru Terungkap: ${res.newlyDiscoveredTraits.join(', ')}!`
          : '';
      onFeedback?.({
        ok: true,
        text: `${res.summary}${traitMsg}`,
      });
    } else if (res?.reason) {
      onFeedback?.({ ok: false, text: res.reason });
    }
  };

  const handlePromote = (driver) => {
    const res = promoteAcademyDriver?.(driver.id, targetSeat);
    if (res?.ok) {
      onFeedback?.({
        ok: true,
        text: `PROMOSI! ${driver.name} resmi naik ke Kursi #${targetSeat + 1} ${activeTeam.name}!`,
      });
    } else if (res?.reason) {
      onFeedback?.({ ok: false, text: res.reason });
    }
  };

  const handleRelease = (driver) => {
    const res = releaseAcademyDriver?.(driver.id);
    if (res?.ok) {
      onFeedback?.({
        ok: true,
        text: `${driver.name} dilepas dari Akademi dan masuk ke Bursa Free Agent.`,
      });
    } else if (res?.reason) {
      onFeedback?.({ ok: false, text: res.reason });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header Card */}
      <div className="rm-card-featured">
        <div className="rm-section-head">
          <div>
            <h2 className="rm-section-title" style={{ margin: 0 }}>
              AKADEMI PEMBALAP MUDA — {activeTeam?.name?.toUpperCase()}
            </h2>
            <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', margin: '4px 0 0' }}>
              Arahkan kursor ke kartu pembalap untuk melihat atribut terbaik, atau klik untuk membuka seluruh 10 atribut, trait &amp; personality.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="rm-tag rm-tag-info">
              Slot: {academyDrivers.length}/{maxSlots}
            </span>
            <span className="rm-tag rm-tag-purple">Fasilitas Lv.{academy.facilityLevel || 1}</span>
            <button
              type="button"
              className="rm-btn rm-btn-primary"
              disabled={academyDrivers.length >= maxSlots}
              onClick={handleRecruit}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                opacity: academyDrivers.length >= maxSlots ? 0.55 : 1,
              }}
            >
              <Icon name="plus" size={14} />
              <span>Rekrut Prospek ($1.5M)</span>
            </button>
          </div>
        </div>

        {/* Target Seat Selector for Promotion */}
        <div
          style={{
            marginTop: '10px',
            paddingTop: '10px',
            borderTop: '1px solid var(--clr-border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '12px', color: 'var(--clr-text-secondary)' }}>
            Target Kursi Promosi:{' '}
            <strong style={{ color: 'var(--clr-heading)' }}>
              Kursi #{targetSeat + 1} ({teamDrivers[targetSeat]?.name || 'Kosong'})
            </strong>
          </span>
          <div style={{ display: 'flex', gap: '6px' }}>
            {[0, 1].map((seat) => (
              <button
                key={seat}
                type="button"
                className={`rm-btn ${targetSeat === seat ? 'rm-btn-primary' : 'rm-btn-outline'}`}
                style={{ padding: '4px 10px', fontSize: '11px' }}
                onClick={() => setTargetSeat(seat)}
              >
                Kursi #{seat + 1}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Academy Drivers Grid */}
      {academyDrivers.length === 0 ? (
        <div className="rm-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--clr-text-secondary)' }}>
          Akademi saat ini kosong. Klik <strong>Rekrut Prospek ($1.5M)</strong> untuk mencari pembalap muda baru.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '14px' }}>
          {academyDrivers.map((drv) => {
            const scout = getScoutedPotentialEstimate(drv);
            const focusId = drv.academyStatus?.trainingFocus || 'pace_sprint';
            const focusMeta = ACADEMY_TRAINING_FOCUSES[focusId] || ACADEMY_TRAINING_FOCUSES.pace_sprint;
            const trainedThisRound = Boolean(drv.academyStatus?.trainedThisRound);
            const canPromote = (drv.age ?? 17) >= minDriverAge;
            const traits = drv.traits || [];
            const discoveredTraits = traits.filter((t) => t.discovered);
            const hiddenTraitCount = traits.length - discoveredTraits.length;
            const personalities = drv.personalities || [];
            const isFinalYear = (drv.age ?? 17) >= ACADEMY_MAX_AGE;

            return (
              <DriverPeekTrigger
                key={drv.id}
                driver={drv}
                onOpenDetail={setSelectedDriver}
                className="rm-card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  borderColor: isFinalYear ? 'var(--clr-status-yellow)' : undefined,
                }}
              >
                {/* Top Identity & OVR */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--clr-heading)', fontFamily: 'var(--font-heading)' }}>
                      {drv.name} ({drv.nationality})
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '2px' }}>
                      Usia <strong>{drv.age} thn</strong> • Sesi: <strong>{drv.academyStatus?.sessionsCompleted || 0}</strong>
                      {isFinalYear && (
                        <span className="rm-text-yellow" style={{ marginLeft: '6px', fontWeight: 700 }}>
                          • Tahun Terakhir!
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', textTransform: 'uppercase' }}>
                      Current OVR
                    </div>
                    <div className="rm-text-yellow" style={{ fontSize: '20px', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>
                      {drv.ovr ?? drv.skill}
                    </div>
                  </div>
                </div>

                {/* Scouting Estimate */}
                <div
                  style={{
                    background: 'var(--rm-carbon-deep)',
                    border: '1px solid var(--clr-border-subtle)',
                    borderRadius: 'var(--rm-radius-sharp)',
                    padding: '8px 10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', textTransform: 'uppercase' }}>
                      Potensi ({scout.confidenceLabel})
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                      {scout.minEst} – {scout.maxEst} OVR
                    </div>
                  </div>
                  <span className="rm-tag rm-tag-purple">{scout.tierLabel}</span>
                </div>

                {/* Compact Personality & Trait Summary */}
                <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                  {personalities.slice(0, 2).map((pid) => {
                    const meta = PERSONALITY_CATALOG[pid];
                    if (!meta) return null;
                    return (
                      <span key={pid} className="rm-tag rm-tag-info" style={{ fontSize: '10px' }}>
                        {meta.name}
                      </span>
                    );
                  })}
                  {discoveredTraits.map((t) => {
                    const meta = TRAIT_CATALOG[t.id];
                    if (!meta) return null;
                    return (
                      <span
                        key={t.id}
                        className={`rm-tag ${meta.isNegative ? 'rm-tag-danger' : 'rm-tag-success'}`}
                        style={{ fontSize: '10px' }}
                      >
                        {meta.name}
                      </span>
                    );
                  })}
                  {hiddenTraitCount > 0 && (
                    <span
                      className="rm-tag"
                      style={{
                        fontSize: '10px',
                        background: 'var(--clr-bg-elevated)',
                        color: 'var(--clr-text-muted)',
                        border: '1px dashed var(--clr-border-subtle)',
                      }}
                    >
                      +{hiddenTraitCount} Trait Tersembunyi
                    </span>
                  )}
                </div>

                {/* Training Selector & Action Buttons */}
                <div
                  style={{
                    borderTop: '1px solid var(--clr-border-subtle)',
                    paddingTop: '10px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <label style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
                    Program Latihan:
                    <select
                      className="rm-select"
                      value={focusId}
                      onChange={(e) => setAcademyDriverFocus?.(drv.id, e.target.value)}
                      style={{ width: '100%', marginTop: '4px', fontSize: '11px', padding: '5px 8px' }}
                    >
                      {Object.values(ACADEMY_TRAINING_FOCUSES).map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label} ({formatCompactCurrency(f.cost)})
                        </option>
                      ))}
                    </select>
                  </label>

                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="rm-btn rm-btn-primary"
                      disabled={trainedThisRound}
                      onClick={() => handleTrain(drv)}
                      style={{
                        flex: '1 1 130px',
                        padding: '6px 10px',
                        fontSize: '12px',
                        opacity: trainedThisRound ? 0.55 : 1,
                      }}
                    >
                      <Icon name="zap" size={13} />
                      <span>
                        {trainedThisRound
                          ? 'Sudah Latihan'
                          : `Latih (${formatCompactCurrency(focusMeta.cost)})`}
                      </span>
                    </button>

                    <button
                      type="button"
                      className="rm-btn rm-btn-outline"
                      disabled={!canPromote}
                      onClick={() => handlePromote(drv)}
                      style={{
                        flex: '1 1 110px',
                        padding: '6px 10px',
                        fontSize: '12px',
                        opacity: canPromote ? 1 : 0.5,
                      }}
                    >
                      <span>{canPromote ? `Promosi (#${targetSeat + 1})` : `Min. ${minDriverAge} Thn`}</span>
                    </button>

                    <button
                      type="button"
                      className="rm-btn rm-btn-ghost"
                      onClick={() => setSelectedDriver(drv)}
                      style={{
                        padding: '6px 10px',
                        fontSize: '11px',
                        border: '1px solid var(--clr-border-subtle)',
                      }}
                    >
                      Detail
                    </button>

                    <button
                      type="button"
                      className="rm-btn rm-btn-ghost"
                      onClick={() => handleRelease(drv)}
                      style={{
                        padding: '6px 10px',
                        fontSize: '11px',
                        border: '1px solid var(--clr-border-subtle)',
                      }}
                    >
                      Lepas
                    </button>
                  </div>
                </div>
              </DriverPeekTrigger>
            );
          })}
        </div>
      )}

      <DriverDetailModal
        isOpen={Boolean(selectedDriver)}
        driver={selectedDriver}
        onClose={() => setSelectedDriver(null)}
      />
    </div>
  );
}
