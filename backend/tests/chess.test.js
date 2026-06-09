/**
 * chess.test.js — Engine correctness tests (node:test).
 */

const test = require('node:test');
const assert = require('node:assert');

const { Board, STARTING_FEN, squareToIndex } = require('../src/chess/board');
const { legalMoves, applyMove, undoMove, isInCheck, gameStatus } = require('../src/chess/rules');
const { sanToMove, moveToSan, uciToMove, moveToUci } = require('../src/chess/notation');
const { chooseMove, evaluate } = require('../src/chess/engine');

test('starting position has 20 legal moves', () => {
  const board = new Board();
  assert.strictEqual(legalMoves(board).length, 20);
});

test('FEN round-trips', () => {
  const board = new Board();
  assert.strictEqual(board.toFen(), STARTING_FEN);

  const sicilian = 'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6 0 2';
  const board2 = new Board(sicilian);
  assert.strictEqual(board2.toFen(), sicilian);
});

test('apply/undo restores position exactly', () => {
  const board = new Board();
  const fenBefore = board.toFen();
  const moves = legalMoves(board);
  for (const move of moves) {
    applyMove(board, move);
    undoMove(board);
    assert.strictEqual(board.toFen(), fenBefore);
  }
});

test('SAN parsing and generation are inverses', () => {
  const board = new Board();
  const move = sanToMove(board, 'Nf3');
  assert.ok(move);
  assert.strictEqual(moveToSan(board, move), 'Nf3');
  assert.strictEqual(moveToUci(move), 'g1f3');
});

test('en passant is generated and applied', () => {
  // After 1.e4 a6 2.e5 d5, exd6 e.p. is legal.
  const board = new Board('rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3');
  const ep = legalMoves(board).find((m) => m.isEnPassant);
  assert.ok(ep, 'expected an en passant capture');
  applyMove(board, ep);
  assert.strictEqual(board.pieceAt('d5'), null, 'captured pawn removed');
});

test('castling rights are tracked', () => {
  const board = new Board();
  // Play 1.Nf3 Nf6 2.g3 g6 3.Bg2 Bg7 then white can castle kingside.
  for (const san of ['Nf3', 'Nf6', 'g3', 'g6', 'Bg2', 'Bg7']) {
    const move = sanToMove(board, san);
    assert.ok(move, `move ${san} should be legal`);
    applyMove(board, move);
  }
  const castle = legalMoves(board).find((m) => m.isCastle === 'K');
  assert.ok(castle, 'white should be able to castle kingside');
  assert.strictEqual(moveToSan(board, castle), 'O-O');
});

test('scholars mate is detected as checkmate', () => {
  const board = new Board();
  for (const san of ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#']) {
    const move = sanToMove(board, san.replace(/[#+]/g, ''));
    assert.ok(move, `move ${san} should be legal`);
    applyMove(board, move);
  }
  assert.strictEqual(gameStatus(board), 'checkmate');
  assert.ok(isInCheck(board, 'b'));
});

test('stalemate is detected', () => {
  // Classic stalemate: black king on a8, white queen on b6, white king c6.
  const board = new Board('k7/8/1QK5/8/8/8/8/8 b - - 0 1');
  assert.strictEqual(gameStatus(board), 'stalemate');
});

test('insufficient material draw: K vs K', () => {
  const board = new Board('k7/8/2K5/8/8/8/8/8 w - - 0 1');
  assert.strictEqual(gameStatus(board), 'draw_insufficient_material');
});

test('promotion generates all four pieces', () => {
  const board = new Board('8/4P3/8/8/8/2k5/8/4K3 w - - 0 1');
  const promos = legalMoves(board).filter((m) => m.promotion);
  assert.strictEqual(promos.length, 4);
  const queenPromo = uciToMove(board, 'e7e8q');
  assert.ok(queenPromo);
  applyMove(board, queenPromo);
  assert.strictEqual(board.pieceAt('e8'), 'Q');
});

test('engine prefers capturing a hanging queen', () => {
  // White rook on d1 can take an undefended black queen on d5.
  const board = new Board('6k1/5ppp/8/3q4/8/8/5PPP/3R2K1 w - - 0 1');
  const choice = chooseMove(board, 'hard', ['x']); // history disables book
  assert.ok(choice);
  assert.strictEqual(moveToUci(choice.move), 'd1d5');
});

test('evaluation favors material advantage', () => {
  const equal = new Board();
  const upAQueen = new Board('rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  assert.ok(Math.abs(evaluate(equal)) < 100);
  assert.ok(evaluate(upAQueen) > 700);
});

test('illegal SAN returns null', () => {
  const board = new Board();
  assert.strictEqual(sanToMove(board, 'Qh5'), null); // blocked by pawn
  assert.strictEqual(sanToMove(board, 'zz9'), null);
});

test('squareToIndex round trip', () => {
  assert.strictEqual(squareToIndex('a1'), 0);
  assert.strictEqual(squareToIndex('h8'), 63);
  assert.strictEqual(squareToIndex('e4'), 28);
});
