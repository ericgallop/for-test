/**
 * CapturedPieces.jsx — Shows material captured by each side.
 */

import { useMemo } from 'react';
import Piece from './Piece';
import { capturedPieces } from '../utils/chessUtils';
import '../styles/captured.css';

const ORDER = { q: 0, r: 1, b: 2, n: 3, p: 4 };

function sortPieces(pieces) {
  return [...pieces].sort(
    (a, b) => ORDER[a.toLowerCase()] - ORDER[b.toLowerCase()],
  );
}

export default function CapturedPieces({ fen, side = 'w' }) {
  const captured = useMemo(() => capturedPieces(fen), [fen]);
  const pieces = side === 'w' ? captured.byWhite : captured.byBlack;

  if (pieces.length === 0) {
    return <div className="captured captured--empty" />;
  }

  return (
    <div className="captured" aria-label={`Pieces captured by ${side === 'w' ? 'white' : 'black'}`}>
      {sortPieces(pieces).map((piece, i) => (
        // eslint-disable-next-line react/no-array-index-key
        <Piece key={`${piece}-${i}`} piece={piece} size="small" />
      ))}
    </div>
  );
}
