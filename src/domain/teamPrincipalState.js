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
    teamTransactions: Array.isArray(scoped.teamTransactions)
      ? scoped.teamTransactions
          .flatMap((item) => (Array.isArray(item) ? item : [item]))
          .filter(Boolean)
      : [],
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
  const entries = (Array.isArray(tx) ? tx : [tx]).filter(Boolean);
  if (entries.length === 0) return tpState || INITIAL_TEAM_PRINCIPAL_STATE;
  const scope = getTeamPrincipalTeamState(tpState, teamId);
  return patchTeamPrincipalTeamState(tpState, teamId, {
    teamTransactions: [...entries, ...(scope.teamTransactions || [])].slice(0, 50),
  });
}
