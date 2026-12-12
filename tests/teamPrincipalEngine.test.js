import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PERFORMANCE_STAT,
  CRASH_DAMAGE_COSTS,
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
  maybeGenerateMidSeasonFiaDirective,
  SAFE_FIA_SEASON_DIRECTIVES,
  isFactoryTeam,
  getManufacturerPartOffer,
  getCustomerPartsCatalog,
} from '../src/engine/teamPrincipalEngine.js';
import { INITIAL_TEAMS, INITIAL_REGULATIONS, INITIAL_CHARACTERISTICS } from '../src/store/initialState.js';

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

    // Privateer cannot do in-house engine R&D or major/radical aero R&D, but CAN do minor aero R&D
    assert.equal(getRdProjectQuote(privateer, 'engine', 'minor').ok, false);
    assert.equal(getRdProjectQuote(privateer, 'aero', 'major').ok, false);
    assert.equal(getRdProjectQuote(privateer, 'aero', 'radical').ok, false);
    assert.equal(getRdProjectQuote(privateer, 'aero', 'minor').ok, true);
    assert.equal(getRdProjectQuote(privateer, 'chassis', 'minor').ok, true);
    assert.equal(getRdProjectQuote(privateer, 'reliability', 'minor').ok, true);

    const catalog = getCustomerPartsCatalog(INITIAL_TEAMS, 'engine', privateer);
    assert.ok(catalog.length >= 10);
    assert.ok(catalog[0].customerSpecStat >= catalog[1].customerSpecStat);
    assert.equal(getManufacturerPartOffer(privateer, 'engine').ok, false);
  });
});
