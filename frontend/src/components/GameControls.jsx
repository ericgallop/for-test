/**
 * GameControls.jsx — Resign / draw / export controls plus game status banner.
 */

import { useState } from 'react';
import { gamesApi } from '../api/endpoints';
import { statusLabel } from '../utils/chessUtils';
import '../styles/game-controls.css';

export default function GameControls({ game, isOver, busy, onResign, onDraw }) {
  const [confirmingResign, setConfirmingResign] = useState(false);

  if (!game) return null;

  return (
    <div className="game-controls">
      <div className={`game-controls__status game-controls__status--${game.status}`}>
        {statusLabel(game.status, game.result)}
        {game.opening_name && (
          <span className="game-controls__opening">{game.opening_name}</span>
        )}
      </div>

      {!isOver && (
        <div className="game-controls__actions">
          {confirmingResign ? (
            <>
              <span className="game-controls__confirm-label">Resign?</span>
              <button
                type="button"
                className="btn btn--danger"
                disabled={busy}
                onClick={() => {
                  setConfirmingResign(false);
                  onResign();
                }}
              >
                Yes, resign
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setConfirmingResign(false)}
              >
                No
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn btn--danger-outline"
                disabled={busy}
                onClick={() => setConfirmingResign(true)}
              >
                Resign
              </button>
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={onDraw}
              >
                Offer draw
              </button>
            </>
          )}
        </div>
      )}

      {isOver && (
        <div className="game-controls__actions">
          <a
            className="btn btn--primary"
            href={gamesApi.pgnUrl(game.id)}
            download={`game-${game.id}.pgn`}
          >
            Download PGN
          </a>
        </div>
      )}
    </div>
  );
}
