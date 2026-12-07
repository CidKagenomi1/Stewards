import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatCurrency, formatCompactCurrency, formatLapTime, formatTimeGap } from '../src/utils/formatters.js';

describe('formatCurrency', () => {
  it('formats USD integers cleanly without decimals', () => {
    assert.equal(formatCurrency(125_000_000), '$125,000,000');
    assert.equal(formatCurrency(0), '$0');
    assert.equal(formatCurrency(null), '$0');
  });
});

describe('formatCompactCurrency', () => {
  it('formats USD amounts into compact readable strings', () => {
    assert.equal(formatCompactCurrency(45_000_000), '$45M');
    assert.equal(formatCompactCurrency(12_500_000), '$12.5M');
    assert.equal(formatCompactCurrency(1_000_000_000), '$1B');
    assert.equal(formatCompactCurrency(1_250_000_000), '$1.3B');
    assert.equal(formatCompactCurrency(300_000), '$300K');
    assert.equal(formatCompactCurrency(500), '$500');
    assert.equal(formatCompactCurrency(0), '$0');
    assert.equal(formatCompactCurrency(null), '$0');
    assert.equal(formatCompactCurrency(-1_500_000), '-$1.5M');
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

describe('formatTimeGap', () => {
  it('formats gaps under 60 seconds in seconds and >= 60 seconds in minutes', () => {
    assert.equal(formatTimeGap(0), '+0.0s');
    assert.equal(formatTimeGap(12.34), '+12.3s');
    assert.equal(formatTimeGap(59.94), '+59.9s');
    assert.equal(formatTimeGap(60), '+1.0 menit');
    assert.equal(formatTimeGap(90), '+1.5 menit');
    assert.equal(formatTimeGap(132), '+2.2 menit');
    assert.equal(formatTimeGap(null), '+0.0s');
  });
});
