const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { Chess } = require("chess.js");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const path = require("path");
const fs = require("fs");

// Read .env without requiring dotenv
const envFile = path.join(__dirname, ".env");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
}

const { pool, initDb, initAdminSettings } = require("./db");
const { runMigrations } = require("./server/migrate");
const ELO = require("./server/elo");
const Clock = require("./server/clock");
const V410 = require("./server/v410");
const { moderateChat } = require("./server/validate");
const APP_VERSION = require("./package.json").version;
const STARTED_AT = Date.now();
let v410api = null;
const bannedIds = new Set();
function auditLog(actor, action, target, detail) {
  return v410api ? v410api.audit(actor, action, target, detail) : Promise.resolve();
}

const app = express();
const server = http.createServer(app);
const FRONTEND_ORIGIN = (process.env.FRONTEND_ORIGIN || "").trim();
const io = new Server(server, { cors: { origin: FRONTEND_ORIGIN || "*" } });

const PORT = process.env.PORT || 3000;

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is not configured.");
}
const SECRET = process.env.JWT_SECRET;


// Allow an explicitly configured static frontend (for example GitHub Pages).
// Local same-origin Termux use does not need any CORS configuration.
app.use((req, res, next) => {
  const origin = req.headers.origin;

  // Resource packs are public static assets; allow cross-origin downloads.
  // Private API routes remain restricted to FRONTEND_ORIGIN below.
  if (req.path === "/resources" || req.path.startsWith("/resources/")) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  }

  if (origin && FRONTEND_ORIGIN && origin === FRONTEND_ORIGIN) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: "6mb" }));
app.use("/resources", express.static(path.join(__dirname, "resource-packs"), {
  maxAge: "1y",
  immutable: true,
  fallthrough: false
}));

app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (req, res) => res.json({ ok: true, service: "ChessMate API", version: require("./package.json").version, routes: ["/api/announcement", "/api/event", "/api/economy/equip"] }));


function tokenFor(user) {
  return jwt.sign(
    { id: user.id, username: user.username },
    SECRET,
    { expiresIn: "7d" }
  );
}

function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");
  try {
    req.user = jwt.verify(token, SECRET);
  } catch {
    return res.status(401).json({ error: "Please log in." });
  }
  if (bannedIds.has(String(req.user.id))) return res.status(403).json({ error: "This account has been suspended." });
  next();
}


async function adminAuth(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");

  let payload;
  try {
    payload = jwt.verify(token, SECRET);
  } catch {
    return res.status(401).json({ error: "Please log in first." });
  }

  try {
    const result = await pool.query(
      "SELECT id, username, is_admin, avatar_key FROM users WHERE id = $1",
      [payload.id]
    );

    const account = result.rows[0];
    if (!account || account.is_admin !== true) {
      return res.status(403).json({ error: "Admin access required." });
    }

    req.admin = account;
    next();
  } catch (error) {
    console.error("Admin authentication error:", error.message);
    res.status(500).json({ error: "Could not verify Admin access." });
  }
}

app.get("/api/settings", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT value FROM app_settings WHERE key=$1",
      ["always_show_brilliant_move"]
    );
    res.json({
      alwaysShowBrilliantMove: result.rows[0]?.value === true
    });
  } catch (error) {
    console.error("Settings error:", error.message);
    res.status(500).json({ error: "Could not load settings." });
  }
});

app.get("/api/admin/settings", adminAuth, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT value FROM app_settings WHERE key=$1",
      ["always_show_brilliant_move"]
    );
    res.json({
      alwaysShowBrilliantMove: result.rows[0]?.value === true
    });
  } catch (error) {
    res.status(500).json({ error: "Could not load admin settings." });
  }
});

app.post("/api/admin/settings/brilliant-move", adminAuth, async (req, res) => {
  const enabled = req.body.enabled;
  if (typeof enabled !== "boolean") {
    return res.status(400).json({ error: "enabled must be true or false." });
  }

  try {
    await pool.query(
      `INSERT INTO app_settings(key,value,updated_at)
       VALUES($1,$2::jsonb,NOW())
       ON CONFLICT(key) DO UPDATE
       SET value=EXCLUDED.value, updated_at=NOW()`,
      ["always_show_brilliant_move", JSON.stringify(enabled)]
    );

    io.emit("app-settings", { alwaysShowBrilliantMove: enabled });
    res.json({ success: true, alwaysShowBrilliantMove: enabled });
  } catch (error) {
    console.error("Brilliant Move setting error:", error.message);
    res.status(500).json({ error: "Could not save setting." });
  }
});

app.get("/api/event", async (req, res) => {
  try {
    const result = await pool.query("SELECT value FROM app_settings WHERE key=$1", ["raining_tacos_event"]);
    const value = result.rows[0]?.value || {};
    const now = Date.now();
    const end = Date.parse(value.endAt || "");
    // A saved schedule is NEVER live until an Admin explicitly presses Start.
    const expired = value.status === "running" && Number.isFinite(end) && now >= end;
    const active = value.status === "running" && (!Number.isFinite(end) || now < end);
    res.json({ active, status: expired ? "ended" : (value.status || "idle"), startAt: value.startAt || null, endAt: value.endAt || null, event: "raining-tacos" });
  } catch (error) {
    console.error("Event status error:", error.message);
    res.status(500).json({ error: "Could not load event status." });
  }
});

app.post("/api/admin/event", adminAuth, async (req, res) => {
  const action = String(req.body.action || "save").toLowerCase();
  try {
    const currentResult = await pool.query("SELECT value FROM app_settings WHERE key=$1", ["raining_tacos_event"]);
    const current = currentResult.rows[0]?.value || {};
    let value = { ...current, event: "raining-tacos" };
    if (action === "save") {
      const startAt = new Date(req.body.startAt);
      const endAt = new Date(req.body.endAt);
      if (!req.body.startAt || !req.body.endAt || !Number.isFinite(startAt.getTime()) || !Number.isFinite(endAt.getTime()) || endAt <= startAt) {
        return res.status(400).json({ error: "Provide valid event start and end dates; end must be later than start." });
      }
      value = { event: "raining-tacos", startAt: startAt.toISOString(), endAt: endAt.toISOString(), status: "scheduled" };
    } else if (action === "start") {
      value = { event: "raining-tacos", status: "running", startAt: new Date().toISOString(), endAt: null, startedAt: new Date().toISOString() };
    } else if (action === "end") {
      value = { ...current, status: "ended", endedAt: new Date().toISOString() };
    } else return res.status(400).json({ error: "Unknown event action. Use save, start, or end." });

    await pool.query(
      `INSERT INTO app_settings(key,value,updated_at) VALUES($1,$2::jsonb,NOW())
       ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value, updated_at=NOW()`,
      ["raining_tacos_event", JSON.stringify(value)]
    );
    const active = value.status === "running";
    io.emit("event-state", { ...value, active });
    auditLog(req.admin, `event.${action}`, "raining-tacos", {});
    res.json({ success: true, ...value, active });
  } catch (error) {
    console.error("Event update error:", error.message);
    res.status(500).json({ error: "Could not update event." });
  }
});

app.get("/api/announcement", async (req, res) => {
  try {
    const result = await pool.query("SELECT value FROM app_settings WHERE key=$1", ["global_announcement"]);
    res.json({ announcement: result.rows[0]?.value || null });
  } catch (error) {
    res.status(500).json({ error: "Could not load announcement." });
  }
});

app.post("/api/admin/announcement", adminAuth, async (req, res) => {
  const message = String(req.body.message || "").trim();
  if (!message || message.length > 180) return res.status(400).json({ error: "Announcement must be 1–180 characters." });
  const username = req.admin.username;
  const role = username.toLowerCase() === "crislorence" ? "OWNER" : "ADMIN";
  const announcement = { id: crypto.randomUUID(), username, role, avatar: req.admin.avatar_key || "avatar_knight", verified: true, message, createdAt: new Date().toISOString() };
  try {
    await pool.query(
      `INSERT INTO app_settings(key,value,updated_at) VALUES($1,$2::jsonb,NOW())
       ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value, updated_at=NOW()`,
      ["global_announcement", JSON.stringify(announcement)]
    );
    io.emit("global-announcement", announcement);
    auditLog(req.admin, "announcement.publish", null, { length: String(announcement.message || "").length });
    res.json({ success: true, announcement });
  } catch (error) {
    console.error("Announcement save error:", error.message);
    res.status(500).json({ error: "Could not publish announcement." });
  }
});

// OWNER for the owner account, ADMIN for other verified admins (same rule as the announcement panel).
function roleOfUser(username, isAdmin) {
  if (isAdmin !== true) return null;
  return String(username || "").toLowerCase() === "crislorence" ? "OWNER" : "ADMIN";
}

function publicUser(u) {
  return {
    id: u.id,
    username: u.username,
    isAdmin: u.is_admin === true,
    role: roleOfUser(u.username, u.is_admin === true),
    rating: u.rating,
    ratings: u.ratings || undefined,
    highestRating: u.highest_rating,
    wins: u.wins,
    losses: u.losses,
    draws: u.draws,
    diamonds: u.diamonds ?? 0,
    avatar: u.avatar_key || "avatar_knight",
    introSeen: u.intro_seen === true,
    board: u.board_key || "classic"
  };
}


app.post("/api/register", async (req, res) => {
  const username = String(req.body.username || "").trim();
  const password = String(req.body.password || "");

  if (!/^[A-Za-z0-9_]{3,18}$/.test(username)) {
    return res.status(400).json({
      error: "Username must be 3–18 letters, numbers, or underscores."
    });
  }

  if (password.length < 8) {
    return res.status(400).json({
      error: "Password must be at least 8 characters."
    });
  }

  try {
    const result = await pool.query(
      "INSERT INTO users(username,password_hash,intro_seen) VALUES($1,$2,FALSE) RETURNING *",
      [username, bcrypt.hashSync(password, 10)]
    );

    const u = result.rows[0];
    res.json({ token: tokenFor(u), user: publicUser(u) });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ error: "That username is already taken." });
    }
    console.error("Registration error:", error.message);
    res.status(500).json({ error: "Registration failed." });
  }
});

