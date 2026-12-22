import { getSimulationModifiers } from '../src/engine/regulationModifiers.js';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PERFORMANCE_STAT,
  CRASH_DAMAGE_COSTS,
  getMaxConcurrentRdSlots,
  getTeamRdAllocationStatus,
  UPGRADE_TOKENS_PER_SEASON,
  applyPendingNextSeasonDesigns,
  getRdProjectQuote,
  createRdProject,
  advanceTeamRdProjects,
  calculateTeamCrashBill,
  calculateTeamRacePrize,
  getSuspicionTier,
  evaluateSuspicionDecay,
  getRegulationPitWallCapabilities,
  evaluateTeamOrderCompliance,
  MAX_ACTIVE_TEAM_SPONSORS,
  TEAM_SPONSOR_CATALOG,
  isSponsorEligibleForTeam,
  evaluateSponsorRacePayouts,
  getDriverSeveranceCost,
  getDriverBuyoutCost,
  evaluateContractOffer,
  updateManagedDriversMorale,
  GREY_AREA_CATALOG,
  evaluateGreyAreaDetection,
  evaluateRegulationLobby,
  getBoardConfidenceTier,
  evaluateBoardConfidenceDelta,
  evaluateRaceControlFlagProposal,
  isRegulationPackageSafe,
  generateSafeFiaSeasonUpdate,
  getSisterTeamRdSynergy,
  getManufacturerSubsystemOffer,
  createDesignRdProject,
  CUSTOM_TEAM_FOUNDING_FEE,
  CUSTOM_TEAM_BUDGET_TIERS,
  buildCustomTeam,
  createNewGameCustomTeamEntry,
  FACTORY_UPGRADE_COST,
  FACTORY_UPGRADE_VALUATION_BONUS,
  evaluateFactoryUpgradeEligibility,
  maybeGenerateMidSeasonFiaDirective,
  hasPlayerWonConstructorChampionship,
  SAFE_FIA_SEASON_DIRECTIVES,
  isFactoryTeam,
  getManufacturerPartOffer,
  getCustomerPartsCatalog,
} from '../src/engine/teamPrincipalEngine.js';
import {
  CUSTOM_TEAM_NAME_POOL,
  pickRandomUnusedTeamName,
} from '../src/domain/customTeamPresets.js';
import {
  INITIAL_TEAMS,
  INITIAL_FREE_AGENTS,
  INITIAL_REGULATIONS,
  INITIAL_CHARACTERISTICS,
} from '../src/store/initialState.js';

const mockTeam = {
  id: 'team_test',
  name: 'Test GP',
  tier: 'Factory',
  budget: 120_000_000,
  performance: { engine: 80, aero: 86, reliability: 93, chassis: 99 },
};

