const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { parseSqliteTimestamp } = require('../../src/utils/time');

describe('parseSqliteTimestamp', () => {
  it('parses a SQLite CURRENT_TIMESTAMP-style string as UTC', () => {
    const ms = parseSqliteTimestamp('2026-01-01 12:00:00');
    const expected = Date.UTC(2026, 0, 1, 12, 0, 0);
    assert.equal(ms, expected);
  });

  it('does NOT get shifted by the process timezone (the bug this fixes)', () => {
    // Whatever timezone this test happens to run in, the result must match
    // the UTC interpretation exactly - that's the entire point of this
    // helper existing. A naive `new Date(str).getTime()` would drift by
    // the local UTC offset in any non-UTC timezone.
    const ms = parseSqliteTimestamp('2026-06-15 08:30:00');
    const expected = Date.UTC(2026, 5, 15, 8, 30, 0);
    assert.equal(ms, expected);
  });

  it('handles a value that already has a T separator but no zone marker', () => {
    // "...T12:00:00" (no Z, no offset) is NOT enough to be trusted as-is -
    // JS still treats a bare date-time string like this as local time. Must
    // still get forced to UTC just like the space-separated form.
    const ms = parseSqliteTimestamp('2026-01-01T12:00:00');
    assert.equal(ms, Date.UTC(2026, 0, 1, 12, 0, 0));
  });

  it('trusts a value that already has an explicit Z marker, unchanged', () => {
    const ms = parseSqliteTimestamp('2026-01-01T12:00:00Z');
    assert.equal(ms, Date.UTC(2026, 0, 1, 12, 0, 0));
  });

  it('trusts a value that already has an explicit offset, unchanged', () => {
    const ms = parseSqliteTimestamp('2026-01-01T12:00:00+05:30');
    // 12:00 at +05:30 is 06:30 UTC
    assert.equal(ms, Date.UTC(2026, 0, 1, 6, 30, 0));
  });

  it('returns null for null, undefined, or empty input', () => {
    assert.equal(parseSqliteTimestamp(null), null);
    assert.equal(parseSqliteTimestamp(undefined), null);
    assert.equal(parseSqliteTimestamp(''), null);
  });

  it('returns null for an unparseable string instead of throwing', () => {
    assert.equal(parseSqliteTimestamp('not a date'), null);
  });
});

describe('parseSqliteTimestamp - cross-timezone regression test', () => {
  it('produces the exact same, correct result under real, different process timezones', () => {
    // This is the test that would have caught the original bug before it
    // ever shipped. Running only in whatever timezone happens to be local
    // to the machine (as the tests above do) isn't enough - this spawns
    // real child processes under several genuinely different timezones,
    // including non-whole-hour and extreme offsets, and checks they all
    // agree with each other AND with the true UTC value.
    // A real file, passed as its own argv element - not a script string
    // with an embedded path baked into it. That embedding was the actual
    // bug (see the note in printParsedTimestamps.js): on Windows, a path
    // containing spaces/backslashes got mangled by process argument
    // quoting when smuggled inside a bigger `-e` string, which silently
    // crashed the child before it could print anything.
    const scriptPath = path.join(__dirname, '../helpers/printParsedTimestamps.js');

    const timezones = ['UTC', 'America/Los_Angeles', 'Asia/Kolkata', 'Pacific/Kiritimati'];
    const resultsByZone = timezones.map((tz) => {
      let output;
      try {
        output = execFileSync(process.execPath, [scriptPath], {
          env: { ...process.env, TZ: tz },
          encoding: 'utf8',
        });
      } catch (err) {
        throw new Error(
          `Child process failed for TZ=${tz}: ${err.stderr || err.message}`
        );
      }
      return output.trim().split('\n').map(Number);
    });

    const [first, ...rest] = resultsByZone;
    rest.forEach((result, i) => {
      assert.deepEqual(
        result,
        first,
        `Timezone ${timezones[i + 1]} produced a different result than ${timezones[0]} - the UTC fix has regressed`
      );
    });

    // And it's not enough for them to merely agree with each other - they
    // must agree with what UTC actually means.
    assert.equal(first[0], Date.UTC(2026, 5, 15, 8, 30, 0));
    assert.equal(first[1], Date.UTC(2026, 0, 1, 12, 0, 0));
  });
});
