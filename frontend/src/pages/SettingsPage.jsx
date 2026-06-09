/**
 * SettingsPage.jsx — Profile editing and board/UI preferences.
 */

import { useEffect, useState } from 'react';
import { usersApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import '../styles/settings.css';

const BOARD_THEMES = ['classic', 'green', 'blue', 'walnut'];
const ANIMATION_SPEEDS = ['off', 'fast', 'normal', 'slow'];

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState({
    displayName: '', bio: '', country: '', avatarColor: '#4f46e5',
  });
  const [prefs, setPrefs] = useState({
    boardTheme: 'classic',
    showLegalMoves: true,
    autoQueen: false,
    soundEnabled: true,
    confirmResign: true,
    animationSpeed: 'normal',
  });
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (user) {
      setProfile({
        displayName: user.display_name || '',
        bio: user.bio || '',
        country: user.country || '',
        avatarColor: user.avatar_color || '#4f46e5',
      });
    }
    usersApi.preferences()
      .then(({ preferences }) => setPrefs((p) => ({ ...p, ...preferences })))
      .catch(() => {});
  }, [user]);

  async function saveProfile(e) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await usersApi.updateMe(profile);
      await refreshUser();
      setMessage('Profile saved');
    } catch (err) {
      setError(err.message);
    }
  }

  async function savePrefs(updates) {
    const next = { ...prefs, ...updates };
    setPrefs(next);
    try {
      await usersApi.updatePreferences(updates);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="settings">
      <h1>Settings</h1>
      {message && <div className="settings__message">{message}</div>}
      {error && <div className="settings__error">{error}</div>}

      <form className="settings__panel" onSubmit={saveProfile}>
        <h2>Profile</h2>

        <label htmlFor="set-display">
          Display name
          <input
            id="set-display"
            type="text"
            value={profile.displayName}
            onChange={(e) => setProfile({ ...profile, displayName: e.target.value })}
            maxLength={50}
          />
        </label>

        <label htmlFor="set-bio">
          Bio
          <textarea
            id="set-bio"
            value={profile.bio}
            onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
            maxLength={500}
            rows={3}
          />
        </label>

        <label htmlFor="set-country">
          Country
          <input
            id="set-country"
            type="text"
            value={profile.country}
            onChange={(e) => setProfile({ ...profile, country: e.target.value })}
            maxLength={60}
          />
        </label>

        <label htmlFor="set-avatar">
          Avatar color
          <input
            id="set-avatar"
            type="color"
            value={profile.avatarColor}
            onChange={(e) => setProfile({ ...profile, avatarColor: e.target.value })}
          />
        </label>

        <button type="submit" className="btn btn--primary">Save profile</button>
      </form>

      <section className="settings__panel">
        <h2>Board &amp; gameplay</h2>

        <label htmlFor="set-theme">
          Board theme
          <select
            id="set-theme"
            value={prefs.boardTheme}
            onChange={(e) => savePrefs({ boardTheme: e.target.value })}
          >
            {BOARD_THEMES.map((theme) => (
              <option key={theme} value={theme}>{theme}</option>
            ))}
          </select>
        </label>

        <label htmlFor="set-animation">
          Animation speed
          <select
            id="set-animation"
            value={prefs.animationSpeed}
            onChange={(e) => savePrefs({ animationSpeed: e.target.value })}
          >
            {ANIMATION_SPEEDS.map((speed) => (
              <option key={speed} value={speed}>{speed}</option>
            ))}
          </select>
        </label>

        <label className="settings__checkbox">
          <input
            type="checkbox"
            checked={prefs.showLegalMoves}
            onChange={(e) => savePrefs({ showLegalMoves: e.target.checked })}
          />
          Show legal move hints
        </label>

        <label className="settings__checkbox">
          <input
            type="checkbox"
            checked={prefs.autoQueen}
            onChange={(e) => savePrefs({ autoQueen: e.target.checked })}
          />
          Always promote to queen
        </label>

        <label className="settings__checkbox">
          <input
            type="checkbox"
            checked={prefs.soundEnabled}
            onChange={(e) => savePrefs({ soundEnabled: e.target.checked })}
          />
          Sound effects
        </label>

        <label className="settings__checkbox">
          <input
            type="checkbox"
            checked={prefs.confirmResign}
            onChange={(e) => savePrefs({ confirmResign: e.target.checked })}
          />
          Confirm before resigning
        </label>
      </section>
    </div>
  );
}
