/**
 * moves.js — Pseudo-legal move generation for every piece type.
 *
 * "Pseudo-legal" means moves that follow piece movement rules but may leave
 * the mover's own king in check; rules.js filters those out to produce
 * fully legal moves.
 */

const { fileOf, rankOf, colorOf, indexToSquare } = require('./board');

const KNIGHT_OFFSETS = [
  [1, 2], [2, 1], [2, -1], [1, -2],
  [-1, -2], [-2, -1], [-2, 1], [-1, 2],
];

const KING_OFFSETS = [
  [0, 1], [1, 1], [1, 0], [1, -1],
  [0, -1], [-1, -1], [-1, 0], [-1, 1],
];

const BISHOP_DIRECTIONS = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
const ROOK_DIRECTIONS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const QUEEN_DIRECTIONS = [...BISHOP_DIRECTIONS, ...ROOK_DIRECTIONS];

function onBoard(file, rank) {
  return file >= 0 && file < 8 && rank >= 0 && rank < 8;
}

function makeMove(from, to, options = {}) {
  return {
    from,
    to,
    promotion: options.promotion || null,
    isCapture: Boolean(options.isCapture),
    isEnPassant: Boolean(options.isEnPassant),
    isCastle: options.isCastle || null, // 'K' or 'Q' side
    isDoublePawnPush: Boolean(options.isDoublePawnPush),
  };
}

/**
 * Generate pawn moves: single push, double push from start rank,
 * diagonal captures, en passant captures, and promotions.
 */
function pawnMoves(board, from) {
  const moves = [];
  const piece = board.squares[from];
  const color = colorOf(piece);
  const dir = color === 'w' ? 1 : -1;
  const startRank = color === 'w' ? 1 : 6;
  const promoRank = color === 'w' ? 7 : 0;
  const file = fileOf(from);
  const rank = rankOf(from);

  const pushPromotions = (move) => {
    if (rankOf(move.to) === promoRank) {
      for (const promo of ['q', 'r', 'b', 'n']) {
        moves.push({ ...move, promotion: promo });
      }
    } else {
      moves.push(move);
    }
  };

  // Single push
  const oneAhead = (rank + dir) * 8 + file;
  if (onBoard(file, rank + dir) && board.squares[oneAhead] === null) {
    pushPromotions(makeMove(from, oneAhead));

    // Double push
    if (rank === startRank) {
      const twoAhead = (rank + 2 * dir) * 8 + file;
      if (board.squares[twoAhead] === null) {
        moves.push(makeMove(from, twoAhead, { isDoublePawnPush: true }));
      }
    }
  }

  // Captures
  for (const df of [-1, 1]) {
    const targetFile = file + df;
    const targetRank = rank + dir;
    if (!onBoard(targetFile, targetRank)) continue;
    const targetIndex = targetRank * 8 + targetFile;
    const targetPiece = board.squares[targetIndex];

    if (targetPiece !== null && colorOf(targetPiece) !== color) {
      pushPromotions(makeMove(from, targetIndex, { isCapture: true }));
    }

    // En passant
    if (board.enPassant !== null && targetIndex === board.enPassant) {
      moves.push(makeMove(from, targetIndex, { isCapture: true, isEnPassant: true }));
    }
  }

  return moves;
}

/**
 * Generate moves for jumping pieces (knight, king) from an offset table.
 */
function offsetMoves(board, from, offsets) {
  const moves = [];
  const piece = board.squares[from];
  const color = colorOf(piece);
  const file = fileOf(from);
  const rank = rankOf(from);

  for (const [df, dr] of offsets) {
    const targetFile = file + df;
    const targetRank = rank + dr;
    if (!onBoard(targetFile, targetRank)) continue;
    const targetIndex = targetRank * 8 + targetFile;
    const targetPiece = board.squares[targetIndex];
    if (targetPiece === null) {
      moves.push(makeMove(from, targetIndex));
    } else if (colorOf(targetPiece) !== color) {
      moves.push(makeMove(from, targetIndex, { isCapture: true }));
    }
  }

  return moves;
}

/**
 * Generate moves for sliding pieces (bishop, rook, queen) along rays.
 */
function slidingMoves(board, from, directions) {
  const moves = [];
  const piece = board.squares[from];
  const color = colorOf(piece);
  const file = fileOf(from);
  const rank = rankOf(from);

  for (const [df, dr] of directions) {
    let targetFile = file + df;
    let targetRank = rank + dr;
    while (onBoard(targetFile, targetRank)) {
      const targetIndex = targetRank * 8 + targetFile;
      const targetPiece = board.squares[targetIndex];
      if (targetPiece === null) {
        moves.push(makeMove(from, targetIndex));
      } else {
        if (colorOf(targetPiece) !== color) {
          moves.push(makeMove(from, targetIndex, { isCapture: true }));
        }
        break;
      }
      targetFile += df;
      targetRank += dr;
    }
  }

  return moves;
}

