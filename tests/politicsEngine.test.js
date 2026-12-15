import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COUNTER_PROTEST_HOSTILITY_THRESHOLD,
  getRivalPaddockIntel,
  buildRivalProtestDossier,
  evaluateRivalCounterProtest,
  validateRegulationLobbyPreflight,
  forecastRegulationGridVote,
  simulateRegulationGridVote,
  LOBBY_REGULATION_FIELDS,
} from '../src/engine/politicsEngine.js';
import {
  evaluateFiaAiScrutineeringDecision,
  resolveOpenScrutineeringIssuesByFia,
} from '../src/engine/scrutineeringEngine.js';

describe('politicsEngine — Protes Resmi Tim Rival', () => {
  const playerTeam = {
    id: 'player_team',
    name: 'Player GP',
    tier: 'Midfield',
    budget: 30_000_000,
    licenseActive: true,
    isOwnedByPlayer: true,
    performance: { engine: 80, aero: 80, chassis: 80, reliability: 80 },
    complianceRating: 85,
  };

  const illegalRival = {
    id: 'rival_illegal',
    name: 'Veloce Works',
    tier: 'Factory',
    budget: 50_000_000,
    licenseActive: true,
    isOwnedByPlayer: false,
    performance: { engine: 90, aero: 92, chassis: 86, reliability: 85 },
    complianceRating: 70,
    activeLoopholes: ['Flexi Front Wing'],
  };

  const cleanRival = {
    id: 'rival_clean',
    name: 'Clean Racing',
    tier: 'Midfield',
    budget: 20_000_000,
    licenseActive: true,
    isOwnedByPlayer: false,
    performance: { engine: 78, aero: 79, chassis: 77, reliability: 82 },
    complianceRating: 92,
    activeLoopholes: [],
  };

  it('getRivalPaddockIntel generates public rumors and scouted telemetry clues', () => {
    const publicIntel = getRivalPaddockIntel(illegalRival, { scouted: false, hostility: 45 });
    assert.ok(publicIntel.rumors.includes('Anomali top speed di lintasan lurus'));
    assert.ok(publicIntel.rumors.includes('Indikasi flexi-wing di tikungan cepat'));
    assert.equal(publicIntel.hostilityTier.level, 'hostile');
    assert.equal(publicIntel.scouted, false);
    assert.equal(publicIntel.suspectedArea, null);

    const scoutedIntel = getRivalPaddockIntel(illegalRival, { scouted: true, hostility: 45 });
    assert.equal(scoutedIntel.scouted, true);
    assert.equal(scoutedIntel.suspectedArea, 'aero');
    assert.equal(scoutedIntel.confidenceLabel, 'Tinggi');
    assert.ok(scoutedIntel.telemetrySummary.includes('Flexi Front Wing'));

    const cleanScouted = getRivalPaddockIntel(cleanRival, { scouted: true, hostility: 0 });
    assert.equal(cleanScouted.confidenceLabel, 'Rendah (Tampak Legal)');
  });

  it('buildRivalProtestDossier assigns high evidence on matched area and low on clean rival', () => {
    const matchedDossier = buildRivalProtestDossier({
      filerTeam: playerTeam,
      rivalTeam: illegalRival,
      focusAreaId: 'aero',
      week: 3,
      scouted: true,
      politicalCapital: 60,
    });
    assert.equal(matchedDossier.areaMatched, true);
    assert.ok(matchedDossier.evidenceStrength >= 0.9);
    assert.equal(matchedDossier.focusStatKey, 'aero');

    const mismatchedDossier = buildRivalProtestDossier({
      filerTeam: playerTeam,
      rivalTeam: illegalRival,
      focusAreaId: 'engine',
      week: 3,
      scouted: false,
      politicalCapital: 50,
    });
    assert.equal(mismatchedDossier.areaMatched, false);
    assert.ok(mismatchedDossier.evidenceStrength < matchedDossier.evidenceStrength);

    const cleanDossier = buildRivalProtestDossier({
      filerTeam: playerTeam,
      rivalTeam: cleanRival,
      focusAreaId: 'aero',
      week: 3,
      scouted: false,
      politicalCapital: 50,
    });
    assert.equal(cleanDossier.areaMatched, false);
    assert.ok(cleanDossier.evidenceStrength <= 0.15);
  });

  it('scrutineeringEngine applies forced detune (2-4 pts) on upheld protest and flags frivolous protest', () => {
    const matchedDossier = buildRivalProtestDossier({
      filerTeam: playerTeam,
      rivalTeam: illegalRival,
      focusAreaId: 'aero',
      week: 4,
      scouted: true,
    });

    const decision = evaluateFiaAiScrutineeringDecision(
      matchedDossier,
      { scrutineeringStrictness: 'Strict' },
      () => 0.1
    );
    assert.equal(decision.decisionType, 'fine_and_penalty');
    assert.equal(decision.detuneStatKey, 'aero');
    assert.ok(decision.detuneDelta >= 2 && decision.detuneDelta <= 4);

    const resolvedUpheld = resolveOpenScrutineeringIssuesByFia({
      issues: [matchedDossier],
      teams: [playerTeam, illegalRival],
      constructorStandings: [
        { teamId: illegalRival.id, teamName: illegalRival.name, points: 50 },
        { teamId: playerTeam.id, teamName: playerTeam.name, points: 20 },
      ],
      regulations: { scrutineeringStrictness: 'Strict' },
      week: 4,
      managedTeamId: playerTeam.id,
      rng: () => 0.1,
    });

    const detunedRival = resolvedUpheld.teams.find((t) => t.id === illegalRival.id);
    assert.ok(detunedRival.performance.aero <= 90);
    assert.ok(detunedRival.performance.aero >= 88);
    assert.equal(resolvedUpheld.detunedCount, 1);
    assert.equal(resolvedUpheld.frivolousProtests.length, 0);

    const cleanDossier = buildRivalProtestDossier({
      filerTeam: playerTeam,
      rivalTeam: cleanRival,
      focusAreaId: 'aero',
      week: 5,
      scouted: false,
    });
    const resolvedFrivolous = resolveOpenScrutineeringIssuesByFia({
      issues: [cleanDossier],
      teams: [playerTeam, cleanRival],
      constructorStandings: [],
      regulations: { scrutineeringStrictness: 'Strict' },
      week: 5,
      managedTeamId: playerTeam.id,
      rng: () => 0.99,
    });
    assert.equal(resolvedFrivolous.frivolousProtests.length, 1);
    assert.equal(resolvedFrivolous.frivolousProtests[0].rivalTeamId, cleanRival.id);
  });

  it('evaluateRivalCounterProtest triggers only when hostility >= threshold and player runs Grey Area', () => {
    const cleanPlayer = { ...playerTeam, activeGreyAreas: [] };
    const noGrey = evaluateRivalCounterProtest({
      managedTeam: cleanPlayer,
      rivalTeams: [illegalRival],
      rivalHostility: { [illegalRival.id]: 80 },
      regulations: {},
      week: 6,
      rng: () => 0.01,
    });
    assert.equal(noGrey.triggered, false);

    const greyPlayer = { ...playerTeam, activeGreyAreas: ['ga_1'] };
    const lowHostility = evaluateRivalCounterProtest({
      managedTeam: greyPlayer,
      rivalTeams: [illegalRival],
      rivalHostility: { [illegalRival.id]: COUNTER_PROTEST_HOSTILITY_THRESHOLD - 1 },
      regulations: {},
      week: 6,
      rng: () => 0.01,
    });
    assert.equal(lowHostility.triggered, false);

    const triggered = evaluateRivalCounterProtest({
      managedTeam: greyPlayer,
      rivalTeams: [illegalRival],
      rivalHostility: { [illegalRival.id]: COUNTER_PROTEST_HOSTILITY_THRESHOLD + 20 },
      regulations: {},
      week: 6,
      rng: () => 0.01,
    });
    assert.equal(triggered.triggered, true);
    assert.equal(triggered.issue.source, 'rival_counter_protest');
    assert.equal(triggered.issue.teamId, greyPlayer.id);
    assert.equal(triggered.issue.filedByTeamId, illegalRival.id);
  });
});

