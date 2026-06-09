/**
 * useChessGame.js — Game state management hook: loads a game, plays moves,
 * tracks selection and legal-move hints, handles promotion.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { gamesApi } from '../api/endpoints';
import {
  fenToPieces,
  turnFromFen,
  destinationsFromUci,
  isPromotionMove,
} from '../utils/chessUtils';

const TERMINAL = new Set([
  'checkmate', 'stalemate', 'draw_fifty_move', 'draw_insufficient_material',
  'draw_agreed', 'resigned', 'aborted', 'timeout',
]);

export function useChessGame(gameId) {
  const [game, setGame] = useState(null);
  const [moves, setMoves] = useState([]);
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [legalTargets, setLegalTargets] = useState([]);
  const [legalUci, setLegalUci] = useState([]);
  const [pendingPromotion, setPendingPromotion] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const load = useCallback(async () => {
    if (!gameId) return;
    try {
      const data = await gamesApi.get(gameId);
      if (!mounted.current) return;
      setGame(data.game);
      setMoves(data.moves);
      setError(null);
    } catch (err) {
      if (mounted.current) setError(err.message);
    }
  }, [gameId]);

  useEffect(() => { load(); }, [load]);

  const clearSelection = useCallback(() => {
    setSelectedSquare(null);
    setLegalTargets([]);
    setLegalUci([]);
  }, []);

  /**
   * Select a square: fetch legal moves for hints, or attempt a move when
   * a piece is already selected.
   */
  const handleSquareClick = useCallback(async (square) => {
    if (!game || TERMINAL.has(game.status) || busy) return;

    const pieces = fenToPieces(game.current_fen);
    const piece = pieces[square];
    const turn = turnFromFen(game.current_fen);
    const isOwnPiece = piece
      && ((turn === 'w' && piece === piece.toUpperCase())
        || (turn === 'b' && piece === piece.toLowerCase()));

    // Attempt a move to the clicked target
    if (selectedSquare && legalTargets.includes(square)) {
      if (isPromotionMove(legalUci, selectedSquare, square)) {
        setPendingPromotion({ from: selectedSquare, to: square });
        return;
      }
      await playMove(selectedSquare + square);
      return;
    }

    // (Re)select one of our pieces
    if (isOwnPiece) {
      setSelectedSquare(square);
      try {
        const { moves: uci } = await gamesApi.legalMoves(game.id, square);
        if (!mounted.current) return;
        setLegalUci(uci);
        setLegalTargets(destinationsFromUci(uci, square));
      } catch (err) {
        if (mounted.current) setError(err.message);
      }
      return;
    }

    clearSelection();
  }, [game, selectedSquare, legalTargets, legalUci, busy, clearSelection]);

  const playMove = useCallback(async (uciMove) => {
    if (!game) return;
    setBusy(true);
    setError(null);
    try {
      const data = await gamesApi.move(game.id, uciMove);
      if (!mounted.current) return;
      setGame(data.game);
      setMoves(data.moves);
    } catch (err) {
      if (mounted.current) setError(err.message);
    } finally {
      if (mounted.current) {
        setBusy(false);
        clearSelection();
        setPendingPromotion(null);
      }
    }
  }, [game, clearSelection]);

  const completePromotion = useCallback(async (pieceLetter) => {
    if (!pendingPromotion) return;
    await playMove(pendingPromotion.from + pendingPromotion.to + pieceLetter);
  }, [pendingPromotion, playMove]);

  const cancelPromotion = useCallback(() => {
    setPendingPromotion(null);
    clearSelection();
  }, [clearSelection]);

  const resign = useCallback(async () => {
    if (!game) return;
    setBusy(true);
    try {
      const data = await gamesApi.resign(game.id);
      if (mounted.current) setGame(data.game);
    } catch (err) {
      if (mounted.current) setError(err.message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }, [game]);

  const offerDraw = useCallback(async () => {
    if (!game) return;
    setBusy(true);
    try {
      const data = await gamesApi.draw(game.id);
      if (mounted.current) setGame(data.game);
    } catch (err) {
      if (mounted.current) setError(err.message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }, [game]);

  return {
    game,
    moves,
    selectedSquare,
    legalTargets,
    pendingPromotion,
    error,
    busy,
    isOver: game ? TERMINAL.has(game.status) : false,
    handleSquareClick,
    playMove,
    completePromotion,
    cancelPromotion,
    resign,
    offerDraw,
    reload: load,
  };
}
