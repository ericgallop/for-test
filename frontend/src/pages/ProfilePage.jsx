/**
 * ProfilePage.jsx — Public player profile: stats, color breakdown,
 * favorite openings, rating chart (own profile only).
 */

import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { usersApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import RatingChart from '../components/RatingChart';
import { winRate } from '../utils/formatters';
import { formatDate } from '../utils/formatters';
import '../styles/profile.css';

export default function ProfilePage() {
  const { username } = useParams();
  const { user: me } = useAuth();
  const [profile, setProfile] = useState(null);
  const [ratingHistory, setRatingHistory] = useState(null);
  const [error, setError] = useState(null);

  const isOwnProfile = me && me.username === username;

  useEffect(() => {
    let cancelled = false;
    setProfile(null);
    setError(null);

    usersApi.profile(username)
      .then((data) => { if (!cancelled) setProfile(data); })
      .catch((err) => { if (!cancelled) setError(err.message); });

    return () => { cancelled = true; };
  }, [username]);

  useEffect(() => {
    if (!isOwnProfile) return;
    usersApi.ratingHistory('game')
      .then(({ history }) => setRatingHistory(history))
      .catch(() => {});
  }, [isOwnProfile]);

  if (error) return <div className="page-loading">{error}</div>;
  if (!profile) return <div className="page-loading">Loading profile…</div>;

  const { user, stats, breakdown, openings, rank } = profile;

  return (
    <div className="profile">
      <header className="profile__header">
        <span
          className="profile__avatar"
          style={{ backgroundColor: user.avatar_color }}
        >
          {user.username[0].toUpperCase()}
        </span>
        <div>
          <h1>{user.display_name || user.username}</h1>
          <p className="profile__meta">
            @{user.username}
            {user.country && ` · ${user.country}`}
            {` · joined ${formatDate(user.created_at)}`}
            {rank && ` · rank #${rank}`}
          </p>
          {user.bio && <p className="profile__bio">{user.bio}</p>}
        </div>
        <div className="profile__ratings">
          <div className="profile__rating-box">
            <span className="profile__rating-value">{user.rating}</span>
            <span className="profile__rating-label">Game rating</span>
          </div>
          <div className="profile__rating-box">
            <span className="profile__rating-value">{user.puzzle_rating}</span>
            <span className="profile__rating-label">Puzzle rating</span>
          </div>
        </div>
      </header>

      <section className="profile__stats-grid">
        <div className="profile__stat">
          <strong>{stats.totalGames}</strong> games
        </div>
        <div className="profile__stat">
          <strong>{stats.wins}</strong> wins
        </div>
        <div className="profile__stat">
          <strong>{stats.draws}</strong> draws
        </div>
        <div className="profile__stat">
          <strong>{stats.losses}</strong> losses
        </div>
        <div className="profile__stat">
          <strong>{winRate(stats.wins, stats.totalGames)}</strong> win rate
        </div>
        <div className="profile__stat">
          <strong>{stats.puzzlesSolved}</strong>/{stats.puzzlesAttempted} puzzles
        </div>
      </section>

      {isOwnProfile && ratingHistory && (
        <section className="profile__section">
          <h2>Rating history</h2>
          <RatingChart history={ratingHistory} />
        </section>
      )}

      <div className="profile__columns">
        <section className="profile__section">
          <h2>By color</h2>
          <table className="profile__table">
            <thead>
              <tr><th></th><th>Games</th><th>Wins</th><th>Draws</th></tr>
            </thead>
            <tbody>
              <tr>
                <td>♔ White</td>
                <td>{breakdown.asWhite.games || 0}</td>
                <td>{breakdown.asWhite.wins || 0}</td>
                <td>{breakdown.asWhite.draws || 0}</td>
              </tr>
              <tr>
                <td>♚ Black</td>
                <td>{breakdown.asBlack.games || 0}</td>
                <td>{breakdown.asBlack.wins || 0}</td>
                <td>{breakdown.asBlack.draws || 0}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="profile__section">
          <h2>Favorite openings</h2>
          {openings.length === 0 ? (
            <p>No completed games yet.</p>
          ) : (
            <ul className="profile__openings">
              {openings.map((opening) => (
                <li key={opening.opening_name}>
                  <span>{opening.opening_name}</span>
                  <span className="profile__opening-record">
                    {opening.games} games · {opening.wins} wins
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
