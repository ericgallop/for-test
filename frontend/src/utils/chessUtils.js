/**
 * chessUtils.js — Client-side board helpers: FEN parsing for rendering,
 * square math, piece glyphs.
 */

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];

export const PIECE_GLYPHS = {
  K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙',
  k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟',
};

export const PIECE_NAMES = {
  k: 'King', q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight', p: 'Pawn',
};

/**
 * Parse the placement field of a FEN into a map of square -> piece char.
 */
export function fenToPieces(fen) {
  const placement = fen.split(' ')[0];
  const pieces = {};
  const ranks = placement.split('/');

  for (let r = 0; r < 8; r += 1) {
    const rankStr = ranks[7 - r];
    let file = 0;
    for (const ch of rankStr) {
      if (/[1-8]/.test(ch)) {
        file += parseInt(ch, 10);
      } else {
        pieces[FILES[file] + RANKS[r]] = ch;
        file += 1;
      }
    }
  }
  return pieces;
}

/**
 * Whose turn is it according to the FEN?
 */
export function turnFromFen(fen) {
  return fen.split(' ')[1] === 'b' ? 'b' : 'w';
}

export function isWhitePiece(piece) {
  return piece === piece.toUpperCase();
}

/**
 * Square color for rendering: true if light.
 */
export function isLightSquare(square) {
  const file = FILES.indexOf(square[0]);
  const rank = RANKS.indexOf(square[1]);
  return (file + rank) % 2 === 1;
}

/**
 * All 64 squares ordered for rendering from a given perspective.
 * White perspective: a8 first (top-left) down to h1.
 */
export function orderedSquares(perspective = 'w') {
  const squares = [];
  if (perspective === 'w') {
    for (let r = 7; r >= 0; r -= 1) {
      for (let f = 0; f < 8; f += 1) {
        squares.push(FILES[f] + RANKS[r]);
      }
    }
  } else {
    for (let r = 0; r < 8; r += 1) {
      for (let f = 7; f >= 0; f -= 1) {
        squares.push(FILES[f] + RANKS[r]);
      }
    }
  }
  return squares;
}

/**
 * Extract destination squares from a list of UCI moves originating
 * at `from` (e.g. ["e2e4", "e2e3"] -> ["e4", "e3"]).
 */
export function destinationsFromUci(uciMoves, from) {
  return uciMoves
    .filter((uci) => uci.startsWith(from))
    .map((uci) => uci.slice(2, 4));
}

/**
 * Does this UCI move set represent a promotion from the given square pair?
 */
export function isPromotionMove(uciMoves, from, to) {
  return uciMoves.some((uci) => uci.startsWith(from + to) && uci.length === 5);
}

/**
 * Pieces captured so far, derived from the current FEN vs starting set.
 * Returns { byWhite: [...], byBlack: [...] } as piece chars.
 */
export function capturedPieces(fen) {
  const START_COUNTS = {
    P: 8, N: 2, B: 2, R: 2, Q: 1, K: 1,
    p: 8, n: 2, b: 2, r: 2, q: 1, k: 1,
  };
  const counts = { ...START_COUNTS };
  for (const piece of Object.values(fenToPieces(fen))) {
    counts[piece] -= 1;
  }

  const byWhite = []; // black pieces white has captured
  const byBlack = [];
  for (const [piece, missing] of Object.entries(counts)) {
    for (let i = 0; i < missing; i += 1) {
      if (piece === piece.toLowerCase()) byWhite.push(piece);
      else byBlack.push(piece);
    }
  }
  return { byWhite, byBlack };
}

/**
 * Human-readable game status label.
 */
export function statusLabel(status, result) {
  const labels = {
    active: 'In progress',
    check: 'Check!',
    checkmate: `Checkmate — ${result === '1-0' ? 'White' : 'Black'} wins`,
    stalemate: 'Draw by stalemate',
    draw_fifty_move: 'Draw by fifty-move rule',
    draw_insufficient_material: 'Draw — insufficient material',
    draw_agreed: 'Draw agreed',
    resigned: `Resignation — ${result === '1-0' ? 'White' : 'Black'} wins`,
    timeout: `Time out — ${result === '1-0' ? 'White' : 'Black'} wins`,
    aborted: 'Game aborted',
  };
  return labels[status] || status;
}
