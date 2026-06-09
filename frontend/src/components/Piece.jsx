/**
 * Piece.jsx — A chess piece rendered as a Unicode glyph with color styling.
 */

import { PIECE_GLYPHS, PIECE_NAMES, isWhitePiece } from '../utils/chessUtils';

export default function Piece({ piece, size = 'normal' }) {
  const glyph = PIECE_GLYPHS[piece];
  if (!glyph) return null;

  const color = isWhitePiece(piece) ? 'white' : 'black';
  const name = PIECE_NAMES[piece.toLowerCase()];

  return (
    <span
      className={`piece piece--${color} piece--${size}`}
      role="img"
      aria-label={`${color} ${name}`}
    >
      {glyph}
    </span>
  );
}
