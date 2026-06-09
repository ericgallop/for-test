/**
 * RatingChart.jsx — Minimal inline SVG sparkline of rating history.
 */

import { useMemo } from 'react';
import '../styles/rating-chart.css';

export default function RatingChart({ history, width = 480, height = 120 }) {
  // History arrives most-recent-first; chart oldest-to-newest.
  const points = useMemo(() => {
    const ratings = [...history].reverse().map((h) => h.rating);
    if (ratings.length < 2) return null;

    const min = Math.min(...ratings);
    const max = Math.max(...ratings);
    const range = Math.max(max - min, 50);
    const padding = 8;

    return ratings.map((rating, i) => {
      const x = padding + (i / (ratings.length - 1)) * (width - padding * 2);
      const y = height - padding - ((rating - min) / range) * (height - padding * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
  }, [history, width, height]);

  if (!points) {
    return (
      <div className="rating-chart rating-chart--empty">
        Play more rated games to see your rating trend.
      </div>
    );
  }

  const latest = history[0];
  const oldest = history[history.length - 1];
  const trend = latest.rating - oldest.rating;

  return (
    <div className="rating-chart">
      <div className="rating-chart__header">
        <span className="rating-chart__current">{latest.rating}</span>
        <span className={`rating-chart__trend ${trend >= 0 ? 'up' : 'down'}`}>
          {trend >= 0 ? '▲' : '▼'} {Math.abs(trend)}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="rating-chart__svg"
        preserveAspectRatio="none"
        role="img"
        aria-label="Rating history chart"
      >
        <polyline
          points={points.join(' ')}
          fill="none"
          strokeWidth="2"
          className="rating-chart__line"
        />
      </svg>
    </div>
  );
}
