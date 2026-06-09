/**
 * notation.js — Standard Algebraic Notation (SAN) generation and parsing,
 * plus UCI-style long algebraic conversion helpers.
 */

const { squareToIndex, indexToSquare, fileOf, rankOf, colorOf, FILES } = require('./board');
const { legalMoves, applyMove, undoMove, isInCheck, gameStatus } = require('./rules');

/**
 * Convert a move object to SAN given the position it is played from.
 * Handles disambiguation, captures, castling, promotion, check (+) and mate (#).
 */
function moveToSan(board, move) {
  if (move.isCastle === 'K') return decorate(board, move, 'O-O');
  if (move.isCastle === 'Q') return decorate(board, move, 'O-O-O');

  const piece = board.squares[move.from];
  const type = piece.toLowerCase();
  let san = '';

  if (type === 'p') {
    if (move.isCapture) {
      san += FILES[fileOf(move.from)] + 'x';
    }
    san += indexToSquare(move.to);
    if (move.promotion) {
      san += '=' + move.promotion.toUpperCase();
    }
  } else {
    san += type.toUpperCase();
    san += disambiguation(board, move, type);
    if (move.isCapture) san += 'x';
    san += indexToSquare(move.to);
  }

  return decorate(board, move, san);
}

/**
 * Compute the disambiguation string (file, rank, or both) when multiple
 * pieces of the same type can reach the destination square.
 */
function disambiguation(board, move, type) {
  const others = legalMoves(board).filter((m) => (
    m.to === move.to
    && m.from !== move.from
    && board.squares[m.from] !== null
    && board.squares[m.from].toLowerCase() === type
  ));
  if (others.length === 0) return '';

  const sameFile = others.some((m) => fileOf(m.from) === fileOf(move.from));
  const sameRank = others.some((m) => rankOf(m.from) === rankOf(move.from));

  if (!sameFile) return FILES[fileOf(move.from)];
  if (!sameRank) return String(rankOf(move.from) + 1);
  return indexToSquare(move.from);
}

/**
 * Append + or # based on the resulting position.
 */
function decorate(board, move, san) {
  applyMove(board, move);
  const status = gameStatus(board);
  undoMove(board);
  if (status === 'checkmate') return san + '#';
  if (status === 'check') return san + '+';
  return san;
}

/**
 * Parse a SAN string (e.g. "Nf3", "exd5", "O-O", "e8=Q+") into a move
 * object valid in the given position. Returns null if no legal move matches.
 */
function sanToMove(board, san) {
  const cleaned = san.replace(/[+#?!]+$/, '').trim();
  const moves = legalMoves(board);

  if (cleaned === 'O-O' || cleaned === '0-0') {
    return moves.find((m) => m.isCastle === 'K') || null;
  }
  if (cleaned === 'O-O-O' || cleaned === '0-0-0') {
    return moves.find((m) => m.isCastle === 'Q') || null;
  }

  const pattern = /^([NBRQK])?([a-h])?([1-8])?(x)?([a-h][1-8])(?:=([NBRQ]))?$/;
  const match = cleaned.match(pattern);
  if (!match) return null;

  const [, pieceLetter, fromFile, fromRank, , toSquare, promo] = match;
  const targetIndex = squareToIndex(toSquare);
  const pieceType = (pieceLetter || 'P').toLowerCase();

  const candidates = moves.filter((m) => {
    const piece = board.squares[m.from];
    if (piece === null || piece.toLowerCase() !== pieceType) return false;
    if (m.to !== targetIndex) return false;
    if (fromFile && FILES[fileOf(m.from)] !== fromFile) return false;
    if (fromRank && String(rankOf(m.from) + 1) !== fromRank) return false;
    if (promo && (!m.promotion || m.promotion !== promo.toLowerCase())) return false;
    if (!promo && m.promotion && m.promotion !== 'q') return false; // default queen
    return true;
  });

  if (candidates.length === 1) return candidates[0];
  if (candidates.length > 1) {
    // Ambiguous SAN; prefer non-promotion or queen promotion
    const queenPromo = candidates.find((m) => m.promotion === 'q');
    return queenPromo || candidates[0];
  }
  return null;
}

/**
 * UCI long algebraic (e.g. "e2e4", "e7e8q") to move object.
 */
function uciToMove(board, uci) {
  if (typeof uci !== 'string' || uci.length < 4) return null;
  const from = squareToIndex(uci.slice(0, 2));
  const to = squareToIndex(uci.slice(2, 4));
  const promotion = uci.length > 4 ? uci[4].toLowerCase() : null;

  return legalMoves(board).find((m) => (
    m.from === from
    && m.to === to
    && (promotion ? m.promotion === promotion : (m.promotion === null || m.promotion === 'q'))
  )) || null;
}

/**
 * Move object to UCI long algebraic.
 */
function moveToUci(move) {
  let uci = indexToSquare(move.from) + indexToSquare(move.to);
  if (move.promotion) uci += move.promotion;
  return uci;
}

/**
 * Produce a PGN movetext string from a list of SAN moves.
 */
function buildPgnMovetext(sanMoves, result = '*') {
  const parts = [];
  for (let i = 0; i < sanMoves.length; i += 1) {
    if (i % 2 === 0) {
      parts.push(`${Math.floor(i / 2) + 1}.`);
    }
    parts.push(sanMoves[i]);
  }
  parts.push(result);
  return parts.join(' ');
}

/**
 * Build a complete PGN document with standard tags.
 */
function buildPgn({ white, black, result, date, event, sanMoves }) {
  const tags = [
    `[Event "${event || 'Casual Game'}"]`,
    `[Site "for-test chess app"]`,
    `[Date "${date || new Date().toISOString().slice(0, 10).replace(/-/g, '.')}"]`,
    `[White "${white || 'Anonymous'}"]`,
    `[Black "${black || 'Anonymous'}"]`,
    `[Result "${result || '*'}"]`,
  ];
  return `${tags.join('\n')}\n\n${buildPgnMovetext(sanMoves, result || '*')}\n`;
}

module.exports = {
  moveToSan,
  sanToMove,
  uciToMove,
  moveToUci,
  buildPgnMovetext,
  buildPgn,
};
