/**
 * rules.js — Legal move filtering, attack detection, move application,
 * and game-end detection (checkmate, stalemate, draws).
 */

const {
  fileOf,
  rankOf,
  colorOf,
  squareToIndex,
} = require('./board');
const {
  pieceMoves,
  allPseudoLegalMoves,
  KNIGHT_OFFSETS,
  KING_OFFSETS,
  BISHOP_DIRECTIONS,
  ROOK_DIRECTIONS,
} = require('./moves');

/**
 * Is `square` attacked by any piece of color `byColor`?
 * Works by projecting outward from the square and checking what sits there.
 */
function isSquareAttacked(board, square, byColor) {
  const file = fileOf(square);
  const rank = rankOf(square);

  // Pawn attacks: a pawn of byColor attacks square if it sits one diagonal
  // step "behind" the square relative to its push direction.
  const pawnDir = byColor === 'w' ? 1 : -1;
  for (const df of [-1, 1]) {
    const pf = file + df;
    const pr = rank - pawnDir;
    if (pf >= 0 && pf < 8 && pr >= 0 && pr < 8) {
      const piece = board.squares[pr * 8 + pf];
      if (piece !== null && piece.toLowerCase() === 'p' && colorOf(piece) === byColor) {
        return true;
      }
    }
  }

  // Knight attacks
  for (const [df, dr] of KNIGHT_OFFSETS) {
    const nf = file + df;
    const nr = rank + dr;
    if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
      const piece = board.squares[nr * 8 + nf];
      if (piece !== null && piece.toLowerCase() === 'n' && colorOf(piece) === byColor) {
        return true;
      }
    }
  }

  // King attacks (adjacent squares)
  for (const [df, dr] of KING_OFFSETS) {
    const kf = file + df;
    const kr = rank + dr;
    if (kf >= 0 && kf < 8 && kr >= 0 && kr < 8) {
      const piece = board.squares[kr * 8 + kf];
      if (piece !== null && piece.toLowerCase() === 'k' && colorOf(piece) === byColor) {
        return true;
      }
    }
  }

  // Sliding attacks: bishops/queens on diagonals, rooks/queens on files+ranks.
  const rays = [
    { directions: BISHOP_DIRECTIONS, types: ['b', 'q'] },
    { directions: ROOK_DIRECTIONS, types: ['r', 'q'] },
  ];
  for (const { directions, types } of rays) {
    for (const [df, dr] of directions) {
      let f = file + df;
      let r = rank + dr;
      while (f >= 0 && f < 8 && r >= 0 && r < 8) {
        const piece = board.squares[r * 8 + f];
        if (piece !== null) {
          if (types.includes(piece.toLowerCase()) && colorOf(piece) === byColor) {
            return true;
          }
          break;
        }
        f += df;
        r += dr;
      }
    }
  }

  return false;
}

/**
 * Is the king of `color` currently in check?
 */
function isInCheck(board, color) {
  const kingSq = board.kingSquare(color);
  if (kingSq === -1) return false;
  const enemy = color === 'w' ? 'b' : 'w';
  return isSquareAttacked(board, kingSq, enemy);
}

/**
 * Apply a move to the board, mutating it. Returns an undo record.
 * Assumes the move is at least pseudo-legal.
 */
function applyMove(board, move) {
  const piece = board.squares[move.from];
  const captured = move.isEnPassant
    ? board.squares[epCapturedSquare(board, move)]
    : board.squares[move.to];

  const undo = {
    move,
    piece,
    captured,
    castling: { ...board.castling },
    enPassant: board.enPassant,
    halfmoveClock: board.halfmoveClock,
    fullmoveNumber: board.fullmoveNumber,
  };

  // Move the piece
  board.squares[move.to] = piece;
  board.squares[move.from] = null;

  // En passant capture removes the pawn behind the target square
  if (move.isEnPassant) {
    board.squares[epCapturedSquare(board, move)] = null;
  }

  // Promotion
  if (move.promotion) {
    const promoted = board.turn === 'w' ? move.promotion.toUpperCase() : move.promotion.toLowerCase();
    board.squares[move.to] = promoted;
  }

  // Castling: also move the rook
  if (move.isCastle) {
    const homeRank = board.turn === 'w' ? 0 : 7;
    if (move.isCastle === 'K') {
      board.squares[homeRank * 8 + 5] = board.squares[homeRank * 8 + 7];
      board.squares[homeRank * 8 + 7] = null;
    } else {
      board.squares[homeRank * 8 + 3] = board.squares[homeRank * 8];
      board.squares[homeRank * 8] = null;
    }
  }

  // Update castling rights
  updateCastlingRights(board, move, piece, captured);

  // Update en passant target
  if (move.isDoublePawnPush) {
    const dir = board.turn === 'w' ? 1 : -1;
    board.enPassant = move.from + dir * 8;
  } else {
    board.enPassant = null;
  }

  // Halfmove clock: reset on pawn move or capture
  if (piece.toLowerCase() === 'p' || move.isCapture) {
    board.halfmoveClock = 0;
  } else {
    board.halfmoveClock += 1;
  }

  // Fullmove number increments after black's move
  if (board.turn === 'b') {
    board.fullmoveNumber += 1;
  }

  board.turn = board.turn === 'w' ? 'b' : 'w';
  board.history.push(undo);
  return undo;
}

