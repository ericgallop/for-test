/**
 * Navbar.jsx — Top navigation with auth-aware links.
 */

import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../styles/navbar.css';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <nav className="navbar">
      <Link to="/" className="navbar__brand">
        <span className="navbar__logo">♞</span> OpenChess
      </Link>

      <div className="navbar__links">
        <NavLink to="/play" className="navbar__link">Play</NavLink>
        <NavLink to="/puzzles" className="navbar__link">Puzzles</NavLink>
        <NavLink to="/analysis" className="navbar__link">Analysis</NavLink>
        <NavLink to="/leaderboard" className="navbar__link">Leaderboard</NavLink>
      </div>

      <div className="navbar__auth">
        {user ? (
          <>
            <NavLink to={`/players/${user.username}`} className="navbar__user">
              <span
                className="navbar__avatar"
                style={{ backgroundColor: user.avatar_color }}
              >
                {user.username[0].toUpperCase()}
              </span>
              <span className="navbar__username">{user.username}</span>
              <span className="navbar__rating">{user.rating}</span>
            </NavLink>
            <NavLink to="/settings" className="navbar__link" aria-label="Settings">⚙</NavLink>
            <button type="button" className="navbar__logout" onClick={handleLogout}>
              Log out
            </button>
          </>
        ) : (
          <>
            <NavLink to="/login" className="navbar__link">Log in</NavLink>
            <NavLink to="/register" className="btn btn--primary navbar__cta">
              Sign up
            </NavLink>
          </>
        )}
      </div>
    </nav>
  );
}
