import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatCurrency, formatLapTime } from '../src/utils/formatters.js';

describe('formatCurrency', () => {
  it('formats USD integers cleanly without decimals', () => {
    assert.equal(formatCurrency(125_000_000), '$125,000,000');
    assert.equal(formatCurrency(0), '$0');
    assert.equal(formatCurrency(null), '$0');
  });
});

describe('formatLapTime', () => {
  it('formats seconds into MM:SS padded strings', () => {
    assert.equal(formatLapTime(0), '00:00');
    assert.equal(formatLapTime(74), '01:14');
    assert.equal(formatLapTime(135.8), '02:15');
    assert.equal(formatLapTime(-5), '00:00');
  });
});
