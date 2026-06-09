/**
 * PromotionDialog.jsx — Modal asking which piece to promote a pawn to.
 */

import Piece from './Piece';
import '../styles/dialogs.css';

const CHOICES = ['q', 'r', 'b', 'n'];

export default function PromotionDialog({ color = 'w', onChoose, onCancel }) {
  return (
    <div className="dialog-backdrop" onClick={onCancel}>
      <div
        className="dialog promotion-dialog"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Choose promotion piece"
      >
        <h3>Promote to</h3>
        <div className="promotion-dialog__choices">
          {CHOICES.map((letter) => (
            <button
              key={letter}
              type="button"
              className="promotion-dialog__choice"
              onClick={() => onChoose(letter)}
            >
              <Piece
                piece={color === 'w' ? letter.toUpperCase() : letter}
                size="large"
              />
            </button>
          ))}
        </div>
        <button type="button" className="dialog__cancel" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
