/**
 * HistoryPage.jsx — Finished games with pagination and PGN download links.
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { gamesApi } from '../api/endpoints';
import { formatDateTime } from '../utils/formatters';
import { statusLabel } from '../utils/chessUtils';
import '../styles/history.css';

const PAGE_SIZE = 15;

export default function HistoryPage() {
  const [games, setGames] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    gamesApi.list({ status: 'finished', page, pageSize: PAGE_SIZE })
      .then((data) => {
        if (cancelled) return;
        setGames(data.games);
        setTotal(data.total);
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [page]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="history">
      <h1>Game history</h1>

      {loading ? (
        <div className="page-loading">Loading games…</div>
      ) : games.length === 0 ? (
        <p className="history__empty">
          No finished games yet. <Link to="/play">Play your first game →</Link>
        </p>
      ) : (
        <>
          <table className="history__table">
            <thead>
              <tr>
                <th>Players</th>
                <th>Result</th>
                <th>Opening</th>
                <th>Ended</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {games.map((game) => (
                <tr key={game.id}>
                  <td>
                    <Link to={`/games/${game.id}`}>
                      {game.white_username || `AI (${game.ai_difficulty})`}
                      {' vs '}
                      {game.black_username || `AI (${game.ai_difficulty})`}
                    </Link>
                  </td>
                  <td>
                    <span className="history__result">{game.result}</span>
                    <small>{statusLabel(game.status, game.result)}</small>
                  </td>
                  <td>{game.opening_name || '—'}</td>
                  <td>{formatDateTime(game.ended_at)}</td>
                  <td>
                    <a href={gamesApi.pgnUrl(game.id)} download={`game-${game.id}.pgn`}>
                      PGN
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="history__pagination">
            <button
              type="button"
              className="btn"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              ← Previous
            </button>
            <span>Page {page} of {totalPages}</span>
            <button
              type="button"
              className="btn"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Next →
            </button>
          </div>
        </>
      )}
    </div>
  );
}
