import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAVE_STORAGE_KEY,
  parseSavedGameRaw,
  getSavedGameSummary,
  hasSavedGame,
} from '../src/infrastructure/persistence/saveInfo.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, val),
    removeItem: (key) => map.delete(key),
  };
}

test('saveInfo returns exists=false for missing or malformed save data', () => {
  assert.equal(parseSavedGameRaw(null).exists, false);
  assert.equal(parseSavedGameRaw('').exists, false);
  assert.equal(parseSavedGameRaw('{bad-json').exists, false);
  assert.equal(parseSavedGameRaw(JSON.stringify({ version: 29 })).exists, false);

  const emptyStorage = createMemoryStorage();
  assert.equal(hasSavedGame(emptyStorage), false);
  assert.equal(getSavedGameSummary(emptyStorage).exists, false);
});

test('saveInfo treats explicit hasStartedCareer=false as no active save', () => {
  const raw = JSON.stringify({
    version: 29,
    state: {
      hasStartedCareer: false,
      season: 1,
      currentRoundIndex: 0,
      calendar: [{ round: 1 }],
    },
  });
  assert.equal(parseSavedGameRaw(raw).exists, false);
});

test('saveInfo detects legacy Race Control save without hasStartedCareer', () => {
  const raw = JSON.stringify({
    version: 29,
    state: {
      season: 2,
      currentRoundIndex: 3,
      racesCompleted: 13,
      leagueName: 'Global GP Series',
      calendar: Array.from({ length: 12 }, (_, idx) => ({ round: idx + 1 })),
      managedTeamId: null,
      teams: [{ id: 'team_a', name: 'Apex', isOwnedByPlayer: false }],
    },
  });
  const summary = parseSavedGameRaw(raw);
  assert.equal(summary.exists, true);
  assert.equal(summary.role, 'race_control');
  assert.equal(summary.season, 2);
  assert.equal(summary.round, 4);
  assert.equal(summary.totalRounds, 12);
  assert.equal(summary.teamName, null);
  assert.equal(summary.leagueName, 'Global GP Series');
});

test('saveInfo detects active Team Principal save and clamps round index', () => {
  const raw = JSON.stringify({
    version: 29,
    state: {
      hasStartedCareer: true,
      season: 3,
      currentRoundIndex: 99,
      racesCompleted: 20,
      calendar: Array.from({ length: 10 }, (_, idx) => ({ round: idx + 1 })),
      managedTeamId: 'team_scuderia',
      teams: [
        { id: 'team_apex', name: 'Apex GP', isOwnedByPlayer: false, color: '#0090ff' },
        { id: 'team_scuderia', name: 'Scuderia Rosso', isOwnedByPlayer: true, color: '#e10600' },
      ],
    },
  });
  const storage = createMemoryStorage({ [SAVE_STORAGE_KEY]: raw });
  const summary = getSavedGameSummary(storage);

  assert.equal(hasSavedGame(storage), true);
  assert.equal(summary.exists, true);
  assert.equal(summary.role, 'team_principal');
  assert.equal(summary.season, 3);
  assert.equal(summary.round, 10);
  assert.equal(summary.totalRounds, 10);
  assert.equal(summary.teamId, 'team_scuderia');
  assert.equal(summary.teamName, 'Scuderia Rosso');
  assert.equal(summary.teamColor, '#e10600');
});