app.post("/api/login", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM users WHERE username=$1",
      [String(req.body.username || "").trim()]
    );

    const u = result.rows[0];

    if (!u || !bcrypt.compareSync(
      String(req.body.password || ""),
      u.password_hash
    )) {
      return res.status(401).json({
        error: "Incorrect username or password."
      });
    }

    if (u.banned_at) return res.status(403).json({ error: "This account has been suspended." });
    res.json({ token: tokenFor(u), user: publicUser(u) });
  } catch (error) {
    console.error("Login error:", error.message);
    res.status(500).json({ error: "Login failed." });
  }
});

app.get("/api/me", auth, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM users WHERE id=$1",
      [req.user.id]
    );

    const u = result.rows[0];

    if (!u) {
      return res.status(404).json({ error: "Account not found." });
    }

    const rr = await pool.query("SELECT category,rating FROM user_ratings WHERE user_id=$1", [req.user.id]);
    const ratings = { rapid: u.rating, blitz: ELO.DEFAULT_RATING, bullet: ELO.DEFAULT_RATING };
    for (const r of rr.rows) ratings[r.category] = r.rating;
    res.json({ user: { ...publicUser(u), ratings } });
  } catch (error) {
    console.error("Profile error:", error.message);
    res.status(500).json({ error: "Could not load profile." });
  }
});


app.post("/api/intro/complete", auth, async (req, res) => {
  try {
    await pool.query("UPDATE users SET intro_seen=TRUE WHERE id=$1", [req.user.id]);
    res.json({ ok: true, introSeen: true });
  } catch (error) {
    console.error("Intro completion error:", error.message);
    res.status(500).json({ error: "Could not save intro status." });
  }
});

app.get("/api/leaderboard", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT username,rating,wins,losses,draws FROM users ORDER BY rating DESC,wins DESC LIMIT 50"
    );

    res.json({ players: result.rows });
  } catch (error) {
    console.error("Leaderboard error:", error.message);
    res.status(500).json({ error: "Could not load leaderboard." });
  }
});

