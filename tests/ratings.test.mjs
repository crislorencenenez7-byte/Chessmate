import test from 'node:test';
import assert from 'node:assert/strict';
import rating from '../rating.js';

const { eloDelta, normalizeRatingMode, ratingColumnFor } = rating;

test('equal-rated decisive result changes ratings by equal and opposite amounts', () => {
  const winner = eloDelta(1200, 1200, 1);
  const loser = eloDelta(1200, 1200, 0);
  assert.equal(winner, 12);
  assert.equal(loser, -12);
  assert.equal(winner + loser, 0);
});

test('draw between equally rated players has zero rating change', () => {
  assert.equal(eloDelta(1500, 1500, 0.5), 0);
});

test('rating modes map only to approved database columns', () => {
  assert.equal(normalizeRatingMode('blitz'), 'blitz');
  assert.equal(normalizeRatingMode('bullet'), 'bullet');
  assert.equal(normalizeRatingMode('rapid'), 'rapid');
  assert.equal(normalizeRatingMode('invalid'), 'rapid');
  assert.equal(ratingColumnFor('blitz'), 'blitz_rating');
  assert.equal(ratingColumnFor('bullet'), 'bullet_rating');
  assert.equal(ratingColumnFor('rapid'), 'rapid_rating');
});
