'use strict';

function normalizeRatingMode(mode) {
  return ['rapid', 'blitz', 'bullet'].includes(mode) ? mode : 'rapid';
}

function ratingColumnFor(mode) {
  const normalized = normalizeRatingMode(mode);
  return normalized === 'blitz' ? 'blitz_rating' : normalized === 'bullet' ? 'bullet_rating' : 'rapid_rating';
}

function eloDelta(a, b, scoreA, K = 24) {
  const expected = 1 / (1 + Math.pow(10, (b - a) / 400));
  return Math.round(K * (scoreA - expected));
}

module.exports = { eloDelta, normalizeRatingMode, ratingColumnFor };