describe('teamPrincipalEngine', () => {
  it('computes dynamic R&D quotes and blocks stats at MAX_PERFORMANCE_STAT', () => {
    const baseQuote = getRdProjectQuote(mockTeam, 'engine', 'minor');
    assert.equal(baseQuote.ok, true);
    assert.equal(baseQuote.cost, 4_500_000);

    const midQuote = getRdProjectQuote(mockTeam, 'aero', 'major');
    assert.equal(midQuote.ok, true);
    assert.equal(midQuote.cost, 12_100_000); // 11M * 1.1

    const highQuote = getRdProjectQuote(mockTeam, 'reliability', 'radical');
    assert.equal(highQuote.ok, true);
    assert.equal(highQuote.cost, 23_800_000); // 19M * 1.25 rounded to 100k = 23.75M -> 23.8M

    const cappedQuote = getRdProjectQuote(mockTeam, 'chassis', 'minor');
    assert.equal(cappedQuote.ok, false);
    assert.ok(cappedQuote.reason.includes('99'));
  });

  it('creates valid R&D project descriptors', () => {
    const res = createRdProject(mockTeam, 'engine', 'major', 4);
    assert.equal(res.ok, true);
    assert.equal(res.project.teamId, 'team_test');
    assert.equal(res.project.department, 'engine');
    assert.equal(res.project.totalRaces, 2);
    assert.equal(res.project.racesRemaining, 2);
    assert.equal(res.project.startedAtRace, 4);
  });

  it('advances R&D queue, applies capped stat gain on success, handles correlation failure, and preserves other teams', () => {
    const queue = [
      {
        id: 'p_wait',
        teamId: 'team_test',
        department: 'engine',
        packageId: 'major',
        label: 'Paket Major',
        cost: 11_000_000,
        totalRaces: 2,
        racesRemaining: 2,
        gainMin: 2,
        gainMax: 4,
        correlationSuccessRate: 0.8,
      },
      {
        id: 'p_finish_ok',
        teamId: 'team_test',
        department: 'reliability',
        packageId: 'radical',
        label: 'Konsep Radikal',
        cost: 23_800_000,
        totalRaces: 3,
        racesRemaining: 1,
        gainMin: 5,
        gainMax: 7,
        correlationSuccessRate: 0.9,
      },
      {
        id: 'p_other',
        teamId: 'team_rival',
        department: 'aero',
        packageId: 'minor',
        label: 'Paket Minor',
        cost: 4_500_000,
        totalRaces: 1,
        racesRemaining: 1,
        gainMin: 1,
        gainMax: 2,
        correlationSuccessRate: 0.9,
      },
    ];

    // rng returns 0.1 -> correlation succeeds (0.1 <= 0.9) and picks min gain (5), capped at 99 (93 + 5 = 98; if 93 + 7 would be 99)
    const outcomeOk = advanceTeamRdProjects(mockTeam, queue, () => 0.1);
    assert.equal(outcomeOk.updatedTeam.performance.reliability, 98);
    assert.equal(outcomeOk.remainingQueue.length, 2);
    assert.equal(outcomeOk.remainingQueue.find((p) => p.id === 'p_wait').racesRemaining, 1);
    assert.equal(outcomeOk.remainingQueue.find((p) => p.id === 'p_other').racesRemaining, 1);
    assert.equal(outcomeOk.completedReports.length, 1);
    assert.equal(outcomeOk.completedReports[0].failedCorrelation, false);
    assert.equal(outcomeOk.completedReports[0].actualGain, 5);

    // Test cap at MAX_PERFORMANCE_STAT (99) and failed correlation
    const nearCapTeam = { ...mockTeam, performance: { ...mockTeam.performance, reliability: 97 } };
    const outcomeCap = advanceTeamRdProjects(nearCapTeam, [queue[1]], () => 0.5);
    assert.equal(outcomeCap.updatedTeam.performance.reliability, MAX_PERFORMANCE_STAT);
    assert.equal(outcomeCap.completedReports[0].actualGain, 2);

    const outcomeFail = advanceTeamRdProjects(mockTeam, [queue[1]], () => 0.99);
    assert.equal(outcomeFail.updatedTeam.performance.reliability, 93);
    assert.equal(outcomeFail.completedReports[0].failedCorrelation, true);
    assert.equal(outcomeFail.completedReports[0].actualGain, 0);
  });

  it('calculates post-race crash damage bills accurately for team DNFs only', () => {
    const drivers = [
      { id: 'd1', name: 'Driver A', teamId: 'team_test', dnf: true, dnfReason: 'Heavy Crash di T3' },
      { id: 'd2', name: 'Driver B', teamId: 'team_test', dnf: true, dnfReason: 'Kerusakan Mesin' },
      { id: 'd3', name: 'Driver C', teamId: 'team_test', dnf: false, dnfReason: '' },
      { id: 'd4', name: 'Driver D', teamId: 'team_rival', dnf: true, dnfReason: 'Crash' },
    ];

    const bill = calculateTeamCrashBill('team_test', drivers);
    assert.equal(bill.incidents.length, 2);
    assert.equal(bill.totalCost, CRASH_DAMAGE_COSTS.crash + CRASH_DAMAGE_COSTS.mechanical);

    const minorBill = calculateTeamCrashBill('team_test', [
      { id: 'd5', name: 'Driver E', teamId: 'team_test', dnf: true, dnfReason: 'Masalah ban bocor' },
    ]);
    assert.equal(minorBill.totalCost, CRASH_DAMAGE_COSTS.minor);
  });

  it('calculates GP prize income from tier stipend and classification points', () => {
    const classification = [
      { driverId: 'd1', teamId: 'team_test', points: 25 },
      { driverId: 'd2', teamId: 'team_test', points: 15 },
      { driverId: 'd3', teamId: 'team_rival', points: 18 },
    ];
    const prize = calculateTeamRacePrize('team_test', classification, 'Factory');
    assert.equal(prize.baseStipend, 3_500_000);
    assert.equal(prize.totalPoints, 40);
    assert.equal(prize.pointsBonus, 14_000_000);
    assert.equal(prize.totalPrize, 17_500_000);
  });

  it('maps integrity suspicion tiers and evaluates clean-race decay', () => {
    assert.equal(getSuspicionTier(0).level, 'clean');
    assert.equal(getSuspicionTier(29).level, 'clean');
    assert.equal(getSuspicionTier(30).level, 'rumor');
    assert.equal(getSuspicionTier(60).level, 'ethics_probe');
    assert.equal(getSuspicionTier(85).level, 'scandal');

    assert.equal(evaluateSuspicionDecay(20, false), 15);
    assert.equal(evaluateSuspicionDecay(3, false), 0);
    assert.equal(evaluateSuspicionDecay(20, true), 20);
  });

  it('derives Pit Wall capabilities dynamically from FIA regulations', () => {
    const pureIce = getRegulationPitWallCapabilities({
      engineLayout: 'V10',
      ersHybridSystem: 'Dilarang (Pure ICE Murni)',
      overtakeSystem: 'Pure Racing (Tanpa Bantuan)',
      radioCoachingBan: false,
    });
    assert.equal(pureIce.ersEnabled, false);
    assert.equal(pureIce.ersDeployBonusSec, 0);
    assert.equal(pureIce.pushToPassEnabled, false);
    assert.equal(pureIce.radioCoachingRestricted, false);

    const stdErs = getRegulationPitWallCapabilities({
      engineLayout: 'V6',
      ersHybridSystem: 'Standar 160 kW MGU-K',
      overtakeSystem: 'Push-to-Pass (Kuota Boost)',
      radioCoachingBan: true,
    });
    assert.equal(stdErs.ersEnabled, true);
    assert.equal(stdErs.ersDeployBonusSec, -0.35);
    assert.equal(stdErs.pushToPassEnabled, true);
    assert.equal(stdErs.radioCoachingRestricted, true);

    const unlimitedKers = getRegulationPitWallCapabilities({
      engineLayout: 'Open',
      ersHybridSystem: 'Bebas KERS Unlimited (>350 kW)',
    });
    assert.equal(unlimitedKers.ersEnabled, true);
    assert.equal(unlimitedKers.ersDeployBonusSec, -0.55);

    const fullEv = getRegulationPitWallCapabilities({
      engineLayout: 'Electric',
      engineFormula: 'Full Electric E-Drive',
      ersHybridSystem: 'Dilarang (Pure ICE Murni)',
    });
    assert.equal(fullEv.ersEnabled, true);
    assert.equal(fullEv.isElectric, true);
  });

  it('evaluates Team Order compliance and Hothead/Rival rebellion probability', () => {
    const calmFront = { id: 'd1', name: 'Calm Driver', trait: 'Calm', rivalId: 'd9' };
    const hotheadRival = { id: 'd1', name: 'Hothead Rival', trait: 'Hothead', rivalId: 'd2' };
    const backDriver = { id: 'd2', name: 'Back Driver', trait: 'Calm', rivalId: 'd1' };

    const calmRes = evaluateTeamOrderCompliance(calmFront, backDriver, () => 0.5);
    assert.equal(calmRes.complied, true);
    assert.ok(calmRes.obedienceProb > 0.9);

    const rebelRes = evaluateTeamOrderCompliance(hotheadRival, backDriver, () => 0.5);
    assert.equal(rebelRes.complied, false);
    assert.ok(rebelRes.obedienceProb <= 0.25);
    assert.ok(rebelRes.radioMessage.includes('No!'));

    const angryMorale = evaluateTeamOrderCompliance(
      { id: 'd1', name: 'Angry', trait: 'Calm', morale: 25 },
      backDriver,
      () => 0.72
    );
    const happyMorale = evaluateTeamOrderCompliance(
      { id: 'd1', name: 'Happy', trait: 'Calm', morale: 90 },
      backDriver,
      () => 0.72
    );
    assert.equal(angryMorale.obedienceProb < happyMorale.obedienceProb, true);
  });

  it('provides 18 unique real-world parody sponsors across 4 tiers and validates eligibility', () => {
    assert.equal(MAX_ACTIVE_TEAM_SPONSORS > 2, true);
    assert.equal(TEAM_SPONSOR_CATALOG.length, 18);
    const ids = new Set(TEAM_SPONSOR_CATALOG.map((s) => s.id));
    assert.equal(ids.size, 18);
    const tiers = new Set(TEAM_SPONSOR_CATALOG.map((s) => s.tier));
    assert.deepEqual([...tiers].sort(), [1, 2, 3, 4]);

    const midfieldTeam = {
      id: 'team_mid',
      performance: { engine: 80, aero: 80, reliability: 80, chassis: 80 },
    };
    const tier4Sponsor = TEAM_SPONSOR_CATALOG.find((s) => s.tier === 4);
    assert.equal(isSponsorEligibleForTeam(tier4Sponsor, midfieldTeam, []), false);
    assert.equal(
      isSponsorEligibleForTeam(tier4Sponsor, midfieldTeam, [
        { teamId: 'team_other', points: 50 },
        { teamId: 'team_mid', points: 42 },
      ]),
      true
    );
  });

  it('evaluates sponsor race payouts, target bonuses, 3-miss termination, and expiration', () => {
    const active = [
      {
        id: 'sp_a',
        teamId: 'team_test',
        name: 'Richie Energy',
        basePerRace: 1_200_000,
        targetBonus: 700_000,
        targetType: 'podium_finish',
        targetLabel: 'Podium',
        racesRemaining: 4,
        missedStreak: 2,
        totalEarned: 2_400_000,
      },
      {
        id: 'sp_b',
        teamId: 'team_test',
        name: 'Oracel Cloud DB',
        basePerRace: 3_400_000,
        targetBonus: 2_200_000,
        targetType: 'podium_finish',
        targetLabel: 'Podium',
        racesRemaining: 1,
        missedStreak: 0,
        totalEarned: 0,
      },
    ];

    // Missed podium -> sp_a reaches missedStreak 3 (terminated), sp_b hits racesRemaining 0 (expired)
    const missOutcome = evaluateSponsorRacePayouts(
      'team_test',
      active,
      [{ teamId: 'team_test', points: 4 }],
      [
        { id: 'd1', teamId: 'team_test', position: 8, dnf: false },
        { id: 'd2', teamId: 'team_test', position: 12, dnf: false },
      ]
    );
    assert.equal(missOutcome.totalPayout, 4_600_000);
    assert.equal(missOutcome.terminatedSponsors.length, 1);
    assert.equal(missOutcome.terminatedSponsors[0].id, 'sp_a');
    assert.equal(missOutcome.expiredSponsors.length, 1);
    assert.equal(missOutcome.expiredSponsors[0].id, 'sp_b');
    assert.equal(missOutcome.updatedSponsors.length, 0);

    // Podium met -> pays base + bonus and resets missedStreak to 0
    const hitOutcome = evaluateSponsorRacePayouts(
      'team_test',
      [active[0]],
      [{ teamId: 'team_test', points: 18 }],
      [
        { id: 'd1', teamId: 'team_test', position: 2, dnf: false },
        { id: 'd2', teamId: 'team_test', position: 9, dnf: false },
      ]
    );
    assert.equal(hitOutcome.totalPayout, 1_900_000);
    assert.equal(hitOutcome.updatedSponsors[0].missedStreak, 0);
    assert.equal(hitOutcome.updatedSponsors[0].racesRemaining, 3);
  });

  it('computes buyout, severance, contract offers, and post-race driver morale updates', () => {
    const star = { id: 'd1', name: 'Star', skill: 93, salary: 20_000_000, contractSeasonsLeft: 2, morale: 75, roleStatus: 'support' };
    const junior = { id: 'd2', name: 'Junior', skill: 78, salary: 4_000_000, contractSeasonsLeft: 1, morale: 70, roleStatus: 'number1' };

    assert.equal(getDriverSeveranceCost(star), 20_000_000);
    assert.equal(getDriverBuyoutCost(star), 54_000_000);

    const lowOffer = evaluateContractOffer(star, { offeredSalary: 10_000_000, seasons: 2, roleStatus: 'equal', teamAvgPerf: 88 });
    assert.equal(lowOffer.accepted, false);

    const goodOffer = evaluateContractOffer(star, { offeredSalary: 23_000_000, seasons: 2, roleStatus: 'equal', teamAvgPerf: 88 });
    assert.equal(goodOffer.accepted, true);

    const updated = updateManagedDriversMorale(
      { id: 'team_test', drivers: [star, junior] },
      [],
      [
        { id: 'd1', position: 15, dnf: true },
        { id: 'd2', position: 2, dnf: false },
      ]
    );
    assert.equal(updated[0].morale, 64); // 75 - 7 (DNF) - 4 (higher skill forced to support)
    assert.equal(updated[1].morale, 78); // 70 + 8 (podium)
  });

  it('evaluates Grey Area detection risk, Regulation Lobbying, Board Confidence, and Flag Proposals', () => {
    assert.equal(GREY_AREA_CATALOG.length, 4);

    const cleanTeam = { id: 't1', activeGreyAreas: [], complianceRating: 90 };
    assert.equal(evaluateGreyAreaDetection(cleanTeam).caught, false);

    const riskyTeam = { id: 't1', activeGreyAreas: ['ga_flexi_wings'], complianceRating: 70 };
    const caught = evaluateGreyAreaDetection(riskyTeam, {}, () => 0.01);
    assert.equal(caught.caught, true);
    assert.equal(caught.item.id, 'ga_flexi_wings');

    const lobbyOk = evaluateRegulationLobby('lobby_cost_cap', { budgetCapMillions: 135 }, () => 0.1);
    assert.equal(lobbyOk.ok, true);
    assert.equal(lobbyOk.approved, true);
    assert.equal(lobbyOk.patch.budgetCapMillions, 145);

    const lobbyBlocked = evaluateRegulationLobby('lobby_radio_ban', { radioCoachingBan: false }, () => 0.1);
    assert.equal(lobbyBlocked.ok, false);

    assert.equal(getBoardConfidenceTier(75).level, 'full_backing');
    assert.equal(getBoardConfidenceTier(50).level, 'monitored');
    assert.equal(getBoardConfidenceTier(25).level, 'hot_seat');
    assert.equal(getBoardConfidenceTier(10).level, 'crisis');

    const boardDrop = evaluateBoardConfidenceDelta(
      { id: 't1', tier: 'Factory' },
      {
        currentConfidence: 75,
        raceDrivers: [
          { id: 'd1', teamId: 't1', position: 12, dnf: true },
          { id: 'd2', teamId: 't1', position: 15, dnf: true },
        ],
        teamBudget: 5_000_000,
        suspicion: 0,
      }
    );
    // Factory missed top 6 (-6), double DNF (-5), low budget (-4) = -15
    assert.equal(boardDrop.delta, -15);
    assert.equal(boardDrop.nextConfidence, 60);

    const rfDenied = evaluateRaceControlFlagProposal('Red Flag', { debrisPct: 0, trackWetnessPct: 0, trackHazardLevel: 0 });
    assert.equal(rfDenied.approved, false);

    const rfApproved = evaluateRaceControlFlagProposal('Red Flag', { debrisPct: 70, trackWetnessPct: 0, trackHazardLevel: 3 });
    assert.equal(rfApproved.approved, true);

    const gfApproved = evaluateRaceControlFlagProposal('Green Flag', { debrisPct: 0, trackHazardLevel: 0, safetyCar: 'Safety Car' });
    assert.equal(gfApproved.approved, true);
  });

  it('enforces safe non-controversial FIA regulations when FIA holds control', () => {
    assert.equal(isRegulationPackageSafe(INITIAL_REGULATIONS, INITIAL_CHARACTERISTICS), true);
    assert.equal(
      isRegulationPackageSafe(
        { ...INITIAL_REGULATIONS, aeroConcept: 'Fan Car (Suction Ground Effect)', exhaustRule: 'Open Exhaust (No Muffler)' },
        INITIAL_CHARACTERISTICS
      ),
      false
    );

    assert.equal(SAFE_FIA_SEASON_DIRECTIVES.length, 8);
    for (let i = 0; i < SAFE_FIA_SEASON_DIRECTIVES.length; i += 1) {
      const update = generateSafeFiaSeasonUpdate(
        INITIAL_REGULATIONS,
        INITIAL_CHARACTERISTICS,
        () => i / SAFE_FIA_SEASON_DIRECTIVES.length
      );
      assert.equal(update.changed, true);
      assert.equal(isRegulationPackageSafe(update.nextRegulations, INITIAL_CHARACTERISTICS), true);
    }

    const skippedMid = maybeGenerateMidSeasonFiaDirective(
      INITIAL_REGULATIONS,
      INITIAL_CHARACTERISTICS,
      { probability: 0.28, rng: () => 0.9 }
    );
    assert.equal(skippedMid.changed, false);

    const appliedMid = maybeGenerateMidSeasonFiaDirective(
      INITIAL_REGULATIONS,
      INITIAL_CHARACTERISTICS,
      { probability: 0.28, rng: () => 0.1 }
    );
    assert.equal(appliedMid.changed, true);
    assert.equal(isRegulationPackageSafe(appliedMid.nextRegulations, INITIAL_CHARACTERISTICS), true);
  });

  it('differentiates Factory vs Privateer R&D and builds sorted manufacturer Customer Parts catalog', () => {
    const privateer = {
      id: 'team_priv',
      name: 'Garuda Privateer',
      tier: 'Privateer',
      performance: { engine: 76, aero: 78, reliability: 80, chassis: 77 },
    };

    assert.equal(isFactoryTeam(mockTeam), true);
    assert.equal(isFactoryTeam(privateer), false);

    // Privateer now has unrestricted in-house R&D across all departments and package sizes
    assert.equal(getRdProjectQuote(privateer, 'engine', 'minor').ok, true);
    assert.equal(getRdProjectQuote(privateer, 'aero', 'major').ok, true);
    assert.equal(getRdProjectQuote(privateer, 'aero', 'radical').ok, true);
    assert.equal(getRdProjectQuote(privateer, 'aero', 'minor').ok, true);
    assert.equal(getRdProjectQuote(privateer, 'chassis', 'minor').ok, true);
    assert.equal(getRdProjectQuote(privateer, 'reliability', 'minor').ok, true);

    const catalog = getCustomerPartsCatalog(INITIAL_TEAMS, 'engine', privateer);
    assert.ok(catalog.length >= 10);
    assert.ok(catalog[0].customerSpecStat >= catalog[1].customerSpecStat);
    assert.equal(getManufacturerPartOffer(privateer, 'engine').ok, false);
  });

  it('applies sister-team Customer Parts discount and R&D data synergy for multi-team owners', () => {
    const ownedFactory = {
      ...mockTeam,
      id: 'owned_factory',
      name: 'Apex Works',
      tier: 'Factory',
      isOwnedByPlayer: true,
      licenseActive: true,
      performance: { engine: 90, aero: 88, reliability: 86, chassis: 87 },
    };
    const ownedPrivateer = {
      id: 'owned_priv',
      name: 'Apex Junior',
      tier: 'Privateer',
      isOwnedByPlayer: true,
      licenseActive: true,
      performance: { engine: 78, aero: 78, reliability: 80, chassis: 77 },
      partSuppliers: {},
    };
    const rivalPrivateer = {
      ...ownedPrivateer,
      id: 'rival_priv',
      isOwnedByPlayer: false,
    };

    const sisterOffer = getManufacturerSubsystemOffer(
      ownedFactory,
      'intakeSize',
      INITIAL_REGULATIONS,
      ownedPrivateer
    );
    const rivalOffer = getManufacturerSubsystemOffer(
      ownedFactory,
      'intakeSize',
      INITIAL_REGULATIONS,
      rivalPrivateer
    );

    assert.equal(sisterOffer.ok, true);
    assert.equal(sisterOffer.isSisterTeam, true);
    assert.equal(sisterOffer.discountPct, 30);
    assert.ok(sisterOffer.cost < rivalOffer.cost);
    assert.ok(sisterOffer.customerSpecLevel >= rivalOffer.customerSpecLevel);

    const baseSynergy = getSisterTeamRdSynergy(ownedFactory, [ownedFactory, ownedPrivateer]);
    assert.equal(baseSynergy.active, true);
    assert.equal(baseSynergy.sharedParts, false);
    assert.equal(baseSynergy.costDiscountPct, 0.1);
    assert.equal(baseSynergy.correlationBonus, 0.05);

    const linkedPrivateer = {
      ...ownedPrivateer,
      partSuppliers: {
        intakeSize: { supplierId: ownedFactory.id, contractSeason: 1 },
      },
    };
    const sharedSynergy = getSisterTeamRdSynergy(ownedFactory, [ownedFactory, linkedPrivateer]);
    assert.equal(sharedSynergy.sharedParts, true);
    assert.equal(sharedSynergy.costDiscountPct, 0.15);
    assert.equal(sharedSynergy.correlationBonus, 0.08);
    assert.equal(sharedSynergy.durationReduction, 1);

    const soloQuote = createDesignRdProject(
      ownedFactory,
      'aero',
      { frontWingAngle: 91 },
      INITIAL_REGULATIONS,
      1,
      [ownedFactory]
    );
    const synergyQuote = createDesignRdProject(
      ownedFactory,
      'aero',
      { frontWingAngle: 91 },
      INITIAL_REGULATIONS,
      1,
      [ownedFactory, linkedPrivateer]
    );
    assert.equal(soloQuote.ok, true);
    assert.equal(synergyQuote.ok, true);
    assert.ok(synergyQuote.project.cost < soloQuote.project.cost);
    assert.ok(
      synergyQuote.project.correlationSuccessRate >= soloQuote.project.correlationSuccessRate
    );
  });

  it('isolates per-team teamPrincipalState and supports sister-team driver academy loan & recall', async () => {
    const {
      createTeamPrincipalSlice,
      INITIAL_TEAM_PRINCIPAL_STATE,
      getTeamPrincipalTeamState,
      patchTeamPrincipalTeamState,
      appendTeamTransaction,
    } = await import('../src/store/slices/teamPrincipalSlice.js');

    let storeState = {
      managedTeamId: 'team_a',
      racesCompleted: 2,
      season: 1,
      newsFeed: [],
      transferHistory: [],
      teams: [
        {
          id: 'team_a',
          name: 'Team Alpha',
          isOwnedByPlayer: true,
          drivers: [
            { id: 'd_a1', name: 'Driver A1', teamId: 'team_a', skill: 90, age: 27, morale: 80 },
            { id: 'd_a2', name: 'Driver A2', teamId: 'team_a', skill: 78, age: 21, morale: 76 },
          ],
        },
        {
          id: 'team_b',
          name: 'Team Beta',
          isOwnedByPlayer: true,
          drivers: [
            { id: 'd_b1', name: 'Driver B1', teamId: 'team_b', skill: 82, age: 29, morale: 75 },
            { id: 'd_b2', name: 'Driver B2', teamId: 'team_b', skill: 76, age: 24, morale: 74 },
          ],
        },
      ],
      teamPrincipalState: { ...INITIAL_TEAM_PRINCIPAL_STATE },
    };

    const set = (partial) => {
      storeState = { ...storeState, ...(typeof partial === 'function' ? partial(storeState) : partial) };
    };
    const get = () => storeState;
    const slice = createTeamPrincipalSlice(set, get);

    // Per-team state isolation
    let tp = patchTeamPrincipalTeamState(storeState.teamPrincipalState, 'team_a', {
      boardConfidence: 88,
      lastProtestRace: 2,
    });
    tp = appendTeamTransaction(tp, 'team_a', { id: 'tx1', label: 'Alpha Tx', amount: 1000, type: 'expense', week: 3 });
    tp = patchTeamPrincipalTeamState(tp, 'team_b', { boardConfidence: 62 });

    assert.equal(getTeamPrincipalTeamState(tp, 'team_a').boardConfidence, 88);
    assert.equal(getTeamPrincipalTeamState(tp, 'team_a').lastProtestRace, 2);
    assert.equal(getTeamPrincipalTeamState(tp, 'team_a').teamTransactions.length, 1);
    assert.equal(getTeamPrincipalTeamState(tp, 'team_b').boardConfidence, 62);
    assert.equal(getTeamPrincipalTeamState(tp, 'team_b').lastProtestRace, -10);
    assert.equal(getTeamPrincipalTeamState(tp, 'team_b').teamTransactions.length, 0);

    // Academy loan: loan d_b2 from team_b into team_a seat #1 (swapping with d_a2)
    const loanRes = slice.transferDriverBetweenOwnedTeams('team_b', 'd_b2', 1, { mode: 'loan' });
    assert.equal(loanRes.ok, true);
    assert.equal(loanRes.isLoan, true);
    assert.equal(storeState.teams[0].drivers.length, 2);
    assert.equal(storeState.teams[1].drivers.length, 2);
    assert.equal(storeState.teams[0].drivers[1].id, 'd_b2');
    assert.equal(storeState.teams[0].drivers[1].isAcademyLoan, true);
    assert.equal(storeState.teams[0].drivers[1].loanedFromTeamId, 'team_b');

    // Switch managedTeamId to team_b and recall d_b2 back to team_b
    storeState.managedTeamId = 'team_b';
    const recallRes = slice.transferDriverBetweenOwnedTeams('team_a', 'd_b2', 1, { mode: 'recall' });
    assert.equal(recallRes.ok, true);
    assert.equal(recallRes.isRecall, true);
    assert.equal(storeState.teams[1].drivers[1].id, 'd_b2');
    assert.equal(storeState.teams[1].drivers[1].isAcademyLoan, false);
    assert.equal(storeState.teams[1].drivers[1].loanedFromTeamId, null);
  });

  it('builds a custom Privateer team and assigns 2 drivers cleanly', async () => {
    const { ensureTeamHasTwoDrivers } = await import('../src/engine/driverMarketEngine.js');
    const { INITIAL_TEAM_PRINCIPAL_STATE, getTeamPrincipalTeamState, patchTeamPrincipalTeamState, appendTeamTransaction } =
      await import('../src/store/slices/teamPrincipalSlice.js');

    const invalid = buildCustomTeam({ name: 'A' });
    assert.equal(invalid.ok, false);

    const built = buildCustomTeam({
      id: 'team_custom_test',
      name: 'Nusantara GP',
      country: 'Indonesia',
      color: '#10b981',
      budgetTier: 'standard',
      licenseActive: true,
    });
    assert.equal(built.ok, true);
    assert.equal(built.team.tier, 'Privateer');
    assert.equal(built.team.isOwnedByPlayer, true);
    assert.equal(built.team.isCustomTeam, true);
    assert.equal(built.team.color, '#10B981');
    assert.equal(
      built.totalCost,
      CUSTOM_TEAM_FOUNDING_FEE + CUSTOM_TEAM_BUDGET_TIERS.standard.initialBudget
    );
    assert.ok(built.team.carDesign && built.team.carDesign.aero);

    const signed = ensureTeamHasTwoDrivers(built.team, [
      { id: 'fa_1', name: 'Free Agent 1', skill: 80, salary: 2_000_000 },
      { id: 'fa_2', name: 'Free Agent 2', skill: 78, salary: 1_800_000 },
    ]);
    assert.equal(signed.updatedTeam.drivers.length, 2);
    assert.equal(signed.remainingFreeAgents.length, 0);

    let tp = patchTeamPrincipalTeamState(
      { ...INITIAL_TEAM_PRINCIPAL_STATE },
      built.team.id,
      { boardConfidence: 75 }
    );
    tp = appendTeamTransaction(tp, built.team.id, {
      id: 'tx_cap',
      label: 'Modal Awal',
      amount: built.initialBudget,
      type: 'income',
      week: 1,
    });
    assert.equal(getTeamPrincipalTeamState(tp, built.team.id).teamTransactions.length, 1);
  });

  it('evaluates Privateer-to-Factory eligibility and executes upgradePrivateerToFactory cleanly', async () => {
    const {
      createTeamPrincipalSlice,
      INITIAL_TEAM_PRINCIPAL_STATE,
      getTeamPrincipalTeamState,
      patchTeamPrincipalTeamState,
    } = await import('../src/store/slices/teamPrincipalSlice.js');

    const newPriv = {
      id: 'priv_up_1',
      name: 'Garuda Works Candidate',
      tier: 'Privateer',
      isOwnedByPlayer: true,
      purchasedAtRace: 0,
      budget: 20_000_000,
      valuation: 110_000_000,
      performance: { engine: 72, aero: 73, reliability: 74, chassis: 72 },
    };

    const ineligibleEval = evaluateFactoryUpgradeEligibility(newPriv, {
      racesCompleted: 1,
      boardConfidence: 60,
    });
    assert.equal(ineligibleEval.eligible, false);
    assert.equal(ineligibleEval.checks.budget, false);
    assert.equal(ineligibleEval.checks.avgPerf, false);
    assert.equal(ineligibleEval.checks.boardConfidence, false);
    assert.equal(ineligibleEval.checks.racesActive, false);
    assert.equal(ineligibleEval.missingReasons.length, 4);

    const readyPriv = {
      ...newPriv,
      budget: 65_000_000,
      performance: { engine: 78, aero: 77, reliability: 76, chassis: 77 },
    };
    const readyEval = evaluateFactoryUpgradeEligibility(readyPriv, {
      racesCompleted: 3,
      boardConfidence: 70,
    });
    assert.equal(readyEval.eligible, true);
    assert.equal(readyEval.missingReasons.length, 0);

    const alreadyFactoryEval = evaluateFactoryUpgradeEligibility({
      ...readyPriv,
      tier: 'Factory',
    });
    assert.equal(alreadyFactoryEval.eligible, false);
    assert.equal(alreadyFactoryEval.isAlreadyFactory, true);

    let storeState = {
      managedTeamId: readyPriv.id,
      racesCompleted: 3,
      newsFeed: [],
      teams: [readyPriv],
      teamPrincipalState: patchTeamPrincipalTeamState(
        { ...INITIAL_TEAM_PRINCIPAL_STATE },
        readyPriv.id,
        { boardConfidence: 70 }
      ),
    };
    const set = (partial) => {
      storeState = { ...storeState, ...(typeof partial === 'function' ? partial(storeState) : partial) };
    };
    const get = () => storeState;
    const slice = createTeamPrincipalSlice(set, get);

    const upgradeRes = slice.upgradePrivateerToFactory();
    assert.equal(upgradeRes.ok, true);
    assert.equal(upgradeRes.cost, FACTORY_UPGRADE_COST);
    assert.equal(upgradeRes.valuation, 110_000_000 + FACTORY_UPGRADE_VALUATION_BONUS);
    assert.equal(upgradeRes.boardConfidence, 78);

    const upgradedTeam = storeState.teams[0];
    assert.equal(upgradedTeam.tier, 'Factory');
    assert.equal(upgradedTeam.budget, 65_000_000 - FACTORY_UPGRADE_COST);
    assert.equal(upgradedTeam.valuation, 110_000_000 + FACTORY_UPGRADE_VALUATION_BONUS);
    assert.equal(storeState.newsFeed.length, 1);

    const updatedScope = getTeamPrincipalTeamState(storeState.teamPrincipalState, readyPriv.id);
    assert.equal(updatedScope.boardConfidence, 78);
    assert.equal(updatedScope.teamTransactions.length, 1);

    // Second attempt must fail since team is now Factory
    const repeatRes = slice.upgradePrivateerToFactory();
    assert.equal(repeatRes.ok, false);
  });

  it('generates upgrade poster specs cleanly for dynamically created custom teams', async () => {
    const { buildUpgradePosterSpec } = await import('../src/utils/upgradePosterGenerator.js');

    const built = buildCustomTeam({
      name: 'Nusantara GP',
      country: 'Indonesia',
      color: '#10b981',
      budgetTier: 'standard',
    });
    assert.equal(built.ok, true);

    const spec = buildUpgradePosterSpec({
      team: built.team,
      report: {
        department: 'aero',
        label: 'Paket Aero Perdana',
        previousStat: 71,
        nextStat: 74,
        actualGain: 3,
        cost: 3_500_000,
        totalRaces: 2,
        completedAtRace: 3,
      },
      regulations: INITIAL_REGULATIONS,
      season: 1,
    });

    assert.equal(spec.teamName, 'Nusantara GP');
    assert.ok(spec.filename.includes('nusantara-gp'));
    assert.ok(spec.avgPerf > 0);
  });

  it('disburses and repays team bank loans using Race Manager association funds and enforces Cost Cap loan policy', async () => {
    const {
      createTeamPrincipalSlice,
      INITIAL_TEAM_PRINCIPAL_STATE,
      getTeamPrincipalTeamState,
      getTeamLoanRegulationRule,
      TEAM_LOAN_INTEREST_RATE,
    } = await import('../src/store/slices/teamPrincipalSlice.js');

    let storeState = {
      managedTeamId: 'team_loan_1',
      racesCompleted: 1,
      funds: 40_000_000,
      regulations: { teamLoanPolicy: 'Terbatas (Maks $25M • Dihitung Cost Cap)' },
      finances: { recentTransactions: [] },
      teams: [
        {
          id: 'team_loan_1',
          name: 'Nusantara GP',
          isOwnedByPlayer: true,
          budget: 5_000_000,
        },
      ],
      teamPrincipalState: { ...INITIAL_TEAM_PRINCIPAL_STATE },
    };

    const set = (partial) => {
      storeState = { ...storeState, ...(typeof partial === 'function' ? partial(storeState) : partial) };
    };
    const get = () => storeState;
    const slice = createTeamPrincipalSlice(set, get);

    // Reject when debt would exceed $25M Cost Cap loan limit
    const overCap = slice.takeTeamLoan(25_000_000);
    assert.equal(overCap.ok, false);

    // Reject when policy bans loans
    storeState.regulations = { teamLoanPolicy: 'Dilarang (Anti-Utang FIA)' };
    assert.equal(getTeamLoanRegulationRule(storeState.regulations).allowed, false);
    const bannedRes = slice.takeTeamLoan(10_000_000);
    assert.equal(bannedRes.ok, false);

    // Custom max loan cap (e.g. $40M) should allow larger loans up to the configured cap
    storeState.regulations = {
      teamLoanPolicy: 'Terbatas (Maks $25M • Dihitung Cost Cap)',
      teamLoanMaxDebtMillions: 40,
    };
    const customRule = getTeamLoanRegulationRule(storeState.regulations);
    assert.equal(customRule.maxDebt, 40_000_000);
    assert.equal(customRule.label, 'Maks Utang $40M • Dihitung Cost Cap');

    // Restore limited policy & disburse $10M loan
    storeState.regulations = { teamLoanPolicy: 'Terbatas (Maks $25M • Dihitung Cost Cap)' };
    const loanRes = slice.takeTeamLoan(10_000_000);
    assert.equal(loanRes.ok, true);
    assert.equal(loanRes.amount, 10_000_000);
    assert.equal(loanRes.totalRepayment, Math.round(10_000_000 * (1 + TEAM_LOAN_INTEREST_RATE)));
    assert.equal(storeState.funds, 30_000_000);
    assert.equal(storeState.teams[0].budget, 15_000_000);
    assert.equal(
      getTeamPrincipalTeamState(storeState.teamPrincipalState, 'team_loan_1').loanBalance,
      10_500_000
    );

    // Repay $5M partial
    const partialRepay = slice.repayTeamLoan(5_000_000);
    assert.equal(partialRepay.ok, true);
    assert.equal(partialRepay.paid, 5_000_000);
    assert.equal(partialRepay.remainingLoan, 5_500_000);
    assert.equal(storeState.funds, 35_000_000);
    assert.equal(storeState.teams[0].budget, 10_000_000);

    // Repay remaining in full
    const fullRepay = slice.repayTeamLoan(null);
    assert.equal(fullRepay.ok, true);
    assert.equal(fullRepay.paid, 5_500_000);
    assert.equal(fullRepay.remainingLoan, 0);
    assert.equal(storeState.funds, 40_500_000);
    assert.equal(storeState.teams[0].budget, 4_500_000);
  });

  it('allows unlimited non-engine R&D and 1/week engine only in Engine Equalization, while keeping Token and ADUO slot caps', () => {
    assert.equal(getMaxConcurrentRdSlots({ rdAllocationSystem: 'Engine Equalization' }, null, [], 'aero'), null);
    assert.equal(getMaxConcurrentRdSlots({ rdAllocationSystem: 'Engine Equalization' }, null, [], 'chassis'), null);
    assert.equal(getMaxConcurrentRdSlots({ rdAllocationSystem: 'Engine Equalization' }, null, [], 'engine'), 1);
    assert.equal(getMaxConcurrentRdSlots({ rdAllocationSystem: 'Upgrade Token' }, null, [], 'aero'), 2);

    const mockTeams = [
      { id: 't1', active: true, performance: { engine: 95, aero: 95, chassis: 95, reliability: 95 } },
      { id: 't2', active: true, performance: { engine: 90, aero: 90, chassis: 90, reliability: 90 } },
      { id: 't3', active: true, performance: { engine: 86, aero: 86, chassis: 86, reliability: 86 } },
      { id: 't4', active: true, performance: { engine: 78, aero: 78, chassis: 78, reliability: 78 } },
    ];

    const eqStatus = getTeamRdAllocationStatus(
      mockTeams[3],
      { rdAllocationSystem: 'Engine Equalization' },
      mockTeams,
      1,
      { lastEngineRdWeek: 2 },
      2
    );
    assert.equal(eqStatus.isEngineEqualizationMode, true);
    assert.equal(eqStatus.nonEngineUnlimited, true);
    assert.equal(eqStatus.maxConcurrentSlots, null);
    assert.equal(eqStatus.engineMaxSlotsPerWeek, 1);
    assert.equal(eqStatus.engineSlotsRemainingThisWeek, 0);

    const eqNextWeek = getTeamRdAllocationStatus(
      mockTeams[3],
      { rdAllocationSystem: 'Engine Equalization' },
      mockTeams,
      1,
      { lastEngineRdWeek: 2 },
      3
    );
    assert.equal(eqNextWeek.engineSlotsRemainingThisWeek, 1);

    const topAduo = getTeamRdAllocationStatus(mockTeams[1], { rdAllocationSystem: 'ADUO (Catch-Up)' }, mockTeams);
    assert.equal(topAduo.nonEngineUnlimited, false);
    assert.equal(topAduo.aduoBonusSlots, 0);
    assert.equal(topAduo.maxConcurrentSlots, 2);

    const catchupAduo = getTeamRdAllocationStatus(mockTeams[3], { rdAllocationSystem: 'ADUO (Catch-Up)' }, mockTeams);
    assert.equal(catchupAduo.nonEngineUnlimited, false);
    assert.equal(catchupAduo.aduoBonusSlots, 1);
    assert.equal(catchupAduo.maxConcurrentSlots, 3);

    const tokenFresh = getTeamRdAllocationStatus(
      mockTeams[0],
      { rdAllocationSystem: 'Upgrade Token' },
      mockTeams,
      2,
      { rdTokenSeason: 1, rdTokensUsed: 5 }
    );
    assert.equal(tokenFresh.isTokenMode, true);
    assert.equal(tokenFresh.tokensRemaining, UPGRADE_TOKENS_PER_SEASON);

    const tokenUsed = getTeamRdAllocationStatus(
      mockTeams[0],
      { rdAllocationSystem: 'Upgrade Token' },
      mockTeams,
      2,
      { rdTokenSeason: 2, rdTokensUsed: 3 }
    );
    assert.equal(tokenUsed.tokensRemaining, UPGRADE_TOKENS_PER_SEASON - 3);
    assert.equal(tokenUsed.dnfRiskIncreased, true);

    // Upgrade Token mode increases mechanical DNF probability
    const aduoMods = getSimulationModifiers({ rdAllocationSystem: 'ADUO (Catch-Up)' });
    const tokenMods = getSimulationModifiers({ rdAllocationSystem: 'Upgrade Token' });
    assert.ok(tokenMods.mechanicalDnfChance > aduoMods.mechanicalDnfChance);

    // ADUO (Catch-Up): Engine & Reliability R&D runs now but applies on next season rollover
    const aduoRegs = { rdAllocationSystem: 'ADUO (Catch-Up)' };
    const aduoTeam = {
      id: 't_aduo',
      name: 'ADUO Works',
      tier: 'Factory',
      budget: 50_000_000,
      performance: { engine: 80, aero: 80, chassis: 80, reliability: 80 },
    };
    const createdEngine = createDesignRdProject(
      aduoTeam,
      'engine',
      { intakeSize: 90, combustionChamber: 90, turboSize: 90, exhaustHeader: 90 },
      aduoRegs,
      1,
      [aduoTeam]
    );
    assert.equal(createdEngine.ok, true);
    assert.equal(createdEngine.project.forNextSeason, true);

    const instantProject = { ...createdEngine.project, racesRemaining: 1 };
    const outcome = advanceTeamRdProjects(aduoTeam, [instantProject], () => 0.1, aduoRegs);
    assert.equal(outcome.completedReports[0].forNextSeason, true);
    assert.equal(outcome.updatedTeam.performance.engine, 80);
    assert.ok(outcome.updatedTeam.pendingNextSeasonDesign?.engine);

    const rollover = applyPendingNextSeasonDesigns(outcome.updatedTeam, aduoRegs);
    assert.deepEqual(rollover.appliedDepartments, ['engine']);
    assert.ok(rollover.updatedTeam.performance.engine > 80);
    assert.equal(rollover.updatedTeam.pendingNextSeasonDesign, undefined);
  });

  it('unlocks automatic FIA regulation updates only after player wins 1 Constructors Championship', () => {
    const teams = [
      { id: 'team_player', isOwnedByPlayer: true },
      { id: 'team_rival', isOwnedByPlayer: false },
    ];

    assert.equal(
      hasPlayerWonConstructorChampionship({
        teams,
        managedTeamId: 'team_player',
        championshipHistory: [],
      }),
      false
    );

    assert.equal(
      hasPlayerWonConstructorChampionship({
        teams,
        managedTeamId: 'team_player',
        championshipHistory: [{ season: 1, constructorChampion: { teamId: 'team_rival' } }],
      }),
      false
    );

    assert.equal(
      hasPlayerWonConstructorChampionship({
        teams,
        managedTeamId: 'team_player',
        championshipHistory: [
          { season: 1, constructorChampion: { teamId: 'team_rival' } },
          { season: 2, constructorChampion: { teamId: 'team_player' } },
        ],
      }),
      true
    );
  });

  it('pickRandomUnusedTeamName avoids existing team names and current name', () => {
    const existingTeams = CUSTOM_TEAM_NAME_POOL.slice(0, CUSTOM_TEAM_NAME_POOL.length - 1).map(
      (name, idx) => ({ id: `t_${idx}`, name })
    );
    const remainingName = CUSTOM_TEAM_NAME_POOL[CUSTOM_TEAM_NAME_POOL.length - 1];
    assert.equal(pickRandomUnusedTeamName(existingTeams), remainingName);

    const fallback = pickRandomUnusedTeamName(existingTeams, remainingName);
    assert.ok(fallback.startsWith('Motorsport Entry '));
    assert.notEqual(fallback, remainingName);
  });

  it('createNewGameCustomTeamEntry validates duplicates and signs 2 free agents for a new active Privateer team', () => {
    const baseTeams = structuredClone(INITIAL_TEAMS);
    const baseFreeAgents = structuredClone(INITIAL_FREE_AGENTS);

    const dup = createNewGameCustomTeamEntry({
      baseTeams,
      baseFreeAgents,
      customTeam: { name: baseTeams[0].name.toLowerCase(), country: 'Indonesia' },
    });
    assert.equal(dup.ok, false);

    const res = createNewGameCustomTeamEntry({
      baseTeams,
      baseFreeAgents,
      customTeam: {
        name: 'Nusantara GP',
        country: 'Indonesia',
        color: '#10b981',
        budgetTier: 'ambitious',
      },
      ownerName: 'Commissioner Alif',
      maxActiveGridTeams: 12,
    });

    assert.equal(res.ok, true);
    assert.equal(res.activatedOnGrid, true);
    assert.equal(res.team.name, 'Nusantara GP');
    assert.equal(res.team.tier, 'Privateer');
    assert.equal(res.team.color, '#10B981');
    assert.equal(res.team.isOwnedByPlayer, true);
    assert.equal(res.team.isCustomTeam, true);
    assert.equal(res.team.licenseActive, true);
    assert.ok(res.team.carDesign && typeof res.team.carDesign === 'object');
    assert.equal(res.team.budget, CUSTOM_TEAM_BUDGET_TIERS.ambitious.initialBudget);
    assert.equal(res.team.drivers.length, 2);
    assert.equal(res.remainingFreeAgents.length, baseFreeAgents.length - 2);

    const signedIds = new Set(res.team.drivers.map((d) => d.id));
    assert.equal(
      res.remainingFreeAgents.some((fa) => signedIds.has(fa.id)),
      false
    );
  });
});
