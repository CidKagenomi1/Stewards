import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIncidentBriefing,
  pickAssistantAutoDecision,
  shouldAssistantResumeGreenFlag,
  buildOvertakeCommentary,
} from '../src/engine/raceAssistantEngine.js';

describe('raceAssistantEngine', () => {
  it('builds conversational Deputy briefing for collisions with SC/VSC/All Red choices', () => {
    const incident = {
      type: 'collision',
      involved: ['Matteo Rossi', 'Lucas Vance'],
      teamName: 'Scuderia Veloce',
    };

    const dryBriefing = buildIncidentBriefing(incident, {
      lap: 6,
      totalLaps: 15,
      trackCondition: 'Dry',
    });
    assert.equal(dryBriefing.speaker, 'Deputy Elena Vance');
    assert.ok(dryBriefing.question.includes('SC, VSC, atau langsung All Red'));
    assert.equal(dryBriefing.recommendedDecision, 'deploy_vsc');
    assert.ok(dryBriefing.options.some((o) => o.key === 'deploy_red_flag'));
    assert.ok(dryBriefing.crewOpinions.length >= 2);

    const wetBriefing = buildIncidentBriefing(incident, {
      lap: 6,
      totalLaps: 15,
      trackCondition: 'Wet',
    });
    assert.equal(wetBriefing.recommendedDecision, 'deploy_sc');
  });

  it('builds tailored consultations for heavy_rain, unsafe_release, and track_limits', () => {
    const rain = buildIncidentBriefing(
      { type: 'heavy_rain', involved: [] },
      { lap: 5, totalLaps: 15, trackCondition: 'Wet' }
    );
    assert.ok(rain.question.includes('hujan deras'));
    assert.equal(rain.recommendedDecision, 'no_action');
    assert.ok(rain.options.some((o) => o.key === 'deploy_red_flag'));

    const unsafe = buildIncidentBriefing(
      { type: 'unsafe_release', involved: ['Carlos Morales', 'Erik Schmidt'], teamName: 'Scuderia Veloce' },
      { lap: 8, totalLaps: 15 }
    );
    assert.equal(unsafe.recommendedDecision, 'fine_team_250k');

    const limits = buildIncidentBriefing(
      { type: 'track_limits', involved: ['Chase Hunter'] },
      { lap: 9, totalLaps: 15 }
    );
    assert.equal(limits.recommendedDecision, 'time_penalty_5s');
  });

  it('picks sensible auto-decisions in Mode Santai / delegation', () => {
    assert.equal(
      pickAssistantAutoDecision({ type: 'collision' }, { trackCondition: 'Dry' }).decisionKey,
      'deploy_vsc'
    );
    assert.equal(
      pickAssistantAutoDecision({ type: 'collision' }, { trackCondition: 'Wet' }).decisionKey,
      'deploy_sc'
    );
    assert.equal(
      pickAssistantAutoDecision({ type: 'heavy_rain' }, { trackCondition: 'Wet' }).decisionKey,
      'no_action'
    );
    assert.equal(
      pickAssistantAutoDecision({ type: 'unsafe_release', teamName: 'Apex GP' }, {}).decisionKey,
      'fine_team_250k'
    );
    assert.equal(
      pickAssistantAutoDecision({ type: 'track_limits', involved: ['Driver A'] }, {}).decisionKey,
      'time_penalty_5s'
    );
  });

  it('resumes Green Flag automatically in Watch Mode only after debris is cleared', () => {
    assert.equal(
      shouldAssistantResumeGreenFlag({
        safetyCar: 'Virtual Safety Car',
        trackHazardLevel: 2,
        trackCondition: 'Dry',
        lapsUnderCaution: 1,
      }),
      false
    );
    assert.equal(
      shouldAssistantResumeGreenFlag({
        safetyCar: 'Virtual Safety Car',
        trackHazardLevel: 0,
        trackCondition: 'Dry',
        lapsUnderCaution: 1,
      }),
      true
    );
    assert.equal(
      shouldAssistantResumeGreenFlag({
        safetyCar: 'Safety Car',
        trackHazardLevel: 0,
        trackCondition: 'Wet',
        lapsUnderCaution: 1,
      }),
      false
    );
  });

  it('generates overtake commentary prioritizing lead changes and podium climbs', () => {
    const prev = [
      { id: 'd1', name: 'Lucas Vance', teamName: 'Apex GP', position: 1, dnf: false },
      { id: 'd3', name: 'Matteo Rossi', teamName: 'Scuderia Veloce', position: 2, dnf: false },
      { id: 'd5', name: 'Erik Schmidt', teamName: 'Silver Arrows', position: 5, dnf: false },
    ];
    const next = [
      { id: 'd3', name: 'Matteo Rossi', teamName: 'Scuderia Veloce', position: 1, gapToLeader: 0, dnf: false, justPitted: false },
      { id: 'd1', name: 'Lucas Vance', teamName: 'Apex GP', position: 2, gapToLeader: 0.4, dnf: false, justPitted: false },
      { id: 'd5', name: 'Erik Schmidt', teamName: 'Silver Arrows', position: 3, gapToLeader: 1.2, dnf: false, justPitted: false },
    ];

    const commentary = buildOvertakeCommentary(prev, next, 7);
    assert.equal(commentary.length, 2);
    assert.equal(commentary[0].category, 'OVERTAKE');
    assert.ok(commentary[0].text.includes('Matteo Rossi'));
    assert.ok(commentary[1].text.includes('Erik Schmidt'));
  });
});
