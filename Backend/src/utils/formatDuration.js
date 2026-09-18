/** Formats milliseconds as "Xm Ys" (or "Xh Ym" for anything over an hour), or 'N/A' for null. */
function formatDuration(ms) {
  if (ms === null || ms === undefined || Number.isNaN(ms)) return 'N/A';

  const totalSeconds = Math.round(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m ${seconds}s`;
}

module.exports = { formatDuration };
