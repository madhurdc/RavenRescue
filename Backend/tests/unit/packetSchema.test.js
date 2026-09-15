const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { validatePacket } = require('../../src/ingestion/packetSchema');

describe('validatePacket', () => {
  it('accepts a fully valid packet and normalizes it', () => {
    const result = validatePacket({
      messageId: 'A1023',
      sourceNode: 'NODE_A',
      type: 'medical', // lowercase on purpose - should be uppercased
      priority: 'critical',
      peopleCount: 3,
      location: 'BUILDING_A',
      hopCount: 1,
      elderlyOrDisability: true,
      immediateRescue: false,
      timestamp: '2026-01-01T00:00:00.000Z',
    });

    assert.equal(result.valid, true);
    assert.deepEqual(result.errors, []);
    assert.equal(result.data.emergencyType, 'MEDICAL');
    assert.equal(result.data.priority, 'CRITICAL');
    assert.equal(result.data.peopleCount, 3);
    assert.equal(result.data.elderlyOrDisability, true);
    assert.equal(result.data.immediateRescue, false);
  });

  it('accepts emergencyType as an alias for type', () => {
    const result = validatePacket({
      messageId: 'A1',
      sourceNode: 'NODE_A',
      emergencyType: 'FIRE',
      priority: 'LOW',
      peopleCount: 1,
      location: 'BUILDING_A',
    });
    assert.equal(result.valid, true);
    assert.equal(result.data.emergencyType, 'FIRE');
  });

  it('defaults missing optional fields sensibly', () => {
    const result = validatePacket({
      messageId: 'A1',
      sourceNode: 'NODE_A',
      type: 'OTHER',
      priority: 'MEDIUM',
      peopleCount: 1,
      location: 'BUILDING_A',
    });
    assert.equal(result.valid, true);
    assert.equal(result.data.hopCount, 0);
    assert.equal(result.data.elderlyOrDisability, false);
    assert.equal(result.data.immediateRescue, false);
    assert.equal(result.data.timestamp, null);
    assert.equal(result.data.expiryTime, null);
  });

  it('rejects a missing messageId', () => {
    const result = validatePacket({
      sourceNode: 'NODE_A', type: 'FIRE', priority: 'LOW', peopleCount: 1, location: 'X',
    });
    assert.equal(result.valid, false);
    assert.ok(result.errors.some((e) => e.includes('messageId')));
  });

  it('rejects a missing sourceNode', () => {
    const result = validatePacket({
      messageId: 'A1', type: 'FIRE', priority: 'LOW', peopleCount: 1, location: 'X',
    });
    assert.equal(result.valid, false);
    assert.ok(result.errors.some((e) => e.includes('sourceNode')));
  });

  it('rejects an invalid emergency type', () => {
    const result = validatePacket({
      messageId: 'A1', sourceNode: 'NODE_A', type: 'ZOMBIE', priority: 'LOW', peopleCount: 1, location: 'X',
    });
    assert.equal(result.valid, false);
    assert.ok(result.errors.some((e) => e.includes('type must be one of')));
  });

  it('rejects an invalid priority', () => {
    const result = validatePacket({
      messageId: 'A1', sourceNode: 'NODE_A', type: 'FIRE', priority: 'URGENT', peopleCount: 1, location: 'X',
    });
    assert.equal(result.valid, false);
    assert.ok(result.errors.some((e) => e.includes('priority must be one of')));
  });

  it('rejects peopleCount out of range (too high, too low, non-integer)', () => {
    const base = { messageId: 'A1', sourceNode: 'NODE_A', type: 'FIRE', priority: 'LOW', location: 'X' };

    assert.equal(validatePacket({ ...base, peopleCount: 0 }).valid, false);
    assert.equal(validatePacket({ ...base, peopleCount: 16 }).valid, false);
    assert.equal(validatePacket({ ...base, peopleCount: 2.5 }).valid, false);
    assert.equal(validatePacket({ ...base, peopleCount: 15 }).valid, true); // upper bound inclusive
    assert.equal(validatePacket({ ...base, peopleCount: 1 }).valid, true); // lower bound inclusive
  });

  it('rejects a missing location', () => {
    const result = validatePacket({
      messageId: 'A1', sourceNode: 'NODE_A', type: 'FIRE', priority: 'LOW', peopleCount: 1,
    });
    assert.equal(result.valid, false);
    assert.ok(result.errors.some((e) => e.includes('location')));
  });

  it('rejects a negative hopCount', () => {
    const result = validatePacket({
      messageId: 'A1', sourceNode: 'NODE_A', type: 'FIRE', priority: 'LOW', peopleCount: 1, location: 'X', hopCount: -1,
    });
    assert.equal(result.valid, false);
    assert.ok(result.errors.some((e) => e.includes('hopCount')));
  });

  it('reports every validation error at once, not just the first', () => {
    const result = validatePacket({ messageId: 'A1' }); // missing almost everything
    assert.equal(result.valid, false);
    assert.ok(result.errors.length >= 4);
  });

  it('rejects non-object input without throwing', () => {
    assert.equal(validatePacket(null).valid, false);
    assert.equal(validatePacket(undefined).valid, false);
    assert.equal(validatePacket('a string').valid, false);
    assert.equal(validatePacket(42).valid, false);
    assert.equal(validatePacket([]).valid, false);
  });
});
