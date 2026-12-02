"use strict";

const FEEDBACK_TYPES = ["suggestion", "bug", "opinion", "feature"];
const FEEDBACK_STATUSES = ["Pending", "Under Review", "Accepted", "Rejected", "Resolved"];

function cleanText(value, max) {
  return String(value ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
}

function validateFeedback(body) {
  const type = String(body?.type || "").toLowerCase();
  const title = cleanText(body?.title, 120);
  const message = cleanText(body?.message, 4000);
  if (!FEEDBACK_TYPES.includes(type)) return { error: "Choose a feedback type." };
  if (title.length < 4) return { error: "Title must be at least 4 characters." };
  if (message.length < 10) return { error: "Message must be at least 10 characters." };
  return { value: { type, title, message } };
}

function validateStatus(status) {
  return FEEDBACK_STATUSES.includes(status) ? status : null;
}

const USERNAME_RE = /^[A-Za-z0-9_]{3,18}$/;

// Player preferences are an allow-list so clients can never store arbitrary blobs or privileged fields.
const PREF_SCHEMA = {
  sound: v => typeof v === "boolean",
  moveHints: v => typeof v === "boolean",
  showCoordinates: v => typeof v === "boolean",
  autoQueen: v => typeof v === "boolean",
  pieceAnimation: v => ["off", "fast", "normal"].includes(v),
  defaultCategory: v => ["rapid", "blitz", "bullet"].includes(v),
  theme: v => ["dark", "midnight", "graphite"].includes(v),
  boardOrientation: v => ["auto", "white", "black"].includes(v),
  botId: v => ["beginner", "club", "fischer", "master", "mittens", "stockfish"].includes(v),
  aiLevel: v => Number.isInteger(v) && v >= 0 && v <= 4,
  premove: v => typeof v === "boolean",
  coachVoice: v => typeof v === "boolean",
  allowSpectators: v => typeof v === "boolean",
  seenCycle: v => Number.isInteger(v) && v >= 0 && v < 1e7,
  seenRelease: v => typeof v === "string" && /^\d+\.\d+\.\d+$/.test(v),
  brilliantMoveEnabled: v => typeof v === "boolean"
};

function sanitizePreferences(input) {
  const out = {};
  for (const [k, check] of Object.entries(PREF_SCHEMA)) {
    if (input && Object.prototype.hasOwnProperty.call(input, k) && check(input[k])) out[k] = input[k];
  }
  return out;
}

const BLOCKED_CHAT = [/\bhttps?:\/\//i, /\bwww\./i];
function moderateChat(text) {
  const t = cleanText(text, 200);
  if (!t) return { error: "Empty message." };
  if (BLOCKED_CHAT.some(r => r.test(t))) return { error: "Links are not allowed in spectator chat." };
  return { value: t };
}

module.exports = { FEEDBACK_TYPES, FEEDBACK_STATUSES, cleanText, validateFeedback, validateStatus, USERNAME_RE, sanitizePreferences, moderateChat };
