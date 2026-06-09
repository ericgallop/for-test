/**
 * LobbyPage.jsx — Start a new game (mode, difficulty, color, time control)
 * and resume active games.
 */

import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { gamesApi } from '../api/endpoints';
import { formatDateTime } from '../utils/formatters';
import { statusLabel } from '../utils/chessUtils';
import '../styles/lobby.css';

const DIFFICULTIES = [
  { id: 'beginner', label: 'Beginner', blurb: 'Forgiving; makes frequent mistakes' },
  { id: 'easy', label: 'Easy', blurb: 'Casual play with occasional slips' },
  { id: 'medium', label: 'Medium', blurb: 'Solid club-level moves' },
  { id: 'hard', label: 'Hard', blurb: 'Deep search; punishes inaccuracy' },
];

export default function LobbyPage() {
  const navigate = useNavigate();
  const [difficulty, setDifficulty] = useState('medium');
  const [color, setColor] = useState('w');
  const [mode, setMode] = useState('ai');
  const [activeGames, setActiveGames] = useState([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    gamesApi.list({ status: 'active' })
      .then((data) => { if (!cancelled) setActiveGames(data.games); })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, []);

  async function startGame() {
    setCreating(true);
    setError(null);
    try {
      const { game } = await gamesApi.create({
        mode,
        aiDifficulty: difficulty,
        aiColor: color === 'w' ? 'b' : 'w', // engine takes the other side
      });
      navigate(`/games/${game.id}`);
    } catch (err) {
      setError(err.message);
      setCreating(false);
    }
  }

  return (
    <div className="lobby">
      <h1>Start a game</h1>
      {error && <div className="lobby__error">{error}</div>}

      <section className="lobby__panel">
        <h2>Mode</h2>
        <div className="lobby__options">
          <button
            type="button"
            className={`lobby__option ${mode === 'ai' ? 'lobby__option--active' : ''}`}
            onClick={() => setMode('ai')}
          >
            <strong>vs Computer</strong>
            <span>Play against the built-in engine</span>
          </button>
          <button
            type="button"
            className={`lobby__option ${mode === 'local' ? 'lobby__option--active' : ''}`}
            onClick={() => setMode('local')}
          >
            <strong>Local two-player</strong>
            <span>Pass and play on this device</span>
          </button>
        </div>
      </section>

      {mode === 'ai' && (
        <>
          <section className="lobby__panel">
            <h2>Difficulty</h2>
            <div className="lobby__options">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={`lobby__option ${difficulty === d.id ? 'lobby__option--active' : ''}`}
                  onClick={() => setDifficulty(d.id)}
                >
                  <strong>{d.label}</strong>
                  <span>{d.blurb}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="lobby__panel">
            <h2>Your color</h2>
            <div className="lobby__options lobby__options--inline">
              <button
                type="button"
                className={`lobby__option ${color === 'w' ? 'lobby__option--active' : ''}`}
                onClick={() => setColor('w')}
              >
                ♔ White
              </button>
              <button
                type="button"
                className={`lobby__option ${color === 'b' ? 'lobby__option--active' : ''}`}
                onClick={() => setColor('b')}
              >
                ♚ Black
              </button>
            </div>
          </section>
        </>
      )}

      <button
        type="button"
        className="btn btn--primary btn--large lobby__start"
        onClick={startGame}
        disabled={creating}
      >
        {creating ? 'Starting…' : 'Start game'}
      </button>

      <section className="lobby__active">
        <h2>Your active games</h2>
        {activeGames.length === 0 ? (
          <p className="lobby__empty">No active games. Start one above!</p>
        ) : (
          <ul className="lobby__game-list">
            {activeGames.map((game) => (
              <li key={game.id}>
                <Link to={`/games/${game.id}`} className="lobby__game">
                  <span className="lobby__game-players">
                    {game.white_username || `AI (${game.ai_difficulty})`}
                    {' vs '}
                    {game.black_username || `AI (${game.ai_difficulty})`}
                  </span>
                  <span className="lobby__game-status">
                    {statusLabel(game.status, game.result)}
                  </span>
                  <span className="lobby__game-date">
                    {formatDateTime(game.started_at)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link to="/history" className="lobby__history-link">View finished games →</Link>
      </section>
    </div>
  );
}
