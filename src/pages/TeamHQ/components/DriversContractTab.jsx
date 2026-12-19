import React, { useState } from 'react';
import TeamLogo from '../../../components/common/TeamLogo.jsx';
import DriverPeekTrigger from '../../../components/common/DriverPeekTrigger.jsx';
import DriverDetailModal from '../../../components/common/DriverDetailModal.jsx';
import { formatCompactCurrency } from '../../../utils/formatters.js';
import {
  getDriverBuyoutCost,
  getDriverExpectedSalary,
  getDriverSeveranceCost,
  getDriverSigningBonus,
} from '../../../engine/teamPrincipalEngine.js';
import {
  TRAINING_PROGRAMS,
  ACADEMY_FOCUSES,
  computeEffectiveDriverStats,
  getTraitMetadata,
  normalizeDriverDynamics,
} from '../../../engine/driverDynamicsEngine.js';

const ROLE_LABELS = {
  number1: 'Pembalap No. 1',
  equal: 'Setara (Equal)',
  support: 'Support',
};

export default function DriversContractTab({
  activeTeam,
  teams,
  freeAgents,
  setDriverRoleStatus,
  setDriverTrainingProgram,
  setDriverAcademyFocus,
  renewDriverContract,
  signFreeAgentToSeat,
  poachRivalDriver,
  transferDriverBetweenOwnedTeams,
  onFeedback,
}) {
  const [targetSeat, setTargetSeat] = useState(0); // 0 = Mobil #1, 1 = Mobil #2
  const [editingDriverId, setEditingDriverId] = useState(null);
  const [offerSalary, setOfferSalary] = useState(0);
  const [offerSeasons, setOfferSeasons] = useState(2);
  const [offerRole, setOfferRole] = useState('equal');
  const [selectedDriver, setSelectedDriver] = useState(null);

  const teamDrivers = activeTeam.drivers || [];
  const outgoingDriver = teamDrivers[targetSeat] || null;
  const severanceCost = outgoingDriver ? getDriverSeveranceCost(outgoingDriver) : 0;

  const openNegotiation = (driver) => {
    const role = driver.roleStatus || 'equal';
    setEditingDriverId(driver.id);
    setOfferRole(role);
    setOfferSeasons(2);
    setOfferSalary(getDriverExpectedSalary(driver, role));
  };

  const handleRenewSubmit = (driverId) => {
    const res = renewDriverContract(driverId, {
      offeredSalary: offerSalary,
      seasons: offerSeasons,
      roleStatus: offerRole,
    });
    if (res.ok) {
      setEditingDriverId(null);
      onFeedback({
        ok: true,
        text: `${res.reason}${
          res.signingBonus ? ` (Signing Bonus ${formatCompactCurrency(res.signingBonus)})` : ''
        }`,
      });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  const handleRoleChange = (driverId, roleStatus) => {
    const res = setDriverRoleStatus(driverId, roleStatus);
    if (res.ok) {
      onFeedback({ ok: true, text: `Peran garasi diperbarui ke ${ROLE_LABELS[roleStatus]}.` });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  const handleSignFreeAgent = (fa) => {
    const expected = getDriverExpectedSalary(fa, 'equal');
    const res = signFreeAgentToSeat(fa.id, targetSeat, {
      offeredSalary: expected,
      seasons: 2,
      roleStatus: 'equal',
    });
    if (res.ok) {
      onFeedback({
        ok: true,
        text: `${fa.name} resmi direkrut ke Kursi #${targetSeat + 1} (Signing Bonus ${formatCompactCurrency(
          res.signingBonus || 0
        )}${res.severance > 0 ? `, Pesangon ${formatCompactCurrency(res.severance)}` : ''}).`,
      });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  const handlePoach = (rivalTeam, rivalDriver) => {
    const res = poachRivalDriver(rivalTeam.id, rivalDriver.id, targetSeat);
    if (res.ok) {
      onFeedback({
        ok: true,
        text: `BOM TRANSFER! ${rivalDriver.name} dibajak dari ${rivalTeam.name} ke Kursi #${
          targetSeat + 1
        } (Total biaya ${formatCompactCurrency(res.totalCost)}).`,
      });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  const handleSisterTransfer = (sisterTeam, driver, mode = 'swap') => {
    if (!transferDriverBetweenOwnedTeams) return;
    const res = transferDriverBetweenOwnedTeams(sisterTeam.id, driver.id, targetSeat, { mode });
    if (res.ok) {
      const verb = res.isRecall
        ? 'ditarik kembali dari pinjaman'
        : res.isLoan
        ? 'dipinjam'
        : 'ditukar';
      onFeedback({
        ok: true,
        text: `${driver.name} berhasil ${verb} ke Kursi #${targetSeat + 1} ${activeTeam.name}${
          res.swappedWith ? ` (bertukar dengan ${res.swappedWith.name})` : ''
        } — Tanpa Buyout!`,
      });
    } else {
      onFeedback({ ok: false, text: res.reason });
    }
  };

  const otherOwnedTeams = (teams || []).filter(
    (t) => t.id !== activeTeam.id && t.isOwnedByPlayer && (t.drivers || []).length > 0
  );

  const rivalDrivers = teams
    .filter(
      (t) =>
        t.id !== activeTeam.id &&
        !t.isOwnedByPlayer &&
        t.licenseActive &&
        (t.drivers || []).length > 0
    )
    .flatMap((t) => (t.drivers || []).map((d) => ({ team: t, driver: d })))
    .sort((a, b) => (b.driver.skill || 75) - (a.driver.skill || 75));

  const sortedFreeAgents = [...(freeAgents || [])].sort(
    (a, b) => (b.skill || 75) - (a.skill || 75)
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Current Garage Lineup + Morale & Contract Renewal */}
      <div className="rm-card-featured">
        <div className="rm-section-head">
          <h2 className="rm-section-title">GARASI PEMBALAP &amp; MORAL ({teamDrivers.length}/2)</h2>
          <span className="rm-tag rm-tag-info">Budget Tim: {formatCompactCurrency(activeTeam.budget ?? 0)}</span>
        </div>

        {teamDrivers.length === 0 ? (
          <p style={{ fontSize: '13px', color: 'var(--clr-text-secondary)', margin: 0 }}>
            Belum ada pembalap di garasi. Rekrut Free Agent di bawah untuk mengisi kursi.
          </p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '12px' }}>
            {teamDrivers.map((rawDriver, idx) => {
              const d = normalizeDriverDynamics(rawDriver);
              const eff = computeEffectiveDriverStats(d, { sessionType: 'race' });
              const traitMeta = getTraitMetadata(d.trait);
              const morale = typeof d.morale === 'number' ? d.morale : 75;
              const roleStatus = d.roleStatus || 'equal';
              const moraleTone =
                morale >= 75 ? 'var(--clr-status-green)' : morale >= 45 ? 'var(--clr-status-yellow)' : 'var(--clr-status-red)';
              const fatigueTone =
                d.fatigue >= 70 ? 'var(--clr-status-red)' : d.fatigue >= 45 ? 'var(--clr-status-yellow)' : 'var(--clr-status-green)';
              const formLabel = d.form > 0 ? `+${d.form}` : `${d.form}`;
              const isYoungOrAcademy = Boolean(d.isAcademyLoan || (d.age ?? 25) <= 24);
              const isNegotiating = editingDriverId === d.id;

              return (
                <div
                  key={d.id}
                  style={{
                    background: 'var(--clr-bg-elevated)',
                    border: '1px solid var(--clr-border-subtle)',
                    borderRadius: 'var(--rm-radius-sharp)',
                    padding: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <DriverPeekTrigger
                    driver={d}
                    onOpenDetail={setSelectedDriver}
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}
                  >
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                        Kursi #{idx + 1} — {d.name} ({d.nationality})
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '2px' }}>
                        OVR <strong>{d.ovr ?? d.skill}</strong> (Efektif{' '}
                        <strong style={{ color: eff.effectiveSkill >= d.skill ? 'var(--clr-status-green)' : 'var(--clr-status-yellow)' }}>
                          {eff.effectiveSkill}
                        </strong>
                        ) • Usia <strong>{d.age}</strong> • Klik untuk 10 Atribut &amp; Trait
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '2px' }}>
                        Gaji <strong>{formatCompactCurrency(d.salary ?? 0)}</strong>/musim • Sisa{' '}
                        <strong>{d.contractSeasonsLeft ?? 1}</strong> musim
                      </div>
                    </div>
                    <span className="rm-tag rm-tag-purple">{ROLE_LABELS[roleStatus]}</span>
                  </DriverPeekTrigger>

                  {/* Trait Pros & Cons */}
                  <div
                    style={{
                      fontSize: '11px',
                      padding: '6px 8px',
                      background: 'var(--clr-bg-primary)',
                      borderRadius: '4px',
                      color: 'var(--clr-text-secondary)',
                    }}
                  >
                    <div>
                      <strong style={{ color: 'var(--clr-heading)' }}>{traitMeta.label}:</strong> {traitMeta.pros} |{' '}
                      <span style={{ color: 'var(--clr-status-yellow)' }}>{traitMeta.cons}</span>
                    </div>
                    {d.traitProgress?.targetTrait && (
                      <div style={{ marginTop: '4px', fontSize: '10px' }}>
                        Evolusi menuju <strong>{d.traitProgress.targetTrait}</strong>:{' '}
                        <strong>{Math.min(100, d.traitProgress.points || 0)}%</strong>
                      </div>
                    )}
                  </div>

                  {/* Form, Fatigue, Morale Grid */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', fontSize: '11px' }}>
                    <div>
                      <span style={{ color: 'var(--clr-text-secondary)' }}>Form: </span>
                      <strong style={{ color: d.form > 0 ? 'var(--clr-status-green)' : d.form < 0 ? 'var(--clr-status-red)' : 'var(--clr-heading)' }}>
                        {formLabel}
                      </strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--clr-text-secondary)' }}>Fatigue: </span>
                      <strong style={{ color: fatigueTone }}>{d.fatigue}%</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--clr-text-secondary)' }}>Adapt: </span>
                      <strong>{d.adaptability}</strong>
                    </div>
                  </div>

                  {/* Morale Bar */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '3px' }}>
                      <span style={{ color: 'var(--clr-text-secondary)' }}>Moral Garasi</span>
                      <strong style={{ color: moraleTone, fontFeatureSettings: "'tnum' 1" }}>{morale}%</strong>
                    </div>
                    <div style={{ height: '6px', background: 'var(--clr-bg-primary)', borderRadius: '999px', overflow: 'hidden' }}>
                      <div style={{ width: `${morale}%`, height: '100%', background: moraleTone }} />
                    </div>
                  </div>

                  {/* Training & Academy Program Selectors */}
                  {setDriverTrainingProgram && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <label style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
                        Program Latihan Mingguan:
                        <select
                          value={d.trainingProgram || 'recovery'}
                          onChange={(e) => {
                            const res = setDriverTrainingProgram(d.id, e.target.value);
                            if (res?.ok && onFeedback) {
                              onFeedback({ ok: true, text: `Program latihan ${d.name} diubah ke ${res.program.name}.` });
                            }
                          }}
                          style={{
                            width: '100%',
                            marginTop: '3px',
                            padding: '5px 8px',
                            fontSize: '11px',
                            background: 'var(--clr-bg-primary)',
                            color: 'var(--clr-heading)',
                            border: '1px solid var(--clr-border-subtle)',
                            borderRadius: '4px',
                          }}
                        >
                          {Object.values(TRAINING_PROGRAMS).map((prog) => (
                            <option key={prog.id} value={prog.id}>
                              {prog.name} ({prog.cost > 0 ? `${formatCompactCurrency(prog.cost)}/seri` : 'Gratis'})
                            </option>
                          ))}
                        </select>
                      </label>

                      {isYoungOrAcademy && setDriverAcademyFocus && (
                        <label style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
                          Fokus Driver Academy (Junior):
                          <select
                            value={d.academyFocus || 'mental_discipline'}
                            onChange={(e) => {
                              const res = setDriverAcademyFocus(d.id, e.target.value);
                              if (res?.ok && onFeedback) {
                                onFeedback({ ok: true, text: `Fokus Academy ${d.name} diubah ke ${res.focus.name}.` });
                              }
                            }}
                            style={{
                              width: '100%',
                              marginTop: '3px',
                              padding: '5px 8px',
                              fontSize: '11px',
                              background: 'var(--clr-bg-primary)',
                              color: 'var(--clr-heading)',
                              border: '1px solid var(--clr-border-subtle)',
                              borderRadius: '4px',
                            }}
                          >
                            {Object.values(ACADEMY_FOCUSES).map((foc) => (
                              <option key={foc.id} value={foc.id}>
                                {foc.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                  )}

                  {/* Role Switcher */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>Status Peran:</span>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {['number1', 'equal', 'support'].map((rk) => (
                        <button
                          key={rk}
                          type="button"
                          className={`rm-btn ${roleStatus === rk ? 'rm-btn-primary' : 'rm-btn-ghost'}`}
                          style={{
                            padding: '4px 8px',
                            fontSize: '11px',
                            border: roleStatus === rk ? undefined : '1px solid var(--clr-border-subtle)',
                          }}
                          onClick={() => handleRoleChange(d.id, rk)}
                        >
                          {rk === 'number1' ? 'No. 1' : rk === 'equal' ? 'Setara' : 'Support'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Contract Negotiation Toggle / Form */}
                  {!isNegotiating ? (
                    <button
                      type="button"
                      className="rm-btn rm-btn-outline"
                      style={{ padding: '6px 10px', fontSize: '12px' }}
                      onClick={() => openNegotiation(d)}
                    >
                      Negosiasi Perpanjangan Kontrak
                    </button>
                  ) : (
                    <div
                      style={{
                        borderTop: '1px solid var(--clr-border-subtle)',
                        paddingTop: '10px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
                        Ekspektasi gaji ({ROLE_LABELS[offerRole]}):{' '}
                        <strong className="rm-text-yellow">
                          {formatCompactCurrency(getDriverExpectedSalary(d, offerRole))}
                        </strong>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <label style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', flex: '1 1 140px' }}>
                          Tawaran Gaji ($M):
                          <input
                            type="number"
                            step="0.5"
                            min="1"
                            max="60"
                            className="rm-input"
                            value={Number((offerSalary / 1_000_000).toFixed(1))}
                            onChange={(e) =>
                              setOfferSalary(Math.round(Number(e.target.value || 0) * 1_000_000))
                            }
                            style={{ width: '100%', marginTop: '4px' }}
                          />
                        </label>
                        <label style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', flex: '1 1 110px' }}>
                          Durasi:
                          <select
                            className="rm-input"
                            value={offerSeasons}
                            onChange={(e) => setOfferSeasons(Number(e.target.value))}
                            style={{ width: '100%', marginTop: '4px' }}
                          >
                            <option value={1}>1 Musim</option>
                            <option value={2}>2 Musim</option>
                            <option value={3}>3 Musim</option>
                          </select>
                        </label>
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
                        Signing Bonus: <strong>{formatCompactCurrency(getDriverSigningBonus(d, offerSalary, offerSeasons))}</strong>
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          className="rm-btn rm-btn-primary"
                          style={{ flex: 1, padding: '6px 10px', fontSize: '12px' }}
                          onClick={() => handleRenewSubmit(d.id)}
                        >
                          Ajukan Kontrak
                        </button>
                        <button
                          type="button"
                          className="rm-btn rm-btn-ghost"
                          style={{ padding: '6px 10px', fontSize: '12px' }}
                          onClick={() => setEditingDriverId(null)}
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Target Seat Selector */}
      <div className="rm-card" style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <div style={{ fontSize: '12px', color: 'var(--clr-text-secondary)' }}>
          Target Kursi Penggantian:{' '}
          <strong style={{ color: 'var(--clr-heading)' }}>
            Kursi #{targetSeat + 1} ({outgoingDriver ? outgoingDriver.name : 'Kosong'})
          </strong>
          {severanceCost > 0 && (
            <span className="rm-text-yellow" style={{ marginLeft: '8px' }}>
              • Pesangon kontrak lama: {formatCompactCurrency(severanceCost)}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          {[0, 1].map((seat) => (
            <button
              key={seat}
              type="button"
              className={`rm-btn ${targetSeat === seat ? 'rm-btn-primary' : 'rm-btn-outline'}`}
              style={{ padding: '5px 12px', fontSize: '12px' }}
              onClick={() => setTargetSeat(seat)}
            >
              Pilih Kursi #{seat + 1}
            </button>
          ))}
        </div>
      </div>

      {/* Sister-Team Academy & Driver Rotation */}
      {otherOwnedTeams.length > 0 && (
        <div className="rm-card-featured">
          <div className="rm-section-head">
            <h3 className="rm-section-title">AKADEMI &amp; ROTASI SISTER TEAM ({otherOwnedTeams.length} Tim Lain)</h3>
            <span className="rm-tag rm-tag-info">Gratis • Tanpa Buyout</span>
          </div>
          <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', marginTop: 0, marginBottom: '12px' }}>
            Tukar atau pinjamkan pembalap antar-tim milik Anda ke <strong>Kursi #{targetSeat + 1}</strong> tanpa biaya buyout. Pembalap muda berstatus pinjaman akademi berpeluang mendapat +1 Skill saat balapan.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '10px' }}>
            {otherOwnedTeams.flatMap((st) =>
              (st.drivers || []).map((sd) => {
                const isLoanFromActive = sd.loanedFromTeamId === activeTeam.id;
                return (
                  <div
                    key={sd.id}
                    style={{
                      background: 'var(--clr-bg-elevated)',
                      border: '1px solid var(--clr-border-subtle)',
                      borderRadius: 'var(--rm-radius-sharp)',
                      padding: '10px 12px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <TeamLogo team={st} size={16} />
                        <strong style={{ fontSize: '13px', color: 'var(--clr-heading)' }}>{sd.name}</strong>
                        <span className="rm-tag rm-tag-info" style={{ fontSize: '10px' }}>{st.name}</span>
                        {(sd.isAcademyLoan || isLoanFromActive) && (
                          <span className="rm-tag rm-tag-warning" style={{ fontSize: '10px' }}>
                            Pinjaman Akademi
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)', marginTop: '3px' }}>
                        Skill {sd.skill} • Usia {sd.age || 25} • Gaji {formatCompactCurrency(sd.salary || 0)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      {isLoanFromActive ? (
                        <button
                          type="button"
                          className="rm-btn rm-btn-primary"
                          style={{ padding: '5px 10px', fontSize: '11px' }}
                          onClick={() => handleSisterTransfer(st, sd, 'recall')}
                        >
                          Tarik ke Kursi #{targetSeat + 1}
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="rm-btn rm-btn-primary"
                            style={{ padding: '5px 10px', fontSize: '11px' }}
                            onClick={() => handleSisterTransfer(st, sd, 'swap')}
                          >
                            Tukar ke #{targetSeat + 1}
                          </button>
                          <button
                            type="button"
                            className="rm-btn rm-btn-outline"
                            style={{ padding: '5px 10px', fontSize: '11px' }}
                            onClick={() => handleSisterTransfer(st, sd, 'loan')}
                          >
                            Pinjam
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Two-Column Market: Free Agents vs Rival Buyout */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '16px' }}>
        {/* Free Agents */}
        <div className="rm-card">
          <div className="rm-section-head">
            <h3 className="rm-section-title">REKRUT FREE AGENT ({sortedFreeAgents.length})</h3>
            <span className="rm-tag rm-tag-success">Tanpa Buyout</span>
          </div>
          {sortedFreeAgents.length === 0 ? (
            <p style={{ fontSize: '12px', color: 'var(--clr-text-secondary)', margin: 0 }}>
              Tidak ada pembalap berstatus Free Agent saat ini.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '420px', overflowY: 'auto' }}>
              {sortedFreeAgents.map((fa) => {
                const expected = getDriverExpectedSalary(fa, 'equal');
                const signingBonus = getDriverSigningBonus(fa, expected, 2);
                const canAfford = (activeTeam.budget ?? 0) >= severanceCost + signingBonus;
                return (
                  <div
                    key={fa.id}
                    style={{
                      background: 'var(--clr-bg-elevated)',
                      border: '1px solid var(--clr-border-subtle)',
                      borderRadius: 'var(--rm-radius-sharp)',
                      padding: '9px 11px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '8px',
                    }}
                  >
                    <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                        {fa.name} ({fa.nationality}) — Skill {fa.skill}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
                        {fa.trait || 'Calm'} • Gaji {formatCompactCurrency(expected)}/musim • Bonus {formatCompactCurrency(signingBonus)}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="rm-btn rm-btn-primary"
                      disabled={!canAfford}
                      onClick={() => handleSignFreeAgent(fa)}
                      style={{ padding: '6px 10px', fontSize: '11px', opacity: canAfford ? 1 : 0.5 }}
                    >
                      Rekrut #{targetSeat + 1}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Rival Poaching / Buyout */}
        <div className="rm-card">
          <div className="rm-section-head">
            <h3 className="rm-section-title">BAJAK PEMBALAP RIVAL (BUYOUT)</h3>
            <span className="rm-tag rm-tag-danger">Agresif</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '420px', overflowY: 'auto' }}>
            {rivalDrivers.map(({ team: rTeam, driver: rDriver }) => {
              const buyout = getDriverBuyoutCost(rDriver);
              const signingBonus = getDriverSigningBonus(
                rDriver,
                rDriver.salary || getDriverExpectedSalary(rDriver, 'equal'),
                2
              );
              const total = buyout + severanceCost + signingBonus;
              const canAfford = (activeTeam.budget ?? 0) >= total;
              return (
                <div
                  key={rDriver.id}
                  style={{
                    background: 'var(--clr-bg-elevated)',
                    border: '1px solid var(--clr-border-subtle)',
                    borderRadius: 'var(--rm-radius-sharp)',
                    padding: '9px 11px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: '1 1 180px' }}>
                    <TeamLogo teamId={rTeam.id} teamName={rTeam.name} color={rTeam.color} size={22} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--clr-heading)' }}>
                        {rDriver.name} (Skill {rDriver.skill})
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--clr-text-secondary)' }}>
                        {rTeam.name} • Buyout {formatCompactCurrency(buyout)} + Bonus {formatCompactCurrency(signingBonus)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="rm-btn rm-btn-danger"
                    disabled={!canAfford}
                    onClick={() => handlePoach(rTeam, rDriver)}
                    style={{ padding: '6px 10px', fontSize: '11px', whiteSpace: 'nowrap', opacity: canAfford ? 1 : 0.5 }}
                  >
                    Bajak ({formatCompactCurrency(total)})
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <DriverDetailModal
        isOpen={Boolean(selectedDriver)}
        driver={selectedDriver}
        onClose={() => setSelectedDriver(null)}
      />
    </div>
  );
}
