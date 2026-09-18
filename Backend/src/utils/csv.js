/** Quotes a value if it contains a comma, quote, or newline; doubles internal quotes. */
function escapeCsvValue(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Converts an array of flat objects into a CSV string.
 * `headers`, if given, fixes the column set/order (and guarantees a header
 * row even when `rows` is empty). Otherwise columns are taken from the
 * first row's keys.
 *
 * Uses CRLF line endings for maximum compatibility with Excel on Windows.
 */
function toCsv(rows, headers) {
  const cols = headers || (rows.length > 0 ? Object.keys(rows[0]) : []);
  const headerLine = cols.map(escapeCsvValue).join(',');
  const lines = rows.map((row) => cols.map((col) => escapeCsvValue(row[col])).join(','));
  return [headerLine, ...lines].join('\r\n');
}

module.exports = { toCsv, escapeCsvValue };
