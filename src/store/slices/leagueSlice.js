import worldCircuitsData from '../../data/worldCircuits.json';
import {
  INITIAL_TEAMS,
  INITIAL_FREE_AGENTS,
  INITIAL_ISSUES,
  INITIAL_FINANCES,
  INITIAL_REGULATIONS,
  INITIAL_CHARACTERISTICS,
  INITIAL_LIVE_RACE,
  INITIAL_RACE_SETUP,
  INITIAL_WEEKEND_STATE,
  INITIAL_NEWS_FEED,
  MAX_ACTIVE_GRID_TEAMS,
} from '../initialState.js';
import {
  DEFAULT_SEASON_ROUNDS,
  buildSeasonCalendar,
  buildCalendarFromPreset,
  createCalendarRoundEntry,
  renumberCalendar,
  getRealisticLapCount,
  createInitialDriverStandings,
  createInitialConstructorStandings,
  sortConstructorStandings,
} from '../../engine/championshipEngine.js';
import { getTeamResaleInfo } from '../../engine/raceSimulationEngine.js';
import {
  ensureTeamHasTwoDrivers,
  releaseTeamDriversToMarket,
  runOffSeasonDriverMarket,
} from '../../engine/driverMarketEngine.js';
import { processEndOfSeasonAcademies } from '../../engine/academyEngine.js';
import { useRaceTimerStore } from '../useRaceTimerStore.js';
import {
  clampPoliticalCapital,
  clampHostility,
  FRIVOLOUS_PROTEST_PC_PENALTY,
  FRIVOLOUS_PROTEST_REP_PENALTY,
  FRIVOLOUS_PROTEST_HOSTILITY_GAIN,
  INITIAL_POLITICAL_CAPITAL,
} from '../../engine/politicsEngine.js';
import {
  generateSafeFiaSeasonUpdate,
  hasPlayerWonConstructorChampionship,
  isRegulationPackageSafe,
  buildCustomTeam,
  createNewGameCustomTeamEntry,
  applyPendingNextSeasonDesigns,
} from '../../engine/teamPrincipalEngine.js';
import {
  INITIAL_TEAM_PRINCIPAL_STATE,
  INITIAL_TEAM_SCOPE_STATE,
  appendTeamTransaction,
  patchTeamPrincipalTeamState,
} from '../../domain/teamPrincipalState.js';
import { resolveOpenScrutineeringIssuesByFia } from '../../engine/scrutineeringEngine.js';
import { evaluatePostSeasonTribunal } from '../../engine/greyAreaEngine.js';

