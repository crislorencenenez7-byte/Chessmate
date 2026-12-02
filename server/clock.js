"use strict";
// Server-authoritative chess clock. Time is measured with a monotonic-ish Date.now().

function createClock(control, now = Date.now()) {
  return {
    remaining: { white: control.base * 1000, black: control.base * 1000 },
    inc: control.inc * 1000,
    turn: "white",
    lastTick: now,
    running: false
  };
}

function start(clock, now = Date.now()) {
  clock.running = true;
  clock.lastTick = now;
  return clock;
}

// Charges elapsed time to the side to move. Returns the loser colour if flagged, otherwise null.
function charge(clock, now = Date.now()) {
  if (!clock.running) return null;
  const elapsed = Math.max(0, now - clock.lastTick);
  clock.remaining[clock.turn] -= elapsed;
  clock.lastTick = now;
  return clock.remaining[clock.turn] <= 0 ? clock.turn : null;
}

// Called after a legal move by `mover`. Returns the flagged colour or null.
function press(clock, mover, now = Date.now()) {
  if (clock.turn !== mover) return null;
  const flagged = charge(clock, now);
  if (flagged) { clock.remaining[flagged] = 0; return flagged; }
  clock.remaining[mover] += clock.inc;
  clock.turn = mover === "white" ? "black" : "white";
  clock.lastTick = now;
  return null;
}

function snapshot(clock, now = Date.now()) {
  const copy = { white: clock.remaining.white, black: clock.remaining.black };
  if (clock.running) copy[clock.turn] = Math.max(0, copy[clock.turn] - (now - clock.lastTick));
  return { white: Math.round(copy.white), black: Math.round(copy.black), turn: clock.turn, running: clock.running, serverTime: now };
}

module.exports = { createClock, start, charge, press, snapshot };