/**
 * Castling move generation. Verifies rights, empty squares between king
 * and rook, and that the king does not pass through an attacked square.
 * `isSquareAttacked` is injected to avoid a circular dependency with rules.js.
 */
function castlingMoves(board, from, isSquareAttacked) {
  const moves = [];
  const piece = board.squares[from];
  const color = colorOf(piece);
  const enemy = color === 'w' ? 'b' : 'w';
  const homeRank = color === 'w' ? 0 : 7;
  const kingStart = homeRank * 8 + 4;

  if (from !== kingStart) return moves;
  if (isSquareAttacked(board, kingStart, enemy)) return moves;

  const kingside = color === 'w' ? board.castling.K : board.castling.k;
  const queenside = color === 'w' ? board.castling.Q : board.castling.q;

  if (kingside) {
    const f1 = homeRank * 8 + 5;
    const g1 = homeRank * 8 + 6;
    const rookSquare = homeRank * 8 + 7;
    const rook = board.squares[rookSquare];
    const expectedRook = color === 'w' ? 'R' : 'r';
    if (
      rook === expectedRook
      && board.squares[f1] === null
      && board.squares[g1] === null
      && !isSquareAttacked(board, f1, enemy)
      && !isSquareAttacked(board, g1, enemy)
    ) {
      moves.push(makeMove(from, g1, { isCastle: 'K' }));
    }
  }

  if (queenside) {
    const d1 = homeRank * 8 + 3;
    const c1 = homeRank * 8 + 2;
    const b1 = homeRank * 8 + 1;
    const rookSquare = homeRank * 8;
    const rook = board.squares[rookSquare];
    const expectedRook = color === 'w' ? 'R' : 'r';
    if (
      rook === expectedRook
      && board.squares[d1] === null
      && board.squares[c1] === null
      && board.squares[b1] === null
      && !isSquareAttacked(board, d1, enemy)
      && !isSquareAttacked(board, c1, enemy)
    ) {
      moves.push(makeMove(from, c1, { isCastle: 'Q' }));
    }
  }

  return moves;
}

/**
 * All pseudo-legal moves for the piece on `from`.
 */
function pieceMoves(board, from, isSquareAttacked) {
  const piece = board.squares[from];
  if (piece === null) return [];
  const type = piece.toLowerCase();

  switch (type) {
    case 'p':
      return pawnMoves(board, from);
    case 'n':
      return offsetMoves(board, from, KNIGHT_OFFSETS);
    case 'b':
      return slidingMoves(board, from, BISHOP_DIRECTIONS);
    case 'r':
      return slidingMoves(board, from, ROOK_DIRECTIONS);
    case 'q':
      return slidingMoves(board, from, QUEEN_DIRECTIONS);
    case 'k': {
      const moves = offsetMoves(board, from, KING_OFFSETS);
      if (isSquareAttacked) {
        moves.push(...castlingMoves(board, from, isSquareAttacked));
      }
      return moves;
    }
    default:
      return [];
  }
}

/**
 * All pseudo-legal moves for the side to move.
 */
function allPseudoLegalMoves(board, isSquareAttacked) {
  const moves = [];
  for (const from of board.piecesOf(board.turn)) {
    moves.push(...pieceMoves(board, from, isSquareAttacked));
  }
  return moves;
}

/**
 * Human-readable description of a move, used for logging.
 */
function describeMove(board, move) {
  const piece = board.squares[move.from];
  const fromSq = indexToSquare(move.from);
  const toSq = indexToSquare(move.to);
  let desc = `${piece} ${fromSq}-${toSq}`;
  if (move.isCapture) desc += ' (capture)';
  if (move.isEnPassant) desc += ' (en passant)';
  if (move.isCastle) desc += ` (castle ${move.isCastle})`;
  if (move.promotion) desc += ` =${move.promotion.toUpperCase()}`;
  return desc;
}

module.exports = {
  pawnMoves,
  pieceMoves,
  allPseudoLegalMoves,
  castlingMoves,
  describeMove,
  makeMove,
  KNIGHT_OFFSETS,
  KING_OFFSETS,
  BISHOP_DIRECTIONS,
  ROOK_DIRECTIONS,
  QUEEN_DIRECTIONS,
};
