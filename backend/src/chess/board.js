/**
 * board.js — Core board representation for the chess engine.
 *
 * The board is represented as a 64-element array (a1 = index 0, h8 = index 63).
 * Pieces are single characters: uppercase = white, lowercase = black.
 *   P/p pawn, N/n knight, B/b bishop, R/r rook, Q/q queen, K/k king
 * Empty squares are null.
 */

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];

const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const PIECE_VALUES = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

/**
 * Convert algebraic square name (e.g. "e4") to board index (0-63).
 */
function squareToIndex(square) {
  if (typeof square !== 'string' || square.length !== 2) {
    throw new Error(`Invalid square: ${square}`);
  }
  const file = FILES.indexOf(square[0]);
  const rank = RANKS.indexOf(square[1]);
  if (file === -1 || rank === -1) {
    throw new Error(`Invalid square: ${square}`);
  }
  return rank * 8 + file;
}

/**
 * Convert board index (0-63) to algebraic square name.
 */
function indexToSquare(index) {
  if (index < 0 || index > 63) {
    throw new Error(`Invalid index: ${index}`);
  }
  return FILES[index % 8] + RANKS[Math.floor(index / 8)];
}

function fileOf(index) {
  return index % 8;
}

function rankOf(index) {
  return Math.floor(index / 8);
}

function isWhitePiece(piece) {
  return piece !== null && piece === piece.toUpperCase();
}

function isBlackPiece(piece) {
  return piece !== null && piece === piece.toLowerCase();
}

function colorOf(piece) {
  if (piece === null) return null;
  return isWhitePiece(piece) ? 'w' : 'b';
}

/**
 * Board state container. Holds piece placement plus all auxiliary state
 * required to fully describe a chess position (castling rights, en passant
 * target, halfmove clock, fullmove number, side to move).
 */
class Board {
  constructor(fen = STARTING_FEN) {
    this.squares = new Array(64).fill(null);
    this.turn = 'w';
    this.castling = { K: true, Q: true, k: true, q: true };
    this.enPassant = null; // index of en passant target square, or null
    this.halfmoveClock = 0;
    this.fullmoveNumber = 1;
    this.history = []; // stack of move records for undo
    this.loadFen(fen);
  }

  /**
   * Parse a FEN string into board state. Throws on malformed input.
   */
  loadFen(fen) {
    const parts = fen.trim().split(/\s+/);
    if (parts.length < 4) {
      throw new Error(`Malformed FEN: ${fen}`);
    }
    const [placement, turn, castling, enPassant, halfmove, fullmove] = parts;

    this.squares.fill(null);
    const ranks = placement.split('/');
    if (ranks.length !== 8) {
      throw new Error(`Malformed FEN placement: ${placement}`);
    }

    for (let r = 0; r < 8; r += 1) {
      const rankStr = ranks[7 - r]; // FEN starts at rank 8
      let file = 0;
      for (const ch of rankStr) {
        if (/[1-8]/.test(ch)) {
          file += parseInt(ch, 10);
        } else if (/[prnbqkPRNBQK]/.test(ch)) {
          this.squares[r * 8 + file] = ch;
          file += 1;
        } else {
          throw new Error(`Invalid FEN character: ${ch}`);
        }
      }
      if (file !== 8) {
        throw new Error(`Malformed FEN rank: ${rankStr}`);
      }
    }

    this.turn = turn === 'b' ? 'b' : 'w';
    this.castling = {
      K: castling.includes('K'),
      Q: castling.includes('Q'),
      k: castling.includes('k'),
      q: castling.includes('q'),
    };
    this.enPassant = enPassant && enPassant !== '-' ? squareToIndex(enPassant) : null;
    this.halfmoveClock = halfmove !== undefined ? parseInt(halfmove, 10) || 0 : 0;
    this.fullmoveNumber = fullmove !== undefined ? parseInt(fullmove, 10) || 1 : 1;
    this.history = [];
  }

  /**
   * Serialize current state to a FEN string.
   */
  toFen() {
    const rankStrings = [];
    for (let r = 7; r >= 0; r -= 1) {
      let rankStr = '';
      let emptyCount = 0;
      for (let f = 0; f < 8; f += 1) {
        const piece = this.squares[r * 8 + f];
        if (piece === null) {
          emptyCount += 1;
        } else {
          if (emptyCount > 0) {
            rankStr += emptyCount;
            emptyCount = 0;
          }
          rankStr += piece;
        }
      }
      if (emptyCount > 0) rankStr += emptyCount;
      rankStrings.push(rankStr);
    }

    let castlingStr = '';
    if (this.castling.K) castlingStr += 'K';
    if (this.castling.Q) castlingStr += 'Q';
    if (this.castling.k) castlingStr += 'k';
    if (this.castling.q) castlingStr += 'q';
    if (castlingStr === '') castlingStr = '-';

    const epStr = this.enPassant !== null ? indexToSquare(this.enPassant) : '-';

    return [
      rankStrings.join('/'),
      this.turn,
      castlingStr,
      epStr,
      this.halfmoveClock,
      this.fullmoveNumber,
    ].join(' ');
  }

  pieceAt(square) {
    const index = typeof square === 'number' ? square : squareToIndex(square);
    return this.squares[index];
  }

  /**
   * Locate the king of the given color. Returns board index or -1.
   */
  kingSquare(color) {
    const target = color === 'w' ? 'K' : 'k';
    for (let i = 0; i < 64; i += 1) {
      if (this.squares[i] === target) return i;
    }
    return -1;
  }

  /**
   * All indices occupied by pieces of the given color.
   */
  piecesOf(color) {
    const result = [];
    for (let i = 0; i < 64; i += 1) {
      const piece = this.squares[i];
      if (piece !== null && colorOf(piece) === color) {
        result.push(i);
      }
    }
    return result;
  }

  /**
   * Total material value for a color, excluding the king.
   */
  materialOf(color) {
    let total = 0;
    for (let i = 0; i < 64; i += 1) {
      const piece = this.squares[i];
      if (piece !== null && colorOf(piece) === color) {
        const type = piece.toLowerCase();
        if (type !== 'k') total += PIECE_VALUES[type];
      }
    }
    return total;
  }

  /**
   * Deep copy of the board, including auxiliary state but not move history.
   */
  clone() {
    const copy = Object.create(Board.prototype);
    copy.squares = this.squares.slice();
    copy.turn = this.turn;
    copy.castling = { ...this.castling };
    copy.enPassant = this.enPassant;
    copy.halfmoveClock = this.halfmoveClock;
    copy.fullmoveNumber = this.fullmoveNumber;
    copy.history = [];
    return copy;
  }

  /**
   * Render an ASCII diagram of the board, used in logs and CLI debugging.
   */
  ascii() {
    const lines = [];
    lines.push('  +------------------------+');
    for (let r = 7; r >= 0; r -= 1) {
      let line = `${r + 1} |`;
      for (let f = 0; f < 8; f += 1) {
        const piece = this.squares[r * 8 + f];
        line += ` ${piece === null ? '.' : piece} `;
      }
      line += '|';
      lines.push(line);
    }
    lines.push('  +------------------------+');
    lines.push('    a  b  c  d  e  f  g  h');
    return lines.join('\n');
  }
}

module.exports = {
  Board,
  FILES,
  RANKS,
  STARTING_FEN,
  PIECE_VALUES,
  squareToIndex,
  indexToSquare,
  fileOf,
  rankOf,
  isWhitePiece,
  isBlackPiece,
  colorOf,
};
