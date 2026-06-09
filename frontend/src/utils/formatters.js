/**
 * formatters.js — Date, duration, and rating display helpers.
 */

export function formatDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString.includes('T') ? isoString : `${isoString}Z`);
  return date.toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString.includes('T') ? isoString : `${isoString}Z`);
  return date.toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function formatDuration(ms) {
  if (ms === null || ms === undefined) return '—';
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export function formatRatingDelta(delta) {
  if (delta > 0) return `+${delta}`;
  return String(delta);
}

export function formatScore(centipawns) {
  if (centipawns === null || centipawns === undefined) return '—';
  if (Math.abs(centipawns) > 50000) {
    return centipawns > 0 ? 'M (white)' : 'M (black)';
  }
  const pawns = (centipawns / 100).toFixed(1);
  return centipawns > 0 ? `+${pawns}` : pawns;
}

export function winRate(wins, total) {
  if (!total) return '—';
  return `${Math.round((wins / total) * 100)}%`;
}
