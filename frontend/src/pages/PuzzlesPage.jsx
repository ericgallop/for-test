/**
 * PuzzlesPage.jsx — Tactics trainer: serves puzzles, accepts moves on a
 * local board, grades attempts, shows streak and per-theme stats.
 */

import { useEffect, useState, useCallback } from 'react';
import Board from '../components/Board';
import { usePuzzle } from '../hooks/usePuzzle';
import { puzzlesApi } from '../api/endpoints';
import { fenToPieces, turnFromFen } from '../utils/chessUtils';
import { formatRatingDelta } from '../utils/formatters';
import '../styles/puzzles.css';

export default function PuzzlesPage() {
  const {
    puzzle, playedMoves, userMovesNeeded, result, loading, error,
    loadNext, loadDaily, playMove, giveUp,
  } = usePuzzle();

  const [themes, setThemes] = useState([]);
  const [selectedTheme, setSelectedTheme] = useState(null);
  const [stats, setStats] = useState(null);
  const [selectedSquare, setSelectedSquare] = useState(null);

  useEffect(() => {
    puzzlesApi.themes().then(({ themes: t }) => setThemes(t)).catch(() => {});
    refreshStats();
    loadNext();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function refreshStats() {
    puzzlesApi.myStats().then(setStats).catch(() => {});
  }

  // Simple two-click move input: select source then destination.
  const handleSquareClick = useCallback((square) => {
    if (!puzzle || result) return;

    const pieces = fenToPieces(puzzle.fen);
    const turn = turnFromFen(puzzle.fen);
    const piece = pieces[square];
    const isOwnPiece = piece
      && ((turn === 'w' && piece === piece.toUpperCase())
        || (turn === 'b' && piece === piece.toLowerCase()));

    if (selectedSquare && square !== selectedSquare) {
      playMove(selectedSquare + square);
      setSelectedSquare(null);
      return;
    }
    if (isOwnPiece) {
      setSelectedSquare(square);
    } else {
      setSelectedSquare(null);
    }
  }, [puzzle, result, selectedSquare, playMove]);

  function handleNext() {
    refreshStats();
    setSelectedSquare(null);
    loadNext(selectedTheme);
  }

  return (
    <div className="puzzles">
      <div className="puzzles__board-column">
        {puzzle ? (
          <>
            <div className="puzzles__prompt">
              <span className="puzzles__turn">
                {turnFromFen(puzzle.fen) === 'w' ? 'White' : 'Black'} to move
              </span>
              <span className="puzzles__theme-badge">{puzzle.theme.replace(/_/g, ' ')}</span>
              <span className="puzzles__difficulty">Rated {puzzle.difficulty}</span>
            </div>
            <Board
              fen={puzzle.fen}
              perspective={turnFromFen(puzzle.fen)}
              selectedSquare={selectedSquare}
              onSquareClick={handleSquareClick}
              disabled={loading || Boolean(result)}
            />
            <div className="puzzles__progress">
              Move {Math.min(playedMoves.length + 1, userMovesNeeded)} of {userMovesNeeded}
            </div>
          </>
        ) : (
          <div className="page-loading">{loading ? 'Loading puzzle…' : error || 'No puzzle'}</div>
        )}

        {result && (
          <div className={`puzzles__result ${result.solved ? 'puzzles__result--solved' : 'puzzles__result--failed'}`}>
            <h3>{result.solved ? '✓ Solved!' : '✗ Not quite'}</h3>
            <p>
              Rating: {result.newPuzzleRating}
              {' '}
              <span className={result.ratingChange >= 0 ? 'up' : 'down'}>
                ({formatRatingDelta(result.ratingChange)})
              </span>
            </p>
            {!result.solved && (
              <p className="puzzles__solution">
                Solution: {result.solution.join(', ')}
              </p>
            )}
            <button type="button" className="btn btn--primary" onClick={handleNext}>
              Next puzzle
            </button>
          </div>
        )}

        {!result && puzzle && (
          <div className="puzzles__actions">
            <button type="button" className="btn" onClick={giveUp} disabled={loading}>
              Show solution
            </button>
            <button type="button" className="btn" onClick={handleNext} disabled={loading}>
              Skip
            </button>
          </div>
        )}
      </div>

      <aside className="puzzles__sidebar">
        <section className="puzzles__panel">
          <h3>Theme</h3>
          <div className="puzzles__themes">
            <button
              type="button"
              className={`puzzles__theme ${selectedTheme === null ? 'puzzles__theme--active' : ''}`}
              onClick={() => setSelectedTheme(null)}
            >
              All
            </button>
            {themes.map((theme) => (
              <button
                key={theme}
                type="button"
                className={`puzzles__theme ${selectedTheme === theme ? 'puzzles__theme--active' : ''}`}
                onClick={() => setSelectedTheme(theme)}
              >
                {theme.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn--block" onClick={loadDaily}>
            🗓 Daily puzzle
          </button>
        </section>

        {stats && (
          <section className="puzzles__panel">
            <h3>Your stats</h3>
            <p className="puzzles__streak">
              🔥 {stats.streak} day streak
            </p>
            <table className="puzzles__stats-table">
              <thead>
                <tr><th>Theme</th><th>Solved</th><th>Tried</th></tr>
              </thead>
              <tbody>
                {stats.byTheme.map((row) => (
                  <tr key={row.theme}>
                    <td>{row.theme.replace(/_/g, ' ')}</td>
                    <td>{row.solved}</td>
                    <td>{row.attempted}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </aside>
    </div>
  );
}
