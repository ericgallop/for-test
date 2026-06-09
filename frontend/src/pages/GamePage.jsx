/**
 * GamePage.jsx — The main play screen: board, clocks area, move history,
 * captured pieces, and game controls.
 */

import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import Board from '../components/Board';
import MoveHistory from '../components/MoveHistory';
import GameControls from '../components/GameControls';
import CapturedPieces from '../components/CapturedPieces';
import PromotionDialog from '../components/PromotionDialog';
import { useChessGame } from '../hooks/useChessGame';
import { useAuth } from '../context/AuthContext';
import { turnFromFen } from '../utils/chessUtils';
import '../styles/game-page.css';

export default function GamePage() {
  const { id } = useParams();
  const { user } = useAuth();
  const {
    game,
    moves,
    selectedSquare,
    legalTargets,
    pendingPromotion,
    error,
    busy,
    isOver,
    handleSquareClick,
    completePromotion,
    cancelPromotion,
    resign,
    offerDraw,
  } = useChessGame(parseInt(id, 10));

  const perspective = useMemo(() => {
    if (!game || !user) return 'w';
    if (game.black_player_id === user.id && game.white_player_id !== user.id) {
      return 'b';
    }
    return 'w';
  }, [game, user]);

  const lastMoveUci = moves.length > 0 ? moves[moves.length - 1].uci : null;

  if (!game) {
    return <div className="page-loading">{error || 'Loading game…'}</div>;
  }

  const turn = turnFromFen(game.current_fen);

  return (
    <div className="game-page">
      <div className="game-page__board-column">
        <div className="game-page__opponent">
          <span className="game-page__player-name">
            {perspective === 'w'
              ? (game.black_username || `AI (${game.ai_difficulty})`)
              : (game.white_username || `AI (${game.ai_difficulty})`)}
          </span>
          {!isOver && turn !== perspective && (
            <span className="game-page__thinking">thinking…</span>
          )}
          <CapturedPieces fen={game.current_fen} side={perspective === 'w' ? 'b' : 'w'} />
        </div>

        <Board
          fen={game.current_fen}
          perspective={perspective}
          selectedSquare={selectedSquare}
          legalTargets={legalTargets}
          lastMoveUci={lastMoveUci}
          onSquareClick={handleSquareClick}
          disabled={busy || isOver}
        />

        <div className="game-page__self">
          <span className="game-page__player-name">
            {user ? user.username : 'You'}
          </span>
          <CapturedPieces fen={game.current_fen} side={perspective} />
        </div>

        {error && <div className="game-page__error">{error}</div>}
      </div>

      <aside className="game-page__sidebar">
        <GameControls
          game={game}
          isOver={isOver}
          busy={busy}
          onResign={resign}
          onDraw={offerDraw}
        />
        <h3 className="game-page__moves-title">Moves</h3>
        <MoveHistory moves={moves} />
      </aside>

      {pendingPromotion && (
        <PromotionDialog
          color={turn}
          onChoose={completePromotion}
          onCancel={cancelPromotion}
        />
      )}
    </div>
  );
}
