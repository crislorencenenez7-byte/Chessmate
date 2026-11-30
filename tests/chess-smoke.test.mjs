import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../frontend-vite/src/vendor/chess.js';

test('initial chess position exposes 20 legal moves', () => {
  const chess = new Chess();
  assert.equal(chess.moves().length, 20);
});

test('legal moves and undo preserve the position', () => {
  const chess = new Chess();
  chess.move('e4');
  chess.move('e5');
  assert.deepEqual(chess.history(), ['e4', 'e5']);
  chess.undo();
  assert.deepEqual(chess.history(), ['e4']);
});

test('Fool’s Mate is recognized as checkmate', () => {
  const chess = new Chess();
  for (const move of ['f3', 'e5', 'g4', 'Qh4#']) chess.move(move);
  assert.equal(chess.isCheckmate(), true);
});

test('promotion moves are legal in a promotion position', () => {
  const chess = new Chess('7k/P7/8/8/8/8/8/7K w - - 0 1');
  assert.deepEqual(chess.moves({ square: 'a7', verbose: true }).map(m => m.promotion).sort(), ['b', 'n', 'q', 'r']);
});
