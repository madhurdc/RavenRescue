const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { formatDuration } = require('../../src/utils/formatDuration');

describe('formatDuration', () => {
  it('returns N/A for null, undefined, or NaN', () => {
    assert.equal(formatDuration(null), 'N/A');
    assert.equal(formatDuration(undefined), 'N/A');
    assert.equal(formatDuration(NaN), 'N/A');
  });

  it('formats sub-minute durations as 0m Xs', () => {
    assert.equal(formatDuration(0), '0m 0s');
    assert.equal(formatDuration(45000), '0m 45s');
  });

  it('formats minutes and seconds', () => {
    assert.equal(formatDuration(125000), '2m 5s'); // 2m 5s
  });

  it('switches to hours+minutes over an hour, dropping seconds', () => {
    assert.equal(formatDuration(3661000), '1h 1m'); // 1h 1m 1s -> 1h 1m
    assert.equal(formatDuration(7325000), '2h 2m');
  });

  it('rounds to the nearest second', () => {
    assert.equal(formatDuration(1499), '0m 1s'); // 1.499s rounds to 1s
    assert.equal(formatDuration(1500), '0m 2s'); // 1.5s rounds up to 2s
  });
});
