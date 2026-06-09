# OpenChess API Reference

Base URL: `http://localhost:3001/api`. All bodies are JSON.
Authenticated endpoints require `Authorization: Bearer <token>`.

## Authentication

### POST /auth/register

Create an account. Returns the user and a session token.

Request:

```json
{
  "username": "rook_roller",
  "email": "rook@example.com",
  "password": "atleast8chars",
  "displayName": "Rook Roller"
}
```

Response `201`:

```json
{
  "user": { "id": 7, "username": "rook_roller", "rating": 1200, "puzzle_rating": 1200 },
  "token": "f3a9…"
}
```

Errors: `400` validation, `409` username/email taken, `429` rate limited.

### POST /auth/login

Body: `{ "username": "<username or email>", "password": "…" }`.
Returns the same shape as register. `401` on bad credentials.

### POST /auth/logout

Invalidates the presented token. Returns `{ "ok": true }`.

### GET /auth/me

Returns `{ "user": { … } }` for the current session.

## Games

### POST /games

Start a game.

```json
{
  "mode": "ai",            // ai | local | correspondence
  "aiDifficulty": "medium", // beginner | easy | medium | hard
  "aiColor": "b",          // engine's color; engine moves first if "w"
  "rated": true
}
```

Response `201`: `{ "game": { id, current_fen, status, … } }`

### GET /games?status=active&page=1&pageSize=20

List your games. `status` filter: `active` or `finished`.
Response: `{ games: [...], total, page, pageSize }`.

### GET /games/:id

Returns `{ game, moves }` where `moves` is the ordered ply list with
SAN, UCI, and the FEN after each move.

### POST /games/:id/moves

Body: `{ "move": "Nf3" }` (SAN) or `{ "move": "g1f3" }` (UCI;
promotions like `e7e8q`). In AI games the engine replies in the same
request; the response contains the updated game and full move list.

Errors: `400` illegal move, `403` not a player, `409` not your turn / game over.

### GET /games/:id/legal-moves?square=e2

Legal moves from a square as UCI strings: `{ "square": "e2", "moves": ["e2e3", "e2e4"] }`.

### POST /games/:id/resign — resign immediately.
### POST /games/:id/draw — agree to a draw.
### GET /games/:id/pgn — download the PGN document.

## Puzzles

### GET /puzzles/themes
`{ "themes": ["mate_in_1", "fork", …] }`

### GET /puzzles/daily
Deterministic puzzle of the day (no auth required).

### GET /puzzles/next?theme=fork
Next unseen puzzle within ±200 of your puzzle rating.
The solution is never included; `solutionLength` tells the client
how many plies the line has.

### POST /puzzles/:id/attempts

```json
{ "movesUci": ["d1d8", "f6d8"], "timeSpentMs": 14200 }
```

The solver supplies only their own moves (even plies); opponent replies
are auto-played. Response:

```json
{ "solved": true, "ratingChange": 11, "newPuzzleRating": 1411, "solution": ["d1d8", "f6d8"] }
```

### GET /puzzles/me/stats
Per-theme accuracy plus current daily solve streak.

## Users

### GET /users/:username
Public profile: user, aggregate stats, win/loss split by color,
favorite openings, leaderboard rank.

### PATCH /users/me
Update `displayName`, `bio`, `country`, `avatarColor` (hex).

### GET /users/me/preferences / PATCH /users/me/preferences
Board/UI preferences. Allowed keys: `boardTheme`, `pieceSet`,
`showLegalMoves`, `autoQueen`, `soundEnabled`, `confirmResign`,
`animationSpeed`.

### GET /users/me/rating-history?kind=game|puzzle
Recent rating snapshots for charting.

### GET /users/search?q=prefix
Username prefix search (min 2 chars).

## Leaderboard

### GET /leaderboard?by=rating|puzzle&limit=25
Top players; includes `myRank` when authenticated.

### GET /leaderboard/platform-stats
Counts of users, games, active games, moves, puzzles, attempts.

## Analysis

### POST /analysis

```json
{ "fen": "r1bqkbnr/…", "depth": 3 }
```

Response: `{ status, score, bestMoves: [{ uci, san, score }] }`.
Score is centipawns from white's perspective.

### GET /analysis/positions — your saved positions.
### POST /analysis/positions — `{ name, fen, notes? }`.
### DELETE /analysis/positions/:id

## Errors

All errors share the shape `{ "error": "message", "details": [...]? }`.
`429` responses include `Retry-After`. Validation failures list each
problem in `details`.
