import {
  BAILOUT_AMOUNT,
  BAILOUT_SUSPICION_DELTA,
  BAILOUT_REPUTATION_DELTA,
  AUDIT_COST,
  AUDIT_SUSPICION_REDUCTION,
  clampSuspicion,
} from '../engine/teamPrincipalEngine.js';
import {
  TEAM_LOAN_INTEREST_RATE,
  INITIAL_TEAM_PRINCIPAL_STATE,
  getTeamLoanRegulationRule,
  getTeamPrincipalTeamState,
  patchTeamPrincipalTeamState,
  appendTeamTransaction,
} from '../domain/teamPrincipalState.js';

function findManagedOwnedTeam(state) {
  return (state.teams || []).find(
    (t) => t.id === state.managedTeamId && t.isOwnedByPlayer
  );
}

/**
 * Use case: Inject emergency backdoor bailout funds from FIA association into the player's managed team.
 */
export function executeInjectFiaBailout(state, { amount = BAILOUT_AMOUNT, now = Date.now() } = {}) {
  const team = findManagedOwnedTeam(state);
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
    id: `tx_fia_bailout_${now}`,
    label: `Dana Talangan Khusus ke ${team.name} (Backdoor)`,
    amount,
    type: 'expense',
    week,
  };

  const teamTx = {
    id: `tx_team_bailout_${now}`,
    label: 'Suntikan Dana Darurat dari Kas FIA',
    amount,
    type: 'income',
    week,
  };

  const newsItem = {
    id: `news_bailout_${now}`,
    week,
    headline: `KONTROVERSI DANA: SUNTIKAN $${(amount / 1_000_000).toFixed(0)}M KE ${team.name.toUpperCase()} DISOROT PADDOCK!`,
    category: 'Kontroversi',
    content: `Komisioner menyalurkan dana darurat dari kas FIA ke tim miliknya sendiri (${team.name}). Kecurigaan Konflik Kepentingan melonjak ke ${nextSuspicion}% dan reputasi liga tergerus.`,
  };

  return {
    ok: true,
    suspicion: nextSuspicion,
    statePatch: {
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
    },
  };
}

/**
 * Use case: Commission an independent external audit to reduce paddock suspicion.
 */
export function executeOrderIndependentAudit(state, { now = Date.now() } = {}) {
  const team = findManagedOwnedTeam(state);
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
    id: `tx_audit_${now}`,
    label: 'Biaya Audit Transparansi Independen',
    amount: AUDIT_COST,
    type: 'expense',
    week,
  };

  const newsItem = {
    id: `news_audit_${now}`,
    week,
    headline: `AUDIT INDEPENDEN: ${team.name.toUpperCase()} BUKA PEMBUKUAN KE PUBLIK`,
    category: 'Regulasi',
    content: `${team.name} menggandeng firma audit eksternal senilai $${(AUDIT_COST / 1_000_000).toFixed(1)}M untuk meredam isu konflik kepentingan. Kecurigaan turun menjadi ${nextSuspicion}%.`,
  };

  return {
    ok: true,
    suspicion: nextSuspicion,
    statePatch: {
      teams: (state.teams || []).map((t) =>
        t.id === team.id ? { ...t, budget: (t.budget || 0) - AUDIT_COST } : t
      ),
      teamPrincipalState: {
        ...tp,
        integritySuspicion: nextSuspicion,
        teamTransactions: [teamTx, ...(tp.teamTransactions || [])].slice(0, 40),
      },
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    },
  };
}

/**
 * Use case: Disburse a regulated FIA bank loan to the player's managed team.
 */
export function executeTakeTeamLoan(state, { amount, now = Date.now() } = {}) {
  const team = findManagedOwnedTeam(state);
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
    id: `tx_loan_in_${now}`,
    label: `Pinjaman Bank FIA (+Bunga ${(TEAM_LOAN_INTEREST_RATE * 100).toFixed(0)}%)`,
    amount: loanAmount,
    type: 'income',
    week: (state.racesCompleted || 0) + 1,
  });

  return {
    ok: true,
    amount: loanAmount,
    totalRepayment,
    remainingLoan: projectedDebt,
    statePatch: {
      funds: (state.funds || 0) - loanAmount,
      teams: (state.teams || []).map((t) =>
        t.id === team.id ? { ...t, budget: (t.budget || 0) + loanAmount } : t
      ),
      teamPrincipalState: nextTp,
    },
  };
}

/**
 * Use case: Repay part or all of the managed team's FIA bank loan.
 */
export function executeRepayTeamLoan(state, { amount = null, now = Date.now() } = {}) {
  const team = findManagedOwnedTeam(state);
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
    id: `tx_loan_repay_${now}`,
    label: 'Pelunasan Pinjaman Bank FIA',
    amount: requested,
    type: 'expense',
    week: (state.racesCompleted || 0) + 1,
  });

  return {
    ok: true,
    paid: requested,
    remainingLoan,
    statePatch: {
      funds: (state.funds || 0) + requested,
      teams: (state.teams || []).map((t) =>
        t.id === team.id ? { ...t, budget: (t.budget || 0) - requested } : t
      ),
      teamPrincipalState: nextTp,
    },
  };
}
