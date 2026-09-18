const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { toCsv, escapeCsvValue } = require('../../src/utils/csv');

describe('toCsv', () => {
  it('produces a header row and one row per object', () => {
    const csv = toCsv([
      { report_id: 1, location: 'BUILDING_A' },
      { report_id: 2, location: 'BUILDING_B' },
    ]);
    const lines = csv.split('\r\n');
    assert.equal(lines[0], 'report_id,location');
    assert.equal(lines[1], '1,BUILDING_A');
    assert.equal(lines[2], '2,BUILDING_B');
  });

  it('uses CRLF line endings for Excel compatibility', () => {
    const csv = toCsv([{ a: 1 }, { a: 2 }]);
    assert.ok(csv.includes('\r\n'));
  });

  it('quotes and escapes values containing commas', () => {
    const csv = toCsv([{ name: 'Coordinator, A' }]);
    assert.ok(csv.includes('"Coordinator, A"'));
  });

  it('doubles internal quotes and wraps the whole value in quotes', () => {
    const csv = toCsv([{ note: 'Said "help now"' }]);
    assert.ok(csv.includes('"Said ""help now"""'));
  });

  it('wraps values containing embedded newlines in quotes', () => {
    const csv = toCsv([{ note: 'line1\nline2' }]);
    assert.ok(csv.includes('"line1\nline2"'));
  });

  it('converts null and undefined to empty strings, distinct from falsy values', () => {
    const csv = toCsv([{ a: null, b: undefined, c: 0, d: false }]);
    const dataLine = csv.split('\r\n')[1];
    assert.equal(dataLine, ',,0,false');
  });

  it('uses explicit headers even when rows is empty, guaranteeing a header row', () => {
    const csv = toCsv([], ['report_id', 'location']);
    assert.equal(csv, 'report_id,location');
  });

  it('returns an empty string for an empty array with no headers given', () => {
    assert.equal(toCsv([]), '');
  });

  it('uses explicit headers to control column order, ignoring extra keys on the row', () => {
    const csv = toCsv([{ b: 2, a: 1, extra: 'ignored' }], ['a', 'b']);
    assert.equal(csv, 'a,b\r\n1,2');
  });
});

describe('escapeCsvValue', () => {
  it('leaves plain values untouched', () => {
    assert.equal(escapeCsvValue('hello'), 'hello');
    assert.equal(escapeCsvValue(42), '42');
  });

  it('returns empty string for null/undefined', () => {
    assert.equal(escapeCsvValue(null), '');
    assert.equal(escapeCsvValue(undefined), '');
  });
});
