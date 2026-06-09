/**
 * LeaderboardPage.jsx — Top players ranked by game or puzzle rating.
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { leaderboardApi } from '../api/endpoints';
import { winRate } from '../utils/formatters';
import '../styles/leaderboard.css';

export default function LeaderboardPage() {
  const [by, setBy] = useState('rating');
  const [players, setPlayers] = useState([]);
  const [myRank, setMyRank] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    leaderboardApi.top(by, 50)
      .then((data) => {
        if (cancelled) return;
        setPlayers(data.players);
        setMyRank(data.myRank);
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [by]);

  return (
    <div className="leaderboard">
      <header className="leaderboard__header">
        <h1>Leaderboard</h1>
        <div className="leaderboard__tabs">
          <button
            type="button"
            className={`leaderboard__tab ${by === 'rating' ? 'leaderboard__tab--active' : ''}`}
            onClick={() => setBy('rating')}
          >
            Game rating
          </button>
          <button
            type="button"
            className={`leaderboard__tab ${by === 'puzzle' ? 'leaderboard__tab--active' : ''}`}
            onClick={() => setBy('puzzle')}
          >
            Puzzle rating
          </button>
        </div>
        {myRank && <p className="leaderboard__my-rank">Your rank: #{myRank}</p>}
      </header>

      {loading ? (
        <div className="page-loading">Loading rankings…</div>
      ) : (
        <table className="leaderboard__table">
          <thead>
            <tr>
              <th>#</th>
              <th>Player</th>
              <th>{by === 'puzzle' ? 'Puzzle rating' : 'Rating'}</th>
              <th>Games</th>
              <th>Win rate</th>
              <th>Country</th>
            </tr>
          </thead>
          <tbody>
            {players.map((player, i) => (
              <tr key={player.id} className={i < 3 ? `leaderboard__row--top${i + 1}` : ''}>
                <td className="leaderboard__rank">{i + 1}</td>
                <td>
                  <Link to={`/players/${player.username}`} className="leaderboard__player">
                    <span
                      className="leaderboard__avatar"
                      style={{ backgroundColor: player.avatar_color }}
                    >
                      {player.username[0].toUpperCase()}
                    </span>
                    <span>
                      <strong>{player.display_name || player.username}</strong>
                      <small>@{player.username}</small>
                    </span>
                  </Link>
                </td>
                <td className="leaderboard__rating">
                  {by === 'puzzle' ? player.puzzle_rating : player.rating}
                </td>
                <td>{player.games_played}</td>
                <td>{winRate(player.wins, player.games_played)}</td>
                <td>{player.country || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
