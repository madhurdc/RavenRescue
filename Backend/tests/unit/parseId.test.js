const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { parseId } = require('../../src/utils/parseId');

describe('parseId', () => {
  it('accepts positive integer strings', () => {
    assert.equal(parseId('5'), 5);
    assert.equal(parseId('1'), 1);
    assert.equal(parseId('1000'), 1000);
  });

  it('rejects zero and negative numbers', () => {
    assert.equal(parseId('0'), null);
    assert.equal(parseId('-1'), null);
    assert.equal(parseId('-100'), null);
  });

  it('rejects non-integer numbers', () => {
    assert.equal(parseId('5.5'), null);
    assert.equal(parseId('5.0'), 5); // Number('5.0') is the integer 5 - correct per Number.isInteger
  });

  it('rejects non-numeric strings', () => {
    assert.equal(parseId('abc'), null);
    assert.equal(parseId(''), null);
    assert.equal(parseId('5abc'), null);
  });

  it('rejects null/undefined without throwing', () => {
    assert.equal(parseId(null), null);
    assert.equal(parseId(undefined), null);
  });
});
