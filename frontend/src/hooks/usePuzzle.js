/**
 * usePuzzle.js — Puzzle solving state machine.
 *
 * The user plays their moves locally against the puzzle position; when they
 * have supplied as many moves as the solution requires, the attempt is
 * submitted for grading.
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { puzzlesApi } from '../api/endpoints';

export function usePuzzle() {
  const [puzzle, setPuzzle] = useState(null);
  const [playedMoves, setPlayedMoves] = useState([]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const startTime = useRef(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const userMovesNeeded = puzzle
    ? Math.ceil(puzzle.solutionLength / 2)
    : 0;

  const loadNext = useCallback(async (theme = null) => {
    setLoading(true);
    setError(null);
    setResult(null);
    setPlayedMoves([]);
    try {
      const { puzzle: next } = await puzzlesApi.next(theme);
      if (!mounted.current) return;
      setPuzzle(next);
      startTime.current = Date.now();
    } catch (err) {
      if (mounted.current) setError(err.message);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  const loadDaily = useCallback(async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    setPlayedMoves([]);
    try {
      const { puzzle: daily } = await puzzlesApi.daily();
      if (!mounted.current) return;
      setPuzzle(daily);
      startTime.current = Date.now();
    } catch (err) {
      if (mounted.current) setError(err.message);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  /**
   * Record one user move (UCI). Auto-submits when enough moves are played.
   */
  const playMove = useCallback(async (uci) => {
    if (!puzzle || result) return;
    const next = [...playedMoves, uci];
    setPlayedMoves(next);

    if (next.length >= userMovesNeeded) {
      setLoading(true);
      try {
        const graded = await puzzlesApi.submit(
          puzzle.id,
          next,
          Date.now() - (startTime.current || Date.now()),
        );
        if (mounted.current) setResult(graded);
      } catch (err) {
        if (mounted.current) setError(err.message);
      } finally {
        if (mounted.current) setLoading(false);
      }
    }
  }, [puzzle, playedMoves, result, userMovesNeeded]);

  const giveUp = useCallback(async () => {
    if (!puzzle || result) return;
    setLoading(true);
    try {
      // Submitting an obviously wrong move set counts as a failed attempt
      // and reveals the solution.
      const graded = await puzzlesApi.submit(puzzle.id, ['a1a1'], null);
      if (mounted.current) setResult(graded);
    } catch (err) {
      if (mounted.current) setError(err.message);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [puzzle, result]);

  return {
    puzzle,
    playedMoves,
    userMovesNeeded,
    result,
    loading,
    error,
    loadNext,
    loadDaily,
    playMove,
    giveUp,
  };
}