export const createLeagueSlice = (set, get) => ({
  // ── League & Commissioner Overview ──
  hasStartedCareer: false,
  leagueName: 'Apex World Championship',
  commissionerName: 'Commissioner Alif',
  funds: 125_000_000,
  reputation: 82,
  fans: 2_450_000,
  season: 1,
  racesCompleted: 0,
  lastTribunalResults: [],
  calendar: buildSeasonCalendar(worldCircuitsData, 1, DEFAULT_SEASON_ROUNDS),
  currentRoundIndex: 0,
  seasonFinished: false,
  driverStandings: createInitialDriverStandings(INITIAL_TEAMS.filter((t) => t.licenseActive)),
  constructorStandings: createInitialConstructorStandings(INITIAL_TEAMS.filter((t) => t.licenseActive)),
  championshipHistory: [],

  // ── League Financials, Regulations, Teams & Issues ──
  finances: INITIAL_FINANCES,
  regulations: INITIAL_REGULATIONS,
  customRegulationPresets: [],
  unlockedCircuits: [],
  characteristics: INITIAL_CHARACTERISTICS,
  teams: INITIAL_TEAMS,
  freeAgents: INITIAL_FREE_AGENTS,
  transferHistory: [],
  seasonCivilWars: {},
  issues: INITIAL_ISSUES,
  newsFeed: INITIAL_NEWS_FEED,

  // ── League Actions ──
  acquireGeneratedCircuit: (circuit, proposal) => {
    const state = get();
    if (state.managedTeamId) {
      return { ok: false, reason: 'Ekspansi sirkuit terkunci pada Mode Team Principal.' };
    }
    if (!circuit || !proposal) return { ok: false, reason: 'Proposal sirkuit tidak valid.' };
    if ((state.circuits || []).some((c) => c.id === circuit.id)) {
      return { ok: false, reason: 'Sirkuit sudah terdaftar di kejuaraan.' };
    }
    const cost = proposal.totalCost || 0;
    if ((state.funds ?? 0) < cost) {
      return { ok: false, reason: 'Kas liga tidak mencukupi untuk mendanai proyek ini.' };
    }

    const unlockedEntry = {
      ...circuit,
      grade: 'FIA Grade 1',
      isGenerated: true,
      projectType: proposal.projectType,
      acquiredSeason: state.season,
    };

    const tx = {
      id: 'tx_circuit_' + Date.now(),
      label: `Proyek ${proposal.projectType} Sirkuit: ${circuit.name}`,
      amount: cost,
      type: 'expense',
      week: (state.racesCompleted ?? 0) + 1,
    };

    const newsItem = {
      id: 'news_circuit_' + Date.now(),
      week: (state.racesCompleted ?? 0) + 1,
      headline: `SIRKUIT BARU DISAHKAN: ${circuit.name.toUpperCase()} (${proposal.projectType.toUpperCase()})`,
      category: 'Circuits',
      content: `Penyelenggara mendanai proyek ${proposal.projectType} senilai $${(cost / 1_000_000).toFixed(1)}M di ${circuit.location}, ${circuit.country}. Sirkuit kini lolos homologasi FIA Grade 1 (+${proposal.reputationBonus} Reputasi).`,
    };

    set({
      funds: state.funds - cost,
      reputation: Math.min(100, (state.reputation ?? 80) + (proposal.reputationBonus || 2)),
      fans: (state.fans ?? 2_450_000) + (proposal.fanHypeBonus || 50_000),
      unlockedCircuits: [...(state.unlockedCircuits || []), unlockedEntry],
      circuits: [...(state.circuits || []), unlockedEntry],
      finances: {
        ...state.finances,
        recentTransactions: [tx, ...(state.finances?.recentTransactions || [])],
      },
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return { ok: true };
  },
  updateRegulation: (key, value) => {
    if (get().managedTeamId) return;
    set((state) => ({ regulations: { ...state.regulations, [key]: value } }));
  },

  updateRegulations: (patch) => {
    if (get().managedTeamId) return;
    set((state) => ({ regulations: { ...state.regulations, ...patch } }));
  },

  ratifyRegulations: (
    nextRegulations,
    { vetoUsed = false, changedCount = 0, controversyCount = 0, headline = '', summary = '' } = {}
  ) => {
    const currentState = get();
    if (
      currentState.managedTeamId &&
      !isRegulationPackageSafe(
        { ...currentState.regulations, ...nextRegulations },
        currentState.characteristics
      )
    ) {
      return false;
    }

    set((state) => {
      const repDelta = vetoUsed ? -4 : controversyCount >= 3 ? -1 : 1;
      const nextRep = Math.max(10, Math.min(100, (state.reputation ?? 80) + repDelta));
      const newsTitle =
        headline ||
        (vetoUsed
          ? `EXECUTIVE VETO: Commissioner Memaksakan Paket Regulasi Baru!`
          : `REGULASI DISAHKAN: ${changedCount || 'Paket'} Aturan Teknis & Sportif Ditetapkan`);
      const newsBody =
        summary ||
        (vetoUsed
          ? `Commissioner menggunakan hak veto mutlak untuk mengesahkan ${changedCount} perubahan regulasi meski mendapat penolakan keras dari paddock (-4 Reputasi).`
          : `Paket ${changedCount} perubahan regulasi resmi berlaku untuk Musim ${state.season} (${controversyCount} aturan kontroversial aktif).`);

      return {
        regulations: { ...state.regulations, ...nextRegulations },
        reputation: nextRep,
        newsFeed: [
          {
            id: 'news_reg_' + Date.now(),
            week: (state.racesCompleted ?? 0) + 1,
            headline: newsTitle,
            category: vetoUsed ? 'Kontroversi' : 'Regulasi',
            content: newsBody,
          },
          ...(state.newsFeed || []),
        ],
      };
    });
    return true;
  },

  saveCustomRegulationPreset: (name, patch) => {
    const trimmed = String(name || '').trim().slice(0, 36);
    if (!trimmed || !patch || typeof patch !== 'object') return false;
    set((state) => {
      const existing = Array.isArray(state.customRegulationPresets)
        ? state.customRegulationPresets
        : [];
      const newPreset = {
        id: 'custom_' + Date.now(),
        label: trimmed,
        patch: { ...patch },
      };
      return {
        customRegulationPresets: [newPreset, ...existing].slice(0, 8),
      };
    });
    return true;
  },

  deleteCustomRegulationPreset: (presetId) => {
    set((state) => ({
      customRegulationPresets: (state.customRegulationPresets || []).filter(
        (p) => p.id !== presetId
      ),
    }));
  },

  updateProfile: ({ leagueName, commissionerName }) => {
    set((state) => ({
      leagueName: leagueName ?? state.leagueName,
      commissionerName: commissionerName ?? state.commissionerName,
    }));
  },

  updateCharacteristic: (key, value) => {
    const nextValue =
      key === 'safetyStandard' ? 'FIA Grade 1 Halo & Titanium Cell' : value;
    set((state) => {
      const isTeamManager = Boolean(state.managedTeamId);
      const isLockedKey =
        isTeamManager &&
        (key === 'carDisparity' || key === 'driverAggressionPenalty');
      if (isLockedKey) {
        return {
          characteristics: {
            ...state.characteristics,
            carDisparity: 'Medium',
            driverAggressionPenalty: 'Lenient (Hard Racing)',
            safetyStandard: 'FIA Grade 1 Halo & Titanium Cell',
            driverSuperlicenseThreshold: 40,
            minDriverAge: 18,
          },
        };
      }
      return {
        characteristics: {
          ...state.characteristics,
          [key]: nextValue,
          safetyStandard: 'FIA Grade 1 Halo & Titanium Cell',
          driverSuperlicenseThreshold: 40,
          minDriverAge: 18,
        },
      };
    });
  },

  resolveIssue: (issueId, decisionType) => {
    const state = get();
    if (state.managedTeamId) return;
    const issue = state.issues.find((i) => i.id === issueId);
    if (!issue) return;

    let note = '';
    let fineRevenue = 0;
    let repChange = 0;
    let newsHeadline = '';
    let updatedTeams = state.teams;
    let nextFreeAgents = state.freeAgents || [];
    let updatedConstructorStandings = state.constructorStandings;

    if (decisionType === 'close_loophole') {
      note = 'Penyelenggara menerbitkan Technical Directive darurat: Celah ditutup tanpa denda.';
      repChange = +4;
      newsHeadline = `REGULASI DIKLARIFIKASI: Celah Teknis ${issue.teamName} Ditutup!`;
    } else if (decisionType === 'fine_and_penalty') {
      note = `Sanksi denda $${(issue.fineAmount / 1_000_000).toFixed(1)}M serta pengurangan 10 poin konstruktor.`;
      fineRevenue = issue.fineAmount;
      repChange = +7;
      newsHeadline = `SANKSI KERAS: ${issue.teamName} Didenda $${(issue.fineAmount / 1_000_000).toFixed(1)}M & -10 Poin!`;
      updatedConstructorStandings = sortConstructorStandings(
        state.constructorStandings.map((c) =>
          c.teamId === issue.teamId ? { ...c, points: Math.max(0, c.points - 10) } : c
        )
      );
    } else if (decisionType === 'ban_team') {
      note = 'SANKSI MAKSIMAL: Tim di-ban dari grid balap, lisensi dibekukan, dan seluruh poin konstruktor didiskualifikasi (0 poin).';
      repChange = +10;
      newsHeadline = `BAN KOMISIONER: ${issue.teamName} Dicoret dari Grid & Poin Konstruktor Dihapus!`;
      const targetTeam = state.teams.find((t) => t.id === issue.teamId);
      if (targetTeam) {
        const rel = releaseTeamDriversToMarket(targetTeam, nextFreeAgents);
        nextFreeAgents = rel.freeAgents;
        updatedTeams = state.teams.map((t) =>
          t.id === issue.teamId
            ? { ...rel.updatedTeam, licenseActive: false, bannedFromGrid: true, forSale: false }
            : t
        );
      }
      updatedConstructorStandings = sortConstructorStandings(
        state.constructorStandings.map((c) =>
          c.teamId === issue.teamId ? { ...c, points: 0 } : c
        )
      );
    } else {
      note = 'Penyelenggara membiarkan isu bergulir demi sensasi media.';
      repChange = -5;
      newsHeadline = `KONTROVERSI: Penyelenggara Tolak Menghukum ${issue.teamName}!`;
    }

    const newFunds = state.funds + fineRevenue;
    const fineTx =
      fineRevenue > 0
        ? [
            {
              id: 'tx_issue_' + Date.now(),
              label: `Denda Sidang Scrutineering: ${issue.teamName}`,
              amount: fineRevenue,
              type: 'income',
              week: state.racesCompleted + 1,
            },
            ...state.finances.recentTransactions,
          ]
        : state.finances.recentTransactions;

    set({
      funds: newFunds,
      reputation: Math.max(10, Math.min(100, state.reputation + repChange)),
      teams: updatedTeams,
      freeAgents: nextFreeAgents,
      constructorStandings: updatedConstructorStandings,
      finances: {
        ...state.finances,
        recentTransactions: fineTx,
      },
      issues: state.issues.map((i) =>
        i.id === issueId ? { ...i, status: 'resolved', resolvedNotes: note } : i
      ),
      newsFeed: [
        {
          id: 'news_' + Date.now(),
          week: state.racesCompleted + 1,
          headline: newsHeadline,
          category: 'Scrutineering',
          content: note,
        },
        ...state.newsFeed,
      ],
    });
  },

  runFiaAiScrutineeringNow: () => {
    const state = get();
    if (!state.managedTeamId) return { ok: false, resolvedCount: 0 };

    const week = (state.racesCompleted ?? 0) + 1;
    const fiaScrut = resolveOpenScrutineeringIssuesByFia({
      issues: state.issues,
      teams: state.teams,
      constructorStandings: state.constructorStandings,
      regulations: state.regulations,
      week,
      managedTeamId: state.managedTeamId,
    });

    if (fiaScrut.resolvedCount === 0) {
      return { ok: false, resolvedCount: 0 };
    }

    let nextTpState =
      fiaScrut.managedTeamFineTxs.length > 0 && state.teamPrincipalState && state.managedTeamId
        ? appendTeamTransaction(
            state.teamPrincipalState,
            state.managedTeamId,
            fiaScrut.managedTeamFineTxs
          )
        : state.teamPrincipalState;

    let nextRep = Math.max(10, Math.min(100, (state.reputation ?? 80) + fiaScrut.repDelta));
    const extraNews = [];

    if (fiaScrut.frivolousProtests?.length > 0 && nextTpState) {
      let nextPc = nextTpState.politicalCapital ?? INITIAL_POLITICAL_CAPITAL;
      const nextHostilityMap = { ...(nextTpState.rivalHostility || {}) };
      fiaScrut.frivolousProtests.forEach((fp) => {
        nextPc = clampPoliticalCapital(nextPc - FRIVOLOUS_PROTEST_PC_PENALTY);
        if (fp.rivalTeamId) {
          nextHostilityMap[fp.rivalTeamId] = clampHostility(
            (nextHostilityMap[fp.rivalTeamId] || 0) + FRIVOLOUS_PROTEST_HOSTILITY_GAIN
          );
        }
        nextRep = Math.max(10, Math.min(100, nextRep + FRIVOLOUS_PROTEST_REP_PENALTY));
        extraNews.push({
          id: `news_friv_${week}_${fp.issueId}`,
          week,
          headline: `PROTES DITOLAK: PENALTI POLITIK ATAS KLAIM VS ${fp.rivalTeamName.toUpperCase()}`,
          category: 'Kontroversi',
          content: `Protes dinilai frivolous (-${FRIVOLOUS_PROTEST_PC_PENALTY} Modal Politik, Reputasi ${FRIVOLOUS_PROTEST_REP_PENALTY}%, Hostilitas ${fp.rivalTeamName} +${FRIVOLOUS_PROTEST_HOSTILITY_GAIN}).`,
        });
      });
      nextTpState = {
        ...nextTpState,
        politicalCapital: nextPc,
        rivalHostility: nextHostilityMap,
      };
    }

    set({
      issues: fiaScrut.issues,
      teams: fiaScrut.teams,
      constructorStandings: fiaScrut.constructorStandings,
      funds: (state.funds ?? 0) + fiaScrut.leagueFineRevenue,
      reputation: nextRep,
      finances: {
        ...state.finances,
        recentTransactions: [
          ...fiaScrut.leagueTransactions,
          ...(state.finances?.recentTransactions || []),
        ],
      },
      teamPrincipalState: nextTpState,
      newsFeed: [...extraNews, ...fiaScrut.newsItems, ...(state.newsFeed || [])],
    });

    return { ok: true, resolvedCount: fiaScrut.resolvedCount };
  },

  buyTeam: (teamId) => {
    const state = get();
    const team = state.teams.find((t) => t.id === teamId);
    if (!team || team.isOwnedByPlayer || state.funds < team.askingPrice) return false;

    const week = state.racesCompleted + 1;
    const buyTx = {
      id: 'tx_buy_' + Date.now(),
      label: `Akuisisi Franchise Tim: ${team.name}`,
      amount: team.askingPrice,
      type: 'expense',
      week,
    };

    const takeoverTx = {
      id: 'tx_tp_takeover_' + Date.now(),
      label: `Pelantikan Team Principal: ${team.name}`,
      amount: 0,
      type: 'income',
      week,
    };

    const takeoverNews = {
      id: 'news_tp_takeover_' + Date.now(),
      week,
      headline: `AKUISISI TIM: ${state.commissionerName.toUpperCase()} RESMI MENJADI TEAM PRINCIPAL ${team.name.toUpperCase()}!`,
      category: 'Teams',
      content: `Setelah mengakuisisi ${team.name} senilai $${(team.askingPrice / 1_000_000).toFixed(0)}M, bos liga kini merangkap sebagai Team Principal. Markas Team HQ telah dibuka.`,
    };

    const currentTp = state.teamPrincipalState || { ...INITIAL_TEAM_PRINCIPAL_STATE };
    const nextTp = appendTeamTransaction(
      patchTeamPrincipalTeamState(currentTp, teamId, { ...INITIAL_TEAM_SCOPE_STATE }),
      teamId,
      takeoverTx
    );

    set({
      funds: state.funds - team.askingPrice,
      managedTeamId: teamId,
      finances: {
        ...state.finances,
        recentTransactions: [buyTx, ...state.finances.recentTransactions],
      },
      teams: state.teams.map((t) =>
        t.id === teamId
          ? {
              ...t,
              isOwnedByPlayer: true,
              owner: state.commissionerName,
              forSale: false,
              purchasedAtRace: state.racesCompleted,
            }
          : t
      ),
      teamPrincipalState: nextTp,
      newsFeed: [takeoverNews, ...(state.newsFeed || [])],
    });
    return true;
  },

  foundCustomTeam: ({
    name,
    country = 'Indonesia',
    color = '#38BDF8',
    budgetTier = 'standard',
    activateOnGrid = true,
  } = {}) => {
    const state = get();
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const duplicate = (state.teams || []).some(
      (t) => t && String(t.name || '').trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, reason: `Nama tim "${cleanName}" sudah terdaftar di liga.` };
    }

    const activeCount = (state.teams || []).filter((t) => t && t.licenseActive).length;
    const canActivate = Boolean(activateOnGrid) && activeCount < MAX_ACTIVE_GRID_TEAMS;

    const built = buildCustomTeam({
      name: cleanName,
      country,
      color,
      budgetTier,
      ownerName: state.commissionerName,
      licenseActive: canActivate,
      currentRace: state.racesCompleted || 0,
    });
    if (!built.ok) return built;

    if ((state.funds || 0) < built.totalCost) {
      return {
        ok: false,
        reason: `Kas Asosiasi tidak cukup (butuh $${(built.totalCost / 1_000_000).toFixed(0)}M).`,
      };
    }

    let finalTeam = built.team;
    let nextFreeAgents = state.freeAgents || [];
    let nextConstructorStandings = [...(state.constructorStandings || [])];
    let nextDriverStandings = [...(state.driverStandings || [])];

    if (canActivate) {
      const signedRes = ensureTeamHasTwoDrivers(finalTeam, nextFreeAgents);
      finalTeam = signedRes.updatedTeam;
      nextFreeAgents = signedRes.remainingFreeAgents;

      if (!nextConstructorStandings.some((c) => c.teamId === finalTeam.id)) {
        nextConstructorStandings.push({
          teamId: finalTeam.id,
          teamName: finalTeam.name,
          color: finalTeam.color,
          points: 0,
          wins: 0,
          podiums: 0,
        });
      }
      (finalTeam.drivers || []).forEach((d) => {
        if (!nextDriverStandings.some((ds) => ds.driverId === d.id)) {
          nextDriverStandings.push({
            driverId: d.id,
            driverName: d.name,
            teamId: finalTeam.id,
            teamName: finalTeam.name,
            teamColor: finalTeam.color,
            points: 0,
            wins: 0,
            podiums: 0,
            fastestLaps: 0,
          });
        }
      });
    }

    const week = (state.racesCompleted || 0) + 1;
    const leagueTx = {
      id: `tx_found_team_${Date.now()}`,
      label: `Pendirian Tim Baru (Privateer): ${finalTeam.name}`,
      amount: built.totalCost,
      type: 'expense',
      week,
    };

    const teamCapitalTx = {
      id: `tx_tp_capital_${Date.now()}`,
      label: `Modal Awal Pendirian Tim (${finalTeam.name})`,
      amount: built.initialBudget,
      type: 'income',
      week,
    };

    const driverSummary =
      canActivate && (finalTeam.drivers || []).length > 0
        ? ` Lineup perdana: ${finalTeam.drivers.map((d) => d.name).join(' & ')}.`
        : ' Tim masuk daftar cadangan karena grid penuh.';

    const newsItem = {
      id: `news_found_team_${Date.now()}`,
      week,
      headline: `TIM BARU RESMI BERDIRI: ${finalTeam.name.toUpperCase()} MASUK PADDOCK (PRIVATEER)!`,
      category: 'Teams',
      content: `${state.commissionerName} mendirikan tim baru ${finalTeam.name} (${finalTeam.country}) berstatus Privateer dengan modal operasional $${(
        built.initialBudget / 1_000_000
      ).toFixed(0)}M.${driverSummary}`,
    };

    const currentTp = state.teamPrincipalState || { ...INITIAL_TEAM_PRINCIPAL_STATE };
    const nextTp = appendTeamTransaction(
      patchTeamPrincipalTeamState(currentTp, finalTeam.id, { ...INITIAL_TEAM_SCOPE_STATE }),
      finalTeam.id,
      teamCapitalTx
    );

    set({
      funds: (state.funds || 0) - built.totalCost,
      managedTeamId: finalTeam.id,
      teams: [...(state.teams || []), finalTeam],
      freeAgents: nextFreeAgents,
      constructorStandings: nextConstructorStandings,
      driverStandings: nextDriverStandings,
      finances: {
        ...state.finances,
        recentTransactions: [leagueTx, ...(state.finances?.recentTransactions || [])],
      },
      teamPrincipalState: nextTp,
      newsFeed: [newsItem, ...(state.newsFeed || [])],
    });

    return {
      ok: true,
      team: finalTeam,
      totalCost: built.totalCost,
      activatedOnGrid: canActivate,
    };
  },

  sellTeam: (teamId) => {
    const state = get();
    const team = state.teams.find((t) => t.id === teamId);
    if (!team || !team.isOwnedByPlayer) return false;

    const resaleInfo = getTeamResaleInfo(team, state.racesCompleted, state.constructorStandings);
    if (!resaleInfo.canSell) return false;

    const val = resaleInfo.resalePrice;
    const sellTx = {
      id: 'tx_sell_' + Date.now(),
      label: `Divestasi Franchise Tim: ${team.name}`,
      amount: val,
      type: 'income',
      week: state.racesCompleted + 1,
    };

    const updatedTeams = state.teams.map((t) =>
      t.id === teamId
        ? {
            ...t,
            isOwnedByPlayer: false,
            owner: 'Konsorsium Swasta',
            forSale: true,
            purchasedAtRace: null,
          }
        : t
    );

    const nextManagedTeamId =
      state.managedTeamId === teamId
        ? updatedTeams.find((t) => t.isOwnedByPlayer)?.id || null
        : state.managedTeamId;

    const currentTp = state.teamPrincipalState || { ...INITIAL_TEAM_PRINCIPAL_STATE };
    const nextTeamStateByTeam = { ...(currentTp.teamStateByTeam || {}) };
    delete nextTeamStateByTeam[teamId];

    set({
      funds: state.funds + val,
      managedTeamId: nextManagedTeamId,
      finances: {
        ...state.finances,
        recentTransactions: [sellTx, ...state.finances.recentTransactions],
      },
      teams: updatedTeams,
      teamPrincipalState: {
        ...currentTp,
        rdQueue: (currentTp.rdQueue || []).filter((p) => p.teamId !== teamId),
        activeSponsors: (currentTp.activeSponsors || []).filter((s) => s.teamId !== teamId),
        teamStateByTeam: nextTeamStateByTeam,
      },
    });
    return true;
  },

  toggleTeamLicense: (teamId) => {
    const state = get();
    const target = state.teams.find((t) => t.id === teamId);
    if (!target) return false;

    const activeCount = state.teams.filter((t) => t.licenseActive).length;
    if (!target.licenseActive && (target.bannedFromGrid || activeCount >= MAX_ACTIVE_GRID_TEAMS)) {
      return false;
    }

    let nextFreeAgents = state.freeAgents || [];
    let updatedTeams = state.teams;
    let newsAddition = null;

    if (target.licenseActive) {
      // Moving active team to market reserve -> release its 2 drivers to Free Agents
      const rel = releaseTeamDriversToMarket(target, nextFreeAgents);
      nextFreeAgents = rel.freeAgents;
      updatedTeams = state.teams.map((t) =>
        t.id === teamId
          ? { ...rel.updatedTeam, licenseActive: false, forSale: t.isOwnedByPlayer ? false : true }
          : t
      );
      if (rel.releasedDrivers.length > 0) {
        newsAddition = {
          id: 'news_rel_' + Date.now(),
          week: state.racesCompleted + 1,
          headline: `${target.name} Masuk Bursa: ${rel.releasedDrivers.map((d) => d.name).join(' & ')} Jadi Free Agent`,
          category: 'Silly Season',
          content: `Setelah ${target.name} dipindahkan ke bursa cadangan, kedua pembalapnya resmi berstatus bebas kontrak.`,
        };
      }
    } else {
      // Activating market team -> sign top 2 Free Agents immediately
      const signedRes = ensureTeamHasTwoDrivers(target, nextFreeAgents);
      nextFreeAgents = signedRes.remainingFreeAgents;
      updatedTeams = state.teams.map((t) =>
        t.id === teamId ? { ...signedRes.updatedTeam, licenseActive: true } : t
      );
      if (signedRes.signedDrivers.length > 0) {
        newsAddition = {
          id: 'news_sign_' + Date.now(),
          week: state.racesCompleted + 1,
          headline: `${target.name} Resmi Masuk Grid & Rekrut ${signedRes.signedDrivers.map((d) => d.name).join(' & ')}!`,
          category: 'Silly Season',
          content: `${target.name} langsung mengisi 2 kursi balapnya dari bursa Free Agent sebelum seri berikutnya.`,
        };
      }
    }

    set({
      teams: updatedTeams,
      freeAgents: nextFreeAgents,
      newsFeed: newsAddition ? [newsAddition, ...state.newsFeed] : state.newsFeed,
    });
    return true;
  },

  banTeam: (teamId) => {
    const state = get();
    const target = state.teams.find((t) => t.id === teamId);
    if (!target || target.bannedFromGrid) return false;

    const rel = releaseTeamDriversToMarket(target, state.freeAgents || []);
    const updatedTeams = state.teams.map((t) =>
      t.id === teamId
        ? { ...rel.updatedTeam, licenseActive: false, bannedFromGrid: true, forSale: false }
        : t
    );
    const updatedConstructorStandings = sortConstructorStandings(
      state.constructorStandings.map((c) =>
        c.teamId === teamId ? { ...c, points: 0 } : c
      )
    );

    set({
      teams: updatedTeams,
      freeAgents: rel.freeAgents,
      constructorStandings: updatedConstructorStandings,
      newsFeed: [
        {
          id: 'news_ban_' + Date.now(),
          week: state.racesCompleted + 1,
          headline: `BAN KOMISIONER: ${target.name} Diskors dari Grid Balap!`,
          category: 'Scrutineering',
          content: `Lisensi balap ${target.name} dibekukan, kedua pembalapnya dilepas ke Bursa Free Agent, dan poin konstruktornya dihapus.`,
        },
        ...state.newsFeed,
      ],
    });
    return true;
  },

  unbanTeam: (teamId) => {
    const state = get();
    const target = state.teams.find((t) => t.id === teamId);
    if (!target || !target.bannedFromGrid) return false;

    set({
      teams: state.teams.map((t) =>
        t.id === teamId
          ? { ...t, bannedFromGrid: false, forSale: t.isOwnedByPlayer ? false : true }
          : t
      ),
      newsFeed: [
        {
          id: 'news_unban_' + Date.now(),
          week: state.racesCompleted + 1,
          headline: `PEMULIHAN LISENSI: Ban ${target.name} Resmi Dicabut`,
          category: 'Scrutineering',
          content: `${target.name} kini diperbolehkan mendaftar kembali ke grid balap atau bursa franchise.`,
        },
        ...state.newsFeed,
      ],
    });
    return true;
  },

  renameTeam: (teamId, rawName) => {
    const trimmed = String(rawName || '').trim().slice(0, 40);
    if (!trimmed) return false;

    const state = get();
    const exists = state.teams.some((t) => t.id === teamId);
    if (!exists) return false;

    set({
      teams: state.teams.map((t) => (t.id === teamId ? { ...t, name: trimmed } : t)),
      driverStandings: (state.driverStandings || []).map((d) =>
        d.teamId === teamId ? { ...d, teamName: trimmed } : d
      ),
      constructorStandings: (state.constructorStandings || []).map((c) =>
        c.teamId === teamId ? { ...c, teamName: trimmed } : c
      ),
      issues: (state.issues || []).map((issue) =>
        issue.teamId === teamId ? { ...issue, teamName: trimmed } : issue
      ),
      liveRace: state.liveRace
        ? {
            ...state.liveRace,
            drivers: (state.liveRace.drivers || []).map((d) =>
              d.teamId === teamId ? { ...d, teamName: trimmed } : d
            ),
          }
        : state.liveRace,
    });
    return true;
  },

  applyCalendarPreset: (presetId, { resetSeason = false } = {}) => {
    const state = get();
    const circuits = state.circuits?.length ? state.circuits : worldCircuitsData;
    const presetCalendar = buildCalendarFromPreset(circuits, presetId, state.season || 1);
    if (presetCalendar.length === 0) return false;

    const completedRounds = resetSeason
      ? []
      : (state.calendar || []).filter((r) => r.status === 'completed');
    const completedIds = new Set(completedRounds.map((r) => r.circuitId));

    const upcomingRounds = resetSeason
      ? presetCalendar
      : presetCalendar.filter((r) => !completedIds.has(r.circuitId));

    const nextCalendar = renumberCalendar([...completedRounds, ...upcomingRounds]);
    if (nextCalendar.length === 0) return false;

    const nextRoundIndex = resetSeason
      ? 0
      : Math.min(completedRounds.length, Math.max(0, nextCalendar.length - 1));
    const isFinished = !resetSeason && completedRounds.length >= nextCalendar.length;
    const activeEntry = nextCalendar[nextRoundIndex];
    const activeCircuit =
      circuits.find((c) => c.id === activeEntry?.circuitId) || circuits[0];

    const sessionMode = state.raceSetup?.sessionMode || 'season';
    const raceDistancePct = state.raceSetup?.raceDistancePct ?? 100;
    const nextLayoutName = activeCircuit?.layouts?.[0]?.name || 'Grand Prix Circuit';

    set({
      calendar: nextCalendar,
      currentRoundIndex: nextRoundIndex,
      seasonFinished: isFinished,
      ...(resetSeason
        ? {
            driverStandings: createInitialDriverStandings(state.teams),
            constructorStandings: createInitialConstructorStandings(state.teams),
          }
        : {}),
      selectedCircuitId:
        sessionMode === 'season' && activeCircuit ? activeCircuit.id : state.selectedCircuitId,
      raceSetup: {
        ...state.raceSetup,
        calendarPreset: presetId,
        ...(sessionMode === 'season' && activeCircuit
          ? {
              circuitId: activeCircuit.id,
              layoutName: nextLayoutName,
              totalLaps: getRealisticLapCount(activeCircuit, nextLayoutName, {
                sessionMode: 'season',
                raceDistancePct,
              }),
            }
          : {}),
      },
      weekendState: {
        ...INITIAL_WEEKEND_STATE,
        sprintWeekend: Boolean(state.raceSetup?.sprintRace),
        sessions: state.raceSetup?.sprintRace
          ? ['sprint_qualifying', 'sprint_race', 'qualifying', 'race']
          : ['qualifying', 'race'],
      },
    });
    return true;
  },

  reorderCalendarRound: (fromIndex, toIndex) => {
    const state = get();
    const cal = [...(state.calendar || [])];
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= cal.length ||
      toIndex >= cal.length ||
      fromIndex === toIndex
    ) {
      return false;
    }
    if (cal[fromIndex]?.status === 'completed' || cal[toIndex]?.status === 'completed') {
      return false;
    }

    const [moved] = cal.splice(fromIndex, 1);
    cal.splice(toIndex, 0, moved);
    const nextCalendar = renumberCalendar(cal);
    const currentIdx = state.currentRoundIndex ?? 0;
    const currentEntry = nextCalendar[currentIdx];
    const circuits = state.circuits?.length ? state.circuits : worldCircuitsData;
    const currentCircuit = circuits.find((c) => c.id === currentEntry?.circuitId);
    const sessionMode = state.raceSetup?.sessionMode || 'season';
    const raceDistancePct = state.raceSetup?.raceDistancePct ?? 100;
    const nextLayoutName = currentCircuit?.layouts?.[0]?.name || 'Grand Prix Circuit';

    set({
      calendar: nextCalendar,
      selectedCircuitId:
        sessionMode === 'season' && currentCircuit ? currentCircuit.id : state.selectedCircuitId,
      raceSetup:
        sessionMode === 'season' && currentCircuit
          ? {
              ...state.raceSetup,
              circuitId: currentCircuit.id,
              layoutName: nextLayoutName,
              totalLaps: getRealisticLapCount(currentCircuit, nextLayoutName, {
                sessionMode: 'season',
                raceDistancePct,
              }),
            }
          : state.raceSetup,
      ...(state.weekendState?.currentStepIndex === 0 || !state.weekendState
        ? { weekendState: { ...INITIAL_WEEKEND_STATE, sprintWeekend: Boolean(state.raceSetup?.sprintRace), sessions: state.raceSetup?.sprintRace ? ['sprint_qualifying', 'sprint_race', 'qualifying', 'race'] : ['qualifying', 'race'] } }
        : {}),
    });
    return true;
  },

  setCalendarRoundCircuit: (roundIndex, circuitId) => {
    const state = get();
    const cal = state.calendar || [];
    const target = cal[roundIndex];
    if (!target || target.status === 'completed') return false;

    const circuits = state.circuits?.length ? state.circuits : worldCircuitsData;
    const circuit = circuits.find((c) => c.id === circuitId);
    if (!circuit) return false;

    const updated = cal.map((entry, idx) =>
      idx === roundIndex ? createCalendarRoundEntry(circuit, idx + 1) : entry
    );

    const isCurrentRound = roundIndex === (state.currentRoundIndex ?? 0);
    const sessionMode = state.raceSetup?.sessionMode || 'season';
    const raceDistancePct = state.raceSetup?.raceDistancePct ?? 100;
    const nextLayoutName = circuit.layouts?.[0]?.name || 'Grand Prix Circuit';

    set({
      calendar: updated,
      selectedCircuitId:
        isCurrentRound && sessionMode === 'season' ? circuit.id : state.selectedCircuitId,
      raceSetup:
        isCurrentRound && sessionMode === 'season'
          ? {
              ...state.raceSetup,
              circuitId: circuit.id,
              layoutName: nextLayoutName,
              totalLaps: getRealisticLapCount(circuit, nextLayoutName, {
                sessionMode: 'season',
                raceDistancePct,
              }),
            }
          : state.raceSetup,
      ...(isCurrentRound && (state.weekendState?.currentStepIndex === 0 || !state.weekendState)
        ? { weekendState: { ...INITIAL_WEEKEND_STATE, sprintWeekend: Boolean(state.raceSetup?.sprintRace), sessions: state.raceSetup?.sprintRace ? ['sprint_qualifying', 'sprint_race', 'qualifying', 'race'] : ['qualifying', 'race'] } }
        : {}),
    });
    return true;
  },

  addCalendarRound: (circuitId) => {
    const state = get();
    const cal = state.calendar || [];
    const circuits = state.circuits?.length ? state.circuits : worldCircuitsData;
    if (cal.length >= circuits.length) return false;

    const usedIds = new Set(cal.map((r) => r.circuitId));
    const chosen =
      (circuitId && !usedIds.has(circuitId)
        ? circuits.find((c) => c.id === circuitId)
        : null) || circuits.find((c) => !usedIds.has(c.id));
    if (!chosen) return false;

    const nextCalendar = renumberCalendar([
      ...cal,
      createCalendarRoundEntry(chosen, cal.length + 1),
    ]);
    const nextRoundIndex = state.seasonFinished
      ? cal.length
      : state.currentRoundIndex ?? 0;

    set({
      calendar: nextCalendar,
      currentRoundIndex: nextRoundIndex,
      seasonFinished: false,
    });
    return true;
  },

  removeCalendarRound: (roundIndex) => {
    const state = get();
    const cal = state.calendar || [];
    if (cal.length <= 1) return false;
    const target = cal[roundIndex];
    if (!target || target.status === 'completed') return false;

    const nextCalendar = renumberCalendar(cal.filter((_, idx) => idx !== roundIndex));
    const completedCount = nextCalendar.filter((r) => r.status === 'completed').length;
    const nextRoundIndex = Math.min(
      Math.max(completedCount, state.currentRoundIndex ?? 0),
      Math.max(0, nextCalendar.length - 1)
    );
    const isFinished = completedCount >= nextCalendar.length;
    const activeEntry = nextCalendar[nextRoundIndex];
    const circuits = state.circuits?.length ? state.circuits : worldCircuitsData;
    const activeCircuit = circuits.find((c) => c.id === activeEntry?.circuitId);
    const sessionMode = state.raceSetup?.sessionMode || 'season';
    const raceDistancePct = state.raceSetup?.raceDistancePct ?? 100;
    const nextLayoutName = activeCircuit?.layouts?.[0]?.name || 'Grand Prix Circuit';

    set({
      calendar: nextCalendar,
      currentRoundIndex: nextRoundIndex,
      seasonFinished: isFinished,
      selectedCircuitId:
        sessionMode === 'season' && activeCircuit ? activeCircuit.id : state.selectedCircuitId,
      raceSetup:
        sessionMode === 'season' && activeCircuit
          ? {
              ...state.raceSetup,
              circuitId: activeCircuit.id,
              layoutName: nextLayoutName,
              totalLaps: getRealisticLapCount(activeCircuit, nextLayoutName, {
                sessionMode: 'season',
                raceDistancePct,
              }),
            }
          : state.raceSetup,
      ...(state.weekendState?.currentStepIndex === 0 || !state.weekendState
        ? { weekendState: { ...INITIAL_WEEKEND_STATE, sprintWeekend: Boolean(state.raceSetup?.sprintRace), sessions: state.raceSetup?.sprintRace ? ['sprint_qualifying', 'sprint_race', 'qualifying', 'race'] : ['qualifying', 'race'] } }
        : {}),
    });
    return true;
  },

  shuffleUpcomingCalendar: () => {
    const state = get();
    const cal = state.calendar || [];
    const completed = cal.filter((r) => r.status === 'completed');
    const upcoming = [...cal.filter((r) => r.status !== 'completed')];
    if (upcoming.length <= 1) return false;

    for (let i = upcoming.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [upcoming[i], upcoming[j]] = [upcoming[j], upcoming[i]];
    }

    const nextCalendar = renumberCalendar([...completed, ...upcoming]);
    const currentIdx = Math.min(completed.length, Math.max(0, nextCalendar.length - 1));
    const currentEntry = nextCalendar[currentIdx];
    const circuits = state.circuits?.length ? state.circuits : worldCircuitsData;
    const currentCircuit = circuits.find((c) => c.id === currentEntry?.circuitId);
    const sessionMode = state.raceSetup?.sessionMode || 'season';
    const raceDistancePct = state.raceSetup?.raceDistancePct ?? 100;
    const nextLayoutName = currentCircuit?.layouts?.[0]?.name || 'Grand Prix Circuit';

    set({
      calendar: nextCalendar,
      currentRoundIndex: currentIdx,
      selectedCircuitId:
        sessionMode === 'season' && currentCircuit ? currentCircuit.id : state.selectedCircuitId,
      raceSetup:
        sessionMode === 'season' && currentCircuit
          ? {
              ...state.raceSetup,
              circuitId: currentCircuit.id,
              layoutName: nextLayoutName,
              totalLaps: getRealisticLapCount(currentCircuit, nextLayoutName, {
                sessionMode: 'season',
                raceDistancePct,
              }),
            }
          : state.raceSetup,
      ...(state.weekendState?.currentStepIndex === 0 || !state.weekendState
        ? { weekendState: { ...INITIAL_WEEKEND_STATE, sprintWeekend: Boolean(state.raceSetup?.sprintRace), sessions: state.raceSetup?.sprintRace ? ['sprint_qualifying', 'sprint_race', 'qualifying', 'race'] : ['qualifying', 'race'] } }
        : {}),
    });
    return true;
  },

  startNextSeason: () => {
    const state = get();
    if (!state.seasonFinished) return false;

    const topDriver = state.driverStandings[0] || null;
    const topConstructor = state.constructorStandings[0] || null;
    const historyEntry = {
      season: state.season,
      totalRounds: state.calendar.length,
      driverChampion: topDriver
        ? {
            driverId: topDriver.driverId,
            name: topDriver.name,
            teamName: topDriver.teamName,
            teamColor: topDriver.teamColor,
            points: topDriver.points,
            wins: topDriver.wins,
          }
        : null,
      constructorChampion: topConstructor
        ? {
            teamId: topConstructor.teamId,
            teamName: topConstructor.teamName,
            color: topConstructor.color,
            points: topConstructor.points,
            wins: topConstructor.wins,
          }
        : null,
      calendar: (state.calendar || []).map((r) => ({ ...r })),
      driverStandings: (state.driverStandings || []).map((d) => ({ ...d })),
      constructorStandings: (state.constructorStandings || []).map((c) => ({ ...c })),
    };

    const nextSeason = state.season + 1;
    const circuits = state.circuits?.length ? state.circuits : worldCircuitsData;
    const presetId = state.raceSetup?.calendarPreset || 'classic_10';
    const nextCalendar = buildCalendarFromPreset(circuits, presetId, nextSeason);
    const firstRound = nextCalendar[0];
    const firstCircuit = circuits.find((c) => c.id === firstRound?.circuitId) || circuits[0];
    const firstLayoutName = firstCircuit?.layouts?.[0]?.name || 'Grand Prix Circuit';
    const raceDistancePct = state.raceSetup?.raceDistancePct ?? 100;

    useRaceTimerStore.getState().resetLapElapsed();

    const academyResult = processEndOfSeasonAcademies({
      teams: state.teams,
      freeAgents: state.freeAgents || [],
      season: state.season,
      minDriverAge: state.characteristics?.minDriverAge ?? 18,
    });

    const marketResult = runOffSeasonDriverMarket({
      teams: academyResult.teams,
      freeAgents: academyResult.freeAgents,
      driverStandings: state.driverStandings,
      constructorStandings: state.constructorStandings,
      seasonCivilWars: state.seasonCivilWars || {},
      season: state.season,
    });

    const activeNextTeams = marketResult.teams.filter((t) => t.licenseActive);

    const playerWonConstructor = hasPlayerWonConstructorChampionship({
      teams: state.teams,
      managedTeamId: state.managedTeamId,
      championshipHistory: [historyEntry, ...(state.championshipHistory || [])],
    });
    const safeRegResult =
      state.managedTeamId && playerWonConstructor
        ? generateSafeFiaSeasonUpdate(state.regulations, state.characteristics)
        : null;
    const nextSeasonRegs = safeRegResult ? safeRegResult.nextRegulations : state.regulations;
    const fiaRegNews =
      safeRegResult && safeRegResult.changed
        ? [
            {
              id: 'news_fia_safe_reg_' + Date.now(),
              week: state.racesCompleted + 1,
              headline: `REGULASI AMAN FIA MUSIM ${nextSeason}: TIDAK ADA ATURAN KONTROVERSIAL`,
              category: 'Regulasi',
              content: safeRegResult.summary,
            },
          ]
        : [];

    const contractNews = [];
    const currentTp = state.teamPrincipalState;
    const pendingRegChanges = currentTp?.pendingRegulationChanges || [];
    let finalNextSeasonRegs = nextSeasonRegs;
    if (pendingRegChanges.length > 0) {
      const mergedPending = pendingRegChanges.reduce(
        (acc, item) => (item?.patch ? { ...acc, ...item.patch } : acc),
        {}
      );
      finalNextSeasonRegs = { ...nextSeasonRegs, ...mergedPending };
      fiaRegNews.push({
        id: 'news_pending_reg_applied_' + Date.now(),
        week: state.racesCompleted + 1,
        headline: `PERUBAHAN REGULASI BESAR BERLAKU MUSIM ${nextSeason}!`,
        category: 'Regulasi',
        content: `Paket regulasi hasil voting musim lalu resmi diberlakukan: ${pendingRegChanges
          .map((p) => p.label)
          .join(', ')}.`,
      });
    }
    const nextSponsors = (currentTp?.activeSponsors || []).reduce((acc, sp) => {
      if (sp.contractUnit === 'season') {
        const nextRem = (sp.seasonsRemaining ?? 1) - 1;
        if (nextRem > 0) {
          acc.push({ ...sp, seasonsRemaining: nextRem });
        } else {
          contractNews.push({
            id: `news_sp_season_exp_${sp.id}_${Date.now()}`,
            week: state.racesCompleted + 1,
            headline: `KONTRAK SPONSOR MUSIM BERAKHIR: ${sp.name.toUpperCase()}`,
            category: 'Teams',
            content: `Kontrak musiman dengan ${sp.name} telah selesai di akhir Musim ${state.season} (total kontribusi $${(
              (sp.totalEarned || 0) / 1_000_000
            ).toFixed(1)}M).`,
          });
        }
      } else {
        acc.push(sp);
      }
      return acc;
    }, []);

    let expiredPartDepts = 0;
    let nextSeasonTribunalResults = state.lastTribunalResults || [];
    const tribunalFromLegacy =
      nextSeasonTribunalResults.length === 0
        ? evaluatePostSeasonTribunal(marketResult.teams, finalNextSeasonRegs)
        : null;
    if (tribunalFromLegacy && tribunalFromLegacy.verdicts.length > 0) {
      nextSeasonTribunalResults = tribunalFromLegacy.verdicts.map((v) => ({
        ...v,
        season: state.season,
      }));
      tribunalFromLegacy.newsItems.forEach((n) =>
        fiaRegNews.push({ ...n, week: state.racesCompleted + 1 })
      );
    }

    const nextSeasonTeams = marketResult.teams.map((rawTeam) => {
      const legacyUpd = tribunalFromLegacy?.teamUpdatesMap?.[rawTeam.id];
      const baseTeam = legacyUpd
        ? {
            ...rawTeam,
            budget: Math.max(0, (rawTeam.budget || 0) - legacyUpd.fineAmount),
            bannedGreyAreaParts: legacyUpd.bannedGreyAreaParts,
          }
        : rawTeam;
      const { updatedTeam: team } = applyPendingNextSeasonDesigns(baseTeam, finalNextSeasonRegs);
      const bannedSet = new Set(Array.isArray(team.bannedGreyAreaParts) ? team.bannedGreyAreaParts : []);
      const keptGaParts = (Array.isArray(team.installedGreyAreaParts) ? team.installedGreyAreaParts : []).filter(
        (id) => !bannedSet.has(id)
      );
      const keptGaToggles = { ...(team.activeGreyAreaToggles || {}) };
      bannedSet.forEach((id) => {
        delete keptGaToggles[id];
      });
      const resetGreyAreaTeam = {
        ...team,
        installedGreyAreaParts: keptGaParts,
        activeGreyAreaToggles: keptGaToggles,
        seasonGreyAreaDossier: [],
        consecutiveP1Wins: 0,
        suspicionMeter: 0,
      };
      if (!resetGreyAreaTeam.partSuppliers) return resetGreyAreaTeam;
      const keptSuppliers = {};
      Object.entries(resetGreyAreaTeam.partSuppliers).forEach(([dept, sup]) => {
        if (sup?.contractSeason && sup.contractSeason >= nextSeason) {
          keptSuppliers[dept] = sup;
        } else if (resetGreyAreaTeam.id === state.managedTeamId) {
          expiredPartDepts += 1;
        }
      });
      return { ...resetGreyAreaTeam, partSuppliers: keptSuppliers };
    });

    if (expiredPartDepts > 0) {
      contractNews.push({
        id: `news_part_season_exp_${Date.now()}`,
        week: state.racesCompleted + 1,
        headline: `KONTRAK PABRIKAN MUSIM ${state.season} SELESAI`,
        category: 'Teams',
        content: `${expiredPartDepts} kontrak komponen pabrikan telah berakhir dan siap diperbarui untuk Musim ${nextSeason}.`,
      });
    }

    set({
      season: nextSeason,
      calendar: nextCalendar,
      currentRoundIndex: 0,
      seasonFinished: false,
      regulations: finalNextSeasonRegs,
      teams: nextSeasonTeams,
      teamPrincipalState: currentTp
        ? { ...currentTp, activeSponsors: nextSponsors, pendingRegulationChanges: [] }
        : currentTp,
      freeAgents: marketResult.freeAgents,
      transferHistory: [...marketResult.transfers, ...(state.transferHistory || [])].slice(0, 40),
      seasonCivilWars: {},
      lastTribunalResults: nextSeasonTribunalResults,
      driverStandings: createInitialDriverStandings(activeNextTeams),
      constructorStandings: createInitialConstructorStandings(activeNextTeams),
      championshipHistory: [historyEntry, ...(state.championshipHistory || [])],
      selectedCircuitId: firstCircuit?.id || 'monza',
      raceSetup: {
        ...state.raceSetup,
        circuitId: firstCircuit?.id || 'monza',
        layoutName: firstLayoutName,
        totalLaps: getRealisticLapCount(firstCircuit, firstLayoutName, {
          sessionMode: state.raceSetup?.sessionMode || 'season',
          raceDistancePct,
        }),
      },
      liveRace: {
        ...INITIAL_LIVE_RACE,
        seasonNumber: nextSeason,
        roundNumber: 1,
      },
      weekendState: {
        ...INITIAL_WEEKEND_STATE,
        sprintWeekend: Boolean(state.raceSetup?.sprintRace),
        sessions: state.raceSetup?.sprintRace
          ? ['sprint_qualifying', 'sprint_race', 'qualifying', 'race']
          : ['qualifying', 'race'],
      },
      newsFeed: [
        {
          id: 'news_season_' + Date.now(),
          week: state.racesCompleted + 1,
          headline: `MUSIM ${nextSeason} RESMI DIBUKA: ${nextCalendar.length} SERI KALENDER DUNIA DILUNCURKAN!`,
          category: 'Official',
          content: `Setelah penobatan ${topDriver?.name || 'Juara Dunia'} & ${topConstructor?.teamName || 'Juara Konstruktor'} di Musim ${state.season}, kalender Musim ${nextSeason} akan dibuka di ${firstCircuit?.name || 'sirkuit pembuka'}.`,
        },
        ...fiaRegNews,
        ...contractNews,
        ...academyResult.newsItems,
        ...marketResult.newsItems,
        ...state.newsFeed,
      ],
    });

    return true;
  },

  markCareerStarted: () => set({ hasStartedCareer: true }),

  startNewGame: ({ role = 'race_control', teamId = null, customTeam = null } = {}) => {
    useRaceTimerStore.getState().resetLapElapsed();

    const baseTeams = structuredClone(INITIAL_TEAMS);
    let freshFreeAgents = structuredClone(INITIAL_FREE_AGENTS);
    let freshNewsFeed = structuredClone(INITIAL_NEWS_FEED);
    let nextTeamPrincipalState = structuredClone(INITIAL_TEAM_PRINCIPAL_STATE);
    const activeCandidates = baseTeams.filter((t) => t.licenseActive);
    let nextManagedTeamId = null;
    let freshTeams = baseTeams;

    if (role === 'team_principal' && customTeam) {
      const entry = createNewGameCustomTeamEntry({
        baseTeams,
        baseFreeAgents: freshFreeAgents,
        customTeam,
        ownerName: 'Commissioner Alif',
        maxActiveGridTeams: MAX_ACTIVE_GRID_TEAMS,
      });
      if (!entry.ok) {
        return { ok: false, reason: entry.reason };
      }

      nextManagedTeamId = entry.team.id;
      freshTeams = [...baseTeams.map((t) => ({ ...t, isOwnedByPlayer: false })), entry.team];
      freshFreeAgents = entry.remainingFreeAgents;

      const teamCapitalTx = {
        id: `tx_tp_capital_${Date.now()}`,
        label: `Modal Awal Pendirian Tim (${entry.team.name})`,
        amount: entry.initialBudget,
        type: 'income',
        week: 1,
      };
      nextTeamPrincipalState = appendTeamTransaction(
        patchTeamPrincipalTeamState(nextTeamPrincipalState, entry.team.id, {
          ...INITIAL_TEAM_SCOPE_STATE,
        }),
        entry.team.id,
        teamCapitalTx
      );

      const driverSummary =
        entry.activatedOnGrid && (entry.team.drivers || []).length > 0
          ? ` Lineup perdana: ${entry.team.drivers.map((d) => d.name).join(' & ')}.`
          : ' Tim masuk daftar cadangan karena grid penuh.';

      freshNewsFeed = [
        {
          id: `news_found_team_${Date.now()}`,
          week: 1,
          headline: `TIM BARU RESMI BERDIRI: ${entry.team.name.toUpperCase()} MASUK PADDOCK (PRIVATEER)!`,
          category: 'Teams',
          content: `Commissioner Alif mendirikan tim baru ${entry.team.name} (${entry.team.country}) berstatus Privateer dengan modal operasional $${(
            entry.initialBudget / 1_000_000
          ).toFixed(0)}M.${driverSummary}`,
        },
        ...freshNewsFeed,
      ];
    } else if (role === 'team_principal') {
      const selectedTeam =
        activeCandidates.find((t) => t.id === teamId) ||
        baseTeams.find((t) => t.id === teamId) ||
        activeCandidates[0] ||
        baseTeams[0] ||
        null;

      if (selectedTeam) {
        nextManagedTeamId = selectedTeam.id;
        freshTeams = baseTeams.map((t) => ({
          ...t,
          isOwnedByPlayer: t.id === selectedTeam.id,
          licenseActive: t.id === selectedTeam.id ? true : t.licenseActive,
        }));
      }
    } else {
      freshTeams = baseTeams.map((t) => ({
        ...t,
        isOwnedByPlayer: false,
      }));
    }

    const activeTeams = freshTeams.filter((t) => t.licenseActive);
    const freshCalendar = buildSeasonCalendar(worldCircuitsData, 1, DEFAULT_SEASON_ROUNDS);
    const firstCircuitId =
      freshCalendar[0]?.circuitId || INITIAL_RACE_SETUP.circuitId || 'monza';
    const freshRaceSetup = structuredClone(INITIAL_RACE_SETUP);
    freshRaceSetup.circuitId = firstCircuitId;
    const freshCharacteristics = structuredClone(INITIAL_CHARACTERISTICS);
    if (role === 'team_principal') {
      freshCharacteristics.carDisparity = 'Medium';
      freshCharacteristics.driverAggressionPenalty = 'Lenient (Hard Racing)';
    }

    set({
      hasStartedCareer: true,
      leagueName: 'Apex World Championship',
      commissionerName: 'Commissioner Alif',
      funds: 125_000_000,
      reputation: 82,
      fans: 2_450_000,
      season: 1,
      racesCompleted: 0,
      lastTribunalResults: [],
      calendar: freshCalendar,
      currentRoundIndex: 0,
      seasonFinished: false,
      driverStandings: createInitialDriverStandings(activeTeams),
      constructorStandings: createInitialConstructorStandings(activeTeams),
      championshipHistory: [],
      finances: structuredClone(INITIAL_FINANCES),
      regulations: structuredClone(INITIAL_REGULATIONS),
      customRegulationPresets: [],
      unlockedCircuits: [],
      circuits: worldCircuitsData,
      characteristics: freshCharacteristics,
      teams: freshTeams,
      freeAgents: freshFreeAgents,
      transferHistory: [],
      seasonCivilWars: {},
      issues: structuredClone(INITIAL_ISSUES),
      newsFeed: freshNewsFeed,
      selectedCircuitId: firstCircuitId,
      raceSetup: freshRaceSetup,
      liveRace: structuredClone(INITIAL_LIVE_RACE),
      weekendState: structuredClone(INITIAL_WEEKEND_STATE),
      managedTeamId: nextManagedTeamId,
      teamPrincipalState: nextTeamPrincipalState,
    });

    return { ok: true, role, managedTeamId: nextManagedTeamId };
  },

  resetGame: () => {
    useRaceTimerStore.getState().resetLapElapsed();
    localStorage.removeItem('race_manager_save');
    window.location.assign('/');
  },
});
