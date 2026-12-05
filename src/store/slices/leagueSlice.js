import worldCircuitsData from '../../data/worldCircuits.json';
import {
  INITIAL_TEAMS,
  INITIAL_ISSUES,
  INITIAL_FINANCES,
  INITIAL_REGULATIONS,
  INITIAL_CHARACTERISTICS,
  INITIAL_LIVE_RACE,
  INITIAL_NEWS_FEED,
} from '../initialState.js';
import {
  DEFAULT_SEASON_ROUNDS,
  buildSeasonCalendar,
  createInitialDriverStandings,
  createInitialConstructorStandings,
  sortConstructorStandings,
} from '../../engine/championshipEngine.js';
import { getTeamResaleInfo } from '../../engine/raceSimulationEngine.js';
import { useRaceTimerStore } from '../useRaceTimerStore.js';

export const createLeagueSlice = (set, get) => ({
  // ── League & Commissioner Overview ──
  leagueName: 'Apex World Championship',
  commissionerName: 'Commissioner Alif',
  funds: 125_000_000,
  reputation: 82,
  fans: 2_450_000,
  season: 1,
  racesCompleted: 0,
  calendar: buildSeasonCalendar(worldCircuitsData, 1, DEFAULT_SEASON_ROUNDS),
  currentRoundIndex: 0,
  seasonFinished: false,
  driverStandings: createInitialDriverStandings(INITIAL_TEAMS),
  constructorStandings: createInitialConstructorStandings(INITIAL_TEAMS),
  championshipHistory: [],

  // ── League Financials, Regulations, Teams & Issues ──
  finances: INITIAL_FINANCES,
  regulations: INITIAL_REGULATIONS,
  characteristics: INITIAL_CHARACTERISTICS,
  teams: INITIAL_TEAMS,
  issues: INITIAL_ISSUES,
  newsFeed: INITIAL_NEWS_FEED,

  // ── League Actions ──
  updateRegulation: (key, value) => {
    set((state) => ({ regulations: { ...state.regulations, [key]: value } }));
  },

  updateRegulations: (patch) => {
    set((state) => ({ regulations: { ...state.regulations, ...patch } }));
  },

  updateProfile: ({ leagueName, commissionerName }) => {
    set((state) => ({
      leagueName: leagueName ?? state.leagueName,
      commissionerName: commissionerName ?? state.commissionerName,
    }));
  },

  updateCharacteristic: (key, value) => {
    set((state) => ({ characteristics: { ...state.characteristics, [key]: value } }));
  },

  resolveIssue: (issueId, decisionType) => {
    const state = get();
    const issue = state.issues.find((i) => i.id === issueId);
    if (!issue) return;

    let note = '';
    let fineRevenue = 0;
    let repChange = 0;
    let newsHeadline = '';

    if (decisionType === 'close_loophole') {
      note = 'Penyelenggara menerbitkan Technical Directive darurat: Celah ditutup tanpa denda.';
      repChange = +4;
      newsHeadline = `REGULASI DIKLARIFIKASI: Celah Teknis ${issue.teamName} Ditutup!`;
    } else if (decisionType === 'fine_and_penalty') {
      note = `Sanksi denda $${(issue.fineAmount / 1_000_000).toFixed(1)}M serta pengurangan 10 poin konstruktor.`;
      fineRevenue = issue.fineAmount;
      repChange = +7;
      newsHeadline = `SANKSI KERAS: ${issue.teamName} Didenda $${(issue.fineAmount / 1_000_000).toFixed(1)}M & -10 Poin!`;
    } else {
      note = 'Penyelenggara membiarkan isu bergulir demi sensasi media.';
      repChange = -5;
      newsHeadline = `KONTROVERSI: Penyelenggara Tolak Menghukum ${issue.teamName}!`;
    }

    const updatedConstructorStandings =
      decisionType === 'fine_and_penalty'
        ? sortConstructorStandings(
            state.constructorStandings.map((c) =>
              c.teamId === issue.teamId ? { ...c, points: Math.max(0, c.points - 10) } : c
            )
          )
        : state.constructorStandings;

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

  buyTeam: (teamId) => {
    const state = get();
    const team = state.teams.find((t) => t.id === teamId);
    if (!team || team.isOwnedByPlayer || state.funds < team.askingPrice) return false;

    const buyTx = {
      id: 'tx_buy_' + Date.now(),
      label: `Akuisisi Franchise Tim: ${team.name}`,
      amount: team.askingPrice,
      type: 'expense',
      week: state.racesCompleted + 1,
    };

    set({
      funds: state.funds - team.askingPrice,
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
    });
    return true;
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

    set({
      funds: state.funds + val,
      finances: {
        ...state.finances,
        recentTransactions: [sellTx, ...state.finances.recentTransactions],
      },
      teams: state.teams.map((t) =>
        t.id === teamId
          ? {
              ...t,
              isOwnedByPlayer: false,
              owner: 'Konsorsium Swasta',
              forSale: true,
              purchasedAtRace: null,
            }
          : t
      ),
    });
    return true;
  },

  toggleTeamLicense: (teamId) => {
    set((state) => ({
      teams: state.teams.map((t) =>
        t.id === teamId ? { ...t, licenseActive: !t.licenseActive } : t
      ),
    }));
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
    };

    const nextSeason = state.season + 1;
    const circuits = state.circuits?.length ? state.circuits : worldCircuitsData;
    const nextCalendar = buildSeasonCalendar(circuits, nextSeason, DEFAULT_SEASON_ROUNDS);
    const firstRound = nextCalendar[0];
    const firstCircuit = circuits.find((c) => c.id === firstRound?.circuitId) || circuits[0];

    useRaceTimerStore.getState().resetLapElapsed();

    set({
      season: nextSeason,
      calendar: nextCalendar,
      currentRoundIndex: 0,
      seasonFinished: false,
      driverStandings: createInitialDriverStandings(state.teams),
      constructorStandings: createInitialConstructorStandings(state.teams),
      championshipHistory: [historyEntry, ...(state.championshipHistory || [])],
      selectedCircuitId: firstCircuit?.id || 'monza',
      raceSetup: {
        ...state.raceSetup,
        circuitId: firstCircuit?.id || 'monza',
        layoutName: firstCircuit?.layouts?.[0]?.name || 'Grand Prix Circuit',
        totalLaps: Math.min(
          25,
          firstCircuit?.layouts?.[0]?.laps ? Math.round(firstCircuit.layouts[0].laps * 0.4) : 15
        ),
      },
      liveRace: {
        ...INITIAL_LIVE_RACE,
        seasonNumber: nextSeason,
        roundNumber: 1,
      },
      newsFeed: [
        {
          id: 'news_season_' + Date.now(),
          week: state.racesCompleted + 1,
          headline: `MUSIM ${nextSeason} RESMI DIBUKA: ${nextCalendar.length} SERI KALENDER DUNIA DILUNCURKAN!`,
          category: 'Official',
          content: `Setelah penobatan ${topDriver?.name || 'Juara Dunia'} & ${topConstructor?.teamName || 'Juara Konstruktor'} di Musim ${state.season}, kalender Musim ${nextSeason} akan dibuka di ${firstCircuit?.name || 'sirkuit pembuka'}.`,
        },
        ...state.newsFeed,
      ],
    });

    return true;
  },

  resetGame: () => {
    useRaceTimerStore.getState().resetLapElapsed();
    localStorage.removeItem('race_manager_save');
    window.location.reload();
  },
});