function epCapturedSquare(board, move) {
  // The captured pawn sits on the same file as the target square but on the
  // mover's current rank side.
  const dir = board.turn === 'w' ? 1 : -1;
  return move.to - dir * 8;
}

function updateCastlingRights(board, move, piece, captured) {
  const type = piece.toLowerCase();
  if (type === 'k') {
    if (board.turn === 'w') {
      board.castling.K = false;
      board.castling.Q = false;
    } else {
      board.castling.k = false;
      board.castling.q = false;
    }
  }
  if (type === 'r') {
    if (move.from === squareToIndex('a1')) board.castling.Q = false;
    if (move.from === squareToIndex('h1')) board.castling.K = false;
    if (move.from === squareToIndex('a8')) board.castling.q = false;
    if (move.from === squareToIndex('h8')) board.castling.k = false;
  }
  // Rook captured on its home square also voids the right
  if (captured !== null && captured !== undefined && captured.toLowerCase() === 'r') {
    if (move.to === squareToIndex('a1')) board.castling.Q = false;
    if (move.to === squareToIndex('h1')) board.castling.K = false;
    if (move.to === squareToIndex('a8')) board.castling.q = false;
    if (move.to === squareToIndex('h8')) board.castling.k = false;
  }
}

/**
 * Undo the most recent move using the undo record stack.
 */
function undoMove(board) {
  const undo = board.history.pop();
  if (!undo) return null;

  const { move, piece, captured } = undo;

  board.turn = board.turn === 'w' ? 'b' : 'w';
  board.squares[move.from] = piece;
  board.squares[move.to] = null;

  if (move.isEnPassant) {
    board.squares[epCapturedSquare(board, move)] = captured;
  } else if (captured !== null && captured !== undefined) {
    board.squares[move.to] = captured;
  }

  if (move.isCastle) {
    const homeRank = board.turn === 'w' ? 0 : 7;
    if (move.isCastle === 'K') {
      board.squares[homeRank * 8 + 7] = board.squares[homeRank * 8 + 5];
      board.squares[homeRank * 8 + 5] = null;
    } else {
      board.squares[homeRank * 8] = board.squares[homeRank * 8 + 3];
      board.squares[homeRank * 8 + 3] = null;
    }
  }

  board.castling = undo.castling;
  board.enPassant = undo.enPassant;
  board.halfmoveClock = undo.halfmoveClock;
  board.fullmoveNumber = undo.fullmoveNumber;
  return undo.move;
}

/**
 * Fully legal moves for the side to move: pseudo-legal moves that do not
 * leave the mover's king in check.
 */
function legalMoves(board) {
  const color = board.turn;
  const candidates = allPseudoLegalMoves(board, isSquareAttacked);
  const legal = [];
  for (const move of candidates) {
    applyMove(board, move);
    if (!isInCheck(board, color)) {
      legal.push(move);
    }
    undoMove(board);
  }
  return legal;
}

/**
 * Legal moves for a single square (used by the API to highlight options).
 */
function legalMovesFrom(board, fromSquare) {
  const from = typeof fromSquare === 'number' ? fromSquare : squareToIndex(fromSquare);
  const piece = board.squares[from];
  if (piece === null || colorOf(piece) !== board.turn) return [];
  const color = board.turn;
  const candidates = pieceMoves(board, from, isSquareAttacked);
  const legal = [];
  for (const move of candidates) {
    applyMove(board, move);
    if (!isInCheck(board, color)) {
      legal.push(move);
    }
    undoMove(board);
  }
  return legal;
}

/**
 * Insufficient material draw detection: K vs K, K+B vs K, K+N vs K,
 * and K+B vs K+B with same-color bishops.
 */
function isInsufficientMaterial(board) {
  const pieces = [];
  for (let i = 0; i < 64; i += 1) {
    const piece = board.squares[i];
    if (piece !== null && piece.toLowerCase() !== 'k') {
      pieces.push({ piece, index: i });
    }
  }
  if (pieces.length === 0) return true;
  if (pieces.length === 1) {
    const type = pieces[0].piece.toLowerCase();
    return type === 'b' || type === 'n';
  }
  if (pieces.length === 2) {
    const [a, b] = pieces;
    if (a.piece.toLowerCase() === 'b' && b.piece.toLowerCase() === 'b'
      && colorOf(a.piece) !== colorOf(b.piece)) {
      const colorA = (fileOf(a.index) + rankOf(a.index)) % 2;
      const colorB = (fileOf(b.index) + rankOf(b.index)) % 2;
      return colorA === colorB;
    }
  }
  return false;
}

/**
 * Determine the game status for the current position.
 * Returns one of: active, check, checkmate, stalemate,
 * draw_fifty_move, draw_insufficient_material.
 */
function gameStatus(board) {
  const moves = legalMoves(board);
  const inCheck = isInCheck(board, board.turn);

  if (moves.length === 0) {
    return inCheck ? 'checkmate' : 'stalemate';
  }
  if (board.halfmoveClock >= 100) {
    return 'draw_fifty_move';
  }
  if (isInsufficientMaterial(board)) {
    return 'draw_insufficient_material';
  }
  return inCheck ? 'check' : 'active';
}

module.exports = {
  isSquareAttacked,
  isInCheck,
  applyMove,
  undoMove,
  legalMoves,
  legalMovesFrom,
  isInsufficientMaterial,
  gameStatus,
};
