/**
 * openings.js — A small opening book keyed by UCI move sequences.
 * The engine consults this for its first moves to avoid robotic play.
 * Each key is a comma-joined UCI history; values are candidate replies.
 */

const BOOK = {
  // --- First moves for white ---
  '': ['e2e4', 'd2d4', 'c2c4', 'g1f3'],

  // --- Replies to 1.e4 ---
  'e2e4': ['e7e5', 'c7c5', 'e7e6', 'c7c6', 'd7d5'],
  // Open game: 1.e4 e5
  'e2e4,e7e5': ['g1f3', 'f1c4', 'b1c3'],
  'e2e4,e7e5,g1f3': ['b8c6', 'g8f6', 'd7d6'],
  'e2e4,e7e5,g1f3,b8c6': ['f1b5', 'f1c4', 'd2d4'],
  // Ruy Lopez
  'e2e4,e7e5,g1f3,b8c6,f1b5': ['a7a6', 'g8f6', 'f8c5'],
  'e2e4,e7e5,g1f3,b8c6,f1b5,a7a6': ['b5a4', 'b5c6'],
  'e2e4,e7e5,g1f3,b8c6,f1b5,a7a6,b5a4': ['g8f6', 'b7b5', 'd7d6'],
  'e2e4,e7e5,g1f3,b8c6,f1b5,a7a6,b5a4,g8f6': ['e1g1', 'd2d3'],
  // Italian game
  'e2e4,e7e5,g1f3,b8c6,f1c4': ['f8c5', 'g8f6', 'f8e7'],
  'e2e4,e7e5,g1f3,b8c6,f1c4,f8c5': ['c2c3', 'd2d3', 'b2b4'],
  'e2e4,e7e5,g1f3,b8c6,f1c4,g8f6': ['d2d3', 'g1g5', 'd2d4'],
  // Sicilian
  'e2e4,c7c5': ['g1f3', 'b1c3', 'c2c3'],
  'e2e4,c7c5,g1f3': ['d7d6', 'b8c6', 'e7e6'],
  'e2e4,c7c5,g1f3,d7d6': ['d2d4', 'f1b5'],
  'e2e4,c7c5,g1f3,d7d6,d2d4': ['c5d4'],
  'e2e4,c7c5,g1f3,d7d6,d2d4,c5d4': ['f3d4'],
  'e2e4,c7c5,g1f3,d7d6,d2d4,c5d4,f3d4': ['g8f6'],
  'e2e4,c7c5,g1f3,d7d6,d2d4,c5d4,f3d4,g8f6': ['b1c3'],
  'e2e4,c7c5,g1f3,b8c6': ['d2d4', 'f1b5'],
  'e2e4,c7c5,g1f3,e7e6': ['d2d4', 'b1c3'],
  // French
  'e2e4,e7e6': ['d2d4', 'g1f3'],
  'e2e4,e7e6,d2d4': ['d7d5'],
  'e2e4,e7e6,d2d4,d7d5': ['b1c3', 'e4e5', 'e4d5'],
  'e2e4,e7e6,d2d4,d7d5,b1c3': ['g8f6', 'f8b4'],
  'e2e4,e7e6,d2d4,d7d5,e4e5': ['c7c5'],
  // Caro-Kann
  'e2e4,c7c6': ['d2d4', 'b1c3'],
  'e2e4,c7c6,d2d4': ['d7d5'],
  'e2e4,c7c6,d2d4,d7d5': ['b1c3', 'e4e5', 'e4d5'],
  'e2e4,c7c6,d2d4,d7d5,e4e5': ['c8f5'],
  // Scandinavian
  'e2e4,d7d5': ['e4d5'],
  'e2e4,d7d5,e4d5': ['d8d5', 'g8f6'],
  'e2e4,d7d5,e4d5,d8d5': ['b1c3'],

  // --- Replies to 1.d4 ---
  'd2d4': ['d7d5', 'g8f6', 'e7e6', 'f7f5'],
  'd2d4,d7d5': ['c2c4', 'g1f3', 'c1f4'],
  // Queen's Gambit
  'd2d4,d7d5,c2c4': ['e7e6', 'c7c6', 'd5c4'],
  'd2d4,d7d5,c2c4,e7e6': ['b1c3', 'g1f3'],
  'd2d4,d7d5,c2c4,e7e6,b1c3': ['g8f6', 'f8e7'],
  'd2d4,d7d5,c2c4,e7e6,b1c3,g8f6': ['c1g5', 'g1f3'],
  'd2d4,d7d5,c2c4,c7c6': ['g1f3', 'b1c3'],
  'd2d4,d7d5,c2c4,d5c4': ['g1f3', 'e2e4'],
  // Indian defenses
  'd2d4,g8f6': ['c2c4', 'g1f3'],
  'd2d4,g8f6,c2c4': ['e7e6', 'g7g6', 'c7c5'],
  // Nimzo / Queen's Indian territory
  'd2d4,g8f6,c2c4,e7e6': ['b1c3', 'g1f3'],
  'd2d4,g8f6,c2c4,e7e6,b1c3': ['f8b4', 'd7d5'],
  'd2d4,g8f6,c2c4,e7e6,g1f3': ['b7b6', 'd7d5', 'f8b4'],
  // King's Indian
  'd2d4,g8f6,c2c4,g7g6': ['b1c3', 'g1f3'],
  'd2d4,g8f6,c2c4,g7g6,b1c3': ['f8g7'],
  'd2d4,g8f6,c2c4,g7g6,b1c3,f8g7': ['e2e4'],
  'd2d4,g8f6,c2c4,g7g6,b1c3,f8g7,e2e4': ['d7d6'],

  // --- English ---
  'c2c4': ['e7e5', 'g8f6', 'c7c5', 'e7e6'],
  'c2c4,e7e5': ['b1c3', 'g2g3'],
  'c2c4,e7e5,b1c3': ['g8f6', 'b8c6'],
  'c2c4,g8f6': ['b1c3', 'g1f3', 'd2d4'],
  'c2c4,c7c5': ['g1f3', 'b1c3'],

  // --- Réti ---
  'g1f3': ['d7d5', 'g8f6', 'c7c5'],
  'g1f3,d7d5': ['d2d4', 'c2c4', 'g2g3'],
  'g1f3,g8f6': ['c2c4', 'd2d4', 'g2g3'],
  'g1f3,c7c5': ['c2c4', 'e2e4', 'g2g3'],
};

