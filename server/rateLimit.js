"use strict";
// Small in-memory sliding-window rate limiter (per key). Suitable for a single Render instance.

function createLimiter({ windowMs, max }) {
  const hits = new Map();
  let lastSweep = Date.now();
  return function take(key, now = Date.now()) {
    if (now - lastSweep > windowMs * 2) {
      for (const [k, arr] of hits) {
        if (!arr.length || now - arr[arr.length - 1] > windowMs) hits.delete(k);
      }
      lastSweep = now;
    }
    const arr = (hits.get(key) || []).filter(t => now - t < windowMs);
    if (arr.length >= max) { hits.set(key, arr); return false; }
    arr.push(now);
    hits.set(key, arr);
    return true;
  };
}

function middleware(limiter, keyFn) {
  return (req, res, next) => {
    const key = keyFn ? keyFn(req) : (req.user?.id ? `u${req.user.id}` : req.ip);
    if (limiter(`${req.method}:${req.baseUrl || ""}${req.path}:${key}`)) return next();
    res.status(429).json({ error: "Too many requests. Please slow down." });
  };
}

module.exports = { createLimiter, middleware };