describe('politicsEngine — Protes & Lobi Regulasi FIA', () => {
  const gridTeams = [
    { id: 't_player', name: 'Player Team', tier: 'Midfield', licenseActive: true, isOwnedByPlayer: true, performance: { aero: 80 } },
    { id: 't_factory', name: 'Factory Works', tier: 'Factory', licenseActive: true, isOwnedByPlayer: false, performance: { aero: 90 } },
    { id: 't_customer', name: 'Customer Team', tier: 'Backmarker', licenseActive: true, isOwnedByPlayer: false, partSuppliers: { engine: { supplierId: 't_factory' } }, performance: { aero: 75 } },
    { id: 't_priv', name: 'Privateer GP', tier: 'Privateer', licenseActive: true, isOwnedByPlayer: false, performance: { aero: 74 } },
    { id: 't_mid', name: 'Midfield Racing', tier: 'Midfield', licenseActive: true, isOwnedByPlayer: false, performance: { aero: 79 } },
  ];

  it('validateRegulationLobbyPreflight rejects maxed, already satisfied, or pending topics', () => {
    const bopOff = validateRegulationLobbyPreflight('lobby_bop', {
      balanceOfPerformance: 'Tanpa BoP (Kebebasan Murni)',
    });
    assert.equal(bopOff.eligible, false);

    const capMaxed = validateRegulationLobbyPreflight('lobby_cost_cap', { budgetCapMillions: 200 });
    assert.equal(capMaxed.eligible, false);

    const radioOff = validateRegulationLobbyPreflight('lobby_radio_ban', { radioCoachingBan: false });
    assert.equal(radioOff.eligible, false);

    const pending = validateRegulationLobbyPreflight(
      'lobby_cost_cap',
      { budgetCapMillions: 135 },
      [{ topicId: 'lobby_cost_cap' }]
    );
    assert.equal(pending.eligible, false);

    const valid = validateRegulationLobbyPreflight('lobby_cost_cap', { budgetCapMillions: 135 });
    assert.equal(valid.eligible, true);
    assert.equal(valid.timing, 'major_rule_change');
  });

  it('forecastRegulationGridVote aligns Factory, Privateer, Customer-supplier, and FIA suspicion', () => {
    const lowSuspicion = forecastRegulationGridVote({
      topicId: 'lobby_cost_cap',
      teams: gridTeams,
      regulations: { budgetCapMillions: 135 },
      suspicion: 10,
      managedTeamId: 't_player',
    });

    const customerVote = lowSuspicion.teamVotes.find((v) => v.teamId === 't_customer');
    const privVote = lowSuspicion.teamVotes.find((v) => v.teamId === 't_priv');
    assert.equal(customerVote.stance, 'yes');
    assert.equal(privVote.stance, 'no');
    assert.equal(lowSuspicion.fiaStance, 'neutral');

    const highSuspicion = forecastRegulationGridVote({
      topicId: 'lobby_radio_ban',
      teams: gridTeams,
      regulations: { radioCoachingBan: true },
      suspicion: 75,
      managedTeamId: 't_player',
    });
    assert.equal(highSuspicion.fiaStance, 'no');
  });

  it('simulateRegulationGridVote applies boost sway and distinguishes timing', () => {
    const preflightReject = simulateRegulationGridVote({
      topicId: 'lobby_cost_cap',
      teams: gridTeams,
      regulations: { budgetCapMillions: 200 },
    });
    assert.equal(preflightReject.ok, false);

    const noBoostFail = simulateRegulationGridVote({
      topicId: 'lobby_cost_cap',
      teams: gridTeams,
      regulations: { budgetCapMillions: 135 },
      suspicion: 10,
      managedTeamId: 't_player',
      boostMode: 'none',
      rng: () => 0.6,
    });
    assert.equal(noBoostFail.ok, true);
    assert.equal(noBoostFail.approved, false);

    const boostedPass = simulateRegulationGridVote({
      topicId: 'lobby_cost_cap',
      teams: gridTeams,
      regulations: { budgetCapMillions: 135 },
      suspicion: 10,
      managedTeamId: 't_player',
      boostMode: 'political_capital',
      rng: () => 0.6,
    });
    assert.equal(boostedPass.ok, true);
    assert.equal(boostedPass.approved, true);
    assert.equal(boostedPass.timing, 'major_rule_change');
    assert.equal(boostedPass.patch.budgetCapMillions, 145);

    const directiveRes = simulateRegulationGridVote({
      topicId: 'lobby_radio_ban',
      teams: gridTeams,
      regulations: { radioCoachingBan: true },
      suspicion: 0,
      managedTeamId: 't_player',
      rng: () => 0.1,
    });
    assert.equal(directiveRes.ok, true);
    assert.equal(directiveRes.approved, true);
    assert.equal(directiveRes.timing, 'technical_directive');
  });

  it('supports dynamic selection and re-selection of any regulation field', () => {
    assert.ok(LOBBY_REGULATION_FIELDS.length >= 25);

    const sameValue = validateRegulationLobbyPreflight(
      { fieldKey: 'mandatoryPitStops', targetValue: 1 },
      { mandatoryPitStops: 1 }
    );
    assert.equal(sameValue.eligible, false);

    const changeToTwo = simulateRegulationGridVote({
      fieldKey: 'mandatoryPitStops',
      targetValue: 2,
      teams: gridTeams,
      regulations: { mandatoryPitStops: 1 },
      suspicion: 0,
      managedTeamId: 't_player',
      rng: () => 0.1,
    });
    assert.equal(changeToTwo.ok, true);
    assert.equal(changeToTwo.approved, true);
    assert.equal(changeToTwo.patch.mandatoryPitStops, 2);
    assert.equal(changeToTwo.timing, 'technical_directive');

    const changeBackToOne = simulateRegulationGridVote({
      fieldKey: 'mandatoryPitStops',
      targetValue: 1,
      teams: gridTeams,
      regulations: { mandatoryPitStops: 2 },
      suspicion: 0,
      managedTeamId: 't_player',
      rng: () => 0.1,
    });
    assert.equal(changeBackToOne.ok, true);
    assert.equal(changeBackToOne.approved, true);
    assert.equal(changeBackToOne.patch.mandatoryPitStops, 1);

    const lowerCapForecast = forecastRegulationGridVote({
      fieldKey: 'budgetCapMillions',
      targetValue: 105,
      teams: gridTeams,
      regulations: { budgetCapMillions: 135 },
      suspicion: 0,
      managedTeamId: 't_player',
    });
    assert.equal(lowerCapForecast.teamVotes.find((v) => v.teamId === 't_factory').stance, 'no');
    assert.equal(lowerCapForecast.teamVotes.find((v) => v.teamId === 't_priv').stance, 'yes');
  });
});
