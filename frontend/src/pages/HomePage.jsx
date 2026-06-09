/**
 * HomePage.jsx — Landing page with platform stats and quick actions.
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { leaderboardApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import '../styles/home.css';

export default function HomePage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let cancelled = false;
    leaderboardApi.platformStats()
      .then((data) => { if (!cancelled) setStats(data); })
      .catch(() => { /* stats are decorative */ });
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="home">
      <section className="home__hero">
        <h1>Play chess. Train tactics. Track your progress.</h1>
        <p className="home__subtitle">
          Challenge the built-in engine at four difficulty levels, solve daily
          puzzles, and climb the leaderboard.
        </p>
        <div className="home__cta">
          {user ? (
            <>
              <Link to="/play" className="btn btn--primary btn--large">Play now</Link>
              <Link to="/puzzles" className="btn btn--large">Solve puzzles</Link>
            </>
          ) : (
            <>
              <Link to="/register" className="btn btn--primary btn--large">Create free account</Link>
              <Link to="/login" className="btn btn--large">Log in</Link>
            </>
          )}
        </div>
      </section>

      {stats && (
        <section className="home__stats">
          <div className="home__stat">
            <span className="home__stat-value">{stats.users.toLocaleString()}</span>
            <span className="home__stat-label">Players</span>
          </div>
          <div className="home__stat">
            <span className="home__stat-value">{stats.games.toLocaleString()}</span>
            <span className="home__stat-label">Games played</span>
          </div>
          <div className="home__stat">
            <span className="home__stat-value">{stats.moves.toLocaleString()}</span>
            <span className="home__stat-label">Moves made</span>
          </div>
          <div className="home__stat">
            <span className="home__stat-value">{stats.puzzles.toLocaleString()}</span>
            <span className="home__stat-label">Puzzles</span>
          </div>
        </section>
      )}

      <section className="home__features">
        <div className="home__feature">
          <h3>♟ Versus AI</h3>
          <p>
            Four difficulty levels from beginner to hard, backed by a minimax
            engine with an opening book. Beginners get forgiving play; experts
            get a real fight.
          </p>
        </div>
        <div className="home__feature">
          <h3>🧩 Tactics trainer</h3>
          <p>
            Puzzles matched to your rating across ten themes — forks, pins,
            back-rank mates and more. Keep your daily streak alive.
          </p>
        </div>
        <div className="home__feature">
          <h3>📈 Ratings &amp; stats</h3>
          <p>
            Elo ratings for games and puzzles, win-rate breakdowns by color,
            favorite openings, and full rating history charts.
          </p>
        </div>
        <div className="home__feature">
          <h3>🔬 Analysis board</h3>
          <p>
            Paste any FEN, get engine evaluation and best moves, and save
            positions to your study library.
          </p>
        </div>
      </section>
    </div>
  );
}
