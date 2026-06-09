/**
 * Square.jsx — One square of the chess board.
 */

import Piece from './Piece';
import { isLightSquare } from '../utils/chessUtils';

export default function Square({
  square,
  piece,
  isSelected,
  isLegalTarget,
  isCapturable,
  isLastMove,
  showFileLabel,
  showRankLabel,
  onClick,
}) {
  const classes = ['square'];
  classes.push(isLightSquare(square) ? 'square--light' : 'square--dark');
  if (isSelected) classes.push('square--selected');
  if (isLastMove) classes.push('square--last-move');
  if (isCapturable) classes.push('square--capturable');

  return (
    <button
      type="button"
      className={classes.join(' ')}
      onClick={onClick}
      aria-label={`${square}${piece ? `, ${piece}` : ', empty'}`}
      data-square={square}
    >
      {piece && <Piece piece={piece} />}
      {isLegalTarget && !isCapturable && <span className="square__hint" />}
      {showFileLabel && <span className="square__label square__label--file">{square[0]}</span>}
      {showRankLabel && <span className="square__label square__label--rank">{square[1]}</span>}
    </button>
  );
}
