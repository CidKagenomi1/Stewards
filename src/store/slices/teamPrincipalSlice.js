import {
  MAX_CONCURRENT_RD,
  MAX_ACTIVE_TEAM_SPONSORS,
  MAX_PERFORMANCE_STAT,
  BAILOUT_AMOUNT,
  BAILOUT_SUSPICION_DELTA,
  BAILOUT_REPUTATION_DELTA,
  AUDIT_COST,
  AUDIT_SUSPICION_REDUCTION,
  GREY_AREA_DECOMMISSION_COST,
  GREY_AREA_CATALOG,
  RIVAL_PROTEST_COST,
  REGULATION_LOBBY_COST,
  POLITICS_COOLDOWN_RACES,
  ALL_RD_DEPARTMENTS,
  TEAM_SPONSOR_CATALOG,
  createRdProject,
  createDesignRdProject,
  clampSuspicion,
  getTeamAvgPerformance,
  isSponsorEligibleForTeam,
  getDriverSeveranceCost,
  getDriverBuyoutCost,
  evaluateContractOffer,
  evaluateRegulationLobby,
  isFactoryTeam,
  evaluateFactoryUpgradeEligibility,
  FACTORY_UPGRADE_COST,
  FACTORY_UPGRADE_VALUATION_BONUS,
  getManufacturerPartOffer,
  getManufacturerSubsystemOffer,
  getThirdPartySubsystemOffer,
  isOffSeasonRdWindow,
  resolveInstantOffSeasonRdProject,
} from '../../engine/teamPrincipalEngine.js';
import {
  TRAINING_PROGRAMS,
  ACADEMY_FOCUSES,
  normalizeDriverDynamics,
} from '../../engine/driverDynamicsEngine.js';
import {
  ACADEMY_TRAINING_FOCUSES,
  buildPromotedProDriver,
  ensureTeamAcademy,
  generateAcademyProspect,
  trainAcademyDriver,
} from '../../engine/academyEngine.js';
import { ensureTeamHasTwoDrivers } from '../../engine/driverMarketEngine.js';
import {
  ensureTeamCarDesign,
  evaluateCarDesign,
  detuneDesignToLegal,
  syncTeamLoopholesWithDesign,
  applyStatToCarDesignDepartment,
  getSubsystemLevelValue,
  applySubsystemValueToCarDesign,
  RD_DETUNE_COST_PER_COMPONENT,
  RD_DETUNE_MAX_COST,
  DEFAULT_CAR_SETUP,
  normalizeCarSetup,
} from '../../engine/rdDesignEngine.js';

export const TEAM_LOAN_INTEREST_RATE = 0.05;
export const TEAM_LOAN_PRESETS = [5_000_000, 10_000_000, 15_000_000, 20_000_000];

export function getTeamLoanRegulationRule(regulations = {}) {
  const policy = String(regulations?.teamLoanPolicy || '');
  if (policy.includes('Dilarang')) {
    return { allowed: false, maxDebt: 0, label: 'Dilarang (Anti-Utang FIA)' };
  }
  const customMillions = Number(regulations?.teamLoanMaxDebtMillions);
  if (Number.isFinite(customMillions) && customMillions > 0) {
    const maxDebt = Math.round(customMillions * 1_000_000);
    return {
      allowed: true,
      maxDebt,
      label: `Maks Utang $${customMillions}M • Dihitung Cost Cap`,
    };
  }
  return {
    allowed: true,
    maxDebt: 25_000_000,
    label: 'Terbatas (Maks $25M • Dihitung Cost Cap)',
  };
}

export const INITIAL_TEAM_SCOPE_STATE = {
  integritySuspicion: 0,
  boardConfidence: 75,
  raceControlSuspendedRaces: 0,
  rdQueue: [],
  rdHistory: [],
  activeSponsors: [],
  teamTransactions: [],
  lastRaceSummary: null,
  lastProtestRace: -10,
  lastLobbyRace: -10,
  lastPressRound: 0,
  loanBalance: 0,
};

export const INITIAL_TEAM_PRINCIPAL_STATE = {
  ...INITIAL_TEAM_SCOPE_STATE,
  teamStates: {},
};

export function getTeamPrincipalTeamState(tpState, teamId) {
  const tp = tpState || INITIAL_TEAM_PRINCIPAL_STATE;
  const scoped = teamId && tp.teamStates?.[teamId] ? tp.teamStates[teamId] : {};
  return {
    ...INITIAL_TEAM_SCOPE_STATE,
    ...tp,
    ...scoped,
    teamTransactions: Array.isArray(scoped.teamTransactions) ? scoped.teamTransactions : [],
    rdQueue: Array.isArray(scoped.rdQueue) ? scoped.rdQueue : [],
    rdHistory: Array.isArray(scoped.rdHistory) ? scoped.rdHistory : [],
    activeSponsors: Array.isArray(scoped.activeSponsors) ? scoped.activeSponsors : [],
  };
}

export function patchTeamPrincipalTeamState(tpState, teamId, patch = {}) {
  const tp = tpState || INITIAL_TEAM_PRINCIPAL_STATE;
  if (!teamId) return { ...tp, ...patch };
  const currentScope = getTeamPrincipalTeamState(tp, teamId);
  const nextScope = { ...currentScope, ...patch };
  return {
    ...tp,
    teamStates: {
      ...(tp.teamStates || {}),
      [teamId]: nextScope,
    },
  };
}

export function appendTeamTransaction(tpState, teamId, tx) {
  if (!tx) return tpState || INITIAL_TEAM_PRINCIPAL_STATE;
  const scope = getTeamPrincipalTeamState(tpState, teamId);
  return patchTeamPrincipalTeamState(tpState, teamId, {
    teamTransactions: [tx, ...(scope.teamTransactions || [])].slice(0, 50),
  });
}

function getDeptLabel(department) {
  return ALL_RD_DEPARTMENTS.find((d) => d.id === department)?.label || department;
}

