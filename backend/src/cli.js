#!/usr/bin/env node
/**
 * cli.js — Terminal chess client. Play against the engine without the web UI.
 *
 * Usage:
 *   node src/cli.js                 # play as white vs medium AI
 *   node src/cli.js --color b      # play as black
 *   node src/cli.js --difficulty hard
 *   node src/cli.js --fen "<fen>"  # start from a position
 *
 * Enter moves in SAN (Nf3, exd5, O-O) or UCI (g1f3). Commands:
 *   board   — reprint the board        moves  — list legal moves
 *   fen     — print current FEN        undo   — take back your last move pair
 *   resign  — give up                  help   — show this help
 */

const readline = require('readline');
const { Board } = require('./chess/board');
const {
  legalMoves, applyMove, undoMove, gameStatus,
} = require('./chess/rules');
const { sanToMove, uciToMove, moveToSan } = require('./chess/notation');
const { chooseMove } = require('./chess/engine');
const { identifyOpening } = require('./chess/openings');

function parseArgs(argv) {
  const args = { color: 'w', difficulty: 'medium', fen: null };
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === '--color' && argv[i + 1]) args.color = argv[i + 1] === 'b' ? 'b' : 'w';
    if (argv[i] === '--difficulty' && argv[i + 1]) args.difficulty = argv[i + 1];
    if (argv[i] === '--fen' && argv[i + 1]) args.fen = argv[i + 1];
  }
  return args;
}

const TERMINAL = new Set([
  'checkmate', 'stalemate', 'draw_fifty_move', 'draw_insufficient_material',
]);

function printHelp() {
  console.log(`
Commands:
  <move>   play a move in SAN (Nf3, exd5, O-O, e8=Q) or UCI (g1f3)
  board    reprint the board
  moves    list all legal moves
  fen      print the current FEN
  undo     take back the last full move (yours + engine reply)
  resign   resign the game
  help     show this help
  quit     exit without finishing
`);
}

function printStatus(board, uciHistory) {
  const status = gameStatus(board);
  if (status === 'check') {
    console.log('Check!');
  }
  if (uciHistory.length > 0 && uciHistory.length <= 12) {
    console.log(`Opening: ${identifyOpening(uciHistory)}`);
  }
  return status;
}

function engineTurn(board, difficulty, uciHistory) {
  const choice = chooseMove(board, difficulty, uciHistory);
  if (!choice) return null;
  const san = moveToSan(board, choice.move);
  applyMove(board, choice.move);
  const { moveToUci } = require('./chess/notation');
  uciHistory.push(moveToUci(choice.move));
  console.log(`\nEngine plays: ${san} ${choice.source === 'book' ? '(book)' : `(eval ${choice.score})`}`);
  return san;
}

function main() {
  const { color, difficulty, fen } = parseArgs(process.argv);
  const board = fen ? new Board(fen) : new Board();
  const uciHistory = [];

  console.log(`\nTerminal Chess — you play ${color === 'w' ? 'White' : 'Black'} vs ${difficulty} engine.`);
  console.log("Type 'help' for commands.\n");
  console.log(board.ascii());

  // Engine opens if the human is black.
  if (board.turn !== color) {
    engineTurn(board, difficulty, uciHistory);
    console.log(board.ascii());
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: 'move> ',
  });

  rl.prompt();

  rl.on('line', (line) => {
    const input = line.trim();

    if (input === 'quit') {
      rl.close();
      return;
    }
    if (input === 'help') {
      printHelp();
      rl.prompt();
      return;
    }
    if (input === 'board') {
      console.log(board.ascii());
      rl.prompt();
      return;
    }
    if (input === 'fen') {
      console.log(board.toFen());
      rl.prompt();
      return;
    }
    if (input === 'moves') {
      const sans = legalMoves(board).map((m) => moveToSan(board, m));
      console.log(sans.join('  ') || '(no legal moves)');
      rl.prompt();
      return;
    }
    if (input === 'undo') {
      undoMove(board); // engine move
      undoMove(board); // player move
      uciHistory.splice(-2, 2);
      console.log(board.ascii());
      rl.prompt();
      return;
    }
    if (input === 'resign') {
      console.log('You resigned. Better luck next time!');
      rl.close();
      return;
    }

    // Try to parse as a move.
    let move = null;
    if (/^[a-h][1-8][a-h][1-8][nbrq]?$/.test(input)) {
      move = uciToMove(board, input);
    } else if (input.length > 0) {
      move = sanToMove(board, input);
    }

    if (!move) {
      console.log(`Illegal or unrecognized: "${input}" (try 'moves' or 'help')`);
      rl.prompt();
      return;
    }

    const san = moveToSan(board, move);
    applyMove(board, move);
    const { moveToUci } = require('./chess/notation');
    uciHistory.push(moveToUci(move));
    console.log(`You played: ${san}`);

    let status = printStatus(board, uciHistory);
    if (TERMINAL.has(status)) {
      console.log(board.ascii());
      console.log(`\nGame over: ${status}`);
      rl.close();
      return;
    }

    engineTurn(board, difficulty, uciHistory);
    console.log(board.ascii());

    status = printStatus(board, uciHistory);
    if (TERMINAL.has(status)) {
      console.log(`\nGame over: ${status}`);
      rl.close();
      return;
    }

    rl.prompt();
  });

  rl.on('close', () => {
    console.log('\nThanks for playing.');
    process.exit(0);
  });
}

if (require.main === module) {
  main();
}

module.exports = { parseArgs };
