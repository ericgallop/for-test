# OpenChess

A full-stack chess platform: play against a built-in AI engine, solve tactics
puzzles matched to your rating, analyze positions, and climb the leaderboard.

## Features

- **Play vs AI** — four difficulty levels (beginner → hard) backed by a
  minimax engine with alpha-beta pruning, piece-square evaluation, and an
  opening book. Local two-player (hot-seat) mode included.
- **Full rules support** — castling, en passant, promotion (with under-promotion),
  check/checkmate/stalemate, fifty-move rule, insufficient material draws.
- **Tactics trainer** — themed puzzles (forks, pins, back-rank mates, endgames…)
  selected near your puzzle rating; daily puzzle; solve streaks; per-theme stats.
- **Ratings** — Elo for both games and puzzles, with K-factor tiers, rating
  history charts, and a leaderboard.
- **Game records** — full move history with SAN, opening detection, PGN export,
  and a paginated archive of finished games.
- **Analysis board** — paste any FEN, get engine evaluation plus best lines,
  and save positions to a study library.
- **Profiles & settings** — public profiles with win/loss splits by color and
  favorite openings; board theme and gameplay preferences.
- **Terminal client** — play the engine straight from your shell (`node src/cli.js`).

## Architecture

```
for-test/
├── backend/            Express REST API
│   ├── server.js       App entry point
│   ├── src/
│   │   ├── chess/      Engine: board, move gen, rules, SAN, minimax AI, openings
│   │   ├── db/         SQLite schema, connection, seeding
│   │   ├── middleware/ Auth (bearer sessions), validation, rate limiting, errors
│   │   ├── routes/     auth, games, users, puzzles, leaderboard, analysis
│   │   ├── services/   Game lifecycle, users, puzzles, Elo, stats
│   │   └── cli.js      Terminal chess client
│   └── tests/          Engine test suite (node:test)
├── frontend/           React 18 + Vite SPA
│   └── src/
│       ├── api/        Fetch client + endpoint wrappers
│       ├── components/ Board, pieces, move history, dialogs, navbar…
│       ├── context/    Auth state
│       ├── hooks/      useChessGame, usePuzzle
│       ├── pages/      Home, lobby, game, puzzles, analysis, leaderboard…
│       └── styles/     Plain CSS, one file per surface
└── data/               Seed data (tactics puzzles)
```

The chess engine is dependency-free JavaScript shared by the API, the
test suite, and the CLI. State lives in SQLite via Node's built-in
`node:sqlite` module (synchronous, transactional, no native deps).
Auth is opaque bearer session tokens stored server-side.

## Getting started

Requires Node 22.5+ (for the built-in `node:sqlite` module).

```bash
# Backend
cd backend
npm install
npm run seed     # demo users, puzzles, a sample game
npm start        # API on http://localhost:3001

# Frontend (second terminal)
cd frontend
npm install
npm run dev      # SPA on http://localhost:5173 (proxies /api)
```

Demo login: `demo` / `password123`.

```bash
# Run the engine test suite
cd backend && npm test

# Play in the terminal
cd backend && node src/cli.js --difficulty hard --color b
```

## API overview

| Area | Endpoints |
| --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Games | `POST /api/games`, `GET /api/games`, `GET /api/games/:id`, `POST /api/games/:id/moves`, `GET /api/games/:id/legal-moves`, `POST /api/games/:id/resign`, `POST /api/games/:id/draw`, `GET /api/games/:id/pgn` |
| Puzzles | `GET /api/puzzles/daily`, `GET /api/puzzles/next`, `GET /api/puzzles/:id`, `POST /api/puzzles/:id/attempts`, `GET /api/puzzles/me/stats`, `GET /api/puzzles/themes` |
| Users | `GET /api/users/:username`, `PATCH /api/users/me`, `GET/PATCH /api/users/me/preferences`, `GET /api/users/me/rating-history`, `GET /api/users/search` |
| Leaderboard | `GET /api/leaderboard`, `GET /api/leaderboard/platform-stats` |
| Analysis | `POST /api/analysis`, `GET/POST /api/analysis/positions`, `DELETE /api/analysis/positions/:id` |

See `docs/API.md` for request/response details.

## License

MIT
