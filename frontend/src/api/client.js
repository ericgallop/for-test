/**
 * client.js — Thin fetch wrapper with auth token handling.
 */

const BASE_URL = '/api';

let authToken = localStorage.getItem('chess_token') || null;

export function setToken(token) {
  authToken = token;
  if (token) {
    localStorage.setItem('chess_token', token);
  } else {
    localStorage.removeItem('chess_token');
  }
}

export function getToken() {
  return authToken;
}

export class ApiClientError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.details = details;
  }
}

async function request(method, path, body = null) {
  const headers = { Accept: 'application/json' };
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  if (body !== null) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });

  if (response.status === 204) return null;

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    const message = isJson && payload.error ? payload.error : `Request failed (${response.status})`;
    const details = isJson ? payload.details : undefined;
    if (response.status === 401) setToken(null);
    throw new ApiClientError(response.status, message, details);
  }

  return payload;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  patch: (path, body) => request('PATCH', path, body),
  delete: (path) => request('DELETE', path),
};
