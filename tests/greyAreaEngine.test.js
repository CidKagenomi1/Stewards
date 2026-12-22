import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  GREY_AREA_HARDWARE_CATALOG,
  GREY_AREA_DETECTION_LAYERS,
  RIVAL_PROTEST_P1_THRESHOLD,
  TRIBUNAL_EVIDENCE_THRESHOLD,
  getGreyAreaHardwareById,
  getActiveTeamGreyAreaParts,
  evaluateGreyAreaSynergies,
  computeTeamGreyAreaRaceProfile,
  evaluateGreyAreaHardwareDetection,
  appendGreyAreaDossierEntries,
  markDossierPartStripped,
  computeTeamDossierSummary,
  evaluatePostSeasonTribunal,
} from '../src/engine/greyAreaEngine.js';
import { diagnoseCarDesignHealth, createCarDesignFromPerformance } from '../src/engine/rdDesignEngine.js';
import { evaluateGreyAreaDetection } from '../src/engine/teamPrincipalEngine.js';
import { buildGreyAreaScrutineeringIssue } from '../src/engine/scrutineeringEngine.js';
import { simulateRaceLap } from '../src/engine/raceSimulationEngine.js';
import { buildWeekendDriverPool } from '../src/engine/weekendEngine.js';

describe('greyAreaEngine — Black-Ops Hardware Catalog & Physics', () => {
  it('provides 7 distinct Black-Ops Hardware parts across 4 departments and 3 detection layers', () => {
    assert.equal(GREY_AREA_HARDWARE_CATALOG.length, 7);
    assert.ok(GREY_AREA_DETECTION_LAYERS.stealth_protest);
    assert.ok(GREY_AREA_DETECTION_LAYERS.conditional_signature);
    assert.ok(GREY_AREA_DETECTION_LAYERS.physical_parc_ferme);

    const ids = new Set(GREY_AREA_HARDWARE_CATALOG.map((p) => p.id));
    assert.ok(ids.has('ga_super_capacitor'));
    assert.ok(ids.has('ga_centrifugal_supercharger'));
    assert.ok(ids.has('ga_stealth_oil_burn'));
    assert.ok(ids.has('ga_4ws_suspension'));
    assert.ok(ids.has('ga_hidden_ballast'));
    assert.ok(ids.has('ga_hollow_lattice_alloy'));
    assert.ok(ids.has('ga_dielectric_cooling'));
  });

  it('safely returns empty defaults for legacy teams missing Grey Area fields', () => {
    const legacyTeam = { id: 't_old', name: 'Legacy GP', performance: { engine: 80, aero: 80, chassis: 80, reliability: 80 } };
    assert.deepEqual(getActiveTeamGreyAreaParts(legacyTeam), []);
    const profile = computeTeamGreyAreaRaceProfile(legacyTeam);
    assert.equal(profile.lapTimeDeltaSec, 0);
    assert.equal(profile.heavyCrashProbDelta, 0);
    assert.equal(profile.mechDnfProbDelta, 0);
    const det = evaluateGreyAreaHardwareDetection(legacyTeam);
    assert.equal(det.caught, false);
    const summary = computeTeamDossierSummary(legacyTeam);
    assert.equal(summary.totalEvidence, 0);
    assert.equal(summary.atRisk, false);
  });

  it('Super Capacitor boosts exit/straight pace, amplifies wet/worn heavy crash risk, and mitigates failure with cooling', () => {
    const baseTeam = {
      id: 't_sc',
      name: 'Cap GP',
      performance: { engine: 80, aero: 75, chassis: 80, reliability: 70 },
      installedGreyAreaParts: ['ga_super_capacitor'],
      activeGreyAreaToggles: { ga_super_capacitor: true },
    };

    const dryProf = computeTeamGreyAreaRaceProfile(baseTeam, {
      circuitProfile: 'stop_and_go',
      trackCondition: 'Dry',
      tyreWear: 90,
      deployActive: true,
      paceMode: 'push',
    });
    const wetWornProf = computeTeamGreyAreaRaceProfile(baseTeam, {
      circuitProfile: 'stop_and_go',
      trackCondition: 'Wet',
      tyreWear: 35,
      deployActive: true,
      paceMode: 'push',
    });

    assert.ok(dryProf.lapTimeDeltaSec < -0.3);
    assert.ok(wetWornProf.heavyCrashProbDelta > dryProf.heavyCrashProbDelta * 2);

    const cooledTeam = {
      ...baseTeam,
      performance: { engine: 80, aero: 88, chassis: 80, reliability: 88 },
      installedGreyAreaParts: ['ga_super_capacitor', 'ga_dielectric_cooling'],
      activeGreyAreaToggles: { ga_super_capacitor: true, ga_dielectric_cooling: true },
    };
    const synergy = evaluateGreyAreaSynergies(cooledTeam);
    assert.ok(synergy.partMitigationMap.ga_super_capacitor.mechRiskMult < 0.5);
    assert.ok(synergy.partMitigationMap.ga_super_capacitor.crashRiskMult < 1);
  });

  it('4WS applies Lap 1 start penalty, strong cornering boost, and high crash risk', () => {
    const team = {
      id: 't_4ws',
      performance: { engine: 80, aero: 80, chassis: 75, reliability: 80 },
      installedGreyAreaParts: ['ga_4ws_suspension'],
    };
    const lap1 = computeTeamGreyAreaRaceProfile(team, { circuitProfile: 'technical', isLap1: true });
    const lap2 = computeTeamGreyAreaRaceProfile(team, { circuitProfile: 'technical', isLap1: false });
    assert.ok(lap1.lap1StartPenaltySec > 1.0);
    assert.equal(lap2.lap1StartPenaltySec, 0);
    assert.ok(lap2.lapTimeDeltaSec < -0.35);
    assert.ok(lap2.heavyCrashProbDelta > 0.02);
  });

  it('Hidden Ballast lowers tyre degradation and flags dsqOnFail on Parc Ferme detection', () => {
    const team = {
      id: 't_bal',
      name: 'Light GP',
      performance: { engine: 80, aero: 80, chassis: 80, reliability: 80 },
      installedGreyAreaParts: ['ga_hidden_ballast'],
    };
    const prof = computeTeamGreyAreaRaceProfile(team);
    assert.ok(prof.tyreWearMult < 0.92);

    const det = evaluateGreyAreaHardwareDetection(team, { scrutineeringStrictness: 'Strict' }, {}, () => 0.01);
    assert.equal(det.caught, true);
    assert.equal(det.primaryDetection.dsqOnFail, true);
    assert.equal(det.primaryDetection.detectionLayer, 'physical_parc_ferme');

    const issue = buildGreyAreaScrutineeringIssue({ team, detection: det.primaryDetection, circuitName: 'Monza', week: 3 });
    assert.equal(issue.dsqOnFail, true);
    assert.equal(issue.templateId, 'underweight_ballast');
  });

  it('Toggle off disables boost & reduces conditional detection exposure', () => {
    const onTeam = {
      id: 't_tog',
      installedGreyAreaParts: ['ga_super_capacitor'],
      activeGreyAreaToggles: { ga_super_capacitor: true },
    };
    const offTeam = {
      ...onTeam,
      activeGreyAreaToggles: { ga_super_capacitor: false },
    };
    const profOn = computeTeamGreyAreaRaceProfile(onTeam, { deployActive: true });
    const profOff = computeTeamGreyAreaRaceProfile(offTeam, { deployActive: true });
    assert.ok(profOn.lapTimeDeltaSec < 0);
    assert.equal(profOff.lapTimeDeltaSec, 0);
    assert.equal(profOff.heavyCrashProbDelta, 0);

    const detOn = evaluateGreyAreaHardwareDetection(onTeam, {}, { deployUsageTicks: 10 }, () => 0.99);
    const detOff = evaluateGreyAreaHardwareDetection(offTeam, {}, { deployUsageTicks: 10 }, () => 0.99);
    assert.ok(detOn.partProbs.ga_super_capacitor > detOff.partProbs.ga_super_capacitor);
  });

  it('Reliability non-toxic parts: Hollow-Lattice brittle risk & Dielectric Cooling overheat mitigation', () => {
    const alloyTeam = {
      id: 't_alloy',
      performance: { reliability: 75 },
      installedGreyAreaParts: ['ga_hollow_lattice_alloy'],
    };
    const smoothProf = computeTeamGreyAreaRaceProfile(alloyTeam, { circuitProfile: 'balanced' });
    const bumpyProf = computeTeamGreyAreaRaceProfile(alloyTeam, { circuitProfile: 'bumpy' });
    assert.ok(bumpyProf.mechDnfProbDelta > smoothProf.mechDnfProbDelta * 1.5);

    const coolTeam = {
      id: 't_cool',
      performance: { reliability: 75 },
      installedGreyAreaParts: ['ga_dielectric_cooling'],
      activeGreyAreaToggles: { ga_dielectric_cooling: true },
    };
    const coolProf = computeTeamGreyAreaRaceProfile(coolTeam, { isHotTrack: true });
    assert.ok(coolProf.overheatPenaltyMult < 0.7);
    assert.ok(coolProf.lapTimeDeltaSec < -0.15);
  });
});

