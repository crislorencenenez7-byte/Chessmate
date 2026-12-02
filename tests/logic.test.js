"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const ELO = require("../server/elo");
const Clock = require("../server/clock");
const { createLimiter } = require("../server/rateLimit");
const V = require("../server/validate");

test("ELO: equal ratings, win gives +12 / loss -12 at K=24", () => {
  assert.equal(ELO.eloDelta(1000, 1000, 1, 24), 12);
  assert.equal(ELO.eloDelta(1000, 1000, 0, 24), -12);
  assert.equal(ELO.eloDelta(1000, 1000, 0.5, 24), 0);
});

test("ELO: upset pays more than expected win", () => {
  assert.ok(ELO.eloDelta(800, 1200, 1) > ELO.eloDelta(1200, 800, 1));
});

test("ELO: rejects invalid scores and ratings", () => {
  assert.throws(() => ELO.eloDelta(1000, 1000, 2), RangeError);
  assert.throws(() => ELO.eloDelta(NaN, 1000, 1), TypeError);
  assert.throws(() => ELO.computeMatch({ rating: 1, games: 0 }, { rating: 1, games: 0 }, "bogus"), RangeError);
});

test("ELO: provisional players use K=40, strong players K=16", () => {
  assert.equal(ELO.kFactor(800, 3), 40);
  assert.equal(ELO.kFactor(1500, 50), 24);
  assert.equal(ELO.kFactor(2300, 50), 16);
});

test("ELO: computeMatch is roughly zero-sum for established equals and never drops below 0", () => {
  const r = ELO.computeMatch({ rating: 1500, games: 50 }, { rating: 1500, games: 50 }, "white");
  assert.equal(r.whiteDelta, -r.blackDelta);
  const floor = ELO.computeMatch({ rating: 5, games: 50 }, { rating: 1500, games: 50 }, "black");
  assert.ok(5 + floor.whiteDelta >= 0);
});

test("ELO: unfinished, unranked and too-short games are not rated", () => {
  assert.equal(ELO.isRatableFinish({ ranked: false, reason: "checkmate", plies: 40 }), false);
  assert.equal(ELO.isRatableFinish({ ranked: true, reason: "checkmate", plies: 3 }), false);
  assert.equal(ELO.isRatableFinish({ ranked: true, reason: "server-crash", plies: 40 }), false);
  assert.equal(ELO.isRatableFinish({ ranked: true, reason: "resignation", plies: 12 }), true);
  assert.equal(ELO.isRatableFinish({ ranked: true, reason: "timeout", plies: 12 }), true);
});

test("Categories are normalised; unknown values fall back to rapid", () => {
  assert.equal(ELO.normalizeCategory("BLITZ"), "blitz");
  assert.equal(ELO.normalizeCategory("hyper"), "rapid");
  assert.deepEqual([...ELO.CATEGORIES], ["rapid", "blitz", "bullet"]);
});

test("Clock: time is charged to the side to move; increment is added after a move", () => {
  const c = Clock.createClock({ base: 60, inc: 2 }, 0);
  Clock.start(c, 0);
  assert.equal(Clock.press(c, "white", 5000), null);
  assert.equal(c.remaining.white, 60000 - 5000 + 2000);
  assert.equal(c.turn, "black");
  assert.equal(Clock.snapshot(c, 8000).black, 60000 - 3000);
});

test("Clock: flag falls when time runs out, and out-of-turn presses are ignored", () => {
  const c = Clock.createClock({ base: 1, inc: 0 }, 0);
  Clock.start(c, 0);
  assert.equal(Clock.press(c, "black", 100), null);
  assert.equal(Clock.press(c, "white", 1500), "white");
  assert.equal(c.remaining.white, 0);
});

test("Rate limiter blocks after max hits and recovers after the window", () => {
  const take = createLimiter({ windowMs: 1000, max: 2 });
  assert.ok(take("k", 0)); assert.ok(take("k", 10)); assert.equal(take("k", 20), false);
  assert.ok(take("k", 2000));
  assert.ok(take("other", 20));
});

test("Feedback validation", () => {
  assert.ok(V.validateFeedback({ type: "bug", title: "Board glitch", message: "The board flickers on resize." }).value);
  assert.ok(V.validateFeedback({ type: "nope", title: "Board glitch", message: "The board flickers." }).error);
  assert.ok(V.validateFeedback({ type: "bug", title: "x", message: "short" }).error);
  assert.equal(V.validateStatus("Resolved"), "Resolved");
  assert.equal(V.validateStatus("Hacked"), null);
});

test("Preferences: only allow-listed, correctly typed keys survive (no role/balance smuggling)", () => {
  const out = V.sanitizePreferences({ sound: false, role: "OWNER", diamonds: 9999, defaultCategory: "blitz", theme: "<script>", pieceAnimation: "fast" });
  assert.deepEqual(out, { sound: false, defaultCategory: "blitz", pieceAnimation: "fast" });
  assert.deepEqual(V.sanitizePreferences({ aiLevel: 9, botId: "evil", seenRelease: "4.1.0", premove: true }), { seenRelease: "4.1.0", premove: true });
});

test("Spectator chat moderation blocks links and empty text", () => {
  assert.ok(V.moderateChat("https://spam.example").error);
  assert.ok(V.moderateChat("   ").error);
  assert.equal(V.moderateChat("nice move!").value, "nice move!");
});