app.get("/api/history", auth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT m.*, w.username AS white_name, b.username AS black_name
      FROM matches m
      LEFT JOIN users w ON w.id=m.white_id
      LEFT JOIN users b ON b.id=m.black_id
      WHERE m.white_id=$1 OR m.black_id=$1
      ORDER BY m.id DESC LIMIT 30
    `, [req.user.id]);

    res.json({ matches: result.rows });
  } catch (error) {
    console.error("History error:", error.message);
    res.status(500).json({ error: "Could not load match history." });
  }
});



app.post("/api/admin/tournament/reward", adminAuth, async (req,res) => {
  const username=String(req.body.username||"").trim(), key=String(req.body.key||"");
  const item=COSMETICS[key];
  if (!item?.reward) return res.status(400).json({error:"Choose a tournament reward cosmetic."});
  try {
    const u=await pool.query("SELECT id FROM users WHERE LOWER(username)=LOWER($1)",[username]);
    if (!u.rows[0]) return res.status(404).json({error:"Player not found."});
    await pool.query("INSERT INTO cosmetic_purchases(user_id,cosmetic_key) VALUES($1,$2) ON CONFLICT DO NOTHING",[u.rows[0].id,key]);
    auditLog(req.admin,"tournament.reward",username,{key});
    res.json({success:true,username,key});
  } catch(e) { res.status(500).json({error:"Could not grant reward."}); }
});

// ---------------------------------------------------------------------------
// Diamonds & cosmetics. All balances and purchases are changed server-side.

app.get("/api/admin/economy/pending-topups", adminAuth, async (req,res) => {
  try {
    const r = await pool.query(
      `SELECT tr.reference,tr.php_amount,tr.diamonds,tr.status,tr.created_at,tr.proof_data_url,u.username
       FROM topup_requests tr JOIN users u ON u.id=tr.user_id
       WHERE tr.status='pending' ORDER BY tr.created_at ASC`
    );
    res.json({ requests: r.rows });
  } catch(e) {
    console.error("Pending top-ups:", e.message);
    res.status(500).json({ error: "Could not load pending top-ups." });
  }
});

app.post("/api/admin/economy/verify-topup", adminAuth, async (req,res) => {
  const reference=String(req.body.reference||"").trim();
  const client=await pool.connect();
  try {
    await client.query("BEGIN");
    const pending=await client.query("SELECT * FROM topup_requests WHERE reference=$1 FOR UPDATE",[reference]);
    const row=pending.rows[0];
    if (!row) throw new Error("Top-up request not found.");
    if (row.status !== "pending") throw new Error("Top-up request is already processed.");
    await client.query("UPDATE topup_requests SET status='paid',reviewed_by=$2,reviewed_at=NOW() WHERE id=$1",[row.id,req.admin.id]);
    await client.query("UPDATE users SET diamonds=diamonds+$1 WHERE id=$2",[row.diamonds,row.user_id]);
    await client.query("INSERT INTO diamond_ledger(user_id,amount,reason,reference) VALUES($1,$2,$3,$4)",[row.user_id,row.diamonds,`Verified ₱${row.php_amount} top-up`,reference]);
    const balance=await client.query("SELECT diamonds FROM users WHERE id=$1",[row.user_id]);
    await client.query("COMMIT");
    auditLog(req.admin,"payment.approve",reference,{diamonds:row.diamonds,php:row.php_amount});
    for (const sid of socketIdsOf(row.user_id)) io.to(sid).emit("payment-updated",{reference,status:"approved"});
    res.json({success:true,reference,diamondsAdded:row.diamonds,balance:balance.rows[0].diamonds});
  } catch(e) { await client.query("ROLLBACK"); res.status(400).json({error:e.message}); }
  finally { client.release(); }
});

const COSMETICS = {
  board_sapphire: {
    type: "board",
    name: "Royal Sapphire",
    price: 20,
    premium: true,
    exclusive: true,
    deal: true,
    image: "./themes/art-sapphire.webp",
    description: "Blue sapphire marble with a gold frame, King Circle and a lightning-strike checkmate.",
    features: ["Lightning Strike checkmate", "King Circle", "Animated profile"]
  },
  board_obsidian: {
    type: "board", name: "Obsidian Royale", price: 15, premium: true, exclusive: true, deal: true,
    image: "./themes/art-obsidian.webp",
    description: "Black marble and gold veins with a gilded frame and a golden-crown checkmate finale.",
    features: ["Golden Crown checkmate", "Gold ember effects", "Animated profile"]
  },
  board_aurora: {
    type: "board", name: "Aurora", price: 10, premium: true, exclusive: true, deal: true,
    image: "./themes/art-aurora.webp",
    description: "Frozen crystal marble under the northern lights with an ice-crown checkmate finale.",
    features: ["Ice Crown checkmate", "Northern-lights glow", "Animated profile"]
  },
  board_forest: {
    type: "board", name: "Forests", price: 8, premium: true, exclusive: true, deal: true,
    image: "./themes/art-forest.webp",
    description: "Mossy stone and ancient woodland with a sunlit-crown checkmate finale.",
    features: ["Sunlit Crown checkmate", "Falling leaves & fireflies", "Animated profile"]
  },
  avatar_crown: { type: "avatar", name: "Royal Crown", price: 6, description: "A golden crown profile emblem." },
  avatar_dragon: { type: "avatar", name: "Dragon", price: 8, description: "A dragon profile emblem." },
  avatar_phoenix: { type: "avatar", name: "Phoenix", price: 8, description: "A phoenix profile emblem." },
  board_admin_royal: { type: "board", name: "Admin Royal Board", price: -1, reward: true, adminOnly: true, description: "Verified Admin and Owner exclusive royal chessboard." },
  avatar_knight: { type: "avatar", name: "Knight", price: 0, description: "Default ChessMate avatar." },
  avatar_tournament_laurel: { type: "avatar", name: "Tournament Laurel", price: -1, reward: true, description: "Tournament-only profile reward." },
  board_tournament_slate: { type: "board", name: "Slate Arena", price: -1, reward: true, description: "A modest tournament reward board." }
};
function profilePayload(row) {
  return { diamonds: row.diamonds, avatar: row.avatar_key, board: row.board_key };
}
app.get("/api/economy/catalog", (req, res) => {
  res.json({
    topupPackages: [{php:100,diamonds:10},{php:500,diamonds:50},{php:1000,diamonds:100},{php:2000,diamonds:200}],
    gcash: { receiverName: process.env.GCASH_RECEIVER_NAME || "", receiverNumber: process.env.GCASH_RECEIVER_NUMBER || "", configured: Boolean(process.env.GCASH_RECEIVER_NUMBER) },
    cosmetics: Object.entries(COSMETICS).map(([key, item]) => ({ key, ...item }))
  });
});
app.get("/api/economy/me", auth, async (req, res) => {
  try {
    const [u, owned] = await Promise.all([
      pool.query("SELECT diamonds,avatar_key,board_key,is_admin FROM users WHERE id=$1", [req.user.id]),
      pool.query("SELECT cosmetic_key FROM cosmetic_purchases WHERE user_id=$1", [req.user.id])
    ]);
    if (!u.rows[0]) return res.status(404).json({ error: "Account not found." });
    res.json({ ...profilePayload(u.rows[0]), isAdmin: u.rows[0].is_admin === true, owned: owned.rows.map(x => x.cosmetic_key) });
  } catch (e) { console.error(e); res.status(500).json({ error: "Could not load wallet." }); }
});
app.get("/api/economy/ledger", auth, async (req,res) => {
  try {
    const r=await pool.query("SELECT amount,reason,created_at FROM diamond_ledger WHERE user_id=$1 ORDER BY id DESC LIMIT 50",[req.user.id]);
    res.json({transactions:r.rows});
  } catch(e) { res.status(500).json({error:"Could not load Diamond history."}); }
});
// Creates a pending payment request only. Diamonds are NOT granted until an Admin verifies the payment.
// Duplicate protection: per-submission idempotency key, a reusable-screenshot hash and a cap on open requests.
const topupLimiter = require("./server/rateLimit").createLimiter({ windowMs: 3600_000, max: 10 });
app.post("/api/economy/topup", auth, async (req, res) => {
  if (!topupLimiter(`u${req.user.id}`)) return res.status(429).json({ error: "Too many payment submissions. Try again later." });
  const php = Number(req.body.php), diamonds = Number(req.body.diamonds);
  const proof = String(req.body.proofDataUrl || "");
  const payerReference = String(req.body.payerReference || "").trim().toUpperCase();
  const payerName = String(req.body.payerName || "").replace(/[^\p{L}\p{N} .'-]/gu, "").trim().slice(0, 60);
  const idem = String(req.body.idempotencyKey || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 64) || null;
  const packages = new Map([[100,10],[500,50],[1000,100],[2000,200]]);
  if (!Number.isInteger(php) || packages.get(php) !== diamonds) return res.status(400).json({error:"Choose a valid Diamond package."});
  if (!/^[A-Z0-9]{6,32}$/.test(payerReference)) return res.status(400).json({error:"Enter the payment reference number from your receipt (6–32 letters or numbers)."});
  if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(proof) || proof.length > 5_500_000) return res.status(400).json({error:"Upload a PNG, JPG or WebP payment screenshot (max 4 MB)."});
  const reference = "CM-" + crypto.randomBytes(8).toString("hex").toUpperCase();
  const proofHash = crypto.createHash("sha256").update(proof).digest("hex");
  try {
    const open = await pool.query("SELECT COUNT(*)::int n FROM topup_requests WHERE user_id=$1 AND status='pending'", [req.user.id]);
    if (open.rows[0].n >= 3) return res.status(429).json({ error: "You already have 3 payments awaiting review. Please wait for an Admin to review them." });
    await pool.query(
      "INSERT INTO topup_requests(user_id,php_amount,diamonds,reference,proof_data_url,proof_hash,idempotency_key,payer_name,payer_reference) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",
      [req.user.id, php, diamonds, reference, proof, proofHash, idem, payerName || null, payerReference]
    );
    res.status(202).json({ status: "pending", reference, php, diamonds, message: "Payment submitted. Diamonds will be credited only after an Admin approves it." });
  } catch (e) {
    if (e.code === "23505") {
      if (String(e.constraint || "").includes("idem")) {
        const prior = await pool.query("SELECT reference,php_amount,diamonds,status FROM topup_requests WHERE user_id=$1 AND idempotency_key=$2", [req.user.id, idem]);
        if (prior.rows[0]) return res.status(200).json({ status: prior.rows[0].status, reference: prior.rows[0].reference, php: prior.rows[0].php_amount, diamonds: prior.rows[0].diamonds, message: "This payment was already submitted." });
      }
      return res.status(409).json({ error: "This payment screenshot has already been submitted." });
    }
    console.error(e); res.status(500).json({ error: "Could not submit the payment." });
  }
});
app.post("/api/economy/purchase", auth, async (req, res) => {
  const key = String(req.body.key || "");
  const item = COSMETICS[key];
  if (key === "board_admin_royal") return res.status(403).json({ error: "The Admin Royal Board can only be equipped by verified Admin and Owner accounts." });
  if (!item || item.reward === true || item.price < 0) return res.status(400).json({ error: "This cosmetic is not available for direct purchase." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const ur = await client.query("SELECT diamonds FROM users WHERE id=$1 FOR UPDATE", [req.user.id]);
    if (!ur.rows[0]) throw new Error("Account not found.");
    const already = await client.query("SELECT 1 FROM cosmetic_purchases WHERE user_id=$1 AND cosmetic_key=$2", [req.user.id,key]);
    if (already.rowCount) throw new Error("You already own this cosmetic.");
    const adminResult = await client.query("SELECT is_admin FROM users WHERE id=$1", [req.user.id]);
    const adminFree = item.reward !== true && item.price >= 0 && adminResult.rows[0]?.is_admin === true;
    if (!adminFree && ur.rows[0].diamonds < item.price) throw new Error("Not enough Diamonds.");
    if (!adminFree && item.price > 0) {
      await client.query("UPDATE users SET diamonds=diamonds-$1 WHERE id=$2", [item.price,req.user.id]);
      await client.query("INSERT INTO diamond_ledger(user_id,amount,reason) VALUES($1,$2,$3)", [req.user.id,-item.price,`Cosmetic purchase: ${item.name}`]);
    }
    await client.query("INSERT INTO cosmetic_purchases(user_id,cosmetic_key) VALUES($1,$2)", [req.user.id,key]);
    if (item.type === "avatar") await client.query("UPDATE users SET avatar_key=$1 WHERE id=$2", [key,req.user.id]);
    if (item.type === "board") await client.query("UPDATE users SET board_key=$1 WHERE id=$2", [key,req.user.id]);
    const balance = await client.query("SELECT diamonds,avatar_key,board_key FROM users WHERE id=$1", [req.user.id]);
    await client.query("COMMIT");
    res.json({ success:true, ...profilePayload(balance.rows[0]), purchased:key });
  } catch (e) {
    await client.query("ROLLBACK");
    res.status(400).json({ error: e.message || "Purchase failed." });
  } finally { client.release(); }
});
app.post("/api/economy/equip", auth, async (req, res) => {
  const key = String(req.body.key || ""), item = COSMETICS[key];
  if (key === "board_admin_royal") {
    try {
      const admin = await pool.query("SELECT is_admin FROM users WHERE id=$1", [req.user.id]);
      if (admin.rows[0]?.is_admin !== true) return res.status(403).json({ error: "The Admin Royal Board is for verified Admin and Owner accounts only." });
      const result = await pool.query("UPDATE users SET board_key=$1 WHERE id=$2 RETURNING diamonds,avatar_key,board_key", [key, req.user.id]);
      return res.json({ success: true, ...profilePayload(result.rows[0]) });
    } catch (e) { return res.status(500).json({ error: "Could not equip Admin Royal Board." }); }
  }
  if (!item) return res.status(400).json({ error: "Unknown cosmetic." });
  try {
    // Owner/Admin accounts have authorized free access to Exclusive Deals; the role is read from the database here.
    const roleRow = await pool.query("SELECT is_admin FROM users WHERE id=$1", [req.user.id]);
    const adminFree = roleRow.rows[0]?.is_admin === true && item.deal === true && item.reward !== true;
    const own = (item.price === 0 || adminFree) ? true : (await pool.query("SELECT 1 FROM cosmetic_purchases WHERE user_id=$1 AND cosmetic_key=$2", [req.user.id,key])).rowCount > 0;
    if (!own) return res.status(403).json({ error: "Purchase this cosmetic first." });
    const column = item.type === "avatar" ? "avatar_key" : "board_key";
    const result = await pool.query(`UPDATE users SET ${column}=$1 WHERE id=$2 RETURNING diamonds,avatar_key,board_key`, [key,req.user.id]);
    res.json({ success:true, ...profilePayload(result.rows[0]) });
  } catch (e) { res.status(500).json({ error: "Could not equip cosmetic." }); }
});
app.get("/api/profile/:username", async (req,res) => {
  try {
    const r = await pool.query("SELECT username,rating,wins,losses,draws,avatar_key,board_key FROM users WHERE LOWER(username)=LOWER($1)", [req.params.username]);
    if (!r.rows[0]) return res.status(404).json({ error:"Player not found." });
    res.json({ profile:r.rows[0] });
  } catch(e) { res.status(500).json({ error:"Could not load profile." }); }
});

// Clan system: independent records and leaderboard, separate from tournament standings.
app.post("/api/clans", auth, async (req,res) => {
  const name = String(req.body.name || "").trim();
  if (!/^[A-Za-z0-9 _-]{3,24}$/.test(name)) return res.status(400).json({error:"Clan name must be 3–24 letters, numbers, spaces, _ or -."});
  const code = crypto.randomBytes(4).toString("hex").toUpperCase();
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    if ((await c.query("SELECT 1 FROM clan_members WHERE user_id=$1",[req.user.id])).rowCount) throw new Error("Leave your current clan before creating another.");
    const clan = await c.query("INSERT INTO clans(name,invite_code,leader_id) VALUES($1,$2,$3) RETURNING id,name,invite_code,leader_id,wins,losses",[name,code,req.user.id]);
    await c.query("INSERT INTO clan_members(clan_id,user_id) VALUES($1,$2)",[clan.rows[0].id,req.user.id]);
    await c.query("COMMIT"); res.json({clan:clan.rows[0]});
  } catch(e) { await c.query("ROLLBACK"); res.status(400).json({error:e.code==="23505"?"Clan name already exists.":e.message}); }
  finally { c.release(); }
});
app.post("/api/clans/join", auth, async (req,res) => {
  const code = String(req.body.code || "").trim().toUpperCase();
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    if ((await c.query("SELECT 1 FROM clan_members WHERE user_id=$1",[req.user.id])).rowCount) throw new Error("You are already in a clan.");
    const clan = await c.query("SELECT * FROM clans WHERE invite_code=$1",[code]);
    if (!clan.rows[0]) throw new Error("Invite code not found.");
    const count = await c.query("SELECT COUNT(*)::int AS n FROM clan_members WHERE clan_id=$1",[clan.rows[0].id]);
    if (count.rows[0].n >= 5) throw new Error("This clan is full (5 players maximum).");
    await c.query("INSERT INTO clan_members(clan_id,user_id) VALUES($1,$2)",[clan.rows[0].id,req.user.id]);
    await c.query("COMMIT"); res.json({success:true,clan:clan.rows[0]});
  } catch(e) { await c.query("ROLLBACK"); res.status(400).json({error:e.message}); }
  finally { c.release(); }
});
app.get("/api/clans/me", auth, async (req,res) => {
  try {
    const r = await pool.query(`
      SELECT c.id,c.name,c.invite_code,c.leader_id,c.wins,c.losses,
        u.username,u.rating
      FROM clan_members mine JOIN clans c ON c.id=mine.clan_id
      JOIN clan_members allm ON allm.clan_id=c.id JOIN users u ON u.id=allm.user_id
      WHERE mine.user_id=$1 ORDER BY u.rating DESC,u.username
    `,[req.user.id]);
    if (!r.rows.length) return res.json({clan:null});
    const c=r.rows[0], matches=Number(c.wins)+Number(c.losses);
    res.json({clan:{id:c.id,name:c.name,inviteCode:c.invite_code,leaderId:c.leader_id,wins:c.wins,losses:c.losses,winRate:matches?Math.round(c.wins/matches*1000)/10:0,members:r.rows.map(x=>({username:x.username,rating:x.rating}))}});
  } catch(e) { res.status(500).json({error:"Could not load clan."}); }
});
app.get("/api/clans/leaderboard", async (req,res) => {
  try {
    const r=await pool.query(`SELECT c.id,c.name,c.wins,c.losses,COUNT(cm.user_id)::int AS members,
      CASE WHEN c.wins+c.losses=0 THEN 0 ELSE ROUND(c.wins::numeric/(c.wins+c.losses)*100,1) END AS win_rate
      FROM clans c LEFT JOIN clan_members cm ON cm.clan_id=c.id
      GROUP BY c.id ORDER BY c.wins DESC,win_rate DESC,c.losses ASC,c.name ASC LIMIT 100`);
    res.json({clans:r.rows});
  } catch(e) { res.status(500).json({error:"Could not load Clan leaderboard."}); }
});

// Tournament: six-clan single-elimination championship; team boards are seeded highest ELO vs highest ELO.
async function clanRoster(clanId) {
  const r=await pool.query(`SELECT u.id,u.username,u.rating FROM clan_members cm JOIN users u ON u.id=cm.user_id WHERE cm.clan_id=$1 ORDER BY u.rating DESC,u.username ASC`,[clanId]);
  return r.rows;
}
async function tournamentRoster(clanId, season) {
  const r=await pool.query(`SELECT u.id,u.username,tep.rating_at_registration AS rating
    FROM tournament_entries te JOIN tournament_entry_players tep ON tep.entry_id=te.id
    JOIN users u ON u.id=tep.user_id WHERE te.clan_id=$1 AND te.season=$2
    ORDER BY tep.rating_at_registration DESC,u.username ASC`,[clanId,season]);
  return r.rows;
}
async function makeSixClanBracket(season, includedClanId) {
  const db=await pool.connect();
  try {
    await db.query("BEGIN");
    await db.query("SELECT pg_advisory_xact_lock(hashtext($1)::bigint)",[season]);
    const exists=await db.query("SELECT 1 FROM tournament_matches WHERE season=$1 LIMIT 1",[season]);
    if (exists.rowCount) { await db.query("COMMIT"); return; }
    const others=await db.query("SELECT te.clan_id AS id,c.name FROM tournament_entries te JOIN clans c ON c.id=te.clan_id WHERE te.season=$1 AND te.clan_id<>$2 ORDER BY random() LIMIT 5",[season,includedClanId]);
    if (others.rowCount < 5) { await db.query("COMMIT"); return; }
    const included=await db.query("SELECT id,name FROM clans WHERE id=$1",[includedClanId]);
    const teams=[...others.rows,included.rows[0]];
    for(let i=teams.length-1;i>0;i--){const j=crypto.randomInt(i+1);[teams[i],teams[j]]=[teams[j],teams[i]];}
    const byes=teams.slice(0,2), opening=teams.slice(2);
    const q1=await db.query("INSERT INTO tournament_matches(season,round,match_number,clan_a_id,clan_b_id) VALUES($1,1,1,$2,$3) RETURNING id",[season,opening[0].id,opening[1].id]);
    const q2=await db.query("INSERT INTO tournament_matches(season,round,match_number,clan_a_id,clan_b_id) VALUES($1,1,2,$2,$3) RETURNING id",[season,opening[2].id,opening[3].id]);
    const s1=await db.query("INSERT INTO tournament_matches(season,round,match_number,clan_a_id) VALUES($1,2,1,$2) RETURNING id",[season,byes[0].id]);
    const s2=await db.query("INSERT INTO tournament_matches(season,round,match_number,clan_a_id) VALUES($1,2,2,$2) RETURNING id",[season,byes[1].id]);
    const f=await db.query("INSERT INTO tournament_matches(season,round,match_number) VALUES($1,3,1) RETURNING id",[season]);
    await db.query("UPDATE tournament_matches SET next_match_id=$1,next_slot='B' WHERE id=$2",[s1.rows[0].id,q1.rows[0].id]);
    await db.query("UPDATE tournament_matches SET next_match_id=$1,next_slot='B' WHERE id=$2",[s2.rows[0].id,q2.rows[0].id]);
    await db.query("UPDATE tournament_matches SET next_match_id=$1,next_slot='A' WHERE id=$2",[f.rows[0].id,s1.rows[0].id]);
    await db.query("UPDATE tournament_matches SET next_match_id=$1,next_slot='B' WHERE id=$2",[f.rows[0].id,s2.rows[0].id]);
    await db.query("COMMIT");
  } catch(e) { await db.query("ROLLBACK"); throw e; }
  finally { db.release(); }
}
app.post("/api/tournament/register", auth, async (req,res) => {
  const season = "open-season-1";
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Serialize registrations for this season to prevent more than six clans.
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext($1)::bigint)",
      ["tournament-registration:" + season]
    );

    const clanResult = await client.query(
      `SELECT c.id,c.name
       FROM clan_members cm JOIN clans c ON c.id=cm.clan_id
       WHERE cm.user_id=$1`,
      [req.user.id]
    );

    const clan = clanResult.rows[0];
    if (!clan) {
      throw new Error("Join or create a clan in the separate Clan section first.");
    }

    const rosterResult = await client.query(
      `SELECT u.id,u.username,u.rating
       FROM clan_members cm JOIN users u ON u.id=cm.user_id
       WHERE cm.clan_id=$1
       ORDER BY u.rating DESC,u.username ASC`,
      [clan.id]
    );

    if (rosterResult.rowCount < 3 || rosterResult.rowCount > 5) {
      throw new Error("Tournament clans must register 3–5 players.");
    }

    const existing = await client.query(
      "SELECT id FROM tournament_entries WHERE clan_id=$1 AND season=$2",
      [clan.id, season]
    );

    const countBefore = await client.query(
      "SELECT COUNT(*)::int AS n FROM tournament_entries WHERE season=$1",
      [season]
    );

    if (!existing.rowCount && countBefore.rows[0].n >= 6) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        error: "The six-Clan championship roster is already locked for this season."
      });
    }

    let entryId = existing.rows[0]?.id;

    if (!entryId) {
      const inserted = await client.query(
        `INSERT INTO tournament_entries(clan_id,season)
         VALUES($1,$2)
         ON CONFLICT(clan_id,season) DO NOTHING
         RETURNING id`,
        [clan.id, season]
      );

      entryId = inserted.rows[0]?.id;

      if (!entryId) {
        const found = await client.query(
          "SELECT id FROM tournament_entries WHERE clan_id=$1 AND season=$2",
          [clan.id, season]
        );
        entryId = found.rows[0]?.id;
      }
    }

    if (!entryId) throw new Error("Could not create tournament registration.");

    await client.query(
      `INSERT INTO tournament_entry_players(entry_id,user_id,rating_at_registration)
       SELECT $1,u.id,u.rating
       FROM clan_members cm JOIN users u ON u.id=cm.user_id
       WHERE cm.clan_id=$2
       ON CONFLICT(entry_id,user_id) DO NOTHING`,
      [entryId, clan.id]
    );

    const registeredRoster = await client.query(
      `SELECT u.username,tep.rating_at_registration AS rating
       FROM tournament_entry_players tep
       JOIN users u ON u.id=tep.user_id
       WHERE tep.entry_id=$1
       ORDER BY tep.rating_at_registration DESC,u.username ASC`,
      [entryId]
    );

    if (registeredRoster.rowCount < 3 || registeredRoster.rowCount > 5) {
      throw new Error("The registered tournament roster must contain 3–5 players.");
    }

    const count = await client.query(
      "SELECT COUNT(*)::int AS n FROM tournament_entries WHERE season=$1",
      [season]
    );

    await client.query("COMMIT");

    // Generate the bracket after registration commits.
    if (count.rows[0].n >= 6) {
      await makeSixClanBracket(season, clan.id);
    }

    res.json({
      success: true,
      clan,
      roster: registeredRoster.rows,
      registeredClans: count.rows[0].n,
      format: "Six-clan championship. Two opening matches, two semifinal byes, then the championship. In each clan match, highest ELO faces highest ELO, descending."
    });
  } catch(e) {
    try { await client.query("ROLLBACK"); } catch {}
    console.error("Tournament registration:", e);
    res.status(400).json({error:e.message || "Could not register clan."});
  } finally {
    client.release();
  }
});
app.get("/api/tournament/status", async (req,res) => {
  try {
    const r=await pool.query("SELECT value FROM app_settings WHERE key=$1",["tournament_status"]);
    const value=r.rows[0]?.value||{status:"registration"};
    res.json({status:value.status||"registration",startedAt:value.startedAt||null,endedAt:value.endedAt||null});
  } catch(e) { res.status(500).json({error:"Could not load tournament status."}); }
});
app.post("/api/admin/tournament/control", adminAuth, async (req,res) => {
  const action=String(req.body.action||"").toLowerCase();
  if(!["start","end"].includes(action)) return res.status(400).json({error:"Use start or end."});
  try {
    const value=action==="start"?{status:"running",startedAt:new Date().toISOString()}:{status:"ended",endedAt:new Date().toISOString()};
    await pool.query(`INSERT INTO app_settings(key,value,updated_at) VALUES($1,$2::jsonb,NOW()) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=NOW()`,["tournament_status",JSON.stringify(value)]);
    io.emit("tournament-state",value);
    auditLog(req.admin,`tournament.${action}`,"tournament",{});
    res.json({success:true,...value});
  } catch(e) { res.status(500).json({error:"Could not change tournament status."}); }
});

app.get("/api/tournament/entries", async (req,res) => {
  try {
    const season="open-season-1";
    const r=await pool.query(`SELECT c.id,c.name,COALESCE(json_agg(json_build_object('username',u.username,'rating',tep.rating_at_registration) ORDER BY tep.rating_at_registration DESC) FILTER (WHERE u.id IS NOT NULL),'[]'::json) AS roster
      FROM tournament_entries te JOIN clans c ON c.id=te.clan_id LEFT JOIN tournament_entry_players tep ON tep.entry_id=te.id LEFT JOIN users u ON u.id=tep.user_id
      WHERE te.season=$1 GROUP BY c.id,c.name ORDER BY c.name`,[season]);
    const m=await pool.query(`SELECT tm.id,tm.round,tm.match_number,tm.status,tm.winner_clan_id,
      a.id AS a_id,a.name AS clan_a,b.id AS b_id,b.name AS clan_b,w.name AS winner
      FROM tournament_matches tm LEFT JOIN clans a ON a.id=tm.clan_a_id LEFT JOIN clans b ON b.id=tm.clan_b_id LEFT JOIN clans w ON w.id=tm.winner_clan_id
      WHERE tm.season=$1 ORDER BY tm.round,tm.match_number`,[season]);
    const matches=[];
    for(const x of m.rows){
      const ra=x.a_id?await tournamentRoster(x.a_id,season):[], rb=x.b_id?await tournamentRoster(x.b_id,season):[];
      const boards=[]; for(let i=0;i<Math.min(ra.length,rb.length);i++) boards.push({rank:i+1,playerA:ra[i].username,eloA:ra[i].rating,playerB:rb[i].username,eloB:rb[i].rating});
      matches.push({id:x.id,round:x.round,matchNumber:x.match_number,status:x.status,clanA:x.clan_a,clanB:x.clan_b,clanAId:x.a_id,clanBId:x.b_id,a_id:x.a_id,b_id:x.b_id,winner:x.winner,boards});
    }
    const statusRow=await pool.query("SELECT value FROM app_settings WHERE key=$1",["tournament_status"]);
    const tournamentStatus=statusRow.rows[0]?.value||{status:"registration"};
    res.json({entries:r.rows,matches,registeredCount:r.rowCount,required:6,status:tournamentStatus.status||"registration",startedAt:tournamentStatus.startedAt||null,endedAt:tournamentStatus.endedAt||null,champion:matches.find(x=>x.round===3&&x.status==="complete")?.winner||null,format:"Six-clan single-elimination championship. Each clan's players are paired highest ELO vs highest ELO, then descending."});
  } catch(e) { console.error(e); res.status(500).json({error:"Could not load tournament bracket."}); }
});
app.post("/api/admin/tournament/result", adminAuth, async (req,res) => {
  const matchId=Number(req.body.matchId), winnerId=Number(req.body.winnerClanId);
  if(!Number.isSafeInteger(matchId)||!Number.isSafeInteger(winnerId)) return res.status(400).json({error:"A match and winning clan are required."});
  const status=await pool.query("SELECT value FROM app_settings WHERE key=$1",["tournament_status"]);
  if((status.rows[0]?.value?.status||"registration")!=="running") return res.status(409).json({error:"Tournament matches are locked until an Admin starts the tournament."});
  const c=await pool.connect();
  try {
    await c.query("BEGIN");
    const r=await c.query("SELECT * FROM tournament_matches WHERE id=$1 FOR UPDATE",[matchId]);
    const match=r.rows[0];
    if(!match||match.status!=="pending"||![Number(match.clan_a_id),Number(match.clan_b_id)].includes(winnerId)) throw new Error("Invalid or already completed tournament match.");
    const loserId=Number(match.clan_a_id)===winnerId?match.clan_b_id:match.clan_a_id;
    await c.query("UPDATE tournament_matches SET winner_clan_id=$1,status='complete' WHERE id=$2",[winnerId,matchId]);
    await c.query("UPDATE clans SET wins=wins+1 WHERE id=$1",[winnerId]);
    if(loserId) await c.query("UPDATE clans SET losses=losses+1 WHERE id=$1",[loserId]);
    if(match.next_match_id && match.next_slot){
      await c.query(`UPDATE tournament_matches SET ${match.next_slot==='A'?'clan_a_id':'clan_b_id'}=$1 WHERE id=$2`,[winnerId,match.next_match_id]);
    }
    if(Number(match.round)===3){
      await c.query("INSERT INTO cosmetic_purchases(user_id,cosmetic_key) SELECT cm.user_id,v.cosmetic_key FROM clan_members cm CROSS JOIN (VALUES('avatar_tournament_laurel'),('board_tournament_slate')) AS v(cosmetic_key) WHERE cm.clan_id=$1 ON CONFLICT DO NOTHING",[winnerId]);
    }
    await c.query("COMMIT"); auditLog(req.admin,"tournament.result",`match:${req.body.matchId??""}`,{winnerClanId:winnerId});
    res.json({success:true,winnerClanId:winnerId,championRewardsGranted:Number(match.round)===3});
  } catch(e){await c.query("ROLLBACK");res.status(400).json({error:e.message});}
  finally{c.release();}
});

const waiting = [];
const rooms = new Map();
const socketUsers = new Map();
const RECONNECT_GRACE_MS = 45000;

function getUser(socket) {
  return socketUsers.get(socket.id);
}

function socketUserFrom(u, ratingRows) {
  const ratings = {};
  for (const c of ELO.CATEGORIES) ratings[c] = ELO.DEFAULT_RATING;
  for (const r of ratingRows || []) ratings[r.category] = r.rating;
  return { ...publicUser({ ...u, ratings: undefined }), rating: ratings.rapid, ratings, isAdmin: u.is_admin === true, boardKey: u.board_key || "classic" };
}

function socketIdsOf(userId) {
  const ids = [];
  for (const [sid, u] of socketUsers) if (String(u.id) === String(userId)) ids.push(sid);
  return ids;
}

function presenceOf(userId) {
  const sids = socketIdsOf(userId);
  if (!sids.length) return { online: false, activity: null };
  for (const room of rooms.values()) {
    if (room.started && !room.finished && room.players.some(p => String(p.user.id) === String(userId))) {
      return { online: true, activity: `Playing ${ELO.TIME_CONTROLS[room.category].label}`, roomCode: room.allowSpectators === false ? null : room.code };
    }
  }
  if (waiting.some(w => String(w.user.id) === String(userId))) return { online: true, activity: "In matchmaking" };
  return { online: true, activity: "Online" };
}

function liveStats() {
  const online = new Set([...socketUsers.values()].map(u => String(u.id))).size;
  let live = 0, spectators = 0;
  for (const r of rooms.values()) if (r.started && !r.finished) { live++; spectators += r.spectators.size; }
  return { online, liveGames: live, spectators, queue: waiting.length };
}

function disconnectUser(userId) {
  for (const sid of socketIdsOf(userId)) io.sockets.sockets.get(sid)?.disconnect(true);
}

async function refreshSocketUser(userId) {
  try {
    const [u, rr] = await Promise.all([
      pool.query("SELECT * FROM users WHERE id=$1", [userId]),
      pool.query("SELECT category,rating FROM user_ratings WHERE user_id=$1", [userId])
    ]);
    if (!u.rows[0]) return;
    for (const sid of socketIdsOf(userId)) {
      const existing = socketUsers.get(sid);
      Object.assign(existing, socketUserFrom(u.rows[0], rr.rows));
      io.to(sid).emit("account-updated", { role: existing.role });
    }
  } catch (e) { console.error("refreshSocketUser:", e.message); }
}

function touchLastSeen(userId) {
  pool.query("UPDATE users SET last_seen_at=NOW() WHERE id=$1", [userId]).catch(() => {});
}

function makeCode() {
  return crypto.randomBytes(3).toString("hex").toUpperCase();
}

function newRoom(code, extra = {}) {
  const category = ELO.normalizeCategory(extra.category);
  const room = {
    code,
    players: [],
    moves: [],
    chess: new Chess(),
    started: false,
    finished: false,
    allowSpectators: true,
    spectators: new Map(),
    chatLog: [],
    moveTimes: { white: [], black: [] },
    lastMoveAt: null,
    ...extra,
    category
  };
  room.clock = Clock.createClock(ELO.TIME_CONTROLS[category]);
  return room;
}

// Does `color` still have any way to checkmate? (Used when the opponent's flag falls.)
function hasMatingMaterial(chess, color) {
  let minors = 0, other = 0, opponentNonKing = 0;
  for (const row of chess.board()) for (const sq of row) {
    if (!sq || sq.type === "k") continue;
    if (sq.color === color[0]) {
      if (sq.type === "p" || sq.type === "r" || sq.type === "q") return true;
      minors++;
    } else other++;
  }
  opponentNonKing = other;
  if (minors >= 2) return true;
  return minors === 1 && opponentNonKing > 0;
}

function startRoomClock(room) {
  Clock.start(room.clock);
  room.lastMoveAt = Date.now();
  scheduleFlag(room);
}

function scheduleFlag(room) {
  clearTimeout(room.flagTimer);
  if (room.finished || !room.clock.running) return;
  const ms = Math.max(0, room.clock.remaining[room.clock.turn] - (Date.now() - room.clock.lastTick));
  room.flagTimer = setTimeout(() => {
    if (room.finished) return;
    const loser = Clock.charge(room.clock);
    if (!loser) return scheduleFlag(room);
    flagLoss(room, loser);
  }, ms + 25);
}

function flagLoss(room, loser) {
  const winner = loser === "white" ? "black" : "white";
  room.clock.remaining[loser] = 0;
  if (!hasMatingMaterial(room.chess, winner)) return finishRoom(room, "draw", "insufficient material");
  return finishRoom(room, winner, "timeout");
}

function emitRoom(room, event, payload) {
  io.to(room.code).emit(event, payload);
  io.to("spec:" + room.code).emit(event, payload);
}

function spectatorList(room) {
  return [...room.spectators.values()].map(s => ({ username: s.username, role: s.role }));
}

function pushSpectators(room) {
  emitRoom(room, "spectators-update", { count: room.spectators.size, list: spectatorList(room) });
}

function liveGames() {
  return [...rooms.values()]
    .filter(r => r.started && !r.finished && r.allowSpectators !== false && r.players.length === 2)
    .slice(0, 50)
    .map(r => ({ code: r.code, category: r.category, ranked: !!r.ranked, plies: r.moves.length, spectators: r.spectators.size, players: playersPayload(r) }));
}

function stopSpectating(socket) {
  const code = socket.data.spectating;
  if (!code) return;
  socket.data.spectating = null;
  socket.leave("spec:" + code);
  const room = rooms.get(code);
  if (room && room.spectators.delete(socket.id)) pushSpectators(room);
}

function playerOf(room, socketId) {
  return room.players.find(p => p.id === socketId);
}

// ---------------------------------------------------------------------------
// Multiplayer board selection (server-authoritative; clients only display it).
//   1. Admin Royal Board   - a verified Admin (users.is_admin, loaded from the database when the
//                            socket authenticated) is seated in the room.
//   2. Exclusive Deals     - no Admin; a player has an eligible Exclusive Deals board equipped.
//   3. Christmas Board     - nothing higher; the free Christmas event board is running.
//   4. Classic Board       - fallback.
// The Admin Royal Board is Admin-only and is never available for purchase.
// The value is chosen once when the second player sits down and frozen for the life of the room,
// so both players (and a reconnecting player) always receive the same board.
// ---------------------------------------------------------------------------
const ADMIN_BOARD_KEY = "board_admin_royal";
const EXCLUSIVE_BOARD_PRIORITY = [
  "board_sapphire", "board_obsidian", "board_aurora", "board_forest",
];

function isEligibleExclusiveBoard(key) {
  const item = COSMETICS[key];
  return !!item && item.type === "board" && item.exclusive === true && item.deal === true && key !== ADMIN_BOARD_KEY;
}

function selectBoardTheme(room) {
  if (room.players.some(p => p.user?.isAdmin === true)) return ADMIN_BOARD_KEY;

  for (const key of EXCLUSIVE_BOARD_PRIORITY) {
    if (!isEligibleExclusiveBoard(key)) continue;
    if (room.players.some(p => p.user?.boardKey === key)) return key;
  }

  return "classic";
}

function sharedBoardTheme(room) {
  if (!room.boardTheme && room.players.length >= 2) room.boardTheme = selectBoardTheme(room);
  return room.boardTheme || null;
}

function adminColorsOf(room) {
  return room.players.filter(p => p.user?.isAdmin === true).map(p => p.color);
}

// Square of the king that is in checkmate (the side to move), taken from the server's own position.
function matedKingSquare(chess) {
  if (!chess.isCheckmate()) return null;
  const side = chess.turn();
  const rows = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const piece = rows[r][f];
      if (piece && piece.type === "k" && piece.color === side) return "abcdefgh"[f] + (8 - r);
    }
  }
  return null;
}

// Identity data comes from the server's own account records (role from users.is_admin) and the
// rating for THIS room's category, so a Rapid rating is never shown in a Blitz game.
function identityOf(room, p) {
  const u = p.user;
  return {
    username: u.username,
    role: roleOfUser(u.username, u.isAdmin === true) || "PLAYER",
    isAdmin: u.isAdmin === true,
    avatar: u.avatar || "avatar_knight",
    board: u.boardKey || "classic",
    color: p.color,
    category: room.category,
    rating: u.ratings?.[room.category] ?? ELO.DEFAULT_RATING,
    online: !p.offline
  };
}

function playersPayload(room) {
  return room.players.map(p => identityOf(room, p));
}

function syncPayload(room) {
  return {
    code: room.code,
    fen: room.chess.fen(),
    moves: room.moves,
    ranked: !!room.ranked,
    category: room.category,
    timeControl: ELO.TIME_CONTROLS[room.category],
    clock: Clock.snapshot(room.clock),
    allowSpectators: room.allowSpectators !== false,
    spectators: { count: room.spectators.size, list: spectatorList(room) },
    players: playersPayload(room),
    boardTheme: sharedBoardTheme(room)
  };
}

function resultOfPosition(chess) {
  if (chess.isCheckmate()) {
    return { result: chess.turn() === "w" ? "black" : "white", reason: "checkmate" };
  }
  if (chess.isStalemate()) return { result: "draw", reason: "stalemate" };
  if (chess.isInsufficientMaterial()) return { result: "draw", reason: "insufficient material" };
  if (chess.isThreefoldRepetition()) return { result: "draw", reason: "threefold repetition" };
  if (chess.isDraw()) return { result: "draw", reason: "50-move rule" };
  return null;
}

// Stores the result, updates per-category ELO for valid rated games and tells everybody in the room.
// Rating changes happen in ONE database transaction, once per game (room.finished + finish_id +
// the unique rating_history(match_id,user_id) index), and never for unfinished or too-short games.

async function finishRoom(room, result, reason) {
  if (room.finished || room.players.length < 2) return;

  const white = room.players.find(p => p.color === "white");
  const black = room.players.find(p => p.color === "black");
  if (!white || !black) return;

  room.finished = true;
  clearTimeout(room.flagTimer);
  Clock.charge(room.clock);
  room.clock.running = false;

  const category = room.category;
  const plies = room.moves.length;
  const rated = ELO.isRatableFinish({ ranked: !!room.ranked, reason, plies });
  const finishId = crypto.randomUUID();

  let dw = 0, dbb = 0, freshW, freshB, matchId = null;
  let before = {}, after = {};
  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");

    const ids = [white.user.id, black.user.id].sort((a, b) => Number(a) - Number(b));
    const locked = await client.query("SELECT * FROM users WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE", [ids]);
    const wu = locked.rows.find(r => String(r.id) === String(white.user.id));
    const bu = locked.rows.find(r => String(r.id) === String(black.user.id));
    if (!wu || !bu) {
      await client.query("ROLLBACK");
      room.finished = false;
      return;
    }

    await client.query(
      "INSERT INTO user_ratings(user_id,category,rating,highest_rating) SELECT id,$2,rating,highest_rating FROM users WHERE id = ANY($1::bigint[]) ON CONFLICT DO NOTHING",
      [ids, category]
    );
    const rr = await client.query("SELECT * FROM user_ratings WHERE user_id = ANY($1::bigint[]) AND category=$2 FOR UPDATE", [ids, category]);
    const rw = rr.rows.find(r => String(r.user_id) === String(wu.id));
    const rb = rr.rows.find(r => String(r.user_id) === String(bu.id));

    if (rated) {
      const d = ELO.computeMatch({ rating: rw.rating, games: rw.games }, { rating: rb.rating, games: rb.games }, result);
      dw = d.whiteDelta;
      dbb = d.blackDelta;
    }
    before = { white: rw.rating, black: rb.rating };
    after = { white: rw.rating + dw, black: rb.rating + dbb };

    const m = await client.query(`
      INSERT INTO matches(white_id,black_id,result,mode,white_rating_change,black_rating_change,
                          category,reason,ranked,plies,pgn,finish_id)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id
    `, [wu.id, bu.id, result, room.ranked ? "ranked" : "friends", dw, dbb, category, reason, !!room.ranked, plies, room.chess.pgn(), finishId]);
    matchId = m.rows[0].id;

    if (rated) {
      const sides = [
        { u: wu, row: rw, next: after.white, delta: dw, w: result === "white" ? 1 : 0, l: result === "black" ? 1 : 0 },
        { u: bu, row: rb, next: after.black, delta: dbb, w: result === "black" ? 1 : 0, l: result === "white" ? 1 : 0 }
      ];
      const draw = result === "draw" ? 1 : 0;
      for (const s of sides) {
        await client.query(`
          UPDATE user_ratings SET rating=$1, highest_rating=GREATEST(highest_rating,$1), games=games+1,
                 wins=wins+$2, losses=losses+$3, draws=draws+$4, updated_at=NOW()
          WHERE user_id=$5 AND category=$6
        `, [s.next, s.w, s.l, draw, s.u.id, category]);
        // users.rating mirrors the Rapid rating so existing leaderboard/clan/tournament code keeps working.
        await client.query(`
          UPDATE users SET wins=wins+$1, losses=losses+$2, draws=draws+$3,
                 rating=CASE WHEN $4::text='rapid' THEN $5::int ELSE rating END,
                 highest_rating=CASE WHEN $4::text='rapid' THEN GREATEST(highest_rating,$5::int) ELSE highest_rating END
          WHERE id=$6
        `, [s.w, s.l, draw, category, s.next, s.u.id]);
        await client.query(
          "INSERT INTO rating_history(user_id,match_id,category,rating_before,rating_after,delta) VALUES($1,$2,$3,$4,$5,$6)",
          [s.u.id, matchId, category, s.row.rating, s.next, s.delta]
        );
      }
    }

    freshW = (await client.query("SELECT * FROM users WHERE id=$1", [wu.id])).rows[0];
    freshB = (await client.query("SELECT * FROM users WHERE id=$1", [bu.id])).rows[0];
    await client.query("COMMIT");
  } catch (error) {
    if (client) {
      try { await client.query("ROLLBACK"); } catch {}
    }
    room.finished = false;
    console.error("Game result database error:", error.message);
    return;
  } finally {
    if (client) client.release();
  }

  // Keep in-memory socket accounts in sync so the next game shows the new rating.
  for (const p of room.players) {
    const su = socketUsers.get(p.id);
    if (su && rated) {
      su.ratings = { ...su.ratings, [category]: p.color === "white" ? after.white : after.black };
      su.rating = su.ratings.rapid;
    }
  }

  const publicW = { ...publicUser(freshW), rating: after.white };
  const publicB = { ...publicUser(freshB), rating: after.black };
  const changes = { white: dw, black: dbb };

  // finishRoom() runs at most once per room (room.finished), so finishId is unique per game and lets
  // clients ignore a repeated game-over for the same game.
  emitRoom(room, "game-over", {
    code: room.code, finishId, finishedAt: Date.now(), result, reason, ranked: !!room.ranked, rated, category, matchId,
    white: publicW, black: publicB, changes, ratings: { before, after },
    players: playersPayload(room),
    boardTheme: sharedBoardTheme(room),
    adminColors: [
      publicW.isAdmin === true ? "white" : null,
      publicB.isAdmin === true ? "black" : null
    ].filter(Boolean),
    matedKing: reason === "checkmate" ? matedKingSquare(room.chess) : null
  });

  if (room.ranked) {
    io.to(room.code).emit("ranked-result", { result, white: publicW, black: publicB, changes, category, rated });
  }

  recordAntiCheat(room, matchId).catch(e => console.error("Anti-cheat check:", e.message));
}

// Heuristic only: sustained sub-half-second moves in a long Rapid/Blitz game is a lead for Admin review, never a penalty.
async function recordAntiCheat(room, matchId) {
  if (!room.ranked || room.category === "bullet") return;
  for (const p of room.players) {
    const times = room.moveTimes[p.color];
    if (times.length < 14) continue;
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    if (avg < 500) {
      await pool.query("INSERT INTO anti_cheat_flags(user_id,match_id,kind,detail) VALUES($1,$2,'fast-moves',$3::jsonb)",
        [p.user.id, matchId, JSON.stringify({ category: room.category, moves: times.length, averageMs: Math.round(avg) })]);
    }
  }
}

function resign(room, loserSocketId) {
  const loser = playerOf(room, loserSocketId);
  if (!loser || !room.started || room.finished) return;
  finishRoom(room, loser.color === "white" ? "black" : "white", "resignation");
}

function removePlayer(room, player) {
  room.players = room.players.filter(p => p !== player);
  clearTimeout(player.dropTimer);
  if (!room.players.length) rooms.delete(room.code);
}

const inviteLimiter = require("./server/rateLimit").createLimiter({ windowMs: 60_000, max: 10 });
const queueLimiter = require("./server/rateLimit").createLimiter({ windowMs: 10_000, max: 6 });

io.on("connection", socket => {
  socket.on("authenticate", async (token, callback) => {
    const reply = data => {
      if (typeof callback === "function") callback(data);
    };

    try {
      if (typeof token !== "string" || !token) {
        socketUsers.delete(socket.id);
        reply({ ok: false, error: "Please log in again." });
        return;
      }

      const payload = jwt.verify(token, SECRET);
      const [result, ratingRows] = await Promise.all([
        pool.query("SELECT * FROM users WHERE id=$1", [payload.id]),
        pool.query("SELECT category,rating FROM user_ratings WHERE user_id=$1", [payload.id])
      ]);
      const u = result.rows[0];

      if (!u) {
        socketUsers.delete(socket.id);
        reply({ ok: false, error: "Account not found. Please log in again." });
        return;
      }
      if (u.banned_at) {
        socketUsers.delete(socket.id);
        reply({ ok: false, error: "This account has been suspended." });
        return;
      }

      const safeUser = socketUserFrom(u, ratingRows.rows);
      socketUsers.set(socket.id, safeUser);
      touchLastSeen(u.id);
      reply({ ok: true, user: safeUser });

      // Resume a game that was interrupted by a dropped connection.
      for (const room of rooms.values()) {
        if (!room.started || room.finished) continue;
        const p = room.players.find(x => x.user.id === u.id);
        if (!p) continue;
        clearTimeout(p.dropTimer);
        p.id = socket.id;
        p.user = socketUsers.get(socket.id);
        p.offline = false;
        socket.join(room.code);
        socket.emit("room-resume", { ...syncPayload(room), color: p.color });
        socket.to(room.code).emit("opponent-back");
      }
    } catch (error) {
      socketUsers.delete(socket.id);
      console.error("Socket authentication error:", error.message);
      reply({ ok: false, error: "Socket authentication failed. Please log in again." });
    }
  });

  socket.on("create-room", opts => {
    const u = getUser(socket);
    if (!u) return socket.emit("notice", "Log in first to create a room.");

    let code = makeCode();
    while (rooms.has(code)) code = makeCode();

    const room = newRoom(code, { category: opts?.category, allowSpectators: opts?.allowSpectators !== false });
    room.players.push({ id: socket.id, user: u, color: "white" });
    rooms.set(code, room);

    socket.join(code);
    socket.emit("room-created", { code, color: "white", category: room.category, timeControl: ELO.TIME_CONTROLS[room.category] });
  });

  socket.on("join-room", code => {
    const u = getUser(socket);
    code = String(code || "").trim().toUpperCase();
    const room = rooms.get(code);

    if (!u) return socket.emit("notice", "Log in first to join a room.");
    if (!room) return socket.emit("notice", "Room not found.");
    if (room.players.length >= 2) return socket.emit("notice", "Room is full.");
    if (room.players.some(p => p.user.id === u.id)) {
      return socket.emit("notice", "You cannot join your own room from the same account.");
    }
    if (room.inviteFor && Date.now() < room.inviteExpiresAt && String(room.inviteFor) !== String(u.id)) {
      return socket.emit("notice", "This room is reserved for an invited friend.");
    }

    room.players.push({ id: socket.id, user: u, color: "black" });
    socket.join(code);
    room.started = true;
    startRoomClock(room);

    io.to(code).emit("room-ready", { ...syncPayload(room), players: playersPayload(room) });
  });

  socket.on("room-move", data => {
    const room = rooms.get(String(data?.code || "").toUpperCase());
    const p = room && playerOf(room, socket.id);
    if (!room || !p || !room.started || room.finished) return;

    const mv = data.move || {};
    if (room.chess.turn() !== p.color[0]) {
      return socket.emit("move-rejected", syncPayload(room));
    }

    // The server clock decides: a move made after the flag fell is not accepted.
    const flagged = Clock.charge(room.clock);
    if (flagged) return flagLoss(room, flagged);

    let made;
    try {
      made = room.chess.move({
        from: String(mv.from || ""),
        to: String(mv.to || ""),
        promotion: mv.promotion ? String(mv.promotion) : undefined
      });
    } catch {
      return socket.emit("move-rejected", syncPayload(room));
    }

    const now = Date.now();
    room.moveTimes[p.color].push(now - (room.lastMoveAt || now));
    room.lastMoveAt = now;

    const move = { from: made.from, to: made.to, promotion: made.promotion };
    room.moves.push(move);
    Clock.press(room.clock, p.color, now);
    const clock = Clock.snapshot(room.clock);

    socket.to(room.code).emit("opponent-move", { ...move, san: made.san, clock });
    socket.emit("clock-sync", clock);
    io.to("spec:" + room.code).emit("spectate-move", { move: { ...move, san: made.san }, fen: room.chess.fen(), plies: room.moves.length, clock });

    const end = resultOfPosition(room.chess);
    if (end) return finishRoom(room, end.result, end.reason);
    scheduleFlag(room);
  });

  socket.on("resign", code => {
    const room = rooms.get(String(code || "").toUpperCase());
    if (room) resign(room, socket.id);
  });

  socket.on("leave-room", code => {
    const room = rooms.get(String(code || "").toUpperCase());
    const p = room && playerOf(room, socket.id);
    if (!room || !p) return;

    // Leaving an unfinished ranked game counts as a resignation.
    if (room.ranked && room.started && !room.finished) resign(room, socket.id);

    socket.leave(room.code);
    removePlayer(room, p);
    if (room.players.length) io.to(room.code).emit("opponent-left");
  });

  socket.on("ranked-queue", opts => {
    const u = getUser(socket);
    if (!u) return socket.emit("notice", "Log in first to play ranked.");
    if (!queueLimiter(`s${socket.id}`)) return socket.emit("notice", "Slow down a little.");
    const category = ELO.normalizeCategory(opts?.category);
    // Remove queue entries whose sockets have already disconnected.
    for (let i = waiting.length - 1; i >= 0; i--) {
      if (!io.sockets.sockets.has(waiting[i].id)) waiting.splice(i, 1);
    }

    if (waiting.some(x => x.id === socket.id || x.user.id === u.id)) return;

    // Players are matched on the rating of the SELECTED category only.
    const mine = u.ratings?.[category] ?? ELO.DEFAULT_RATING;
    const idx = waiting.findIndex(
      x => x.category === category && x.user.id !== u.id && Math.abs((x.user.ratings?.[category] ?? ELO.DEFAULT_RATING) - mine) <= 300
    );

    if (idx < 0) {
      waiting.push({ id: socket.id, user: u, category });
      socket.emit("queue-status", `Searching for a ${ELO.TIME_CONTROLS[category].label} opponent…`);
      return;
    }

    const opponent = waiting.splice(idx, 1)[0];
    const code = "R" + makeCode();

    const room = newRoom(code, { started: true, ranked: true, category });
    room.players.push(
      { id: opponent.id, user: opponent.user, color: "white" },
      { id: socket.id, user: u, color: "black" }
    );
    rooms.set(code, room);
    startRoomClock(room);

    io.sockets.sockets.get(opponent.id)?.join(code);
    socket.join(code);

    io.to(code).emit("ranked-matched", { ...syncPayload(room), players: playersPayload(room) });
  });

  socket.on("cancel-queue", () => {
    const i = waiting.findIndex(x => x.id === socket.id);
    if (i >= 0) waiting.splice(i, 1);
  });

  // Kept for older clients: results are decided by the server now, so the only
  // claim accepted here is the sender's own defeat (a resignation).
  socket.on("ranked-finish", data => {
    const room = rooms.get(String(data?.code || ""));
    const p = room && playerOf(room, socket.id);
    if (!room || !room.ranked || !p) return;
    const loserResult = p.color === "white" ? "black" : "white";
    if (data.result === loserResult) resign(room, socket.id);
  });

  // ------------------------------------------------------------- friends: match invitations
  socket.on("invite-friend", async (opts, callback) => {
    const reply = d => { if (typeof callback === "function") callback(d); };
    const u = getUser(socket);
    if (!u) return reply({ ok: false, error: "Log in first." });
    if (!inviteLimiter(`u${u.id}`)) return reply({ ok: false, error: "Too many invitations. Wait a moment." });
    try {
      const t = await pool.query("SELECT id,username FROM users WHERE LOWER(username)=LOWER($1) AND banned_at IS NULL", [String(opts?.username || "").trim()]);
      const target = t.rows[0];
      if (!target) return reply({ ok: false, error: "Player not found." });
      const [lo, hi] = V410.pairOf(u.id, target.id);
      const f = await pool.query("SELECT 1 FROM friendships WHERE user_low=$1 AND user_high=$2 AND status='accepted'", [lo, hi]);
      if (!f.rowCount) return reply({ ok: false, error: "You can only invite accepted friends." });
      const sids = socketIdsOf(target.id);
      if (!sids.length) return reply({ ok: false, error: `${target.username} is offline.` });

      let room = [...rooms.values()].find(r => !r.started && !r.finished && r.players.length === 1 && r.players[0].id === socket.id);
      if (!room) {
        let code = makeCode();
        while (rooms.has(code)) code = makeCode();
        room = newRoom(code, { category: opts?.category, allowSpectators: opts?.allowSpectators !== false });
        room.players.push({ id: socket.id, user: u, color: "white" });
        rooms.set(code, room);
        socket.join(code);
        socket.emit("room-created", { code, color: "white", category: room.category, timeControl: ELO.TIME_CONTROLS[room.category] });
      }
      room.inviteFor = target.id;
      room.inviteExpiresAt = Date.now() + 120_000;
      for (const sid of sids) {
        io.to(sid).emit("friend-invite", {
          code: room.code, from: u.username, role: roleOfUser(u.username, u.isAdmin === true) || "PLAYER",
          category: room.category, timeControl: ELO.TIME_CONTROLS[room.category], expiresAt: room.inviteExpiresAt
        });
      }
      reply({ ok: true, code: room.code, expiresAt: room.inviteExpiresAt });
    } catch (e) {
      console.error("invite-friend:", e.message);
      reply({ ok: false, error: "Could not send the invitation." });
    }
  });

  // ------------------------------------------------------------- spectators
  socket.on("list-live", callback => {
    if (typeof callback === "function") callback({ games: liveGames() });
  });

  socket.on("spectate", (code, callback) => {
    const reply = d => { if (typeof callback === "function") callback(d); };
    const u = getUser(socket);
    if (!u) return reply({ ok: false, error: "Log in to spectate." });
    const room = rooms.get(String(code || "").trim().toUpperCase());
    if (!room || !room.started || room.finished) return reply({ ok: false, error: "That match is not live." });
    if (room.allowSpectators === false) return reply({ ok: false, error: "The players have disabled spectators." });
    if (room.players.some(p => String(p.user.id) === String(u.id))) return reply({ ok: false, error: "You are playing in this match." });
    if (room.spectators.size >= 100 && !room.spectators.has(socket.id)) return reply({ ok: false, error: "This match has reached its spectator limit." });

    stopSpectating(socket);
    room.spectators.set(socket.id, { id: u.id, username: u.username, role: roleOfUser(u.username, u.isAdmin === true) || "PLAYER", mutedUntil: 0, lastChatAt: 0 });
    socket.join("spec:" + room.code);
    socket.data.spectating = room.code;
    reply({ ok: true, sync: { ...syncPayload(room), chat: room.chatLog.slice(-30) } });
    pushSpectators(room);
  });

  socket.on("stop-spectating", () => stopSpectating(socket));

  socket.on("spectator-chat", (data, callback) => {
    const reply = d => { if (typeof callback === "function") callback(d); };
    const room = rooms.get(socket.data.spectating || "");
    const s = room?.spectators.get(socket.id);
    if (!room || !s) return reply({ ok: false, error: "You are not spectating." });
    const now = Date.now();
    if (now < s.mutedUntil) return reply({ ok: false, error: "You are muted in this chat." });
    if (now - s.lastChatAt < 1500) return reply({ ok: false, error: "You are sending messages too quickly." });
    const m = moderateChat(data?.text);
    if (m.error) return reply({ ok: false, error: m.error });
    s.lastChatAt = now;
    const msg = { from: s.username, role: s.role, text: m.value, at: now };
    room.chatLog.push(msg);
    if (room.chatLog.length > 50) room.chatLog.shift();
    // Chat goes to spectators only, so nobody can feed advice to the players mid-game.
    io.to("spec:" + room.code).emit("spectator-chat", msg);
    reply({ ok: true });
  });

  // Players in the match, and Admin/Owner accounts, can mute or remove a spectator.
  socket.on("spectator-moderate", (data, callback) => {
    const reply = d => { if (typeof callback === "function") callback(d); };
    const u = getUser(socket);
    const room = rooms.get(String(data?.code || "").toUpperCase());
    if (!u || !room) return reply({ ok: false, error: "Match not found." });
    const isPlayer = room.players.some(p => p.id === socket.id);
    if (!isPlayer && u.isAdmin !== true) return reply({ ok: false, error: "Not allowed." });
    const entry = [...room.spectators.entries()].find(([, s]) => s.username.toLowerCase() === String(data?.username || "").toLowerCase());
    if (!entry) return reply({ ok: false, error: "Spectator not found." });
    const [sid, s] = entry;
    if (s.role !== "PLAYER" && !(u.isAdmin === true && roleOfUser(u.username, true) === "OWNER")) return reply({ ok: false, error: "Admin and Owner spectators can only be moderated by the Owner." });
    if (data?.action === "kick") {
      io.sockets.sockets.get(sid)?.emit("spectate-ended", { reason: "removed" });
      const sock = io.sockets.sockets.get(sid);
      if (sock) stopSpectating(sock);
    } else {
      s.mutedUntil = Date.now() + 10 * 60_000;
      io.to(sid).emit("notice", "You were muted in spectator chat for 10 minutes.");
    }
    reply({ ok: true });
  });

  socket.on("disconnect", () => {
    const i = waiting.findIndex(x => x.id === socket.id);
    if (i >= 0) waiting.splice(i, 1);

    stopSpectating(socket);
    const leaving = socketUsers.get(socket.id);
    socketUsers.delete(socket.id);
    if (leaving) touchLastSeen(leaving.id);

    for (const room of [...rooms.values()]) {
      const p = playerOf(room, socket.id);
      if (!p) continue;

      if (!room.started || room.finished) {
        removePlayer(room, p);
        if (room.players.length) io.to(room.code).emit("opponent-left");
        continue;
      }

      // Active game: keep the seat for a short grace period so the player can reconnect.
      p.offline = true;
      io.to(room.code).emit("opponent-left");
      p.dropTimer = setTimeout(() => {
        if (!p.offline || room.finished) return;
        if (room.ranked) finishRoom(room, p.color === "white" ? "black" : "white", "abandonment");
        removePlayer(room, p);
      }, RECONNECT_GRACE_MS);
    }
  });
});

v410api = V410.register({
  app, io, pool, auth, adminAuth, roleOfUser, presenceOf, liveStats, socketIdsOf,
  disconnectUser, refreshSocketUser, version: APP_VERSION, startedAt: STARTED_AT,
  setBanned: (id, banned) => (banned ? bannedIds.add(String(id)) : bannedIds.delete(String(id)))
});

initDb()
  .then(() => initAdminSettings())
  .then(() => runMigrations(pool))
  .then(async ran => {
    if (ran.length) console.log(`Applied migrations: ${ran.join(", ")}`);
    await V410.seedReleases(pool);
    const banned = await pool.query("SELECT id FROM users WHERE banned_at IS NOT NULL");
    for (const r of banned.rows) bannedIds.add(String(r.id));
  })
  .then(() => {
app.use("/api", (req, res) => res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` }));

server.listen(PORT, "0.0.0.0", () => {
      console.log(`ChessMate PostgreSQL server listening on port ${PORT}`);
    });
  })
  .catch(error => {
    console.error("PostgreSQL initialization failed:", error.message);
    process.exit(1);
  });