function validateRdQueueSlot(state, department) {
  const team = (state.teams || []).find(
    (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
  );
  if (!team) {
    return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
  }
  const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
  const activeTeamQueue = (tp.rdQueue || []).filter((p) => p.teamId === team.id);
  if (activeTeamQueue.length >= MAX_CONCURRENT_RD) {
    return { ok: false, reason: `Maksimal ${MAX_CONCURRENT_RD} proyek R&D aktif secara bersamaan.` };
  }
  if (activeTeamQueue.some((p) => p.department === department)) {
    return {
      ok: false,
      reason: `Departemen ${getDeptLabel(department)} sedang menjalankan proyek R&D.`,
    };
  }
  return { ok: true, team, tp };
}

function commitRdProject(state, set, team, tp, department, project) {
  if ((team.budget || 0) < project.cost) {
    return { ok: false, reason: 'Kas operasional tim tidak mencukupi untuk proyek R&D ini.' };
  }

  const week = (state.racesCompleted || 0) + 1;
  const tx = {
    id: `tx_rd_${Date.now()}`,
    label: `R&D ${getDeptLabel(department)} (${project.label})`,
    amount: project.cost,
    type: 'expense',
    week,
  };

  const greyNote = project.entersGreyArea
    ? ' Proyek ini mendorong desain melewati batas allowance FIA (Zona Grey Area).'
    : '';
  const newsItem = {
    id: `news_rd_start_${Date.now()}`,
    week,
    headline: `PROYEK R&D DIMULAI: ${team.name.toUpperCase()} FOKUS KE ${getDeptLabel(department).toUpperCase()}`,
    category: project.entersGreyArea ? 'Scrutineering' : 'Teams',
    content: `${team.name} mengalokasikan $${(project.cost / 1_000_000).toFixed(1)}M untuk ${project.label} (${project.totalRaces} seri balapan).${greyNote}`,
  };

  set({
    teams: (state.teams || []).map((t) =>
      t.id === team.id ? { ...t, budget: (t.budget || 0) - project.cost } : t
    ),
    teamPrincipalState: {
      ...tp,
      rdQueue: [...(tp.rdQueue || []), project],
      teamTransactions: [tx, ...(tp.teamTransactions || [])].slice(0, 40),
    },
    newsFeed: [newsItem, ...(state.newsFeed || [])],
  });

  return { ok: true, project };
}

function commitInstantOffSeasonRdProject(state, set, team, tp, department, project) {
  if ((team.budget || 0) < project.cost) {
    return { ok: false, reason: 'Kas operasional tim tidak mencukupi untuk proyek R&D ini.' };
  }

  const week = (state.racesCompleted || 0) + 1;
  const { updatedTeam, report } = resolveInstantOffSeasonRdProject(
    team,
    project,
    state.regulations || {},
    state.racesCompleted || 0
  );

  const tx = {
    id: `tx_rd_${Date.now()}`,
    label: `R&D Instan ${getDeptLabel(department)} (${project.label})`,
    amount: project.cost,
    type: 'expense',
    week,
  };

  const nextTpWithTx = appendTeamTransaction(tp, team.id, tx);
  const nextTp = {
    ...nextTpWithTx,
    rdHistory: report
      ? [report, ...(nextTpWithTx.rdHistory || [])].slice(0, 40)
      : nextTpWithTx.rdHistory || [],
    teamTransactions: [tx, ...(tp.teamTransactions || [])].slice(0, 40),
  };

  const greyNote = project.entersGreyArea
    ? ' Proyek ini mendorong desain melewati batas allowance FIA (Zona Grey Area).'
    : '';
  const resultNote = report?.failedCorrelation
    ? 'Uji korelasi gagal (+0 poin), namun biaya riset tetap terpakai.'
    : `Upgrade langsung terpasang (${report?.previousStat ?? ''} → ${report?.nextStat ?? ''}).`;

  const newsItem = {
    id: `news_rd_instant_${Date.now()}`,
    week,
    headline: `RISET OFF-SEASON INSTAN: ${team.name.toUpperCase()} SELESAIKAN ${getDeptLabel(department).toUpperCase()}`,
    category: project.entersGreyArea ? 'Scrutineering' : 'Teams',
    content: `${team.name} merampungkan riset instan pra/pasca-musim untuk ${project.label} ($${(
      project.cost / 1_000_000
    ).toFixed(1)}M). ${resultNote}${greyNote}`,
  };

  set({
    teams: (state.teams || []).map((t) =>
      t.id === team.id
        ? { ...updatedTeam, budget: (updatedTeam.budget ?? team.budget ?? 0) - project.cost }
        : t
    ),
    teamPrincipalState: nextTp,
    newsFeed: [newsItem, ...(state.newsFeed || [])],
  });

  return { ok: true, instant: true, project: report || project, report };
}

export const createTeamPrincipalSlice = (set, get) => ({
  managedTeamId: null,
  teamPrincipalState: { ...INITIAL_TEAM_PRINCIPAL_STATE },

  setManagedTeam: (teamId) => {
    if (teamId === null) {
      set({ managedTeamId: null });
      return true;
    }
    const state = get();
    const target = (state.teams || []).find((t) => t.id === teamId && t.isOwnedByPlayer);
    if (!target) return false;
    set({ managedTeamId: teamId });
    return true;
  },

  startRdProject: (department, packageId) => {
    const state = get();
    const offSeasonInstant = isOffSeasonRdWindow({
      seasonFinished: state.seasonFinished,
      currentRoundIndex: state.currentRoundIndex,
      calendar: state.calendar,
    });

    if (offSeasonInstant) {
      const team = (state.teams || []).find(
        (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
      );
      if (!team) {
        return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
      }
      const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
      const created = createRdProject(team, department, packageId, state.racesCompleted || 0);
      if (!created.ok) return created;
      return commitInstantOffSeasonRdProject(state, set, team, tp, department, created.project);
    }

    const slot = validateRdQueueSlot(state, department);
    if (!slot.ok) return slot;

    const created = createRdProject(slot.team, department, packageId, state.racesCompleted || 0);
    if (!created.ok) return created;

    return commitRdProject(state, set, slot.team, slot.tp, department, created.project);
  },

  applyDesignRdProject: (department, targetDepartmentDesign) => {
    const state = get();
    const offSeasonInstant = isOffSeasonRdWindow({
      seasonFinished: state.seasonFinished,
      currentRoundIndex: state.currentRoundIndex,
      calendar: state.calendar,
    });

    if (offSeasonInstant) {
      const team = (state.teams || []).find(
        (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
      );
      if (!team) {
        return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
      }
      const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
      const created = createDesignRdProject(
        team,
        department,
        targetDepartmentDesign,
        state.regulations || {},
        state.racesCompleted || 0,
        state.teams || []
      );
      if (!created.ok) return created;

      const committed = commitInstantOffSeasonRdProject(
        state,
        set,
        team,
        tp,
        department,
        created.project
      );
      if (!committed.ok) return committed;

      return { ...committed, quote: created.quote };
    }

    const slot = validateRdQueueSlot(state, department);
    if (!slot.ok) return slot;

    const created = createDesignRdProject(
      slot.team,
      department,
      targetDepartmentDesign,
      state.regulations || {},
      state.racesCompleted || 0,
      state.teams || []
    );
    if (!created.ok) return created;

    const committed = commitRdProject(state, set, slot.team, slot.tp, department, created.project);
    if (!committed.ok) return committed;

    return { ...committed, quote: created.quote };
  },

  cancelRdProject: (projectId) => {
    const state = get();
    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
    const project = (tp.rdQueue || []).find((p) => p.id === projectId);
    if (!project) {
      return { ok: false, reason: 'Proyek R&D tidak ditemukan.' };
    }

    const team = (state.teams || []).find(
      (t) => t.id === project.teamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tim pemilik proyek tidak ditemukan.' };
    }

    const refund = Math.round((project.cost || 0) * 0.5);
    const tx = {
      id: `tx_rd_cancel_${Date.now()}`,
      label: `Pembatalan R&D ${getDeptLabel(project.department)} (Refund 50%)`,
      amount: refund,
      type: 'income',
      week: (state.racesCompleted || 0) + 1,
    };

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id ? { ...t, budget: (t.budget || 0) + refund } : t
      ),
      teamPrincipalState: {
        ...tp,
        rdQueue: (tp.rdQueue || []).filter((p) => p.id !== projectId),
        teamTransactions: [tx, ...(tp.teamTransactions || [])].slice(0, 40),
      },
    });

    return { ok: true, refund };
  },

  injectFiaBailout: (amount = BAILOUT_AMOUNT) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    if ((state.funds || 0) < amount) {
      return { ok: false, reason: 'Kas Asosiasi FIA tidak mencukupi untuk dana talangan ini.' };
    }

    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
    const nextSuspicion = clampSuspicion((tp.integritySuspicion || 0) + BAILOUT_SUSPICION_DELTA);
    const nextReputation = Math.max(10, Math.min(100, (state.reputation ?? 80) + BAILOUT_REPUTATION_DELTA));
    const week = (state.racesCompleted || 0) + 1;

    const fiaTx = {
      id: `tx_fia_bailout_${Date.now()}`,
      label: `Dana Talangan Khusus ke ${team.name} (Backdoor)`,
      amount,
      type: 'expense',
      week,
    };

    const teamTx = {
      id: `tx_team_bailout_${Date.now()}`,
      label: 'Suntikan Dana Darurat dari Kas FIA',
      amount,
      type: 'income',
      week,
    };

    const newsItem = {
      id: `news_bailout_${Date.now()}`,
      week,
      headline: `KONTROVERSI DANA: SUNTIKAN $${(amount / 1_000_000).toFixed(0)}M KE ${team.name.toUpperCase()} DISOROT PADDOCK!`,
      category: 'Kontroversi',
      content: `Komisioner menyalurkan dana darurat dari kas FIA ke tim miliknya sendiri (${team.name}). Kecurigaan Konflik Kepentingan melonjak ke ${nextSuspicion}% dan reputasi liga tergerus.`,
    };

    set({
      funds: state.funds - amount,
      reputation: nextReputation,
      finances: {
        ...state.finances,
        recentTransactions: [fiaTx, ...(state.finances?.recentTransactions || [])],
      },
      teams: (state.teams || []).map((t) =>
        t.id === team.id ? { ...t, budget: (t.budget || 0) + amount } : t
      ),
      teamPrincipalState: {
        ...tp,
        integritySuspicion: nextSuspicion,
        teamTransactions: [teamTx, ...(tp.teamTransactions || [])].slice(0, 40),
      },
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return { ok: true, suspicion: nextSuspicion };
  },

  orderIndependentAudit: () => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
    if ((tp.integritySuspicion || 0) <= 0) {
      return { ok: false, reason: 'Tingkat kecurigaan paddock sudah 0%.' };
    }
    if ((team.budget || 0) < AUDIT_COST) {
      return { ok: false, reason: 'Kas operasional tim tidak cukup untuk menyewa auditor independen.' };
    }

    const nextSuspicion = clampSuspicion((tp.integritySuspicion || 0) - AUDIT_SUSPICION_REDUCTION);
    const week = (state.racesCompleted || 0) + 1;

    const teamTx = {
      id: `tx_audit_${Date.now()}`,
      label: 'Biaya Audit Transparansi Independen',
      amount: AUDIT_COST,
      type: 'expense',
      week,
    };

    const newsItem = {
      id: `news_audit_${Date.now()}`,
      week,
      headline: `AUDIT INDEPENDEN: ${team.name.toUpperCase()} BUKA PEMBUKUAN KE PUBLIK`,
      category: 'Regulasi',
      content: `${team.name} menggandeng firma audit eksternal senilai $${(AUDIT_COST / 1_000_000).toFixed(1)}M untuk meredam isu konflik kepentingan. Kecurigaan turun menjadi ${nextSuspicion}%.`,
    };

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id ? { ...t, budget: (t.budget || 0) - AUDIT_COST } : t
      ),
      teamPrincipalState: {
        ...tp,
        integritySuspicion: nextSuspicion,
        teamTransactions: [teamTx, ...(tp.teamTransactions || [])].slice(0, 40),
      },
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return { ok: true, suspicion: nextSuspicion };
  },

  renewDriverContract: (driverId, { offeredSalary, seasons = 2, roleStatus = 'equal' }) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    const driver = (team.drivers || []).find((d) => d.id === driverId);
    if (!driver) {
      return { ok: false, reason: 'Pembalap tidak ditemukan di garasi tim Anda.' };
    }

    const avgPerf = getTeamAvgPerformance(team);
    const evalRes = evaluateContractOffer(driver, {
      offeredSalary,
      seasons,
      roleStatus,
      teamAvgPerf: avgPerf,
    });

    if (!evalRes.accepted) {
      set({
        teams: (state.teams || []).map((t) =>
          t.id === team.id
            ? {
                ...t,
                drivers: (t.drivers || []).map((d) =>
                  d.id === driverId
                    ? {
                        ...d,
                        morale: Math.max(
                          10,
                          Math.min(100, (d.morale ?? 75) + evalRes.moraleDelta)
                        ),
                      }
                    : d
                ),
              }
            : t
        ),
      });
      return { ok: false, reason: evalRes.reason };
    }

    const week = (state.racesCompleted || 0) + 1;
    const updatedDrivers = (team.drivers || []).map((d) => {
      if (d.id === driverId) {
        return {
          ...d,
          salary: Number(offeredSalary),
          contractSeasonsLeft: Math.max(1, Math.min(4, Number(seasons) || 2)),
          roleStatus,
          morale: Math.min(100, (d.morale ?? 75) + evalRes.moraleDelta),
        };
      }
      if (roleStatus === 'number1' && d.roleStatus === 'number1') {
        return { ...d, roleStatus: 'support' };
      }
      return d;
    });

    const newsItem = {
      id: `news_renew_${Date.now()}`,
      week,
      headline: `KONTRAK DIPERPANJANG: ${driver.name.toUpperCase()} BERTAHAN DI ${team.name.toUpperCase()}`,
      category: 'Teams',
      content: `${driver.name} resmi meneken perpanjangan kontrak ${seasons} musim ($${(
        Number(offeredSalary) / 1_000_000
      ).toFixed(1)}M/musim).`,
    };

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id ? { ...t, drivers: updatedDrivers } : t
      ),
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return { ok: true, reason: evalRes.reason };
  },

  setDriverRoleStatus: (driverId, roleStatus) => {
    if (!['number1', 'equal', 'support'].includes(roleStatus)) {
      return { ok: false, reason: 'Status peran tidak valid.' };
    }
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    const target = (team.drivers || []).find((d) => d.id === driverId);
    if (!target) {
      return { ok: false, reason: 'Pembalap tidak ditemukan di tim Anda.' };
    }

    const updatedDrivers = (team.drivers || []).map((d) => {
      if (d.id === driverId) {
        const delta = roleStatus === 'number1' ? 5 : roleStatus === 'support' ? -5 : 0;
        return {
          ...d,
          roleStatus,
          morale: Math.max(10, Math.min(100, (d.morale ?? 75) + delta)),
        };
      }
      if (roleStatus === 'number1') {
        const demoteDelta = (d.skill || 75) >= (target.skill || 75) ? -5 : -2;
        return {
          ...d,
          roleStatus: 'support',
          morale: Math.max(10, Math.min(100, (d.morale ?? 75) + demoteDelta)),
        };
      }
      if (roleStatus === 'equal' && d.roleStatus === 'support') {
        return { ...d, roleStatus: 'equal' };
      }
      return d;
    });

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id ? { ...t, drivers: updatedDrivers } : t
      ),
    });

    return { ok: true };
  },

  signFreeAgentToSeat: (
    freeAgentId,
    seatIndex = 0,
    { offeredSalary, seasons = 2, roleStatus = 'equal' } = {}
  ) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    if (seatIndex !== 0 && seatIndex !== 1) {
      return { ok: false, reason: 'Kursi pembalap harus #1 atau #2.' };
    }

    const candidate = (state.freeAgents || []).find((d) => d.id === freeAgentId);
    if (!candidate) {
      return { ok: false, reason: 'Free Agent tidak ditemukan.' };
    }

    const outgoing = (team.drivers || [])[seatIndex] || null;
    const severance = outgoing ? getDriverSeveranceCost(outgoing) : 0;
    if ((team.budget || 0) < severance) {
      return {
        ok: false,
        reason: `Kas tim tidak cukup untuk membayar pesangon pemutusan kontrak ($${(
          severance / 1_000_000
        ).toFixed(1)}M).`,
      };
    }

    const salaryToOffer = offeredSalary ?? candidate.salary ?? 4_000_000;
    const evalRes = evaluateContractOffer(candidate, {
      offeredSalary: salaryToOffer,
      seasons,
      roleStatus,
      teamAvgPerf: getTeamAvgPerformance(team),
    });
    if (!evalRes.accepted) {
      return { ok: false, reason: evalRes.reason };
    }

    const signedDriver = {
      ...candidate,
      salary: Number(salaryToOffer),
      contractSeasonsLeft: Math.max(1, Math.min(4, Number(seasons) || 2)),
      roleStatus,
      morale: 82,
    };
    delete signedDriver.formerTeamName;

    const nextDrivers = [...(team.drivers || [])];
    if (nextDrivers.length > seatIndex) {
      nextDrivers[seatIndex] = signedDriver;
    } else {
      nextDrivers.push(signedDriver);
    }

    const remainingAgents = (state.freeAgents || []).filter((d) => d.id !== candidate.id);
    const nextFreeAgents = outgoing
      ? [
          ...remainingAgents.filter((d) => d.id !== outgoing.id),
          { ...outgoing, contractSeasonsLeft: 0, formerTeamName: team.name },
        ].sort((a, b) => (b.skill || 75) - (a.skill || 75))
      : remainingAgents;

    const week = (state.racesCompleted || 0) + 1;
    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
    const newTxs =
      severance > 0
        ? [
            {
              id: `tx_sev_${Date.now()}`,
              label: `Pesangon Kontrak ${outgoing.name}`,
              amount: severance,
              type: 'expense',
              week,
            },
          ]
        : [];

    const transferEntry = {
      id: `tr_fa_${Date.now()}`,
      season: state.season || 1,
      week,
      type: 'Free Agent Signing',
      driverId: signedDriver.id,
      driverName: signedDriver.name,
      fromTeam: 'Free Agent',
      toTeam: team.name,
      detail: outgoing ? `Menggantikan ${outgoing.name}` : 'Mengisi kursi kosong',
    };

    const newsItem = {
      id: `news_sign_fa_${Date.now()}`,
      week,
      headline: `REKRUTMEN BARU: ${signedDriver.name.toUpperCase()} RESMI MEMBELA ${team.name.toUpperCase()}!`,
      category: 'Teams',
      content: `${team.name} merekrut ${signedDriver.name} dari bursa Free Agent${
        outgoing ? ` untuk menggantikan ${outgoing.name}` : ''
      }.`,
    };

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id
          ? { ...t, budget: (t.budget || 0) - severance, drivers: nextDrivers }
          : t
      ),
      freeAgents: nextFreeAgents,
      transferHistory: [transferEntry, ...(state.transferHistory || [])].slice(0, 40),
      teamPrincipalState: {
        ...tp,
        teamTransactions: [...newTxs, ...(tp.teamTransactions || [])].slice(0, 40),
      },
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return { ok: true, severance };
  },

  poachRivalDriver: (rivalTeamId, rivalDriverId, seatIndex = 0) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    if (seatIndex !== 0 && seatIndex !== 1) {
      return { ok: false, reason: 'Kursi pembalap harus #1 atau #2.' };
    }

    const rivalTeam = (state.teams || []).find(
      (t) => t.id === rivalTeamId && t.id !== team.id
    );
    if (!rivalTeam) {
      return { ok: false, reason: 'Tim rival tidak ditemukan.' };
    }
    const targetDriver = (rivalTeam.drivers || []).find((d) => d.id === rivalDriverId);
    if (!targetDriver) {
      return { ok: false, reason: 'Pembalap rival tidak ditemukan.' };
    }

    const outgoing = (team.drivers || [])[seatIndex] || null;
    const buyoutCost = getDriverBuyoutCost(targetDriver);
    const severance = outgoing ? getDriverSeveranceCost(outgoing) : 0;
    const totalCost = buyoutCost + severance;

    if ((team.budget || 0) < totalCost) {
      return {
        ok: false,
        reason: `Kas tim tidak cukup untuk buyout + pesangon ($${(
          totalCost / 1_000_000
        ).toFixed(1)}M).`,
      };
    }

    const poachedDriver = {
      ...targetDriver,
      contractSeasonsLeft: 2,
      roleStatus: 'equal',
      morale: 85,
    };

    const nextPlayerDrivers = [...(team.drivers || [])];
    if (nextPlayerDrivers.length > seatIndex) {
      nextPlayerDrivers[seatIndex] = poachedDriver;
    } else {
      nextPlayerDrivers.push(poachedDriver);
    }

    let poolAfterRelease = [...(state.freeAgents || [])];
    if (outgoing && !poolAfterRelease.some((d) => d.id === outgoing.id)) {
      poolAfterRelease.push({
        ...outgoing,
        contractSeasonsLeft: 0,
        formerTeamName: team.name,
      });
    }

    const rivalAfterDeparture = {
      ...rivalTeam,
      budget: (rivalTeam.budget || 0) + buyoutCost,
      drivers: (rivalTeam.drivers || []).filter((d) => d.id !== targetDriver.id),
    };

    let finalRivalTeam = rivalAfterDeparture;
    let finalFreeAgents = poolAfterRelease;
    if (rivalAfterDeparture.licenseActive) {
      const filled = ensureTeamHasTwoDrivers(rivalAfterDeparture, poolAfterRelease);
      finalRivalTeam = filled.updatedTeam;
      finalFreeAgents = filled.remainingFreeAgents;
    }

    const week = (state.racesCompleted || 0) + 1;
    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
    const txList = [
      {
        id: `tx_buyout_${Date.now()}`,
        label: `Klausul Buyout ${targetDriver.name} dari ${rivalTeam.name}`,
        amount: buyoutCost,
        type: 'expense',
        week,
      },
    ];
    if (severance > 0) {
      txList.unshift({
        id: `tx_sev_poach_${Date.now()}`,
        label: `Pesangon Kontrak ${outgoing.name}`,
        amount: severance,
        type: 'expense',
        week,
      });
    }

    const transferEntry = {
      id: `tr_poach_${Date.now()}`,
      season: state.season || 1,
      week,
      type: 'Rival Buyout',
      driverId: poachedDriver.id,
      driverName: poachedDriver.name,
      fromTeam: rivalTeam.name,
      toTeam: team.name,
      detail: `Buyout $${(buyoutCost / 1_000_000).toFixed(1)}M`,
    };

    const newsItem = {
      id: `news_poach_${Date.now()}`,
      week,
      headline: `BOM TRANSFER PADDOCK: ${team.name.toUpperCase()} BAJAK ${poachedDriver.name.toUpperCase()} DARI ${rivalTeam.name.toUpperCase()}!`,
      category: 'Teams',
      content: `${team.name} menebus klausul buyout $${(buyoutCost / 1_000_000).toFixed(
        1
      )}M untuk membajak ${poachedDriver.name}.`,
    };

    set({
      teams: (state.teams || []).map((t) => {
        if (t.id === team.id) {
          return {
            ...t,
            budget: (t.budget || 0) - totalCost,
            drivers: nextPlayerDrivers,
          };
        }
        if (t.id === rivalTeam.id) {
          return finalRivalTeam;
        }
        return t;
      }),
      freeAgents: finalFreeAgents.sort((a, b) => (b.skill || 75) - (a.skill || 75)),
      transferHistory: [transferEntry, ...(state.transferHistory || [])].slice(0, 40),
      teamPrincipalState: {
        ...tp,
        teamTransactions: [...txList, ...(tp.teamTransactions || [])].slice(0, 40),
      },
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return { ok: true, buyoutCost, totalCost };
  },

  signTeamSponsor: (sponsorId) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    const sponsor = TEAM_SPONSOR_CATALOG.find((s) => s.id === sponsorId);
    if (!sponsor) {
      return { ok: false, reason: 'Sponsor tidak ditemukan di katalog.' };
    }

    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
    const teamSponsors = (tp.activeSponsors || []).filter((s) => s.teamId === team.id);
    if (teamSponsors.length >= MAX_ACTIVE_TEAM_SPONSORS) {
      return {
        ok: false,
        reason: `Maksimal ${MAX_ACTIVE_TEAM_SPONSORS} sponsor aktif secara bersamaan.`,
      };
    }
    if (teamSponsors.some((s) => s.id === sponsorId)) {
      return { ok: false, reason: `${sponsor.name} sudah terikat kontrak dengan tim Anda.` };
    }
    if (!isSponsorEligibleForTeam(sponsor, team, state.constructorStandings || [])) {
      return {
        ok: false,
        reason: `Performa tim belum memenuhi syarat minimum sponsor ini (Rata-rata mobil ${sponsor.minAvgPerf}+).`,
      };
    }

    const durationSeasons = (sponsor.durationRaces || 0) >= 12 ? 2 : 1;
    const contract = {
      ...sponsor,
      teamId: team.id,
      contractUnit: 'season',
      seasonsRemaining: durationSeasons,
      signedSeason: state.season || 1,
      racesRemaining: sponsor.durationRaces,
      missedStreak: 0,
      totalEarned: 0,
    };

    const week = (state.racesCompleted || 0) + 1;
    const newsItem = {
      id: `news_sp_sign_${Date.now()}`,
      week,
      headline: `SPONSOR RESMI: ${sponsor.name.toUpperCase()} BERGABUNG DENGAN ${team.name.toUpperCase()}!`,
      category: 'Teams',
      content: `${team.name} meneken kontrak ${durationSeasons} musim dengan ${sponsor.name} ($${(
        sponsor.basePerRace / 1_000_000
      ).toFixed(1)}M/GP + bonus target $${(sponsor.targetBonus / 1_000_000).toFixed(1)}M).`,
    };

    set({
      teamPrincipalState: {
        ...tp,
        activeSponsors: [...(tp.activeSponsors || []), contract],
      },
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return { ok: true, contract };
  },

  terminateTeamSponsor: (sponsorId) => {
    const state = get();
    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
    const target = (tp.activeSponsors || []).find(
      (s) => s.id === sponsorId && s.teamId === state.managedTeamId
    );
    if (!target) {
      return { ok: false, reason: 'Kontrak sponsor aktif tidak ditemukan.' };
    }

    const week = (state.racesCompleted || 0) + 1;
    const newsItem = {
      id: `news_sp_term_${Date.now()}`,
      week,
      headline: `PISAH JALAN: KONTRAK SPONSOR ${target.name.toUpperCase()} DIAKHIRI`,
      category: 'Teams',
      content: `Kerja sama sponsor dengan ${target.name} resmi diakhiri oleh manajemen tim.`,
    };

    set({
      teamPrincipalState: {
        ...tp,
        activeSponsors: (tp.activeSponsors || []).filter(
          (s) => !(s.id === sponsorId && s.teamId === state.managedTeamId)
        ),
      },
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return { ok: true };
  },

  installGreyArea: (greyAreaId) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    const item = GREY_AREA_CATALOG.find((g) => g.id === greyAreaId);
    if (!item) {
      return { ok: false, reason: 'Inovasi Grey Area tidak ditemukan.' };
    }
    const activeIds = team.activeGreyAreas || [];
    if (activeIds.includes(greyAreaId)) {
      return { ok: false, reason: `${item.name} sudah terpasang permanen di mobil.` };
    }
    if ((team.budget || 0) < item.cost) {
      return { ok: false, reason: 'Kas operasional tim tidak mencukupi.' };
    }

    const updatedPerf = { ...(team.performance || {}) };
    Object.entries(item.statBoosts).forEach(([statKey, boost]) => {
      updatedPerf[statKey] = Math.min(
        MAX_PERFORMANCE_STAT,
        Number(updatedPerf[statKey] ?? 0) + boost
      );
    });

    const nextCompliance = Math.max(20, (team.complianceRating ?? 85) - item.compliancePenalty);
    const nextLoopholes = Array.from(
      new Set([...(team.activeLoopholes || []), item.loopholeLabel])
    );

    const week = (state.racesCompleted || 0) + 1;
    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
    const tx = {
      id: `tx_ga_inst_${Date.now()}`,
      label: `Riset Grey Area: ${item.name}`,
      amount: item.cost,
      type: 'expense',
      week,
    };

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id
          ? {
              ...t,
              budget: (t.budget || 0) - item.cost,
              performance: updatedPerf,
              complianceRating: nextCompliance,
              activeGreyAreas: [...activeIds, item.id],
              activeLoopholes: nextLoopholes,
            }
          : t
      ),
      teamPrincipalState: {
        ...tp,
        teamTransactions: [tx, ...(tp.teamTransactions || [])].slice(0, 40),
      },
    });

    return { ok: true, item };
  },

  decommissionGreyArea: (greyAreaId) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    const item = GREY_AREA_CATALOG.find((g) => g.id === greyAreaId);
    if (!item || !(team.activeGreyAreas || []).includes(greyAreaId)) {
      return { ok: false, reason: 'Komponen Grey Area tidak terpasang di mobil.' };
    }
    if ((team.budget || 0) < GREY_AREA_DECOMMISSION_COST) {
      return { ok: false, reason: 'Kas operasional tim tidak mencukupi untuk konversi spek legal.' };
    }

    const updatedPerf = { ...(team.performance || {}) };
    Object.entries(item.statBoosts).forEach(([statKey, boost]) => {
      updatedPerf[statKey] = Math.max(40, Number(updatedPerf[statKey] ?? 70) - boost);
    });

    const nextCompliance = Math.min(95, (team.complianceRating ?? 75) + item.compliancePenalty);
    const week = (state.racesCompleted || 0) + 1;
    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;

    const tx = {
      id: `tx_ga_dec_${Date.now()}`,
      label: `Bongkar Grey Area ke Spek Legal: ${item.name}`,
      amount: GREY_AREA_DECOMMISSION_COST,
      type: 'expense',
      week,
    };

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id
          ? {
              ...t,
              budget: (t.budget || 0) - GREY_AREA_DECOMMISSION_COST,
              performance: updatedPerf,
              complianceRating: nextCompliance,
              activeGreyAreas: (t.activeGreyAreas || []).filter((id) => id !== greyAreaId),
              activeLoopholes: (t.activeLoopholes || []).filter(
                (lbl) => lbl !== item.loopholeLabel
              ),
            }
          : t
      ),
      teamPrincipalState: {
        ...tp,
        teamTransactions: [tx, ...(tp.teamTransactions || [])].slice(0, 40),
      },
    });

    return { ok: true, item };
  },

  detuneCarDesignToLegal: (subId = null) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }

    const regulations = state.regulations || {};
    const currentDesign = ensureTeamCarDesign(team);
    const currentEval = evaluateCarDesign(currentDesign, regulations);
    const targetViolations = subId
      ? currentEval.greyAreaViolations.filter((v) => v.subId === subId)
      : currentEval.greyAreaViolations;

    if (targetViolations.length === 0) {
      return { ok: false, reason: 'Komponen sudah berada di dalam batas allowance legal FIA.' };
    }

    const cost = Math.min(
      RD_DETUNE_MAX_COST,
      targetViolations.length * RD_DETUNE_COST_PER_COMPONENT
    );
    if ((team.budget || 0) < cost) {
      return { ok: false, reason: 'Kas operasional tim tidak mencukupi untuk detune ke spek legal.' };
    }

    const nextDesign = detuneDesignToLegal(currentDesign, regulations, subId);
    const nextEval = evaluateCarDesign(nextDesign, regulations);
    const restoredCompliance = targetViolations.reduce(
      (sum, v) => sum + (v.compliancePenalty || 0),
      0
    );
    const nextCompliance = Math.min(95, (team.complianceRating ?? 85) + restoredCompliance);
    const nextLoopholes = syncTeamLoopholesWithDesign(
      team.activeLoopholes || [],
      nextEval.greyAreaViolations
    );

    const week = (state.racesCompleted || 0) + 1;
    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
    const targetNames = targetViolations.map((v) => v.label).join(', ');

    const tx = {
      id: `tx_rd_detune_${Date.now()}`,
      label: `Detune ke Spek Legal FIA: ${targetNames}`,
      amount: cost,
      type: 'expense',
      week,
    };

    const newsItem = {
      id: `news_rd_detune_${Date.now()}`,
      week,
      headline: `PENYESUAIAN TEKNIS: ${team.name.toUpperCase()} DETUNE KOMPONEN KE SPEK LEGAL`,
      category: 'Scrutineering',
      content: `${team.name} menurunkan spek ${targetNames} kembali ke batas allowance legal FIA (-$${(
        cost / 1_000_000
      ).toFixed(1)}M).`,
    };

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id
          ? {
              ...t,
              budget: (t.budget || 0) - cost,
              carDesign: nextDesign,
              performance: {
                ...(t.performance || {}),
                ...nextEval.dominantStats,
              },
              complianceRating: nextCompliance,
              activeLoopholes: nextLoopholes,
            }
          : t
      ),
      teamPrincipalState: {
        ...tp,
        teamTransactions: [tx, ...(tp.teamTransactions || [])].slice(0, 40),
      },
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return {
      ok: true,
      detunedCount: targetViolations.length,
      cost,
      dominantStats: nextEval.dominantStats,
    };
  },

  fileRivalProtest: (rivalTeamId) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    const rival = (state.teams || []).find((t) => t.id === rivalTeamId && t.id !== team.id);
    if (!rival) {
      return { ok: false, reason: 'Tim rival tidak ditemukan.' };
    }
    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
    const racesDone = state.racesCompleted || 0;
    const cooldownLeft = Math.max(0, POLITICS_COOLDOWN_RACES - (racesDone - (tp.lastProtestRace ?? -10)));
    if (cooldownLeft > 0) {
      return { ok: false, reason: `Protes rival masih cooldown (${cooldownLeft} seri lagi).` };
    }
    if ((team.budget || 0) < RIVAL_PROTEST_COST) {
      return { ok: false, reason: 'Kas tim tidak mencukupi untuk biaya pengajuan protes.' };
    }

    const week = racesDone + 1;
    const hasLoophole =
      (rival.activeLoopholes || []).length > 0 || (rival.complianceRating ?? 90) < 85;

    const tx = {
      id: `tx_protest_${Date.now()}`,
      label: `Pengajuan Protes Teknis terhadap ${rival.name}`,
      amount: RIVAL_PROTEST_COST,
      type: 'expense',
      week,
    };

    const newIssue = hasLoophole
      ? {
          id: `issue_protest_${Date.now()}`,
          teamId: rival.id,
          teamName: rival.name,
          title: `Protes Resmi ${team.name}: Dugaan Celah Teknis ${rival.name}`,
          category: 'Celah Regulasi Teknis',
          severity: 'High',
          discoveredWeek: week,
          description: `Menindaklanjuti protes resmi dari ${team.name}, pengawas teknis memeriksa paket ${
            rival.activeLoopholes?.[0] || 'aerodinamika & komponen rahasia'
          } milik ${rival.name}.`,
          status: 'investigating',
          fineAmount: 7_500_000,
          reputationImpact: 5,
        }
      : null;

    const newsItem = {
      id: `news_protest_${Date.now()}`,
      week,
      headline: hasLoophole
        ? `PROTES BERHASIL: ${rival.name.toUpperCase()} RESMI DIPANGGIL KE SIDANG SCRUTINEERING!`
        : `PROTES DITOLAK: MOBIL ${rival.name.toUpperCase()} DINYATAKAN LEGAL OLEH FIA`,
      category: hasLoophole ? 'Scrutineering' : 'Teams',
      content: hasLoophole
        ? `${team.name} mengajukan protes resmi yang membongkar kejanggalan teknis pada ${rival.name}. Kasus masuk antrean sidang Scrutineering!`
        : `FIA menolak protes teknis dari ${team.name} setelah pemeriksaan cepat menyatakan mobil ${rival.name} patuh regulasi.`,
    };

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id ? { ...t, budget: (t.budget || 0) - RIVAL_PROTEST_COST } : t
      ),
      issues: newIssue ? [newIssue, ...(state.issues || [])] : state.issues,
      teamPrincipalState: {
        ...tp,
        lastProtestRace: racesDone,
        teamTransactions: [tx, ...(tp.teamTransactions || [])].slice(0, 40),
      },
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return { ok: true, hit: hasLoophole };
  },

  lobbyRegulationChange: (topicId) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
    const racesDone = state.racesCompleted || 0;
    const cooldownLeft = Math.max(0, POLITICS_COOLDOWN_RACES - (racesDone - (tp.lastLobbyRace ?? -10)));
    if (cooldownLeft > 0) {
      return { ok: false, reason: `Lobi regulasi masih cooldown (${cooldownLeft} seri lagi).` };
    }
    if ((team.budget || 0) < REGULATION_LOBBY_COST) {
      return { ok: false, reason: 'Kas tim tidak mencukupi untuk biaya lobi regulasi.' };
    }

    const evalRes = evaluateRegulationLobby(topicId, state.regulations || {});
    if (!evalRes.ok) {
      return evalRes;
    }

    const week = racesDone + 1;
    const tx = {
      id: `tx_lobby_${Date.now()}`,
      label: `Petisi & Lobi Regulasi ke Komite FIA`,
      amount: REGULATION_LOBBY_COST,
      type: 'expense',
      week,
    };

    const newsItem = {
      id: `news_lobby_${Date.now()}`,
      week,
      headline: evalRes.headline,
      category: 'Regulasi',
      content: evalRes.detail,
    };

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id ? { ...t, budget: (t.budget || 0) - REGULATION_LOBBY_COST } : t
      ),
      regulations: evalRes.approved
        ? { ...state.regulations, ...evalRes.patch }
        : state.regulations,
      teamPrincipalState: {
        ...tp,
        lastLobbyRace: racesDone,
        teamTransactions: [tx, ...(tp.teamTransactions || [])].slice(0, 40),
      },
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return { ok: true, approved: evalRes.approved, detail: evalRes.detail };
  },

  submitPressResponse: (choice) => {
    if (!['praise', 'mind_games', 'fair_play', 'no_comment'].includes(choice)) {
      return { ok: false, reason: 'Pilihan konferensi pers tidak valid.' };
    }
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
    const summaryRound = tp.lastRaceSummary?.round || 0;
    if (!summaryRound || (tp.lastPressRound || 0) >= summaryRound) {
      return { ok: false, reason: 'Tidak ada sesi pers baru yang tersedia.' };
    }

    if (choice === 'no_comment') {
      set({
        teamPrincipalState: {
          ...tp,
          lastPressRound: summaryRound,
        },
      });
      return { ok: true, text: 'Anda memilih bungkam (No Comment) dan melewati sesi pers.' };
    }

    let nextTeams = state.teams;
    let nextFans = state.fans ?? 2_450_000;
    let nextSuspicion = tp.integritySuspicion ?? 0;
    let nextBoard = tp.boardConfidence ?? 75;
    let headline = '';
    let content = '';
    let summaryText = '';

    if (choice === 'praise') {
      nextTeams = (state.teams || []).map((t) =>
        t.id === team.id
          ? {
              ...t,
              drivers: (t.drivers || []).map((d) => ({
                ...d,
                morale: Math.min(100, (d.morale ?? 75) + 4),
              })),
            }
          : t
      );
      nextFans += 15_000;
      headline = `KONFERENSI PERS: BOS ${team.name.toUpperCase()} PUJI KERJA KERAS PEMBALAP & KRU`;
      content = `Team Principal ${team.name} mengapresiasi dedikasi seluruh garasi pasca-GP (+4% Moral Pembalap, +15K Fans).`;
      summaryText = 'Pernyataan pers: Moral kedua pembalap naik +4% dan fans bertambah +15K.';
    } else if (choice === 'mind_games') {
      nextFans += 35_000;
      headline = `PERANG URT SYARAF: BOS ${team.name.toUpperCase()} SINDIR KERAS TIM RIVAL!`;
      content = `Komentar pedas dari garasi ${team.name} memanaskan atmosfer paddock menjelang seri berikutnya (+35K Fans).`;
      summaryText = 'Mind Games diluncurkan ke media! Antusiasme paddock memanas (+35K Fans).';
    } else if (choice === 'fair_play') {
      nextSuspicion = clampSuspicion(nextSuspicion - 4);
      nextBoard = Math.min(100, nextBoard + 3);
      headline = `KOMITMEN TRANSPARANSI: ${team.name.toUpperCase()} TEGASKAN FAIR PLAY`;
      content = `Pernyataan terbuka Team Principal ${team.name} meredakan tensi politik (-4% Kecurigaan, +3% Board Confidence).`;
      summaryText = 'Komitmen Fair Play: Kecurigaan turun -4% dan Board Confidence naik +3%.';
    }

    const newsItem = {
      id: `news_press_${Date.now()}`,
      week: summaryRound,
      headline,
      category: 'Teams',
      content,
    };

    set({
      teams: nextTeams,
      fans: nextFans,
      teamPrincipalState: {
        ...tp,
        integritySuspicion: nextSuspicion,
        boardConfidence: nextBoard,
        lastPressRound: summaryRound,
      },
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return { ok: true, text: summaryText };
  },

  buyManufacturerPart: (supplierTeamId, department) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    if (isFactoryTeam(team)) {
      return {
        ok: false,
        reason: 'Tim Pabrikan (Factory) membangun komponen in-house dan tidak membeli customer part.',
      };
    }
    const supplier = (state.teams || []).find(
      (t) => t.id === supplierTeamId && isFactoryTeam(t) && t.id !== team.id
    );
    if (!supplier) {
      return { ok: false, reason: 'Tim Pabrikan pemasok tidak ditemukan.' };
    }

    const offer = getManufacturerPartOffer(supplier, department);
    if (!offer.ok) {
      return offer;
    }

    const deptLabel = getDeptLabel(department);
    const currentSeason = state.season || 1;
    if (team.partSuppliers?.[department]?.contractSeason === currentSeason) {
      return {
        ok: false,
        reason: `Kontrak pemasok ${deptLabel} untuk Musim ${currentSeason} sudah aktif hingga akhir musim.`,
      };
    }

    const currentStat = Number(team.performance?.[department] ?? 0);
    if (offer.customerSpecStat <= currentStat) {
      return {
        ok: false,
        reason: `Performa ${deptLabel} Anda (${currentStat}) sudah setara atau lebih tinggi dari spek pabrikan ini (${offer.customerSpecStat}).`,
      };
    }
    if ((team.budget || 0) < offer.cost) {
      return { ok: false, reason: 'Kas operasional tim tidak mencukupi untuk membeli komponen ini.' };
    }

    const week = (state.racesCompleted || 0) + 1;
    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;

    const tx = {
      id: `tx_part_${Date.now()}`,
      label: `Kontrak ${deptLabel} Musim ${currentSeason} (${offer.customerSpecStat}) — ${supplier.name}`,
      amount: offer.cost,
      type: 'expense',
      week,
    };

    const newsItem = {
      id: `news_part_${Date.now()}`,
      week,
      headline: `KONTRAK PABRIKAN MUSIM ${currentSeason}: ${team.name.toUpperCase()} PAKAI ${deptLabel.toUpperCase()} ${supplier.name.toUpperCase()}!`,
      category: 'Teams',
      content: `${team.name} meneken kontrak 1 musim (Musim ${currentSeason}) untuk ${deptLabel} Customer Spec (${offer.customerSpecStat}/99) dari ${supplier.name} senilai $${(
        offer.cost / 1_000_000
      ).toFixed(1)}M.`,
    };

    set({
      teams: (state.teams || []).map((t) => {
        if (t.id === team.id) {
          return {
            ...t,
            budget: (t.budget || 0) - offer.cost,
            performance: {
              ...(t.performance || {}),
              [department]: offer.customerSpecStat,
            },
            carDesign: applyStatToCarDesignDepartment(
              ensureTeamCarDesign(t),
              department,
              offer.customerSpecStat
            ),
            partSuppliers: {
              ...(t.partSuppliers || {}),
              [department]: {
                supplierId: supplier.id,
                supplierName: supplier.name,
                specStat: offer.customerSpecStat,
                contractSeason: currentSeason,
                seasonsRemaining: 1,
              },
            },
          };
        }
        if (t.id === supplier.id) {
          return {
            ...t,
            budget: (t.budget || 0) + offer.cost,
          };
        }
        return t;
      }),
      teamPrincipalState: {
        ...tp,
        teamTransactions: [tx, ...(tp.teamTransactions || [])].slice(0, 40),
      },
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return { ok: true, offer };
  },

  buyManufacturerSubsystem: (supplierTeamId, subId) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    if (isFactoryTeam(team)) {
      return {
        ok: false,
        reason: 'Tim Pabrikan (Factory) membangun komponen in-house dan tidak membeli dari Supply Market.',
      };
    }
    const regulations = state.regulations || {};
    const supplier = (state.teams || []).find(
      (t) => t.id === supplierTeamId && isFactoryTeam(t) && t.id !== team.id
    );
    let offer;
    if (supplier) {
      offer = getManufacturerSubsystemOffer(supplier, subId, regulations, team);
    } else {
      const thirdPartyOffer = getThirdPartySubsystemOffer(subId, regulations);
      if (thirdPartyOffer.ok && thirdPartyOffer.supplierId === supplierTeamId) {
        offer = thirdPartyOffer;
      } else {
        return { ok: false, reason: 'Pemasok komponen tidak ditemukan.' };
      }
    }
    if (!offer.ok) {
      return offer;
    }
    const supplierInfo = {
      id: offer.supplierId,
      name: offer.supplierName,
    };

    const currentSeason = state.season || 1;
    if (team.partSuppliers?.[subId]?.contractSeason === currentSeason) {
      return {
        ok: false,
        reason: `Kontrak pemasok ${offer.shortLabel} untuk Musim ${currentSeason} sudah aktif hingga akhir musim.`,
      };
    }

    const currentDesign = ensureTeamCarDesign(team);
    const currentSubLevel = getSubsystemLevelValue(currentDesign, subId);
    const changesPhilosophy =
      (subId === 'frontWingAngle' &&
        ((offer.philosophyOverride?.frontWingType &&
          offer.philosophyOverride.frontWingType !== currentDesign.aero.frontWingType) ||
          (offer.philosophyOverride?.venturiType &&
            offer.philosophyOverride.venturiType !== currentDesign.aero.venturiType))) ||
      (subId === 'rearWingAngle' &&
        ((offer.philosophyOverride?.rearWingType &&
          offer.philosophyOverride.rearWingType !== currentDesign.aero.rearWingType) ||
          (offer.philosophyOverride?.activeAeroMode &&
            offer.philosophyOverride.activeAeroMode !== currentDesign.aero.activeAeroMode))) ||
      (subId === 'sidepod' &&
        Boolean(offer.philosophyOverride?.sidepodDesign) &&
        offer.philosophyOverride.sidepodDesign !== currentDesign.chassis.sidepodDesign) ||
      (subId === 'chassisAirflow' &&
        ((offer.philosophyOverride?.airflowMode &&
          offer.philosophyOverride.airflowMode !== currentDesign.chassis.airflowMode) ||
          (offer.philosophyOverride?.bargeboardType &&
            offer.philosophyOverride.bargeboardType !== currentDesign.chassis.bargeboardType) ||
          (offer.philosophyOverride?.floorEdgeType &&
            offer.philosophyOverride.floorEdgeType !== currentDesign.chassis.floorEdgeType))) ||
      (subId === 'intakeSize' &&
        ((offer.philosophyOverride?.engineConfig &&
          offer.philosophyOverride.engineConfig !== currentDesign.engine.engineConfig) ||
          (offer.philosophyOverride?.turboCount &&
            offer.philosophyOverride.turboCount !== currentDesign.engine.turboCount) ||
          (offer.philosophyOverride?.intakeType &&
            offer.philosophyOverride.intakeType !== currentDesign.engine.intakeType))) ||
      (subId === 'combustionChamber' &&
        Boolean(offer.philosophyOverride?.combustionType) &&
        offer.philosophyOverride.combustionType !== currentDesign.engine.combustionType) ||
      (subId === 'turboSize' &&
        ((offer.philosophyOverride?.turboCount &&
          offer.philosophyOverride.turboCount !== currentDesign.engine.turboCount) ||
          (offer.philosophyOverride?.turboType &&
            offer.philosophyOverride.turboType !== currentDesign.engine.turboType))) ||
      (subId === 'exhaustHeader' &&
        Boolean(offer.philosophyOverride?.exhaustType) &&
        offer.philosophyOverride.exhaustType !== currentDesign.engine.exhaustType) ||
      (subId === 'coolingDurability' &&
        Boolean(offer.philosophyOverride?.coolingType) &&
        offer.philosophyOverride.coolingType !== currentDesign.reliability.coolingType) ||
      (subId === 'lubricationSystem' &&
        Boolean(offer.philosophyOverride?.lubricationType) &&
        offer.philosophyOverride.lubricationType !== currentDesign.reliability.lubricationType) ||
      (subId === 'internalForging' &&
        Boolean(offer.philosophyOverride?.forgingType) &&
        offer.philosophyOverride.forgingType !== currentDesign.reliability.forgingType) ||
      (subId === 'rideHeight' &&
        ((offer.philosophyOverride?.suspensionType &&
          offer.philosophyOverride.suspensionType !== currentDesign.chassis.suspensionType) ||
          (offer.philosophyOverride?.brakeType &&
            offer.philosophyOverride.brakeType !== currentDesign.chassis.brakeType) ||
          (offer.philosophyOverride?.ballastType &&
            offer.philosophyOverride.ballastType !== currentDesign.chassis.ballastType))) ||
      (subId === 'engineMapping' &&
        Boolean(offer.philosophyOverride?.gearboxType) &&
        offer.philosophyOverride.gearboxType !== currentDesign.system.gearboxType) ||
      (subId === 'energyMapping' &&
        ((offer.philosophyOverride?.batteryType &&
          offer.philosophyOverride.batteryType !== currentDesign.system.batteryType) ||
          (offer.philosophyOverride?.motorType &&
            offer.philosophyOverride.motorType !== currentDesign.system.motorType)));
    if (offer.customerSpecLevel <= currentSubLevel && !changesPhilosophy) {
      return {
        ok: false,
        reason: `Spek ${offer.shortLabel} Anda sudah setara atau lebih tinggi dari tawaran pemasok ini (${offer.customerSpecMetric}).`,
      };
    }
    if ((team.budget || 0) < offer.cost) {
      return { ok: false, reason: 'Kas operasional tim tidak mencukupi untuk membeli komponen ini.' };
    }

    const appliedLevel = Math.max(currentSubLevel, offer.customerSpecLevel);
    const nextDesign = applySubsystemValueToCarDesign(
      currentDesign,
      subId,
      appliedLevel,
      offer.philosophyOverride
    );
    const nextEval = evaluateCarDesign(nextDesign, regulations);
    const week = (state.racesCompleted || 0) + 1;
    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;

    const tx = {
      id: `tx_subpart_${Date.now()}`,
      label: `Supply Market: ${offer.shortLabel} Musim ${currentSeason} (${offer.customerSpecMetric}) — ${supplierInfo.name}`,
      amount: offer.cost,
      type: 'expense',
      week,
    };

    const newsItem = {
      id: `news_subpart_${Date.now()}`,
      week,
      headline: `SUPPLY MARKET MUSIM ${currentSeason}: ${team.name.toUpperCase()} KONTRAK ${offer.shortLabel.toUpperCase()} ${supplierInfo.name.toUpperCase()}`,
      category: 'Teams',
      content: `${team.name} meneken kontrak 1 musim untuk ${offer.subLabel} (${offer.customerSpecMetric}) dari ${supplierInfo.name} senilai $${(
        offer.cost / 1_000_000
      ).toFixed(1)}M.`,
    };

    set({
      teams: (state.teams || []).map((t) => {
        if (t.id === team.id) {
          return {
            ...t,
            budget: (t.budget || 0) - offer.cost,
            carDesign: nextDesign,
            performance: {
              ...(t.performance || {}),
              ...nextEval.dominantStats,
            },
            partSuppliers: {
              ...(t.partSuppliers || {}),
              [subId]: {
                supplierId: supplierInfo.id,
                supplierName: supplierInfo.name,
                subId,
                department: offer.department,
                specLevel: appliedLevel,
                specMetric: offer.customerSpecMetric,
                contractSeason: currentSeason,
                seasonsRemaining: 1,
              },
            },
          };
        }
        if (!offer.isThirdParty && t.id === supplierInfo.id) {
          return {
            ...t,
            budget: (t.budget || 0) + offer.cost,
          };
        }
        return t;
      }),
      teamPrincipalState: {
        ...tp,
        teamTransactions: [tx, ...(tp.teamTransactions || [])].slice(0, 40),
      },
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return { ok: true, offer };
  },

  updateTeamCarSetup: (setupPatch = {}) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }

    const nextSetup = normalizeCarSetup({
      ...(team.carSetup || DEFAULT_CAR_SETUP),
      ...(setupPatch && typeof setupPatch === 'object' ? setupPatch : {}),
    });

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id ? { ...t, carSetup: nextSetup } : t
      ),
    });

    return { ok: true, carSetup: nextSetup };
  },

  transferDriverBetweenOwnedTeams: (sisterTeamId, driverId, targetSeat = 0, { mode = 'swap' } = {}) => {
    const state = get();
    const activeTeam = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    const sisterTeam = (state.teams || []).find(
      (t) => t.id === sisterTeamId && t.isOwnedByPlayer && t.id !== activeTeam?.id
    );
    if (!activeTeam || !sisterTeam) {
      return { ok: false, reason: 'Tim saudara tidak ditemukan.' };
    }

    const incomingIdx = (sisterTeam.drivers || []).findIndex((d) => d.id === driverId);
    if (incomingIdx === -1) {
      return { ok: false, reason: 'Pembalap tidak ditemukan di tim saudara.' };
    }

    const seatIdx = targetSeat === 1 ? 1 : 0;
    const outgoing = activeTeam.drivers?.[seatIdx] || null;
    const incomingRaw = sisterTeam.drivers[incomingIdx];

    const isRecall = mode === 'recall';
    const isLoan = mode === 'loan';
    const nextIncoming = {
      ...incomingRaw,
      teamId: activeTeam.id,
      isAcademyLoan: isLoan ? true : isRecall ? false : Boolean(incomingRaw.isAcademyLoan),
      loanedFromTeamId: isLoan ? sisterTeam.id : isRecall ? null : incomingRaw.loanedFromTeamId ?? null,
    };

    const nextActiveDrivers = [...(activeTeam.drivers || [])];
    nextActiveDrivers[seatIdx] = nextIncoming;

    const nextSisterDrivers = [...(sisterTeam.drivers || [])];
    if (outgoing) {
      nextSisterDrivers[incomingIdx] = {
        ...outgoing,
        teamId: sisterTeam.id,
        isAcademyLoan: false,
        loanedFromTeamId: null,
      };
    } else {
      nextSisterDrivers.splice(incomingIdx, 1);
    }

    set({
      teams: (state.teams || []).map((t) => {
        if (t.id === activeTeam.id) return { ...t, drivers: nextActiveDrivers };
        if (t.id === sisterTeam.id) return { ...t, drivers: nextSisterDrivers };
        return t;
      }),
    });

    return {
      ok: true,
      isLoan,
      isRecall,
      swappedWith: outgoing,
      driver: nextIncoming,
    };
  },

  upgradePrivateerToFactory: () => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    const scope = getTeamPrincipalTeamState(state.teamPrincipalState, team.id);
    const elig = evaluateFactoryUpgradeEligibility(team, {
      racesCompleted: state.racesCompleted || 0,
      boardConfidence: scope.boardConfidence ?? 75,
    });
    if (!elig.eligible) {
      return { ok: false, reason: elig.missingReasons?.[0] || 'Belum memenuhi syarat upgrade Factory.' };
    }

    const nextValuation = (team.valuation || 0) + FACTORY_UPGRADE_VALUATION_BONUS;
    const nextBoard = Math.min(100, (scope.boardConfidence ?? 75) + 8);
    let nextTp = patchTeamPrincipalTeamState(state.teamPrincipalState, team.id, {
      boardConfidence: nextBoard,
    });
    nextTp = appendTeamTransaction(nextTp, team.id, {
      id: `tx_factory_up_${Date.now()}`,
      label: `Upgrade Status Pabrikan (Factory): ${team.name}`,
      amount: FACTORY_UPGRADE_COST,
      type: 'expense',
      week: (state.racesCompleted || 0) + 1,
    });

    const newsItem = {
      id: `news_factory_up_${Date.now()}`,
      week: (state.racesCompleted || 0) + 1,
      headline: `RESMI: ${team.name.toUpperCase()} NAIK KELAS MENJADI TIM PABRIKAN (FACTORY)!`,
      category: 'Team Principal',
      content: `${team.name} resmi berinvestasi $${(FACTORY_UPGRADE_COST / 1_000_000).toFixed(0)}M untuk menjadi tim Factory penuh.`,
    };

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id
          ? {
              ...t,
              tier: 'Factory',
              budget: (t.budget || 0) - FACTORY_UPGRADE_COST,
              valuation: nextValuation,
            }
          : t
      ),
      teamPrincipalState: nextTp,
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return {
      ok: true,
      cost: FACTORY_UPGRADE_COST,
      valuation: nextValuation,
      boardConfidence: nextBoard,
    };
  },

  takeTeamLoan: (amount) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    const rule = getTeamLoanRegulationRule(state.regulations);
    if (!rule.allowed) {
      return { ok: false, reason: 'Regulasi FIA saat ini melarang pinjaman bank tim.' };
    }
    const loanAmount = Math.round(Number(amount) || 0);
    if (loanAmount <= 0) {
      return { ok: false, reason: 'Nominal pinjaman harus lebih dari 0.' };
    }
    const scope = getTeamPrincipalTeamState(state.teamPrincipalState, team.id);
    const totalRepayment = Math.round(loanAmount * (1 + TEAM_LOAN_INTEREST_RATE));
    const projectedDebt = (scope.loanBalance || 0) + totalRepayment;
    if (projectedDebt > rule.maxDebt) {
      return {
        ok: false,
        reason: `Total utang melebihi batas regulasi (${rule.label}).`,
      };
    }
    if ((state.funds || 0) < loanAmount) {
      return { ok: false, reason: 'Dana asosiasi Race Manager tidak mencukupi untuk menyalurkan pinjaman.' };
    }

    let nextTp = patchTeamPrincipalTeamState(state.teamPrincipalState, team.id, {
      loanBalance: projectedDebt,
    });
    nextTp = appendTeamTransaction(nextTp, team.id, {
      id: `tx_loan_in_${Date.now()}`,
      label: `Pinjaman Bank FIA (+Bunga ${(TEAM_LOAN_INTEREST_RATE * 100).toFixed(0)}%)`,
      amount: loanAmount,
      type: 'income',
      week: (state.racesCompleted || 0) + 1,
    });

    set({
      funds: (state.funds || 0) - loanAmount,
      teams: (state.teams || []).map((t) =>
        t.id === team.id ? { ...t, budget: (t.budget || 0) + loanAmount } : t
      ),
      teamPrincipalState: nextTp,
    });

    return {
      ok: true,
      amount: loanAmount,
      totalRepayment,
      remainingLoan: projectedDebt,
    };
  },

  repayTeamLoan: (amount = null) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    const scope = getTeamPrincipalTeamState(state.teamPrincipalState, team.id);
    const currentDebt = scope.loanBalance || 0;
    if (currentDebt <= 0) {
      return { ok: false, reason: 'Tim tidak memiliki sisa utang pinjaman.' };
    }
    const requested = amount == null ? currentDebt : Math.min(currentDebt, Math.round(Number(amount) || 0));
    if (requested <= 0 || (team.budget || 0) < requested) {
      return { ok: false, reason: 'Kas tim tidak mencukupi untuk melunasi cicilan.' };
    }
    const remainingLoan = Math.max(0, currentDebt - requested);
    let nextTp = patchTeamPrincipalTeamState(state.teamPrincipalState, team.id, {
      loanBalance: remainingLoan,
    });
    nextTp = appendTeamTransaction(nextTp, team.id, {
      id: `tx_loan_repay_${Date.now()}`,
      label: `Pelunasan Pinjaman Bank FIA`,
      amount: requested,
      type: 'expense',
      week: (state.racesCompleted || 0) + 1,
    });

    set({
      funds: (state.funds || 0) + requested,
      teams: (state.teams || []).map((t) =>
        t.id === team.id ? { ...t, budget: (t.budget || 0) - requested } : t
      ),
      teamPrincipalState: nextTp,
    });

    return { ok: true, paid: requested, remainingLoan };
  },

  setDriverTrainingProgram: (driverId, trainingProgramId) => {
    const program = TRAINING_PROGRAMS[trainingProgramId];
    if (!program) {
      return { ok: false, reason: 'Program latihan tidak ditemukan.' };
    }
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    const target = (team.drivers || []).find((d) => d.id === driverId);
    if (!target) {
      return { ok: false, reason: 'Pembalap tidak ditemukan di tim Anda.' };
    }
    const updatedDrivers = (team.drivers || []).map((d) =>
      d.id === driverId ? { ...normalizeDriverDynamics(d), trainingProgram: trainingProgramId } : d
    );
    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id ? { ...t, drivers: updatedDrivers } : t
      ),
    });
    return { ok: true, program };
  },

  setDriverAcademyFocus: (driverId, academyFocusId) => {
    const focus = ACADEMY_FOCUSES[academyFocusId];
    if (!focus) {
      return { ok: false, reason: 'Fokus akademi tidak ditemukan.' };
    }
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) {
      return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    }
    const target = (team.drivers || []).find((d) => d.id === driverId);
    if (!target) {
      return { ok: false, reason: 'Pembalap tidak ditemukan di tim Anda.' };
    }
    const updatedDrivers = (team.drivers || []).map((d) =>
      d.id === driverId ? { ...normalizeDriverDynamics(d), academyFocus: academyFocusId } : d
    );
    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id ? { ...t, drivers: updatedDrivers } : t
      ),
    });
    return { ok: true, focus };
  },

  setAcademyDriverFocus: (driverId, focusId) => {
    const focus = ACADEMY_TRAINING_FOCUSES[focusId];
    if (!focus) return { ok: false, reason: 'Program latihan akademi tidak ditemukan.' };
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    const ensured = ensureTeamAcademy(team, { season: state.season || 1 });
    const target = (ensured.academy?.drivers || []).find((d) => d.id === driverId);
    if (!target) return { ok: false, reason: 'Pembalap akademi tidak ditemukan.' };

    const updatedAcademyDrivers = ensured.academy.drivers.map((d) =>
      d.id === driverId
        ? { ...d, academyStatus: { ...d.academyStatus, trainingFocus: focusId } }
        : d
    );

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id
          ? { ...ensured, academy: { ...ensured.academy, drivers: updatedAcademyDrivers } }
          : t
      ),
    });
    return { ok: true, focus };
  },

  trainTeamAcademyDriver: (driverId, focusId = null) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    const ensured = ensureTeamAcademy(team, { season: state.season || 1 });
    const target = (ensured.academy?.drivers || []).find((d) => d.id === driverId);
    if (!target) return { ok: false, reason: 'Pembalap akademi tidak ditemukan.' };

    const chosenFocus = ACADEMY_TRAINING_FOCUSES[focusId || target.academyStatus?.trainingFocus || 'pace_sprint'];
    const cost = chosenFocus?.cost ?? 180_000;
    if ((team.budget || 0) < cost) {
      return { ok: false, reason: `Kas tim tidak cukup untuk sesi latihan ($${(cost / 1_000_000).toFixed(2)}M).` };
    }

    const res = trainAcademyDriver(target, chosenFocus?.id, {
      facilityLevel: ensured.academy?.facilityLevel || 1,
      season: state.season || 1,
    });
    if (!res.ok) return res;

    const week = (state.racesCompleted || 0) + 1;
    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
    const nextTp = appendTeamTransaction(tp, team.id, {
      id: `tx_acad_train_${Date.now()}`,
      label: `Latihan Akademi: ${target.name} (${chosenFocus.label})`,
      amount: cost,
      type: 'expense',
      week,
    });

    const updatedAcademyDrivers = ensured.academy.drivers.map((d) =>
      d.id === driverId ? res.updatedDriver : d
    );

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id
          ? {
              ...ensured,
              budget: (team.budget || 0) - cost,
              academy: { ...ensured.academy, drivers: updatedAcademyDrivers },
            }
          : t
      ),
      teamPrincipalState: nextTp,
    });

    return res;
  },

  promoteAcademyDriver: (
    driverId,
    seatIndex = 0,
    { offeredSalary = null, seasons = 2, roleStatus = 'equal' } = {}
  ) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    if (seatIndex !== 0 && seatIndex !== 1) {
      return { ok: false, reason: 'Kursi pembalap harus #1 atau #2.' };
    }

    const ensured = ensureTeamAcademy(team, { season: state.season || 1 });
    const candidate = (ensured.academy?.drivers || []).find((d) => d.id === driverId);
    if (!candidate) return { ok: false, reason: 'Pembalap akademi tidak ditemukan.' };

    const minDriverAge = state.characteristics?.minDriverAge ?? 18;
    const promo = buildPromotedProDriver(candidate, {
      offeredSalary,
      seasons,
      roleStatus,
      minDriverAge,
    });
    if (!promo.ok) return promo;

    const outgoing = (team.drivers || [])[seatIndex] || null;
    const severance = outgoing ? getDriverSeveranceCost(outgoing) : 0;
    if ((team.budget || 0) < severance) {
      return {
        ok: false,
        reason: `Kas tim tidak cukup untuk membayar pesangon pemutusan kontrak ($${(
          severance / 1_000_000
        ).toFixed(1)}M).`,
      };
    }

    const nextDrivers = [...(team.drivers || [])];
    if (nextDrivers.length > seatIndex) nextDrivers[seatIndex] = promo.driver;
    else nextDrivers.push(promo.driver);

    const remainingAgents = state.freeAgents || [];
    const nextFreeAgents = outgoing
      ? [
          ...remainingAgents.filter((d) => d.id !== outgoing.id),
          { ...outgoing, contractSeasonsLeft: 0, formerTeamName: team.name },
        ].sort((a, b) => (b.ovr ?? b.skill ?? 75) - (a.ovr ?? a.skill ?? 75))
      : remainingAgents;

    const remainingAcademy = ensured.academy.drivers.filter((d) => d.id !== driverId);
    const week = (state.racesCompleted || 0) + 1;
    let nextTp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
    if (severance > 0) {
      nextTp = appendTeamTransaction(nextTp, team.id, {
        id: `tx_acad_sev_${Date.now()}`,
        label: `Pesangon Kontrak ${outgoing.name} (Promosi Akademi)`,
        amount: severance,
        type: 'expense',
        week,
      });
    }

    const newsItem = {
      id: `news_acad_promo_${Date.now()}`,
      week,
      headline: `PROMOSI AKADEMI: ${promo.driver.name.toUpperCase()} RESMI NAIK KE KURSI UTAMA ${team.name.toUpperCase()}!`,
      category: 'Teams',
      content: `Lulusan akademi ${promo.driver.name} (${promo.driver.age} thn, OVR ${promo.driver.ovr}) dipromosikan ke Kursi #${
        seatIndex + 1
      }${outgoing ? ` menggantikan ${outgoing.name}` : ''}.`,
    };

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id
          ? {
              ...ensured,
              budget: (team.budget || 0) - severance,
              drivers: nextDrivers,
              academy: { ...ensured.academy, drivers: remainingAcademy },
            }
          : t
      ),
      freeAgents: nextFreeAgents,
      teamPrincipalState: nextTp,
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return { ok: true, driver: promo.driver, severance };
  },

  releaseAcademyDriver: (driverId) => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    const ensured = ensureTeamAcademy(team, { season: state.season || 1 });
    const target = (ensured.academy?.drivers || []).find((d) => d.id === driverId);
    if (!target) return { ok: false, reason: 'Pembalap akademi tidak ditemukan.' };

    const marketDriver = {
      ...target,
      isAcademyDriver: false,
      isAcademyGraduate: true,
      contractSeasonsLeft: 0,
      formerTeamName: `${team.name} Academy`,
      originAcademyTeamId: team.id,
    };

    const nextFreeAgents = [
      ...(state.freeAgents || []).filter((d) => d.id !== target.id),
      marketDriver,
    ].sort((a, b) => (b.ovr ?? b.skill ?? 75) - (a.ovr ?? a.skill ?? 75));

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id
          ? {
              ...ensured,
              academy: {
                ...ensured.academy,
                drivers: ensured.academy.drivers.filter((d) => d.id !== driverId),
              },
            }
          : t
      ),
      freeAgents: nextFreeAgents,
    });

    return { ok: true, released: marketDriver };
  },

  recruitAcademyProspect: () => {
    const state = get();
    const team = (state.teams || []).find(
      (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
    );
    if (!team) return { ok: false, reason: 'Tidak ada tim milik Anda yang aktif dikelola.' };
    const ensured = ensureTeamAcademy(team, { season: state.season || 1 });
    const currentList = ensured.academy?.drivers || [];
    const maxSlots = ensured.academy?.maxSlots || 3;
    if (currentList.length >= maxSlots) {
      return { ok: false, reason: `Slot akademi sudah penuh (${currentList.length}/${maxSlots}).` };
    }

    const SCOUT_FEE = 1_500_000;
    if ((team.budget || 0) < SCOUT_FEE) {
      return { ok: false, reason: 'Kas tim tidak cukup untuk biaya scouting prospek ($1.5M).' };
    }

    const usedNames = new Set();
    (state.teams || []).forEach((t) => {
      (t.drivers || []).forEach((d) => d?.name && usedNames.add(d.name.toLowerCase()));
      (t.academy?.drivers || []).forEach((d) => d?.name && usedNames.add(d.name.toLowerCase()));
    });
    (state.freeAgents || []).forEach((d) => d?.name && usedNames.add(d.name.toLowerCase()));

    const prospect = generateAcademyProspect({
      teamId: team.id,
      teamTier: team.tier,
      season: state.season || 1,
      usedNames,
    });

    const week = (state.racesCompleted || 0) + 1;
    const tp = state.teamPrincipalState || INITIAL_TEAM_PRINCIPAL_STATE;
    const nextTp = appendTeamTransaction(tp, team.id, {
      id: `tx_acad_scout_${Date.now()}`,
      label: `Rekrut Prospek Akademi: ${prospect.name}`,
      amount: SCOUT_FEE,
      type: 'expense',
      week,
    });

    set({
      teams: (state.teams || []).map((t) =>
        t.id === team.id
          ? {
              ...ensured,
              budget: (team.budget || 0) - SCOUT_FEE,
              academy: {
                ...ensured.academy,
                drivers: [...currentList, prospect],
              },
            }
          : t
      ),
      teamPrincipalState: nextTp,
    });

    return { ok: true, prospect };
  },
});
