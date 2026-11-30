"use strict";
// ChessMate 4.1.0 HTTP API: ratings, preferences, friends, feedback, update centre, admin tools.
// Every privileged route re-checks the role in the database; client-supplied roles are never trusted.

const { CATEGORIES, DEFAULT_RATING, normalizeCategory, isCategory } = require("./elo");
const { createLimiter, middleware } = require("./rateLimit");
const V = require("./validate");

const RELEASE_4_1_1 = {
  version: "4.1.1",
  title: "ChessMate 4.1.1 — Consolidated feature and PWA refresh",
  notes: [
    "Live match identity panel: both players' name, avatar, role badge, colour and mode-specific rating.",
    "Separate Rapid, Blitz and Bullet ratings with rating history and per-match rating changes.",
    "Server-side chess clocks for Rapid (10+0), Blitz (3+2) and Bullet (1+0).",
    "Friends: search, requests, accept/reject/remove, online status, activity and match invitations.",
    "Spectator mode: live synchronized board, spectator list and moderated spectator chat.",
    "Feedback Center for players with Admin review, status tracking and response history.",
    "Updates page with What's New and release history; no scheduled update countdowns.",
    "Account preferences saved to the database and restored after refresh or sign-in.",
    "Payment submission with duplicate protection, proof de-duplication and visible status.",
    "Admin tools: server status, audit log, backup export, Owner-only role management, anti-cheat flags.",
    "Preserved the legacy chess client and its assets alongside the active React frontend.",
    "Aligned app, premium and update metadata; refreshed the React PWA shell cache."
  ]
};

function pct(w, l, d) {
  const total = w + l + d;
  return total ? Math.round((w / total) * 1000) / 10 : 0;
}

function ratingRows(rows) {
  const out = {};
  for (const c of CATEGORIES) out[c] = { rating: DEFAULT_RATING, highest: DEFAULT_RATING, games: 0, wins: 0, losses: 0, draws: 0 };
  for (const r of rows) {
    out[r.category] = { rating: r.rating, highest: r.highest_rating, games: r.games, wins: r.wins, losses: r.losses, draws: r.draws, winRate: pct(r.wins, r.losses, r.draws) };
  }
  return out;
}

function pairOf(a, b) {
  const x = Number(a), y = Number(b);
  return x < y ? [x, y] : [y, x];
}

