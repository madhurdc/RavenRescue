/**
 * SQLite's CURRENT_TIMESTAMP produces "YYYY-MM-DD HH:MM:SS" in UTC, but with
 * no timezone marker. `new Date(...)` on a string like that is treated as
 * LOCAL time by JS engines, which silently shifts every comparison by the
 * server's UTC offset. This normalizes it to real UTC before parsing.
 *
 * Only a value that already carries an explicit zone marker (a trailing
 * `Z` or a `+HH:MM`/`-HH:MM` offset) is trusted as-is. A value merely
 * *containing* a `T` is not enough — "2026-01-01T12:00:00" has a `T` but
 * no zone marker, and JS would still silently parse it as local time.
 *
 * Returns epoch milliseconds, or null if the value is missing/unparseable.
 */
function parseSqliteTimestamp(value) {
  if (!value) return null;
  const hasExplicitZone = /Z$|[+-]\d{2}:?\d{2}$/.test(value);
  const iso = hasExplicitZone ? value : `${value.replace(' ', 'T')}Z`;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

module.exports = { parseSqliteTimestamp };
