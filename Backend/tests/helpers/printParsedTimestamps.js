// Invoked as a real file path by tests/unit/time.test.js's cross-timezone
// regression test - deliberately NOT embedded as a string into a `node -e`
// argument, because passing a big script string containing an embedded
// absolute path (with spaces/backslashes on Windows) through process
// argument quoting is fragile and platform-dependent. A plain file path
// passed as its own argv element has no such problem on any platform.
const { parseSqliteTimestamp } = require('../../src/utils/time');

console.log(parseSqliteTimestamp('2026-06-15 08:30:00'));
console.log(parseSqliteTimestamp('2026-01-01T12:00:00'));