describe('greyAreaEngine — 3-Layer Detection & Post-Season Tribunal', () => {
  it('Stealth Oil-Burn has 0% random detection below P1 streak 3, then triggers Rival Protest at 3', () => {
    const teamSafe = {
      id: 't_oil',
      name: 'Oil GP',
      consecutiveP1Wins: RIVAL_PROTEST_P1_THRESHOLD - 1,
      suspicionMeter: 20,
      installedGreyAreaParts: ['ga_stealth_oil_burn'],
      activeGreyAreaToggles: { ga_stealth_oil_burn: true },
    };
    const noCatch = evaluateGreyAreaHardwareDetection(teamSafe, { scrutineeringStrictness: 'Zero-Tolerance' }, {}, () => 0.0001);
    assert.equal(noCatch.caught, false);
    assert.equal(noCatch.partProbs.ga_stealth_oil_burn, 0);

    const teamDominant = { ...teamSafe, consecutiveP1Wins: RIVAL_PROTEST_P1_THRESHOLD };
    const protestCatch = evaluateGreyAreaHardwareDetection(teamDominant, {}, {}, () => 0.9999);
    assert.equal(protestCatch.caught, true);
    assert.equal(protestCatch.triggeredRivalProtest, true);
    assert.equal(protestCatch.primaryDetection.triggerType, 'rival_protest');

    // Integrated via teamPrincipalEngine.evaluateGreyAreaDetection
    const wrapperRes = evaluateGreyAreaDetection(teamDominant, {}, () => 0.9999);
    assert.equal(wrapperRes.caught, true);
    assert.equal(wrapperRes.source, 'black_ops_hardware');
    assert.equal(wrapperRes.item.id, 'ga_stealth_oil_burn');
  });

  it('Centrifugal Supercharger detection spikes on stop-and-go circuits and Safety Cars', () => {
    const team = {
      id: 't_chg',
      installedGreyAreaParts: ['ga_centrifugal_supercharger'],
      activeGreyAreaToggles: { ga_centrifugal_supercharger: true },
    };
    const highSpeedClean = evaluateGreyAreaHardwareDetection(
      team,
      {},
      { circuitProfile: 'high_speed', safetyCarCount: 0 },
      () => 0.99
    );
    const stopGoSc = evaluateGreyAreaHardwareDetection(
      team,
      {},
      { circuitProfile: 'stop_and_go', safetyCarCount: 2, lowRpmExposure: 4 },
      () => 0.99
    );
    assert.ok(stopGoSc.partProbs.ga_centrifugal_supercharger > highSpeedClean.partProbs.ga_centrifugal_supercharger + 0.4);

    const dragProf = computeTeamGreyAreaRaceProfile(team, { circuitProfile: 'high_speed' });
    assert.ok(getGreyAreaHardwareById('ga_centrifugal_supercharger').raceEffects.topSpeedDragPenalty > 0);
    assert.ok(dragProf.activeParts.length === 1);
  });

  it('Dossier stripping gives 40% discount and Post-Season Tribunal enforces tiered penalties & bans', () => {
    const team = {
      id: 't_trib',
      name: 'Tribunal GP',
      budget: 50_000_000,
      installedGreyAreaParts: ['ga_super_capacitor'],
      activeGreyAreaToggles: { ga_super_capacitor: true },
      seasonGreyAreaDossier: [],
    };
    let dossier = [];
    for (let r = 1; r <= 6; r += 1) {
      dossier = appendGreyAreaDossierEntries(
        dossier,
        team,
        { deployUsageTicks: 10 },
        { detections: r === 3 ? [{ partId: 'ga_super_capacitor' }] : [] },
        r
      );
    }
    const fullSummary = computeTeamDossierSummary({ ...team, seasonGreyAreaDossier: dossier }, {});
    const strippedDossier = markDossierPartStripped(dossier, 'ga_super_capacitor');
    const strippedSummary = computeTeamDossierSummary({ ...team, seasonGreyAreaDossier: strippedDossier }, {});
    assert.ok(fullSummary.totalEvidence >= 80);
    assert.ok(strippedSummary.totalEvidence < fullSummary.totalEvidence * 0.65);

    const tribunalBan = evaluatePostSeasonTribunal(
      [{ ...team, seasonGreyAreaDossier: dossier }],
      { scrutineeringStrictness: 'Strict' },
      () => 0.1
    );
    assert.equal(tribunalBan.verdicts.length, 1);
    assert.equal(tribunalBan.verdicts[0].verdict, 'season_ban');
    assert.equal(tribunalBan.constructorPointPenalties.t_trib, 20);
    assert.deepEqual(tribunalBan.teamUpdatesMap.t_trib.bannedGreyAreaParts, ['ga_super_capacitor']);

    const tribunalFine = evaluatePostSeasonTribunal(
      [
        {
          id: 't_fine',
          name: 'Fine GP',
          seasonGreyAreaDossier: [
            { partId: 'ga_super_capacitor', evidenceStrength: TRIBUNAL_EVIDENCE_THRESHOLD + 2, status: 'suspected' },
          ],
        },
      ],
      { scrutineeringStrictness: 'Strict' },
      () => 0.1
    );
    assert.equal(tribunalFine.verdicts[0].verdict, 'fine_only');
    assert.equal(tribunalFine.verdicts[0].pointsDeduction, 0);
  });
});