function register(deps) {
  const { app, io, pool, auth, adminAuth, roleOfUser, presenceOf, liveStats, startedAt, version } = deps;

  const wrap = fn => (req, res) => fn(req, res).catch(error => {
    console.error(`${req.method} ${req.originalUrl} failed:`, error.message);
    if (!res.headersSent) res.status(500).json({ error: "Something went wrong. Please try again." });
  });

  const limitFeedback = middleware(createLimiter({ windowMs: 3600_000, max: 8 }));
  const limitFriends = middleware(createLimiter({ windowMs: 60_000, max: 30 }));
  const limitSearch = middleware(createLimiter({ windowMs: 60_000, max: 40 }));
  const limitPrefs = middleware(createLimiter({ windowMs: 60_000, max: 30 }));

  async function audit(actor, action, target, detail = {}) {
    try {
      await pool.query("INSERT INTO audit_logs(actor_id,actor_name,action,target,detail) VALUES($1,$2,$3,$4,$5::jsonb)",
        [actor?.id ?? null, actor?.username ?? null, action, target ?? null, JSON.stringify(detail)]);
    } catch (e) { console.error("Audit log failed:", e.message); }
  }

  // Owner-only guard: role is derived from the database row, never from the token.
  async function ownerAuth(req, res, next) {
    adminAuth(req, res, () => {
      if (roleOfUser(req.admin.username, req.admin.is_admin) !== "OWNER") {
        return res.status(403).json({ error: "Owner access required." });
      }
      next();
    });
  }

  async function userByName(name) {
    const r = await pool.query("SELECT id,username,is_admin,banned_at FROM users WHERE LOWER(username)=LOWER($1)", [String(name || "").trim()]);
    return r.rows[0] || null;
  }

  // ---------------------------------------------------------------- ratings
  app.get("/api/ratings/me", auth, wrap(async (req, res) => {
    const r = await pool.query("SELECT * FROM user_ratings WHERE user_id=$1", [req.user.id]);
    res.json({ ratings: ratingRows(r.rows) });
  }));

  app.get("/api/ratings/:username/history", wrap(async (req, res) => {
    const u = await userByName(req.params.username);
    if (!u) return res.status(404).json({ error: "Player not found." });
    const category = req.query.category ? normalizeCategory(req.query.category, null) : null;
    if (req.query.category && !category) return res.status(400).json({ error: "Unknown rating category." });
    const r = await pool.query(
      `SELECT category,rating_before,rating_after,delta,match_id,created_at FROM rating_history
       WHERE user_id=$1 AND ($2::text IS NULL OR category=$2) ORDER BY id DESC LIMIT 100`, [u.id, category]);
    res.json({ history: r.rows });
  }));

  app.get("/api/leaderboard/:category", wrap(async (req, res) => {
    if (!isCategory(req.params.category)) return res.status(400).json({ error: "Unknown rating category." });
    const r = await pool.query(
      `SELECT u.username,u.is_admin,ur.rating,ur.wins,ur.losses,ur.draws FROM user_ratings ur
       JOIN users u ON u.id=ur.user_id WHERE ur.category=$1 AND ur.games>0 AND u.banned_at IS NULL
       ORDER BY ur.rating DESC, ur.wins DESC LIMIT 50`, [req.params.category]);
    res.json({ category: req.params.category, players: r.rows.map(p => ({ ...p, role: roleOfUser(p.username, p.is_admin) || "PLAYER", is_admin: undefined })) });
  }));

  // Public profile with everything the profile page needs. Role is computed server-side.
  app.get("/api/players/:username", wrap(async (req, res) => {
    const r = await pool.query(
      "SELECT id,username,is_admin,avatar_key,board_key,created_at FROM users WHERE LOWER(username)=LOWER($1) AND banned_at IS NULL", [req.params.username]);
    const u = r.rows[0];
    if (!u) return res.status(404).json({ error: "Player not found." });
    const [ratings, recent] = await Promise.all([
      pool.query("SELECT * FROM user_ratings WHERE user_id=$1", [u.id]),
      pool.query(
        `SELECT m.id,m.result,m.category,m.ranked,m.reason,m.created_at,w.username AS white_name,b.username AS black_name,
                m.white_id,m.black_id,m.white_rating_change,m.black_rating_change
         FROM matches m LEFT JOIN users w ON w.id=m.white_id LEFT JOIN users b ON b.id=m.black_id
         WHERE m.white_id=$1 OR m.black_id=$1 ORDER BY m.id DESC LIMIT 20`, [u.id])
    ]);
    const ratingMap = ratingRows(ratings.rows);
    const totals = CATEGORIES.reduce((a, c) => ({ w: a.w + ratingMap[c].wins, l: a.l + ratingMap[c].losses, d: a.d + ratingMap[c].draws }), { w: 0, l: 0, d: 0 });
    const presence = presenceOf(u.id);
    res.json({
      player: {
        username: u.username, role: roleOfUser(u.username, u.is_admin) || "PLAYER", avatar: u.avatar_key, board: u.board_key,
        memberSince: u.created_at, online: presence.online, activity: presence.activity,
        ratings: ratingMap, winRate: pct(totals.w, totals.l, totals.d), totals,
        recent: recent.rows.map(m => ({
          id: m.id, category: m.category, ranked: m.ranked, reason: m.reason, createdAt: m.created_at,
          white: m.white_name, black: m.black_name, result: m.result,
          ratingChange: m.white_id === u.id ? m.white_rating_change : m.black_rating_change
        }))
      }
    });
  }));

  // ---------------------------------------------------------------- preferences
  app.get("/api/preferences", auth, wrap(async (req, res) => {
    const r = await pool.query("SELECT prefs,updated_at FROM user_preferences WHERE user_id=$1", [req.user.id]);
    res.json({ preferences: r.rows[0]?.prefs || {}, updatedAt: r.rows[0]?.updated_at || null });
  }));

  app.put("/api/preferences", auth, limitPrefs, wrap(async (req, res) => {
    const clean = V.sanitizePreferences(req.body?.preferences);
    if (!Object.keys(clean).length) return res.status(400).json({ error: "No valid preferences supplied." });
    const r = await pool.query(
      `INSERT INTO user_preferences(user_id,prefs,updated_at) VALUES($1,$2::jsonb,NOW())
       ON CONFLICT(user_id) DO UPDATE SET prefs=user_preferences.prefs || EXCLUDED.prefs, updated_at=NOW() RETURNING prefs`,
      [req.user.id, JSON.stringify(clean)]);
    res.json({ preferences: r.rows[0].prefs });
  }));

  // ---------------------------------------------------------------- friends
  app.get("/api/players/search/query", auth, limitSearch, wrap(async (req, res) => {
    const q = V.cleanText(req.query.q, 18).replace(/[\\%_]/g, m => "\\" + m);
    if (q.length < 2) return res.json({ players: [] });
    const r = await pool.query(
      `SELECT u.id,u.username,u.is_admin,COALESCE(ur.rating,800) AS rapid FROM users u
       LEFT JOIN user_ratings ur ON ur.user_id=u.id AND ur.category='rapid'
       WHERE u.username ILIKE $1 || '%' AND u.id<>$2 AND u.banned_at IS NULL ORDER BY u.username LIMIT 10`, [q, req.user.id]);
    res.json({ players: r.rows.map(p => ({ username: p.username, role: roleOfUser(p.username, p.is_admin) || "PLAYER", rapid: p.rapid, online: presenceOf(p.id).online })) });
  }));

  app.get("/api/friends", auth, wrap(async (req, res) => {
    const r = await pool.query(
      `SELECT f.status,f.requester_id,f.created_at,u.id,u.username,u.is_admin,u.last_seen_at,u.avatar_key
       FROM friendships f JOIN users u ON u.id = CASE WHEN f.user_low=$1 THEN f.user_high ELSE f.user_low END
       WHERE (f.user_low=$1 OR f.user_high=$1) AND u.banned_at IS NULL ORDER BY u.username`, [req.user.id]);
    const shape = x => {
      const p = presenceOf(x.id);
      return { username: x.username, role: roleOfUser(x.username, x.is_admin) || "PLAYER", avatar: x.avatar_key, online: p.online, activity: p.activity, lastSeen: x.last_seen_at, since: x.created_at };
    };
    res.json({
      friends: r.rows.filter(x => x.status === "accepted").map(shape),
      incoming: r.rows.filter(x => x.status === "pending" && String(x.requester_id) !== String(req.user.id)).map(shape),
      outgoing: r.rows.filter(x => x.status === "pending" && String(x.requester_id) === String(req.user.id)).map(shape)
    });
  }));

  function notifyUser(userId, event, payload) {
    for (const sid of deps.socketIdsOf(userId)) io.to(sid).emit(event, payload);
  }

  app.post("/api/friends/request", auth, limitFriends, wrap(async (req, res) => {
    const target = await userByName(req.body?.username);
    if (!target || target.banned_at) return res.status(404).json({ error: "Player not found." });
    if (String(target.id) === String(req.user.id)) return res.status(400).json({ error: "You cannot add yourself." });
    const [lo, hi] = pairOf(req.user.id, target.id);
    const existing = await pool.query("SELECT * FROM friendships WHERE user_low=$1 AND user_high=$2", [lo, hi]);
    const row = existing.rows[0];
    if (row?.status === "accepted") return res.status(409).json({ error: "You are already friends." });
    if (row?.status === "pending") {
      if (String(row.requester_id) === String(req.user.id)) return res.status(409).json({ error: "Request already sent." });
      // They already asked us: accepting is the natural outcome.
      await pool.query("UPDATE friendships SET status='accepted',responded_at=NOW() WHERE user_low=$1 AND user_high=$2", [lo, hi]);
      notifyUser(target.id, "friends-changed", {});
      return res.json({ status: "accepted" });
    }
    await pool.query("INSERT INTO friendships(user_low,user_high,requester_id) VALUES($1,$2,$3)", [lo, hi, req.user.id]);
    notifyUser(target.id, "friends-changed", { from: req.user.username });
    res.status(201).json({ status: "pending" });
  }));

  app.post("/api/friends/respond", auth, limitFriends, wrap(async (req, res) => {
    const other = await userByName(req.body?.username);
    if (!other) return res.status(404).json({ error: "Player not found." });
    const [lo, hi] = pairOf(req.user.id, other.id);
    const accept = req.body?.accept === true;
    const q = accept
      ? "UPDATE friendships SET status='accepted',responded_at=NOW() WHERE user_low=$1 AND user_high=$2 AND status='pending' AND requester_id=$3 RETURNING 1"
      : "DELETE FROM friendships WHERE user_low=$1 AND user_high=$2 AND status='pending' AND requester_id=$3 RETURNING 1";
    const r = await pool.query(q, [lo, hi, other.id]); // only the *recipient* may respond; requester_id must be the other user
    if (!r.rowCount) return res.status(404).json({ error: "No pending request from that player." });
    notifyUser(other.id, "friends-changed", {});
    res.json({ status: accept ? "accepted" : "rejected" });
  }));

  app.post("/api/friends/remove", auth, limitFriends, wrap(async (req, res) => {
    const other = await userByName(req.body?.username);
    if (!other) return res.status(404).json({ error: "Player not found." });
    const [lo, hi] = pairOf(req.user.id, other.id);
    // Also lets a requester cancel their own outgoing request.
    const r = await pool.query("DELETE FROM friendships WHERE user_low=$1 AND user_high=$2 RETURNING 1", [lo, hi]);
    if (!r.rowCount) return res.status(404).json({ error: "You are not connected with that player." });
    notifyUser(other.id, "friends-changed", {});
    res.json({ removed: true });
  }));

  // ---------------------------------------------------------------- feedback
  app.post("/api/feedback", auth, limitFeedback, wrap(async (req, res) => {
    const v = V.validateFeedback(req.body);
    if (v.error) return res.status(400).json({ error: v.error });
    const dup = await pool.query(
      "SELECT 1 FROM feedback WHERE user_id=$1 AND title=$2 AND message=$3 AND created_at > NOW() - INTERVAL '1 day'",
      [req.user.id, v.value.title, v.value.message]);
    if (dup.rowCount) return res.status(409).json({ error: "You already submitted this feedback." });
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const ins = await client.query(
        "INSERT INTO feedback(user_id,type,title,message) VALUES($1,$2,$3,$4) RETURNING id,status,created_at",
        [req.user.id, v.value.type, v.value.title, v.value.message]);
      await client.query("INSERT INTO feedback_history(feedback_id,actor_id,to_status,note) VALUES($1,$2,'Pending','Submitted')", [ins.rows[0].id, req.user.id]);
      await client.query("COMMIT");
      res.status(201).json({ feedback: { id: ins.rows[0].id, status: "Pending", createdAt: ins.rows[0].created_at, ...v.value } });
    } catch (e) { await client.query("ROLLBACK").catch(() => {}); throw e; } finally { client.release(); }
  }));

  app.get("/api/feedback/mine", auth, wrap(async (req, res) => {
    const r = await pool.query(
      "SELECT id,type,title,message,status,admin_response,created_at,updated_at FROM feedback WHERE user_id=$1 ORDER BY id DESC LIMIT 100", [req.user.id]);
    res.json({ feedback: r.rows });
  }));

  app.get("/api/feedback/:id(\\d+)", auth, wrap(async (req, res) => {
    const f = await pool.query("SELECT id,type,title,message,status,admin_response,created_at,updated_at FROM feedback WHERE id=$1 AND user_id=$2", [req.params.id, req.user.id]);
    if (!f.rows[0]) return res.status(404).json({ error: "Feedback not found." });
    const h = await pool.query("SELECT from_status,to_status,note,created_at FROM feedback_history WHERE feedback_id=$1 ORDER BY id", [req.params.id]);
    res.json({ feedback: f.rows[0], history: h.rows });
  }));

  app.get("/api/admin/feedback", adminAuth, wrap(async (req, res) => {
    const status = V.validateStatus(String(req.query.status || ""));
    const r = await pool.query(
      `SELECT f.id,f.type,f.title,f.message,f.status,f.admin_response,f.created_at,f.updated_at,u.username
       FROM feedback f JOIN users u ON u.id=f.user_id WHERE ($1::text IS NULL OR f.status=$1) ORDER BY f.id DESC LIMIT 200`, [status]);
    res.json({ feedback: r.rows });
  }));

  app.get("/api/admin/feedback/:id(\\d+)/history", adminAuth, wrap(async (req, res) => {
    const h = await pool.query(
      `SELECT h.from_status,h.to_status,h.note,h.created_at,u.username AS actor FROM feedback_history h
       LEFT JOIN users u ON u.id=h.actor_id WHERE h.feedback_id=$1 ORDER BY h.id`, [req.params.id]);
    res.json({ history: h.rows });
  }));

  app.post("/api/admin/feedback/:id(\\d+)/review", adminAuth, wrap(async (req, res) => {
    const status = V.validateStatus(req.body?.status);
    if (!status) return res.status(400).json({ error: "Invalid status." });
    const response = V.cleanText(req.body?.response, 2000);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const cur = await client.query("SELECT id,status,user_id FROM feedback WHERE id=$1 FOR UPDATE", [req.params.id]);
      if (!cur.rows[0]) { await client.query("ROLLBACK"); return res.status(404).json({ error: "Feedback not found." }); }
      await client.query("UPDATE feedback SET status=$1,admin_response=COALESCE(NULLIF($2,''),admin_response),updated_at=NOW() WHERE id=$3", [status, response, req.params.id]);
      await client.query("INSERT INTO feedback_history(feedback_id,actor_id,from_status,to_status,note) VALUES($1,$2,$3,$4,$5)",
        [req.params.id, req.admin.id, cur.rows[0].status, status, response || null]);
      await client.query("COMMIT");
      notifyUser(cur.rows[0].user_id, "feedback-updated", { id: Number(req.params.id), status });
    } catch (e) { await client.query("ROLLBACK").catch(() => {}); throw e; } finally { client.release(); }
    await audit(req.admin, "feedback.review", `feedback:${req.params.id}`, { status });
    res.json({ success: true, status });
  }));

  // ---------------------------------------------------------------- update centre
  app.get("/api/updates", wrap(async (req, res) => {
    const releases = await pool.query("SELECT version,title,notes,released_at FROM app_releases ORDER BY released_at DESC, id DESC LIMIT 30");
    res.json({
      version,
      current: releases.rows[0] || null,
      history: releases.rows
    });
  }));

  app.post("/api/admin/updates/release", adminAuth, wrap(async (req, res) => {
    const ver = String(req.body?.version || "");
    if (!/^\d+\.\d+\.\d+$/.test(ver)) return res.status(400).json({ error: "Version must look like 4.2.0." });
    const title = V.cleanText(req.body?.title, 120);
    const notes = (Array.isArray(req.body?.notes) ? req.body.notes : []).map(n => V.cleanText(n, 300)).filter(Boolean).slice(0, 25);
    if (!title || !notes.length) return res.status(400).json({ error: "Title and at least one note are required." });
    const r = await pool.query("INSERT INTO app_releases(version,title,notes) VALUES($1,$2,$3::jsonb) ON CONFLICT(version) DO NOTHING RETURNING id", [ver, title, JSON.stringify(notes)]);
    if (!r.rowCount) return res.status(409).json({ error: "That version already exists." });
    await audit(req.admin, "release.publish", ver, { title });
    io.emit("release-published", { version: ver, title });
    res.status(201).json({ success: true });
  }));

  // ---------------------------------------------------------------- payments (status + review)
  app.get("/api/economy/topups", auth, wrap(async (req, res) => {
    const r = await pool.query(
      "SELECT reference,php_amount,diamonds,status,payer_name,payer_reference,review_note,created_at,reviewed_at FROM topup_requests WHERE user_id=$1 ORDER BY id DESC LIMIT 30", [req.user.id]);
    res.json({ requests: r.rows.map(x => ({ ...x, status: x.status === "paid" ? "approved" : x.status })) });
  }));

  app.post("/api/admin/economy/reject-topup", adminAuth, wrap(async (req, res) => {
    const reference = String(req.body?.reference || "").trim();
    const note = V.cleanText(req.body?.note, 300);
    if (!note) return res.status(400).json({ error: "Give the player a reason for the rejection." });
    const r = await pool.query(
      "UPDATE topup_requests SET status='rejected',reviewed_by=$1,reviewed_at=NOW(),review_note=$2 WHERE reference=$3 AND status='pending' RETURNING user_id",
      [req.admin.id, note, reference]);
    if (!r.rowCount) return res.status(404).json({ error: "No pending request with that reference." });
    notifyUser(r.rows[0].user_id, "payment-updated", { reference, status: "rejected" });
    await audit(req.admin, "payment.reject", reference, { note });
    res.json({ success: true });
  }));

  // ---------------------------------------------------------------- admin: status, audit, players, backup
  app.get("/api/admin/overview", adminAuth, wrap(async (req, res) => {
    const t0 = Date.now();
    const q = async sql => Number((await pool.query(sql)).rows[0].n);
    const [users, matches, pendingTopups, openFeedback, openFlags, banned] = await Promise.all([
      q("SELECT COUNT(*) n FROM users"), q("SELECT COUNT(*) n FROM matches"),
      q("SELECT COUNT(*) n FROM topup_requests WHERE status='pending'"),
      q("SELECT COUNT(*) n FROM feedback WHERE status IN ('Pending','Under Review')"),
      q("SELECT COUNT(*) n FROM anti_cheat_flags WHERE status='open'"),
      q("SELECT COUNT(*) n FROM users WHERE banned_at IS NOT NULL")
    ]);
    const mem = process.memoryUsage();
    res.json({
      version, uptimeSeconds: Math.round((Date.now() - startedAt) / 1000), dbLatencyMs: Date.now() - t0,
      memoryMb: Math.round(mem.rss / 1048576), node: process.version,
      counts: { users, matches, pendingTopups, openFeedback, openFlags, banned }, live: liveStats()
    });
  }));

  app.get("/api/admin/audit", adminAuth, wrap(async (req, res) => {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const r = await pool.query("SELECT id,actor_name,action,target,detail,created_at FROM audit_logs ORDER BY id DESC LIMIT $1", [limit]);
    res.json({ logs: r.rows });
  }));

  app.get("/api/admin/players", adminAuth, wrap(async (req, res) => {
    const q = V.cleanText(req.query.q, 18).replace(/[\\%_]/g, m => "\\" + m);
    const r = await pool.query(
      `SELECT u.id,u.username,u.is_admin,u.banned_at,u.ban_reason,u.created_at,u.diamonds,COALESCE(ur.rating,800) AS rapid
       FROM users u LEFT JOIN user_ratings ur ON ur.user_id=u.id AND ur.category='rapid'
       WHERE ($1='' OR u.username ILIKE '%' || $1 || '%') ORDER BY u.id DESC LIMIT 50`, [q]);
    res.json({ players: r.rows.map(p => ({ id: p.id, username: p.username, role: roleOfUser(p.username, p.is_admin) || "PLAYER", banned: !!p.banned_at, banReason: p.ban_reason, createdAt: p.created_at, diamonds: p.diamonds, rapid: p.rapid })) });
  }));

  app.post("/api/admin/players/ban", adminAuth, wrap(async (req, res) => {
    const target = await userByName(req.body?.username);
    if (!target) return res.status(404).json({ error: "Player not found." });
    if (roleOfUser(target.username, target.is_admin)) return res.status(403).json({ error: "Admin and Owner accounts cannot be banned here." });
    const ban = req.body?.banned !== false;
    const reason = V.cleanText(req.body?.reason, 200);
    if (ban && !reason) return res.status(400).json({ error: "A reason is required." });
    await pool.query("UPDATE users SET banned_at=$1,ban_reason=$2 WHERE id=$3", [ban ? new Date() : null, ban ? reason : null, target.id]);
    deps.setBanned(target.id, ban);
    if (ban) deps.disconnectUser(target.id);
    await audit(req.admin, ban ? "player.ban" : "player.unban", target.username, { reason });
    res.json({ success: true, banned: ban });
  }));

  // Owner-only: grant or revoke Admin. The Owner account itself can never be changed here.
  app.post("/api/owner/role", ownerAuth, wrap(async (req, res) => {
    const target = await userByName(req.body?.username);
    if (!target) return res.status(404).json({ error: "Player not found." });
    if (roleOfUser(target.username, target.is_admin) === "OWNER") return res.status(403).json({ error: "The Owner role cannot be changed." });
    const makeAdmin = req.body?.admin === true;
    await pool.query("UPDATE users SET is_admin=$1 WHERE id=$2", [makeAdmin, target.id]);
    deps.refreshSocketUser(target.id);
    await audit(req.admin, makeAdmin ? "role.grant_admin" : "role.revoke_admin", target.username);
    res.json({ success: true, role: makeAdmin ? "ADMIN" : "PLAYER" });
  }));

  app.get("/api/admin/anti-cheat", adminAuth, wrap(async (req, res) => {
    const r = await pool.query(
      `SELECT a.id,a.kind,a.detail,a.status,a.created_at,a.match_id,u.username FROM anti_cheat_flags a
       JOIN users u ON u.id=a.user_id ORDER BY (a.status='open') DESC, a.id DESC LIMIT 100`);
    res.json({ flags: r.rows });
  }));

  app.post("/api/admin/anti-cheat/:id(\\d+)", adminAuth, wrap(async (req, res) => {
    const status = String(req.body?.status || "");
    if (!["open", "dismissed", "actioned"].includes(status)) return res.status(400).json({ error: "Invalid status." });
    const r = await pool.query("UPDATE anti_cheat_flags SET status=$1 WHERE id=$2 RETURNING id", [status, req.params.id]);
    if (!r.rowCount) return res.status(404).json({ error: "Flag not found." });
    await audit(req.admin, "anticheat.review", `flag:${req.params.id}`, { status });
    res.json({ success: true });
  }));

  // Backup export. Password hashes and payment-proof images are deliberately excluded.
  app.get("/api/admin/backup", adminAuth, wrap(async (req, res) => {
    const tables = {
      users: "SELECT id,username,is_admin,rating,highest_rating,wins,losses,draws,diamonds,avatar_key,board_key,created_at,banned_at FROM users",
      user_ratings: "SELECT * FROM user_ratings", rating_history: "SELECT * FROM rating_history",
      matches: "SELECT * FROM matches", feedback: "SELECT * FROM feedback", feedback_history: "SELECT * FROM feedback_history",
      app_releases: "SELECT * FROM app_releases", app_settings: "SELECT * FROM app_settings",
      cosmetic_purchases: "SELECT * FROM cosmetic_purchases", diamond_ledger: "SELECT * FROM diamond_ledger"
    };
    const out = { exportedAt: new Date().toISOString(), version, tables: {} };
    for (const [name, sql] of Object.entries(tables)) out.tables[name] = (await pool.query(sql)).rows;
    await audit(req.admin, "backup.export", null, { tables: Object.keys(tables) });
    res.setHeader("Content-Disposition", `attachment; filename="chessmate-backup-${Date.now()}.json"`);
    res.json(out);
  }));

  return { audit };
}

async function seedReleases(pool) {
  await pool.query("INSERT INTO app_releases(version,title,notes) VALUES($1,$2,$3::jsonb) ON CONFLICT(version) DO NOTHING",
    [RELEASE_4_1_1.version, RELEASE_4_1_1.title, JSON.stringify(RELEASE_4_1_1.notes)]);
}

module.exports = { register, seedReleases, RELEASE_4_1_1, pct, ratingRows, pairOf };
