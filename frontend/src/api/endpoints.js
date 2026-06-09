/**
 * endpoints.js — Typed-ish wrappers around every backend endpoint.
 */

import { api } from './client';

// --- Auth ---
export const authApi = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout', {}),
  me: () => api.get('/auth/me'),
};

// --- Games ---
export const gamesApi = {
  create: (options) => api.post('/games', options),
  list: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return api.get(`/games${query ? `?${query}` : ''}`);
  },
  get: (id) => api.get(`/games/${id}`),
  move: (id, move) => api.post(`/games/${id}/moves`, { move }),
  legalMoves: (id, square) => api.get(`/games/${id}/legal-moves?square=${square}`),
  resign: (id) => api.post(`/games/${id}/resign`, {}),
  draw: (id) => api.post(`/games/${id}/draw`, {}),
  pgnUrl: (id) => `/api/games/${id}/pgn`,
};

// --- Users ---
export const usersApi = {
  profile: (username) => api.get(`/users/${username}`),
  updateMe: (data) => api.patch('/users/me', data),
  preferences: () => api.get('/users/me/preferences'),
  updatePreferences: (prefs) => api.patch('/users/me/preferences', prefs),
  ratingHistory: (kind = 'game') => api.get(`/users/me/rating-history?kind=${kind}`),
  search: (q) => api.get(`/users/search?q=${encodeURIComponent(q)}`),
};

// --- Puzzles ---
export const puzzlesApi = {
  themes: () => api.get('/puzzles/themes'),
  daily: () => api.get('/puzzles/daily'),
  next: (theme = null) => api.get(`/puzzles/next${theme ? `?theme=${theme}` : ''}`),
  get: (id) => api.get(`/puzzles/${id}`),
  submit: (id, movesUci, timeSpentMs) => api.post(`/puzzles/${id}/attempts`, { movesUci, timeSpentMs }),
  myStats: () => api.get('/puzzles/me/stats'),
};

// --- Leaderboard ---
export const leaderboardApi = {
  top: (by = 'rating', limit = 25) => api.get(`/leaderboard?by=${by}&limit=${limit}`),
  platformStats: () => api.get('/leaderboard/platform-stats'),
};

// --- Analysis ---
export const analysisApi = {
  analyze: (fen, depth) => api.post('/analysis', { fen, depth }),
  positions: () => api.get('/analysis/positions'),
  savePosition: (data) => api.post('/analysis/positions', data),
  deletePosition: (id) => api.delete(`/analysis/positions/${id}`),
};