describe('greyAreaEngine — Race Simulation & Design Diagnosis Integration', () => {
  it('propagates Black-Ops Hardware into weekend driver pool, simulateRaceLap, and health audit', () => {
    const perf = { engine: 80, aero: 80, chassis: 80, reliability: 70 };
    const team = {
      id: 't_sim',
      name: 'Sim GP',
      color: '#ff0000',
      licenseActive: true,
      performance: perf,
      carDesign: createCarDesignFromPerformance(perf),
      installedGreyAreaParts: ['ga_super_capacitor'],
      activeGreyAreaToggles: { ga_super_capacitor: true },
      drivers: [
        { id: 'd1', name: 'Driver One', nationality: 'ID', skill: 84, aggression: 75, consistency: 82, wetSkill: 80 },
      ],
    };

    const health = diagnoseCarDesignHealth(team.carDesign, {}, team);
    assert.ok(health.issues.some((i) => i.id.startsWith('ga_warn_ga_super_capacitor')));

    const pool = buildWeekendDriverPool([team], {}, {}, 'Dry', { name: 'Monaco', lengthKm: 3.3, corners: 19, type: 'Street' });
    assert.ok(pool[0].designModifiers.greyArea);
    assert.equal(pool[0].designModifiers.greyArea.circuitProfile, 'stop_and_go');

    const step = simulateRaceLap({
      drivers: pool.map((d, idx) => ({
        ...d,
        position: idx + 1,
        tyre: 'Soft',
        tyreWear: 90,
        ersMode: 'deploy',
        ersCharge: 90,
        totalRaceTimeSec: 0,
      })),
      lap: 2,
      totalLaps: 15,
      baseLapDuration: 74,
      trackCondition: 'Dry',
      safetyCar: 'Green Flag',
      rng: () => 0.99,
    });
    assert.ok(step.greyAreaLapTelemetry);
    assert.equal(step.greyAreaLapTelemetry.deployUsageByTeam.t_sim, 1);
    assert.ok(Array.isArray(step.heavyCrashes));
  });
});