/**
 * Look up a book reply for the given UCI move history.
 * Returns a random candidate, or null if out of book.
 */
function lookupOpening(uciHistory) {
  const key = (uciHistory || []).join(',');
  const candidates = BOOK[key];
  if (!candidates || candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * Identify the opening name from a UCI history prefix (best effort).
 * Used to label games in the UI and PGN export.
 */
const OPENING_NAMES = [
  { prefix: 'e2e4,e7e5,g1f3,b8c6,f1b5', name: 'Ruy Lopez' },
  { prefix: 'e2e4,e7e5,g1f3,b8c6,f1c4', name: 'Italian Game' },
  { prefix: 'e2e4,e7e5,g1f3', name: "King's Knight Opening" },
  { prefix: 'e2e4,c7c5,g1f3,d7d6,d2d4', name: 'Sicilian Defense, Open' },
  { prefix: 'e2e4,c7c5', name: 'Sicilian Defense' },
  { prefix: 'e2e4,e7e6', name: 'French Defense' },
  { prefix: 'e2e4,c7c6', name: 'Caro-Kann Defense' },
  { prefix: 'e2e4,d7d5', name: 'Scandinavian Defense' },
  { prefix: 'd2d4,d7d5,c2c4,e7e6', name: "Queen's Gambit Declined" },
  { prefix: 'd2d4,d7d5,c2c4,c7c6', name: 'Slav Defense' },
  { prefix: 'd2d4,d7d5,c2c4,d5c4', name: "Queen's Gambit Accepted" },
  { prefix: 'd2d4,d7d5,c2c4', name: "Queen's Gambit" },
  { prefix: 'd2d4,g8f6,c2c4,e7e6,b1c3,f8b4', name: 'Nimzo-Indian Defense' },
  { prefix: 'd2d4,g8f6,c2c4,g7g6', name: "King's Indian Defense" },
  { prefix: 'd2d4,g8f6', name: 'Indian Game' },
  { prefix: 'd2d4,f7f5', name: 'Dutch Defense' },
  { prefix: 'c2c4', name: 'English Opening' },
  { prefix: 'g1f3', name: 'Réti Opening' },
  { prefix: 'e2e4', name: "King's Pawn Game" },
  { prefix: 'd2d4', name: "Queen's Pawn Game" },
];

function identifyOpening(uciHistory) {
  const joined = (uciHistory || []).join(',');
  for (const { prefix, name } of OPENING_NAMES) {
    if (joined.startsWith(prefix)) return name;
  }
  return 'Unknown Opening';
}

module.exports = { lookupOpening, identifyOpening, BOOK, OPENING_NAMES };
