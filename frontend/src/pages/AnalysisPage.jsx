/**
 * AnalysisPage.jsx — Paste a FEN, get engine evaluation and best moves,
 * and manage a library of saved positions.
 */

import { useEffect, useState } from 'react';
import Board from '../components/Board';
import { analysisApi } from '../api/endpoints';
import { formatScore } from '../utils/formatters';
import '../styles/analysis.css';

const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export default function AnalysisPage() {
  const [fen, setFen] = useState(STARTING_FEN);
  const [fenInput, setFenInput] = useState(STARTING_FEN);
  const [analysis, setAnalysis] = useState(null);
  const [positions, setPositions] = useState([]);
  const [saveName, setSaveName] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    refreshPositions();
  }, []);

  function refreshPositions() {
    analysisApi.positions()
      .then(({ positions: p }) => setPositions(p))
      .catch(() => {});
  }

  function loadFen() {
    setError(null);
    setAnalysis(null);
    setFen(fenInput.trim());
  }

  async function analyze() {
    setAnalyzing(true);
    setError(null);
    try {
      const result = await analysisApi.analyze(fen, 3);
      setAnalysis(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  }

  async function savePosition() {
    if (!saveName.trim()) {
      setError('Give the position a name before saving');
      return;
    }
    try {
      await analysisApi.savePosition({ name: saveName.trim(), fen });
      setSaveName('');
      refreshPositions();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deletePosition(id) {
    try {
      await analysisApi.deletePosition(id);
      refreshPositions();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="analysis">
      <div className="analysis__board-column">
        <Board fen={fen} perspective="w" />

        <div className="analysis__fen-row">
          <input
            type="text"
            className="analysis__fen-input"
            value={fenInput}
            onChange={(e) => setFenInput(e.target.value)}
            placeholder="Paste a FEN string"
            aria-label="FEN input"
          />
          <button type="button" className="btn" onClick={loadFen}>Load</button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={analyze}
            disabled={analyzing}
          >
            {analyzing ? 'Analyzing…' : 'Analyze'}
          </button>
        </div>

        {error && <div className="analysis__error">{error}</div>}

        {analysis && (
          <div className="analysis__results">
            <div className="analysis__score">
              Evaluation: <strong>{formatScore(analysis.score)}</strong>
              <span className="analysis__status">({analysis.status})</span>
            </div>
            <ol className="analysis__lines">
              {analysis.bestMoves.map((move) => (
                <li key={move.uci}>
                  <strong>{move.san}</strong>
                  <span className="analysis__line-score">{formatScore(move.score)}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      <aside className="analysis__sidebar">
        <section className="analysis__panel">
          <h3>Save this position</h3>
          <div className="analysis__save-row">
            <input
              type="text"
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder="Position name"
              maxLength={80}
            />
            <button type="button" className="btn" onClick={savePosition}>Save</button>
          </div>
        </section>

        <section className="analysis__panel">
          <h3>Saved positions</h3>
          {positions.length === 0 ? (
            <p className="analysis__empty">Nothing saved yet.</p>
          ) : (
            <ul className="analysis__positions">
              {positions.map((position) => (
                <li key={position.id}>
                  <button
                    type="button"
                    className="analysis__position-load"
                    onClick={() => {
                      setFen(position.fen);
                      setFenInput(position.fen);
                      setAnalysis(null);
                    }}
                  >
                    {position.name}
                  </button>
                  <button
                    type="button"
                    className="analysis__position-delete"
                    onClick={() => deletePosition(position.id)}
                    aria-label={`Delete ${position.name}`}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}
