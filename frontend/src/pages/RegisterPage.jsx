/**
 * RegisterPage.jsx — Account creation form with inline validation.
 */

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../styles/auth.css';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: '', email: '', password: '', confirm: '', displayName: '',
  });
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  function update(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }

  function validate() {
    const problems = [];
    if (!/^[a-zA-Z0-9_-]{3,24}$/.test(form.username)) {
      problems.push('Username must be 3-24 characters: letters, digits, _ or -');
    }
    if (form.password.length < 8) {
      problems.push('Password must be at least 8 characters');
    }
    if (form.password !== form.confirm) {
      problems.push('Passwords do not match');
    }
    return problems;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    const problems = validate();
    setFieldErrors(problems);
    if (problems.length > 0) return;

    setSubmitting(true);
    try {
      await register({
        username: form.username,
        email: form.email,
        password: form.password,
        displayName: form.displayName || undefined,
      });
      navigate('/play');
    } catch (err) {
      setError(err.message);
      if (err.details) setFieldErrors(err.details);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h2>Create your account</h2>

        {error && <div className="auth-card__error">{error}</div>}
        {fieldErrors.length > 0 && (
          <ul className="auth-card__field-errors">
            {fieldErrors.map((problem) => <li key={problem}>{problem}</li>)}
          </ul>
        )}

        <label htmlFor="reg-username">
          Username
          <input
            id="reg-username"
            type="text"
            value={form.username}
            onChange={update('username')}
            autoComplete="username"
            required
          />
        </label>

        <label htmlFor="reg-email">
          Email
          <input
            id="reg-email"
            type="email"
            value={form.email}
            onChange={update('email')}
            autoComplete="email"
            required
          />
        </label>

        <label htmlFor="reg-display">
          Display name (optional)
          <input
            id="reg-display"
            type="text"
            value={form.displayName}
            onChange={update('displayName')}
            maxLength={50}
          />
        </label>

        <label htmlFor="reg-password">
          Password
          <input
            id="reg-password"
            type="password"
            value={form.password}
            onChange={update('password')}
            autoComplete="new-password"
            required
          />
        </label>

        <label htmlFor="reg-confirm">
          Confirm password
          <input
            id="reg-confirm"
            type="password"
            value={form.confirm}
            onChange={update('confirm')}
            autoComplete="new-password"
            required
          />
        </label>

        <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Sign up'}
        </button>

        <p className="auth-card__footer">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}
