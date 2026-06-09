/**
 * Board.jsx — Renders the 8x8 chess board with pieces, selection highlights,
 * legal move hints, and last-move indication.
 */

import { useMemo } from 'react';
import Square from './Square';
import { fenToPieces, orderedSquares } from '../utils/chessUtils';
import '../styles/board.css';

export default function Board({
  fen,
  perspective = 'w',
  selectedSquare = null,
  legalTargets = [],
  lastMoveUci = null,
  onSquareClick = () => {},
  disabled = false,
}) {
  const pieces = useMemo(() => fenToPieces(fen), [fen]);
  const squares = useMemo(() => orderedSquares(perspective), [perspective]);

  const lastMoveSquares = useMemo(() => {
    if (!lastMoveUci || lastMoveUci.length < 4) return [];
    return [lastMoveUci.slice(0, 2), lastMoveUci.slice(2, 4)];
  }, [lastMoveUci]);

  return (
    <div
      className={`board ${disabled ? 'board--disabled' : ''}`}
      role="grid"
      aria-label="Chess board"
    >
      {squares.map((square) => (
        <Square
          key={square}
          square={square}
          piece={pieces[square] || null}
          isSelected={square === selectedSquare}
          isLegalTarget={legalTargets.includes(square)}
          isCapturable={legalTargets.includes(square) && Boolean(pieces[square])}
          isLastMove={lastMoveSquares.includes(square)}
          showFileLabel={
            perspective === 'w' ? square[1] === '1' : square[1] === '8'
          }
          showRankLabel={
            perspective === 'w' ? square[0] === 'a' : square[0] === 'h'
          }
          onClick={() => !disabled && onSquareClick(square)}
        />
      ))}
    </div>
  );
}
