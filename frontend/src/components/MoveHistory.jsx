/**
 * MoveHistory.jsx — Scrollable two-column move list (white / black).
 */

import { useEffect, useRef } from 'react';
import '../styles/move-history.css';

export default function MoveHistory({ moves, onSelectPly = null, selectedPly = null }) {
  const listRef = useRef(null);

  // Auto-scroll to the newest move.
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [moves.length]);

  const rows = [];
  for (let i = 0; i < moves.length; i += 2) {
    rows.push({
      number: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1] || null,
    });
  }

  if (moves.length === 0) {
    return <div className="move-history move-history--empty">No moves yet</div>;
  }

  return (
    <div className="move-history" ref={listRef}>
      <table>
        <tbody>
          {rows.map((row) => (
            <tr key={row.number}>
              <td className="move-history__number">{row.number}.</td>
              <td
                className={`move-history__move ${selectedPly === row.white.ply ? 'move-history__move--selected' : ''}`}
                onClick={() => onSelectPly && onSelectPly(row.white.ply)}
              >
                {row.white.san}
                {row.white.engine_score !== null && row.white.engine_score !== undefined && (
                  <span className="move-history__eval">
                    {(row.white.engine_score / 100).toFixed(1)}
                  </span>
                )}
              </td>
              <td
                className={`move-history__move ${row.black && selectedPly === row.black.ply ? 'move-history__move--selected' : ''}`}
                onClick={() => row.black && onSelectPly && onSelectPly(row.black.ply)}
              >
                {row.black ? row.black.san : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
