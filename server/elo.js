"use strict";
// ChessMate 4.1.0 — pure ELO logic (no I/O). Separate ratings per category.

const CATEGORIES = Object.freeze(["rapid", "blitz", "bullet"]);
const DEFAULT_RATING = 800;
const PROVISIONAL_GAMES = 10;

// Server-enforced clocks: base seconds + increment seconds.
const TIME_CONTROLS = Object.freeze({
  rapid: { base: 600, inc: 0, label: "Rapid 10+0" },
  blitz: { base: 180, inc: 2, label: "Blitz 3+2" },
  bullet: { base: 60, inc: 0, label: "Bullet 1+0" }
});

function isCategory(value) {
  return CATEGORIES.includes(value);
}

function normalizeCategory(value, fallback = "rapid") {
  const v = String(value || "").toLowerCase();
  return isCategory(v) ? v : fallback;
}

// K-factor: provisional players move faster; high-rated players move slower.
function kFactor(rating, gamesPlayed) {
  if (gamesPlayed < PROVISIONAL_GAMES) return 40;
  if (rating >= 2200) return 16;
  return 24;
}

function expectedScore(a, b) {
  return 1 / (1 + Math.pow(10, (b - a) / 400));
}

// Returns the integer rating change for player A. score: 1 win, 0.5 draw, 0 loss.
function eloDelta(ratingA, ratingB, score, k = 24) {
  if (![1, 0.5, 0].includes(score)) throw new RangeError("score must be 0, 0.5 or 1");
  if (!Number.isFinite(ratingA) || !Number.isFinite(ratingB)) throw new TypeError("ratings must be numbers");
  return Math.round(k * (score - expectedScore(ratingA, ratingB)));
}

// Computes both players' new ratings. Ratings never drop below 0.
function computeMatch(white, black, result) {
  if (!["white", "black", "draw"].includes(result)) throw new RangeError("invalid result");
  const sw = result === "draw" ? 0.5 : result === "white" ? 1 : 0;
  const dw = eloDelta(white.rating, black.rating, sw, kFactor(white.rating, white.games));
  const db = eloDelta(black.rating, white.rating, 1 - sw, kFactor(black.rating, black.games));
  return {
    whiteDelta: Math.max(dw, -white.rating),
    blackDelta: Math.max(db, -black.rating)
  };
}

// A game is rated only when it genuinely finished and both sides played enough.
const MIN_PLIES_FOR_RATED = 4;
const RATED_REASONS = new Set(["checkmate", "resignation", "timeout", "stalemate", "insufficient material", "threefold repetition", "50-move rule", "agreement"]);

function isRatableFinish({ ranked, reason, plies }) {
  if (!ranked) return false;
  if (!RATED_REASONS.has(reason) && reason !== "abandonment") return false;
  return plies >= MIN_PLIES_FOR_RATED;
}

module.exports = {
  CATEGORIES, DEFAULT_RATING, PROVISIONAL_GAMES, TIME_CONTROLS,
  isCategory, normalizeCategory, kFactor, expectedScore, eloDelta, computeMatch, isRatableFinish, MIN_PLIES_FOR_RATED
};
