/* Matchday backend — Express + Postgres, pricing/settlement via engine.mjs.
 *
 * This is a scaffold: the structure, endpoints, auth, validation, and the
 * money-safe transactions are here and correct in shape. Wire it to your DB,
 * set the env vars, and harden before production.
 *
 *   npm i express pg bcryptjs jsonwebtoken
 *   env: DATABASE_URL, JWT_SECRET, PORT
 *
 * Design rules that matter once real people use it:
 *   1. The server is the single source of truth for odds and balances.
 *      Clients never compute payouts; they send actions and read state.
 *   2. Every balance move (place bet, settle, bonus, boost) runs inside a
 *      SQL transaction; the DB also enforces balance >= 0.
 *   3. Settlement is organizer-only and idempotent (a match can't settle twice).
 */

import express from "express";
import cors from "cors";
import pg from "pg";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import {
  SPORTS, DEFAULT_CONFIG, buildMatch, settleBet, actualOutcome, legsCorrelated, legsRedundant, NEWS_EFFECT_MAX, addPlayerToMatch, eitherSel, seasonAwards, tallyVotes, VOTE_AWARDS, seasonStatsFromMatches, totsAwards, repriceMatch, totyAwards, MOTM_LOCK_HOURS, rollBoost, rollFeatured, parlayContradiction, PROMO_MULT, PROMO_MIN_LEGS, FEATURED_MAX_STAKE, BOOST_MAX_STAKE,
  customSel, teamCustomSel, lambdaForMarket, applyGameToRecord, revertGameFromRecord, teamGameScore,
} from "../shared/engine.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const JWT_SECRET = process.env.JWT_SECRET;
const PLACEHOLDER_SECRETS = ["dev-only-change-me", "change-me-to-a-long-random-string", "paste-a-long-random-string-here"];
if (!JWT_SECRET || PLACEHOLDER_SECRETS.includes(JWT_SECRET) || JWT_SECRET.length < 12) {
  console.error("");
  console.error("✗ Refusing to start: JWT_SECRET is missing, too short, or still the default.");
  console.error("  Set a long random value in server/.env, e.g.:");
  console.error("    JWT_SECRET=" + Array.from({ length: 4 }, () => Math.random().toString(36).slice(2)).join(""));
  console.error("  (Changing it logs everyone out; they just sign in again.)");
  console.error("");
  process.exit(1);
}
const START_BALANCE = 1000;   // BOOST_MAX_STAKE comes from the engine, so the cap can never drift

const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(",") : true }));
app.use(express.json());

/* ---------------- helpers ---------------- */
const uid = (p) => `${p}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
const isoWeek = (d = new Date()) => {
  const dt = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  dt.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7) + 3);
  const firstThu = new Date(Date.UTC(dt.getUTCFullYear(), 0, 4));
  const wk = 1 + Math.round(((dt - firstThu) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
  return `${dt.getUTCFullYear()}-W${String(wk).padStart(2, "0")}`;
};
async function getConfig(client = pool) {
  const r = await client.query("SELECT data FROM config WHERE id = 1");
  return r.rows[0]?.data || DEFAULT_CONFIG;
}
function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { res.status(401).json({ error: "Not authenticated" }); }
}
async function requireOrganizer(userId) {
  const r = await pool.query("SELECT is_organizer FROM users WHERE id = $1", [userId]);
  if (!r.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });
}
const ah = (fn) => (req, res) => fn(req, res).catch((e) => {
  console.error(e); res.status(e.status || 500).json({ error: e.message || "Server error" });
});

/* ---------------- auth ---------------- */
app.post("/auth/register", ah(async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || username.trim().length < 2) throw Object.assign(new Error("Username too short"), { status: 400 });
  if (!password || password.length < 4) throw Object.assign(new Error("Password too short"), { status: 400 });
  const lc = username.trim().toLowerCase();
  const dupe = await pool.query("SELECT 1 FROM users WHERE username_lc = $1", [lc]);
  if (dupe.rowCount) throw Object.assign(new Error("Username taken"), { status: 409 });
  const id = uid("u"), hash = await bcrypt.hash(password, 10);
  await pool.query(
    "INSERT INTO users (id, username, username_lc, password_hash, balance) VALUES ($1,$2,$3,$4,$5)",
    [id, username.trim(), lc, hash, START_BALANCE]);
  res.json({ token: jwt.sign({ id, name: username.trim() }, JWT_SECRET), id });
}));

app.post("/auth/login", ah(async (req, res) => {
  const { username, password } = req.body || {};
  const r = await pool.query("SELECT * FROM users WHERE username_lc = $1", [(username || "").toLowerCase()]);
  const u = r.rows[0];
  if (!u || !(await bcrypt.compare(password || "", u.password_hash)))
    throw Object.assign(new Error("Incorrect username or password"), { status: 401 });
  res.json({ token: jwt.sign({ id: u.id, name: u.username }, JWT_SECRET), id: u.id });
}));

/* ---------------- state ---------------- */
app.get("/state", auth, ah(async (req, res) => {
  // shut any ballot whose deadline has passed before reporting state
  await closeExpiredRounds().catch((e) => console.warn("deadline check:", e.message));
  await freezeDueMotm().catch((e) => console.warn("man of the match freeze:", e.message));
  const [players, matches, users, bets, cfg, seasons, teams, groups, playerSeasons, transfers, trophies, voteRounds, news] = await Promise.all([
    pool.query("SELECT * FROM players"),
    pool.query("SELECT data FROM matches WHERE status != 'settled' OR settled_at > now() - interval '7 days'"),
    pool.query("SELECT id, username AS name, balance, is_organizer FROM users"),
    pool.query("SELECT * FROM bets ORDER BY placed_at DESC LIMIT 500"),
    getConfig(),
    pool.query("SELECT number, started_at, ended_at, standings, label FROM seasons ORDER BY number"),
    pool.query("SELECT * FROM teams"),
    optionalQuery("SELECT id, name, owner_id, member_ids, invited_ids FROM groups", "groups"),
    optionalQuery("SELECT player_id, season, name, sport, position, games_played, stats FROM player_seasons", "season stats archive"),
    optionalQuery("SELECT id, from_user, to_user, amount, note, created_at FROM transfers ORDER BY created_at DESC LIMIT 60", "point transfers"),
    optionalQuery("SELECT id, season, award, label, detail, value, player_id, user_id, name, started_at, awarded_at, source FROM trophies ORDER BY season DESC", "trophies"),
    optionalQuery("SELECT season, status, closes_at, include_toty FROM vote_rounds ORDER BY season DESC LIMIT 5", "voting"),
    optionalQuery("SELECT id, headline, body, player_id, effect, active, author_id, created_at, applied_match_id FROM news ORDER BY created_at DESC LIMIT 40", "league news"),
  ]);
  await claimDailyBonus(req.user.id);
  const myClaims = (await pool.query("SELECT match_id FROM boost_claims WHERE user_id = $1", [req.user.id])).rows;
  const boostsClaimed = Object.fromEntries(myClaims.map((c) => [c.match_id, true]));
  const current = seasons.rows.find((s) => !s.ended_at) || seasons.rows[seasons.rows.length - 1];
  res.json({
    config: cfg,
    players: Object.fromEntries(players.rows.map((p) => [p.id, rowToPlayer(p)])),
    matches: Object.fromEntries(matches.rows.map((m) => [m.data.id, m.data])),
    users: Object.fromEntries(users.rows.map((u) => [u.id, {
      id: u.id, name: u.name, balance: u.balance, isOrganizer: u.is_organizer,
      ...(u.id === req.user.id ? { boostsClaimed } : {}),
    }])),
    playerSeasons: playerSeasons.rows.map((r) => ({ playerId: r.player_id, season: r.season, name: r.name, sport: r.sport, position: r.position, gamesPlayed: Number(r.games_played), stats: r.stats })),
    news: news.rows.map((n) => ({ id: n.id, headline: n.headline, body: n.body || undefined,
      playerId: n.player_id || undefined, effect: Number(n.effect) || 0, active: n.active,
      appliedMatchId: n.applied_match_id || undefined,
      at: new Date(n.created_at).getTime() })),
    newsRead: await (async () => {
      try {
        const r = await pool.query("SELECT news_id FROM news_reads WHERE user_id = $1", [req.user.id]);
        return r.rows.map((x) => x.news_id);
      } catch { return []; }
    })(),
    voteRounds: voteRounds.rows.map((r) => ({ season: r.season, status: r.status,
      closesAt: r.closes_at ? new Date(r.closes_at).getTime() : undefined, includeToty: !!r.include_toty })),
    // What each player has ACTUALLY done this season, from this season's games.
    // The stats on the player record carry a share of previous seasons (so the
    // odds stay sensible), which makes them wrong to show as "this season".
    seasonPlayerStats: await (async () => {
      try {
        const cur = await currentSeason();
        const ms = await pool.query("SELECT data FROM matches WHERE season = $1 AND status = 'settled'", [cur]);
        const byId = Object.fromEntries(players.rows.map((p) => [p.id, {
          name: p.name, userId: p.user_id || null, sport: p.sport, position: p.position,
        }]));
        return seasonStatsFromMatches(ms.rows.map((r) => r.data), byId);
      } catch { return []; }
    })(),
    everPlayed: await (async () => {
      try {
        const ms = await pool.query("SELECT data FROM matches WHERE status = 'settled'");
        const seen = new Set();
        ms.rows.forEach(({ data }) => {
          const scr = data.scratched || [];
          [...(data.lineupPlayerIds || []), ...(data.lineupBPlayerIds || [])]
            .filter((id) => !scr.includes(id)).forEach((id) => seen.add(id));
        });
        return [...seen];
      } catch { return []; }
    })(),
    voteTurnout: await (async () => {
      try {
        const open = voteRounds.rows.find((r) => r.status === "open");
        if (!open) return null;
        const r = await pool.query("SELECT count(DISTINCT voter_id)::int AS n FROM votes WHERE season = $1", [open.season]);
        const u = await pool.query("SELECT count(*)::int AS n FROM users");
        return { season: open.season, voters: r.rows[0].n, of: u.rows[0].n };
      } catch { return null; }
    })(),
    // who actually turned out in the season currently being voted on. The app
    // only holds recent matches, so eligibility has to come from here.
    voteEligible: await (async () => {
      try {
        const open = voteRounds.rows.find((r) => r.status === "open");
        if (!open) return [];
        const ms = await pool.query("SELECT data FROM matches WHERE season = $1 AND status = 'settled'", [open.season]);
        const seen = new Set();
        ms.rows.forEach(({ data }) => {
          const scratched = data.scratched || [];
          [...(data.lineupPlayerIds || []), ...(data.lineupBPlayerIds || [])]
            .filter((id) => !scratched.includes(id))
            .forEach((id) => seen.add(id));
        });
        return [...seen];
      } catch { return []; }
    })(),
    ceremonySeen: await (async () => {
      try {
        const r = await pool.query("SELECT season FROM ceremony_seen WHERE user_id = $1", [req.user.id]);
        return r.rows.map((x) => x.season);
      } catch { return []; }
    })(),
    myVotes: await (async () => {
      try {
        const r = await pool.query("SELECT season, award, player_id, user_target FROM votes WHERE voter_id = $1", [req.user.id]);
        return r.rows.map((v) => ({ season: v.season, award: v.award, playerId: v.player_id || undefined, userTarget: v.user_target || undefined }));
      } catch { return []; }
    })(),
    trophies: trophies.rows.map((t) => ({ id: t.id, season: t.season, award: t.award, label: t.label, source: t.source || "stats",
      detail: t.detail || undefined, value: t.value, playerId: t.player_id || undefined, userId: t.user_id || undefined,
      name: t.name, startedAt: t.started_at ? new Date(t.started_at).getTime() : undefined,
      awardedAt: t.awarded_at ? new Date(t.awarded_at).getTime() : undefined })),
    transfers: transfers.rows.map((t) => ({ id: t.id, from: t.from_user, to: t.to_user, amount: t.amount, note: t.note || undefined, at: new Date(t.created_at).getTime() })),
    groups: Object.fromEntries(groups.rows.map((g) => [g.id, { id: g.id, name: g.name, ownerId: g.owner_id, memberIds: g.member_ids, invitedIds: g.invited_ids }])),
    teams: Object.fromEntries(teams.rows.map((t) => [t.id, { id: t.id, name: t.name, sport: t.sport, playerIds: t.player_ids, record: t.record || undefined }])),
    bets: Object.fromEntries(bets.rows.map((b) => [b.id, {
      id: b.id, userId: b.user_id, matchId: b.match_id, legs: b.legs, stake: b.stake,
      status: b.status, payout: b.payout, boost: b.is_boost, placedAt: new Date(b.placed_at).getTime(), boostMult: Number(b.boost_mult) || 1, promo: b.is_promo || undefined, featuredId: b.featured_id || undefined, season: b.season || undefined,}])),
    season: current ? { number: current.number, label: current.label || undefined, startedAt: new Date(current.started_at).getTime() } : { number: 1, startedAt: Date.now() },
    seasonHistory: seasons.rows.filter((s) => s.ended_at).map((s) => ({
      number: s.number, label: s.label || undefined, startedAt: new Date(s.started_at).getTime(), endedAt: new Date(s.ended_at).getTime(), standings: s.standings || [],
    })),
    me: req.user.id,
  });
}));

async function claimDailyBonus(userId) {
  const today = new Date().toISOString().slice(0, 10);
  await pool.query(
    "UPDATE users SET balance = balance + 100, last_bonus = $2 WHERE id = $1 AND (last_bonus IS NULL OR last_bonus < $2)",
    [userId, today]);
}
const rowToPlayer = (p) => ({ id: p.id, name: p.name, sport: p.sport, position: p.position, gamesPlayed: p.games_played, stats: p.stats, userId: p.user_id || undefined, newsEffect: Number(p.news_effect) || 0 });

/* ---------------- players ---------------- */
app.post("/players", auth, ah(async (req, res) => {
  const { name, sport, position } = req.body || {};
  const sp = SPORTS[sport];
  if (!sp || !sp.positions[position] || !name) throw Object.assign(new Error("Bad player"), { status: 400 });
  const stats = {};
  sp.markets.forEach((m) => stats[m] = { totalEvents: 0, lambdaRecent: sp.baselines[position][m] });
  const id = uid("p");
  await pool.query("INSERT INTO players (id, name, sport, position, games_played, stats) VALUES ($1,$2,$3,$4,0,$5)",
    [id, name.trim(), sport, position, stats]);
  res.json({ id });
}));

// edit a player (corrections) — organizer only
app.patch("/players/:id", auth, ah(async (req, res) => {
  await requireOrganizer(req.user.id);
  const { name, position, gamesPlayed, stats } = req.body || {};
  const pr = await pool.query("SELECT * FROM players WHERE id = $1", [req.params.id]);
  const p = pr.rows[0];
  if (!p) throw Object.assign(new Error("No player"), { status: 404 });
  await pool.query("UPDATE players SET name = $2, position = $3, games_played = $4, stats = $5, updated_at = now() WHERE id = $1",
    [p.id, name ?? p.name, position ?? p.position, gamesPlayed ?? p.games_played, stats ?? p.stats]);
  res.json({ ok: true });
}));

// remove a player — organizer only, blocked if in an open/locked match
app.delete("/players/:id", auth, ah(async (req, res) => {
  await requireOrganizer(req.user.id);
  const inUse = await pool.query(
    "SELECT 1 FROM matches WHERE status != 'settled' AND (data->'lineupPlayerIds' ? $1 OR data->'lineupBPlayerIds' ? $1) LIMIT 1", [req.params.id]);
  if (inUse.rowCount) throw Object.assign(new Error("Player is in an open match"), { status: 409 });
  await pool.query("DELETE FROM players WHERE id = $1", [req.params.id]);
  res.json({ ok: true });
}));

// update tunable config (k, alpha, w, margin, lineMode…) — organizer only
app.patch("/config", auth, ah(async (req, res) => {
  await requireOrganizer(req.user.id);
  const cur = await getConfig();
  const next = { ...cur, ...(req.body || {}) };
  await pool.query("INSERT INTO config (id, data) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET data = $1", [next]);
  res.json(next);
}));

// ---------------- saved teams ----------------
app.post("/teams", auth, ah(async (req, res) => {
  const { id, name, sport, playerIds } = req.body || {};
  if (!name || !SPORTS[sport]) throw Object.assign(new Error("Bad team"), { status: 400 });
  const tid = id || uid("t");
  await pool.query("INSERT INTO teams (id, name, sport, player_ids) VALUES ($1,$2,$3,$4)",
    [tid, name.trim(), sport, JSON.stringify(playerIds || [])]);
  res.json({ id: tid });
}));
app.patch("/teams/:id", auth, ah(async (req, res) => {
  const { name, playerIds } = req.body || {};
  await pool.query("UPDATE teams SET name = COALESCE($2,name), player_ids = COALESCE($3,player_ids) WHERE id = $1",
    [req.params.id, name ?? null, playerIds ? JSON.stringify(playerIds) : null]);
  res.json({ ok: true });
}));
app.delete("/teams/:id", auth, ah(async (req, res) => {
  await pool.query("DELETE FROM teams WHERE id = $1", [req.params.id]);
  res.json({ ok: true });
}));

// start a new season — organizer only, atomic
const SEASON_HISTORY_KEEP = 0.35;
app.post("/season/new", auth, ah(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const org = await client.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
    if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });

    const cur = await client.query("SELECT number FROM seasons WHERE ended_at IS NULL ORDER BY number DESC LIMIT 1 FOR UPDATE");
    const curNum = cur.rows[0]?.number || 1;
    const standings = (await client.query("SELECT username AS name, balance FROM users ORDER BY balance DESC")).rows
      .map((u) => ({ name: u.name, balance: u.balance, profit: u.balance - START_BALANCE }));

    await client.query("UPDATE seasons SET ended_at = now(), standings = $2 WHERE number = $1", [curNum, JSON.stringify(standings)]);
    await client.query("INSERT INTO seasons (number) VALUES ($1)", [curNum + 1]);
    await client.query("UPDATE users SET balance = $1, boost_claimed = NULL", [START_BALANCE]);
    await client.query("DELETE FROM boost_claims");
    await client.query("UPDATE bets SET status = 'void' WHERE status = 'pending'");

    // archive each player's RAW totals for the season that just ended, THEN soften
    const players = await client.query("SELECT * FROM players FOR UPDATE");

    // award the season's trophies from the raw numbers and freeze them
    try {
      const seasonRow = await client.query("SELECT started_at FROM seasons WHERE number = $1", [curNum]);
      const startedAt = seasonRow.rows[0]?.started_at || null;
      const bres2 = await client.query("SELECT id, user_id, match_id, legs, stake, status, payout, season, placed_at FROM bets WHERE season = $1", [curNum]);
      const betsBySeason = Object.fromEntries(bres2.rows.map((b) => [b.id, {
        id: b.id, userId: b.user_id, matchId: b.match_id, legs: b.legs, stake: b.stake,
        status: b.status, payout: b.payout, season: b.season, placedAt: new Date(b.placed_at).getTime(),
      }]));
      const ures = await client.query("SELECT id, username FROM users");
      const usersById = Object.fromEntries(ures.rows.map((u) => [u.id, { id: u.id, name: u.username }]));
      // true per-season numbers, summed from this season's settled games — career
      // totals carry a share of previous seasons and would skew the awards
      const mres = await client.query("SELECT data FROM matches WHERE season = $1 AND status = 'settled'", [curNum]);
      const playersById = Object.fromEntries(players.rows.map((p) => [p.id, {
        name: p.name, userId: p.user_id || null, sport: p.sport, position: p.position,
      }]));
      const playerRows = seasonStatsFromMatches(mres.rows.map((r) => r.data), playersById);
      const awards = seasonAwards({ playerRows, bets: betsBySeason, users: usersById, season: curNum, startedAt });
      for (const a of awards) {
        await client.query(
          `INSERT INTO trophies (id, season, award, label, detail, value, player_id, user_id, name, started_at, source)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT (id) DO NOTHING`,
          [a.id, a.season, a.award, a.label, a.detail, a.value, a.playerId, a.userId, a.name, a.startedAt, a.source || "stats"]);
      }
      await client.query(
        "INSERT INTO vote_rounds (season, status, closes_at) VALUES ($1,'open', now() + interval '3 days') ON CONFLICT (season) DO NOTHING",
        [curNum]);
      console.log(`Season ${curNum}: awarded ${awards.length} trophies; voting is now open.`);
    } catch (e) { console.warn("Could not award season trophies:", e.message); }
    {
      const mres2 = await client.query("SELECT data FROM matches WHERE season = $1 AND status = 'settled'", [curNum]);
      const pById = Object.fromEntries(players.rows.map((p) => [p.id, {
        name: p.name, userId: p.user_id || null, sport: p.sport, position: p.position,
      }]));
      const trueRows = seasonStatsFromMatches(mres2.rows.map((r) => r.data), pById);
      for (const r of trueRows) {
        await client.query(
          `INSERT INTO player_seasons (player_id, season, name, sport, position, games_played, stats)
           VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (player_id, season) DO UPDATE SET games_played = EXCLUDED.games_played, stats = EXCLUDED.stats`,
          [r.playerId, curNum, r.name, r.sport, r.position, r.gamesPlayed, JSON.stringify(r.stats)]);
      }
    }
    for (const p of players.rows) {
      const sp = SPORTS[p.sport]; const stats = {};
      sp.markets.forEach((m) => {
        const rate = p.games_played > 0 ? p.stats[m].totalEvents / p.games_played : p.stats[m].lambdaRecent;
        stats[m] = { totalEvents: p.stats[m].totalEvents * SEASON_HISTORY_KEEP, lambdaRecent: rate };
      });
      await client.query("UPDATE players SET games_played = $2, stats = $3 WHERE id = $1", [p.id, p.games_played * SEASON_HISTORY_KEEP, stats]);
    }
    await client.query("COMMIT");
    res.json({ number: curNum + 1 });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));

// current (open) season number — used to tag new bets
async function currentSeason(client = pool) {
  const r = await client.query("SELECT number FROM seasons WHERE ended_at IS NULL ORDER BY number DESC LIMIT 1");
  return r.rows[0]?.number || 1;
}

// A query that degrades instead of taking the whole app down. Used for tables
// added by later migrations: if someone hasn't run schema.sql yet, the feature
// that needs the table is simply empty rather than the app failing to load.
const warned = new Set();
async function optionalQuery(sql, label) {
  try { return await pool.query(sql); }
  catch (e) {
    if (!warned.has(label)) {
      warned.add(label);
      console.warn(`\u26A0 "${label}" is unavailable (${e.message}). Run server/schema.sql to enable it.`);
    }
    return { rows: [] };
  }
}

/* ---------------- matches ---------------- */
app.post("/matches", auth, ah(async (req, res) => {
  const input = req.body || {};
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const playersRes = await client.query("SELECT * FROM players WHERE sport = $1", [input.sport]);
    const byId = Object.fromEntries(playersRes.rows.map((p) => [p.id, rowToPlayer(p)]));
    const cfg = await getConfig(client);
    // pull each team's record from the DB (authoritative) so the line reflects history
    if (input.teamAId) input.teamARecord = (await client.query("SELECT record FROM teams WHERE id = $1", [input.teamAId])).rows[0]?.record;
    if (input.teamBId) input.teamBRecord = (await client.query("SELECT record FROM teams WHERE id = $1", [input.teamBId])).rows[0]?.record;
    const match = buildMatch(input, byId, cfg); // engine prices everything server-side (news effects included)
    await client.query(
      "INSERT INTO matches (id, name, sport, mode, status, ranked, lock_at, data, season) VALUES ($1,$2,$3,$4,'open',$5,$6,$7,$8)",
      [match.id, match.name, match.sport, match.mode, match.ranked, match.lockAt ? new Date(match.lockAt) : null, match, await currentSeason(client)]);

    // A story shapes the NEXT game only. Any active story about someone in this
    // lineup is now spent: it stays readable, but stops moving prices.
    const lineup = [...(match.lineupPlayerIds || []), ...(match.lineupBPlayerIds || [])];
    if (lineup.length) {
      const spent = await client.query(
        "UPDATE news SET active = false, applied_match_id = $2 WHERE active = true AND effect <> 0 AND player_id = ANY($1) RETURNING player_id",
        [lineup, match.id]);
      if (spent.rowCount) {
        const ids = [...new Set(spent.rows.map((r) => r.player_id))];
        await client.query("UPDATE players SET news_effect = 0 WHERE id = ANY($1)", [ids]);
      }
    }
    await client.query("COMMIT");
    res.json(match);
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));

app.post("/matches/:id/lock", auth, ah(async (req, res) => {
  await requireOrganizer(req.user.id);
  await pool.query("UPDATE matches SET status = 'locked', data = jsonb_set(data,'{status}','\"locked\"') WHERE id = $1 AND status = 'open'", [req.params.id]);
  res.json({ ok: true });
}));

/* settle: organizer only, atomic, idempotent */
app.post("/matches/:id/settle", auth, ah(async (req, res) => {
  const { results = {}, firstScorerId = "NONE", partial = false } = req.body || {};
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const org = await client.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
    if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });

    const mr = await client.query("SELECT data, status FROM matches WHERE id = $1 FOR UPDATE", [req.params.id]);
    const match = mr.rows[0]?.data;
    if (!match) throw Object.assign(new Error("No match"), { status: 404 });
    if (mr.rows[0].status === "settled") throw Object.assign(new Error("Already settled"), { status: 409 });

    const cfg = await getConfig(client);
    const sp = SPORTS[match.sport || "soccer"];
    const outcome = actualOutcome(match, results);

    // 1) settle each pending bet via the engine, pay winners
    const bres = await client.query("SELECT * FROM bets WHERE match_id = $1 AND status = 'pending' FOR UPDATE", [req.params.id]);
    for (const b of bres.rows) {
      const { status, payout } = settleBet({ stake: b.stake, legs: b.legs, boostMult: Number(b.boost_mult) || 1 }, results, firstScorerId, outcome);
      await client.query("UPDATE bets SET status = $2, payout = $3 WHERE id = $1", [b.id, status, Math.round(payout)]);
      if (payout > 0) await client.query("UPDATE users SET balance = balance + $2 WHERE id = $1", [b.user_id, Math.round(payout)]);
    }

    // 2) update player stats (only if ranked), duration-normalized
    if (match.ranked) {
      const ratio = match.durationRatio || 1, a = cfg.alpha;
      const ids = [...match.lineupPlayerIds, ...(match.lineupBPlayerIds || [])];
      for (const pid of ids) {
        const pr = await client.query("SELECT * FROM players WHERE id = $1 FOR UPDATE", [pid]);
        const p = pr.rows[0]; if (!p) continue;
        const r = results[pid] || {}, stats = { ...p.stats };
        for (const mk of sp.markets) {
          if (partial && !(mk in r)) continue;
          const raw = Number(r[mk] || 0), prev = p.stats[mk];
          stats[mk] = { totalEvents: prev.totalEvents + raw, lambdaRecent: a * (raw / ratio) + (1 - a) * prev.lambdaRecent };
        }
        await client.query("UPDATE players SET stats = $2, games_played = games_played + $3 WHERE id = $1", [pid, stats, ratio]);
      }
    }

    const settled = { ...match, status: "settled", results, firstScorerId, outcome, settledAt: Date.now() };
    await client.query("UPDATE matches SET status = 'settled', settled_at = now(), data = $2 WHERE id = $1", [req.params.id, settled]);

    // 3) update team records (twoTeams / myTeam)
    const bumpTeam = async (teamId, side) => {
      if (!teamId) return;
      const tr = await client.query("SELECT record FROM teams WHERE id = $1 FOR UPDATE", [teamId]);
      if (!tr.rowCount) return;
      const sc = teamGameScore(match, results, side);
      if (sc) await client.query("UPDATE teams SET record = $2 WHERE id = $1", [teamId, applyGameToRecord(tr.rows[0].record, sc.gf, sc.ga)]);
    };
    await bumpTeam(match.teamAId, "A");
    await bumpTeam(match.teamBId, "B");

    await client.query("COMMIT");
    res.json({ ok: true, outcome });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));

// amend a settled game's results — organizer only. Fixes a settlement typo
// without the nuclear delete: old payouts are clawed back, bets re-settle
// against the corrected stats, player totals shift by the exact delta (the
// recent-form EWMA is corrected exactly: L += alpha * (new - old) / ratio),
// and team records swap the old final score for the new one.
app.post("/matches/:id/amend", auth, ah(async (req, res) => {
  const { results = {}, firstScorerId = "NONE" } = req.body || {};
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const org = await client.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
    if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });

    const mr = await client.query("SELECT data, status FROM matches WHERE id = $1 FOR UPDATE", [req.params.id]);
    const match = mr.rows[0]?.data;
    if (!match) throw Object.assign(new Error("No match"), { status: 404 });
    if (mr.rows[0].status !== "settled") throw Object.assign(new Error("Match isn't settled"), { status: 409 });

    const cfg = await getConfig(client);
    const sp = SPORTS[match.sport || "soccer"];
    const oldResults = match.results || {};
    const outcome = actualOutcome(match, results);

    // 1) re-settle every bet against the corrected results; move the difference
    const bres = await client.query("SELECT * FROM bets WHERE match_id = $1 FOR UPDATE", [req.params.id]);
    for (const b of bres.rows) {
      const { status, payout } = settleBet({ stake: b.stake, legs: b.legs, boostMult: Number(b.boost_mult) || 1 }, results, firstScorerId, outcome);
      const newPay = Math.round(payout), diff = newPay - (b.payout || 0);
      await client.query("UPDATE bets SET status = $2, payout = $3 WHERE id = $1", [b.id, status, newPay]);
      if (diff !== 0) await client.query("UPDATE users SET balance = GREATEST(0, balance + $2) WHERE id = $1", [b.user_id, diff]);
    }

    // 2) shift player stats by the exact delta (ranked games only)
    if (match.ranked) {
      const ratio = match.durationRatio || 1, a = cfg.alpha;
      const ids = [...match.lineupPlayerIds, ...(match.lineupBPlayerIds || [])];
      for (const pid of ids) {
        const pr = await client.query("SELECT * FROM players WHERE id = $1 FOR UPDATE", [pid]);
        const p = pr.rows[0]; if (!p) continue;
        const oldR = oldResults[pid] || {}, newR = results[pid] || {};
        const stats = { ...p.stats };
        let changed = false;
        for (const mk of sp.markets) {
          const delta = Number(newR[mk] || 0) - Number(oldR[mk] || 0);
          if (!delta) continue;
          changed = true;
          stats[mk] = {
            totalEvents: Math.max(0, stats[mk].totalEvents + delta),
            lambdaRecent: Math.max(0, stats[mk].lambdaRecent + a * (delta / ratio)),
          };
        }
        if (changed) await client.query("UPDATE players SET stats = $2 WHERE id = $1", [pid, stats]);
      }
    }

    // 3) team records: swap the old final score for the new one
    const swapTeam = async (teamId, side) => {
      if (!teamId) return;
      const tr = await client.query("SELECT record FROM teams WHERE id = $1 FOR UPDATE", [teamId]);
      if (!tr.rowCount) return;
      const oldSc = teamGameScore(match, oldResults, side), newSc = teamGameScore(match, results, side);
      if (!oldSc || !newSc) return;
      let rec = revertGameFromRecord(tr.rows[0].record, oldSc.gf, oldSc.ga);
      rec = applyGameToRecord(rec, newSc.gf, newSc.ga);
      await client.query("UPDATE teams SET record = $2 WHERE id = $1", [teamId, rec]);
    };
    await swapTeam(match.teamAId, "A");
    await swapTeam(match.teamBId, "B");

    const amended = { ...match, results, firstScorerId, outcome };
    await client.query("UPDATE matches SET data = $2 WHERE id = $1", [req.params.id, amended]);
    await client.query("COMMIT");
    res.json({ ok: true, outcome });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));

// delete a game — organizer only. Reverses all money (refund pending stakes; undo
// settled payouts) and the additive stat effects, then removes the match + bets.
app.delete("/matches/:id", auth, ah(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const org = await client.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
    if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });

    const mr = await client.query("SELECT data, status FROM matches WHERE id = $1 FOR UPDATE", [req.params.id]);
    const m = mr.rows[0];
    if (!m) throw Object.assign(new Error("No such match"), { status: 404 });
    const cfg = await getConfig(client);
    const sp = SPORTS[m.data.sport || "soccer"];

    // reverse money for every bet on this match
    const bets = await client.query("SELECT id, user_id, stake, status, payout FROM bets WHERE match_id = $1 FOR UPDATE", [req.params.id]);
    for (const b of bets.rows) {
      const adj = b.status === "pending" ? b.stake : b.stake - (b.payout || 0);
      if (adj !== 0) await client.query("UPDATE users SET balance = GREATEST(0, balance + $2) WHERE id = $1", [b.user_id, adj]);
    }

    // reverse additive stat effects of a settled ranked game
    if (m.status === "settled" && m.data.ranked && m.data.results) {
      const ratio = m.data.durationRatio || 1;
      const ids = [...m.data.lineupPlayerIds, ...(m.data.lineupBPlayerIds || [])];
      for (const pid of ids) {
        const pr = await client.query("SELECT * FROM players WHERE id = $1 FOR UPDATE", [pid]);
        const p = pr.rows[0]; if (!p) continue;
        const r = m.data.results[pid] || {}, stats = { ...p.stats };
        for (const mk of sp.markets) stats[mk] = { ...stats[mk], totalEvents: Math.max(0, stats[mk].totalEvents - Number(r[mk] || 0)) };
        await client.query("UPDATE players SET stats = $2, games_played = GREATEST(0, games_played - $3) WHERE id = $1", [pid, stats, ratio]);
      }
    }

    // reverse team-record effects of a settled game
    if (m.status === "settled" && m.data.results) {
      const revertTeam = async (teamId, side) => {
        if (!teamId) return;
        const tr = await client.query("SELECT record FROM teams WHERE id = $1 FOR UPDATE", [teamId]);
        if (!tr.rowCount) return;
        const sc = teamGameScore(m.data, m.data.results, side);
        if (sc) await client.query("UPDATE teams SET record = $2 WHERE id = $1", [teamId, revertGameFromRecord(tr.rows[0].record, sc.gf, sc.ga)]);
      };
      await revertTeam(m.data.teamAId, "A");
      await revertTeam(m.data.teamBId, "B");
    }

    await client.query("DELETE FROM bets WHERE match_id = $1", [req.params.id]);
    await client.query("DELETE FROM boost_claims WHERE match_id = $1", [req.params.id]);
    await client.query("DELETE FROM matches WHERE id = $1", [req.params.id]);
    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));

/* ---------------- bets ---------------- */
app.post("/bets", auth, ah(async (req, res) => {
  const { matchId, legs: legInput, selectionIds = [], stake, promo = false } = req.body || {};
  const amt = Math.floor(Number(stake));
  if (!(amt > 0)) throw Object.assign(new Error("Bad stake"), { status: 400 });
  // accept new `legs` format; fall back to old `selectionIds` for compatibility
  const reqLegs = Array.isArray(legInput) ? legInput : selectionIds.map((id) => ({ selectionId: id }));
  if (!reqLegs.length) throw Object.assign(new Error("No selections"), { status: 400 });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // FOR SHARE: bets can be placed side by side, but not while the match is being
    // settled or locked. Without it, a bet could land just after settlement paid
    // everyone out and stay pending forever.
    const mr = await client.query("SELECT data, status, ranked, lock_at FROM matches WHERE id = $1 FOR SHARE", [matchId]);
    const m = mr.rows[0];
    if (!m || m.status !== "open") throw Object.assign(new Error("Market closed"), { status: 409 });
    if (m.lock_at && new Date(m.lock_at) <= new Date()) throw Object.assign(new Error("Market locked (kickoff)"), { status: 409 });

    const cfg = await getConfig(client);
    const lineup = [...(m.data.lineupPlayerIds || []), ...(m.data.lineupBPlayerIds || [])];

    // resolve each leg: frozen selection by id, or a custom line re-priced server-side
    const sels = [];
    for (const leg of reqLegs) {
      if (leg && leg.either) {
        // multi-player "either" market: built in the app from the match's stored
        // rates, so the server re-prices it here rather than trusting the client
        const spM = SPORTS[m.data.sport || "soccer"];
        const cond = (spM.eitherConditions || []).find((c) => c.id === leg.condId);
        if (!cond) throw Object.assign(new Error("Unknown either market"), { status: 400 });
        const ids = Array.isArray(leg.playerIds) ? [...new Set(leg.playerIds)] : [];
        if (ids.length < 2) throw Object.assign(new Error("Pick at least two players for an either bet"), { status: 400 });
        const inGame = [...(m.data.lineupPlayerIds || []), ...(m.data.lineupBPlayerIds || [])];
        if (!ids.every((id) => inGame.includes(id)))
          throw Object.assign(new Error("Those players aren't all in this game"), { status: 400 });
        const nameOf = {};
        (m.data.selections || []).forEach((sel2) => { if (sel2.playerId) nameOf[sel2.playerId] = sel2.playerName; });
        const players = ids.map((id) => ({ id, name: nameOf[id] || "Player" }));
        const built = eitherSel(players, cond, m.data.lambdas || {}, cfg, m.data.sport || "soccer");
        if (!(built.odds > 1)) throw Object.assign(new Error("Can't price that either bet"), { status: 400 });
        sels.push(built);
      } else if (leg && leg.customTeam) {
        // custom O/U on a team number (myTeam mode): our score / conceded / total game
        const line = Number(leg.line);
        if (m.data.mode !== "myTeam" || !["__ourScore", "__oppScore", "__matchScore"].includes(leg.scoreKey)
            || !(leg.side === "over" || leg.side === "under") || !(line > 0))
          throw Object.assign(new Error("Bad team line"), { status: 400 });
        const sel = teamCustomSel(m.data, leg.scoreKey, leg.side, line, cfg);
        if (!sel) throw Object.assign(new Error("No team pricing on this match"), { status: 400 });
        sels.push(sel);
      } else if (leg && leg.custom) {
        if (!lineup.includes(leg.playerId)) throw Object.assign(new Error("Player not in this match"), { status: 400 });
        const pr = await client.query("SELECT * FROM players WHERE id = $1", [leg.playerId]);
        if (!pr.rows[0]) throw Object.assign(new Error("Unknown player"), { status: 400 });
        const player = rowToPlayer(pr.rows[0]);
        const sp = SPORTS[player.sport];
        const line = Number(leg.line);
        // combo markets (e.g. Goals + Assists) are valid custom lines too — they
        // live in comboMarkets, not the base market list
        const combo = (sp?.comboMarkets || []).find((c) => c.id === leg.market);
        const knownMarket = !!sp && (sp.markets.includes(leg.market) || !!combo);
        if (!knownMarket || !(leg.side === "over" || leg.side === "under") || !(line > 0))
          throw Object.assign(new Error("Bad custom line"), { status: 400 });
        const lam = combo
          ? combo.markets.reduce((t, mk) => t + lambdaForMarket(player, mk, cfg), 0)
          : lambdaForMarket(player, leg.market, cfg);
        sels.push(customSel(player, leg.market, leg.side, line, lam, cfg));
      } else {
        const s = m.data.selections.find((x) => x.id === (leg.selectionId || leg.id));
        if (!s) throw Object.assign(new Error("Unknown selection"), { status: 400 });
        sels.push(s);
      }
    }

    // correlated same-game legs are allowed; the payout is correlation-adjusted at
    // settlement via the shared settleBet (parlayCorrelation), matching real SGPs.
    // REDUNDANT legs (a combo like Goal-or-Assist stacked with a market it already
    // contains) are rejected outright — one leg would win the other for free.
    for (let i = 0; i < sels.length; i++) for (let j = i + 1; j < sels.length; j++)
      if (legsRedundant(sels[i], sels[j]))
        throw Object.assign(new Error("Those legs overlap — one already includes the other (e.g. Goal or Assist + To Score). Keep one of them."), { status: 400 });

    // logically impossible parlays are rejected outright
    const impossible = parlayContradiction(sels);
    if (impossible) throw Object.assign(new Error(impossible), { status: 400 });

    // once-per-match promo boost on a 3+ leg parlay
    let boostMult = 1;
    if (promo) {
      if (sels.length < PROMO_MIN_LEGS)
        throw Object.assign(new Error(`The promo boost needs a ${PROMO_MIN_LEGS}+ leg parlay`), { status: 400 });
      boostMult = PROMO_MULT;
    }

    // atomic balance check + deduct (DB CHECK also guards against negative)
    const upd = await client.query("UPDATE users SET balance = balance - $2 WHERE id = $1 AND balance >= $2 RETURNING balance", [req.user.id, amt]);
    if (!upd.rowCount) throw Object.assign(new Error("Insufficient balance"), { status: 400 });

    const legs = sels.map((s) => ({ sel: s, oddsAtPlacement: s.odds }));
    const id = uid("b");
    try {
      await client.query(
        "INSERT INTO bets (id, user_id, match_id, legs, stake, status, boost_mult, is_promo, season) VALUES ($1,$2,$3,$4,$5,'pending',$6,$7,$8)",
        [id, req.user.id, matchId, JSON.stringify(legs), amt, boostMult, promo && boostMult > 1, await currentSeason(client)]);
    } catch (e) {
      if (e.code === "23505") throw Object.assign(new Error("You've already used your promo boost on this match"), { status: 409 });
      throw e;
    }
    await client.query("COMMIT");
    res.json({ id, balance: upd.rows[0].balance });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));


// cancel a pending bet for a full refund — only while the match is still open
// for betting (same window in which the bet could have been placed; no
// cancelling after lock/kickoff, or watching a game start would be a free-roll).
// Cancelling a Super Boost bet releases the claim so it can be used again.
app.delete("/bets/:id", auth, ah(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const br = await client.query("SELECT * FROM bets WHERE id = $1 FOR UPDATE", [req.params.id]);
    const b = br.rows[0];
    if (!b || b.user_id !== req.user.id) throw Object.assign(new Error("Not your bet"), { status: 404 });
    if (b.status !== "pending") throw Object.assign(new Error("Bet already settled"), { status: 409 });
    const mr = await client.query("SELECT status, lock_at FROM matches WHERE id = $1", [b.match_id]);
    const m = mr.rows[0];
    if (!m || m.status !== "open" || (m.lock_at && new Date(m.lock_at) <= new Date()))
      throw Object.assign(new Error("Betting is closed on that match — bets can no longer be cancelled"), { status: 409 });

    const upd = await client.query("UPDATE users SET balance = balance + $2 WHERE id = $1 RETURNING balance", [req.user.id, b.stake]);
    await client.query("DELETE FROM bets WHERE id = $1", [b.id]);
    if (b.is_boost) await client.query("DELETE FROM boost_claims WHERE user_id = $1 AND match_id = $2", [req.user.id, b.match_id]);
    await client.query("COMMIT");
    res.json({ ok: true, refunded: b.stake, balance: upd.rows[0].balance });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));


// take one of the match's auto-generated boosted parlays. Anyone can take each
// one once; everyone can see who's on it (takers come from the bets themselves).
app.post("/featured/take", auth, ah(async (req, res) => {
  const { matchId, featuredId } = req.body || {};
  const amt = Math.min(FEATURED_MAX_STAKE, Math.floor(Number(req.body?.stake)));
  if (!(amt > 0)) throw Object.assign(new Error("Bad stake"), { status: 400 });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const mr = await client.query("SELECT data, status, lock_at FROM matches WHERE id = $1 FOR UPDATE", [matchId]);
    const m = mr.rows[0];
    if (!m || m.status !== "open" || (m.lock_at && new Date(m.lock_at) <= new Date()))
      throw Object.assign(new Error("Betting is closed on that match"), { status: 409 });
    const f = (m.data.featured || []).find((x) => x.id === featuredId);
    if (!f) throw Object.assign(new Error("No such featured parlay"), { status: 404 });
    const legs = f.selIds.map((sid) => {
      const sel = m.data.selections.find((s) => s.id === sid);
      if (!sel) throw Object.assign(new Error("Featured selection missing"), { status: 500 });
      return { sel, oddsAtPlacement: sel.odds };
    });
    const upd = await client.query("UPDATE users SET balance = balance - $2 WHERE id = $1 AND balance >= $2 RETURNING balance", [req.user.id, amt]);
    if (!upd.rowCount) throw Object.assign(new Error("Insufficient balance"), { status: 400 });
    const id = uid("b");
    try {
      await client.query(
        "INSERT INTO bets (id, user_id, match_id, legs, stake, status, boost_mult, featured_id, season) VALUES ($1,$2,$3,$4,$5,'pending',$6,$7,$8)",
        [id, req.user.id, matchId, JSON.stringify(legs), amt, f.mult, f.id, await currentSeason(client)]);
    } catch (e) {
      if (e.code === "23505") throw Object.assign(new Error("You've already taken that parlay"), { status: 409 });
      throw e;
    }
    await client.query("COMMIT");
    res.json({ id, balance: upd.rows[0].balance });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));



// Past games archive. The main /state only carries recent settled matches (to
// keep payloads small), so older games are fetched on demand here. Nothing is
// ever deleted — this reads straight from the full match history.
app.get("/matches/history", auth, ah(async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const before = req.query.before ? new Date(Number(req.query.before)) : null;
  const season = req.query.season ? Number(req.query.season) : null;
  const where = ["status = 'settled'"];
  const params = [limit];
  if (before && !isNaN(before)) { params.push(before); where.push(`settled_at < $${params.length}`); }
  const rows = await pool.query(
    `SELECT data, settled_at FROM matches WHERE ${where.join(" AND ")} ORDER BY settled_at DESC LIMIT $1`, params);
  const matches = rows.rows.map((r) => ({
    ...r.data,
    settledAt: r.settled_at ? new Date(r.settled_at).getTime() : r.data.settledAt || null,
  }));
  // bets placed on those games, so the archive can show what was won and lost
  const ids = matches.map((m) => m.id);
  let bets = [];
  if (ids.length) {
    const br = await pool.query(
      "SELECT id, user_id, match_id, legs, stake, status, payout, is_boost, boost_mult, is_promo, featured_id, season, placed_at FROM bets WHERE match_id = ANY($1)", [ids]);
    bets = br.rows.map((b) => ({
      id: b.id, userId: b.user_id, matchId: b.match_id, legs: b.legs, stake: b.stake,
      status: b.status, payout: b.payout, boost: b.is_boost, boostMult: Number(b.boost_mult) || 1,
      promo: b.is_promo || undefined, featuredId: b.featured_id || undefined, season: b.season || undefined,
      placedAt: new Date(b.placed_at).getTime(),
    }));
  }
  res.json({ matches, bets, hasMore: matches.length === limit });
}));


// Player didn't turn up: pull them out of an open game. Their selections are
// removed, and every pending bet that involves them is VOIDED and fully
// refunded (a bet is only as good as the player being on the pitch).
app.post("/matches/:id/scratch", auth, ah(async (req, res) => {
  const { playerId } = req.body || {};
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const org = await client.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
    if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });

    const mr = await client.query("SELECT data, status FROM matches WHERE id = $1 FOR UPDATE", [req.params.id]);
    const m = mr.rows[0];
    if (!m) throw Object.assign(new Error("No match"), { status: 404 });
    if (m.status === "settled") throw Object.assign(new Error("That game is already settled"), { status: 409 });
    const match = m.data;
    if (!(match.lineupPlayerIds || []).includes(playerId) && !(match.lineupBPlayerIds || []).includes(playerId))
      throw Object.assign(new Error("That player isn't in this game"), { status: 400 });

    // void + refund every pending bet touching this player
    const br = await client.query("SELECT * FROM bets WHERE match_id = $1 AND status = 'pending' FOR UPDATE", [req.params.id]);
    let voided = 0, trimmed = 0, refunded = 0;
    for (const b of br.rows) {
      const legs = b.legs || [];
      const hits = (l) => l.sel?.playerId === playerId
        || (Array.isArray(l.sel?.playerIds) && l.sel.playerIds.includes(playerId));
      if (!legs.some((l) => !l.voided && hits(l))) continue;
      // cross the player's legs off the ticket; the rest of the parlay stands and
      // re-prices at settlement as if those legs were never added
      const nextLegs = legs.map((l) => (hits(l) ? { ...l, voided: true } : l));
      const survivors = nextLegs.filter((l) => !l.voided);
      if (survivors.length === 0) {
        // nothing left to judge — void the whole ticket and refund it
        await client.query("UPDATE bets SET legs = $2, status = 'void', payout = $3 WHERE id = $1",
          [b.id, JSON.stringify(nextLegs), b.stake]);
        await client.query("UPDATE users SET balance = balance + $2 WHERE id = $1", [b.user_id, b.stake]);
        if (b.is_boost) await client.query("DELETE FROM boost_claims WHERE user_id = $1 AND match_id = $2", [b.user_id, req.params.id]);
        voided += 1; refunded += b.stake;
      } else {
        await client.query("UPDATE bets SET legs = $2 WHERE id = $1", [b.id, JSON.stringify(nextLegs)]);
        trimmed += 1;
      }
    }

    // strip the player from the lineup and drop their selections
    const scratched = {
      ...match,
      lineupPlayerIds: (match.lineupPlayerIds || []).filter((id) => id !== playerId),
      lineupBPlayerIds: (match.lineupBPlayerIds || []).filter((id) => id !== playerId),
      selections: (match.selections || []).filter((sel) =>
        sel.playerId !== playerId && !(Array.isArray(sel.playerIds) && sel.playerIds.includes(playerId))),
      scratched: [...(match.scratched || []), playerId],
    };
    // any featured parlay that used them is no longer takeable
    if (scratched.featured) {
      const liveIds = new Set(scratched.selections.map((s) => s.id));
      scratched.featured = scratched.featured.filter((f) => f.selIds.every((id) => liveIds.has(id)));
    }
    if (scratched.boost && !scratched.selections.some((s) => s.id === scratched.boost.selId)) scratched.boost = null;

    await client.query("UPDATE matches SET data = $2 WHERE id = $1", [req.params.id, scratched]);
    await client.query("COMMIT");
    res.json({ ok: true, voided, trimmed, refunded });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));


// Late arrival: add a player to an open game. Markets re-price for the bigger
// lineup, but existing market ids are preserved so placed bets, the Super Boost
// and featured parlays all still resolve.
app.post("/matches/:id/add-player", auth, ah(async (req, res) => {
  const { playerId, side = "A" } = req.body || {};
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const org = await client.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
    if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });

    const mr = await client.query("SELECT data, status, lock_at FROM matches WHERE id = $1 FOR UPDATE", [req.params.id]);
    const row = mr.rows[0];
    if (!row) throw Object.assign(new Error("No match"), { status: 404 });
    if (row.status !== "open") throw Object.assign(new Error("Betting is closed on that game"), { status: 409 });

    const pr = await client.query("SELECT * FROM players");
    const playersById = Object.fromEntries(pr.rows.map((p) => [p.id, {
      id: p.id, name: p.name, sport: p.sport, position: p.position,
      gamesPlayed: Number(p.games_played), stats: p.stats,
    }]));
    const cfg = await getConfig(client);
    const { match: updated, error } = addPlayerToMatch(row.data, playersById, cfg, playerId, side);
    if (error) throw Object.assign(new Error(error), { status: 400 });

    await client.query("UPDATE matches SET data = $2 WHERE id = $1", [req.params.id, updated]);
    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));


// Send points to another player. Transactional and balance-checked, and every
// gift is recorded so the league can see it — gifts inflate a balance without
// any betting skill behind it, so they should never be invisible.
app.post("/transfer", auth, ah(async (req, res) => {
  const toUserId = String(req.body?.toUserId || "");
  const amount = Math.floor(Number(req.body?.amount));
  const note = String(req.body?.note || "").slice(0, 80) || null;
  if (!(amount > 0)) throw Object.assign(new Error("Enter a positive amount"), { status: 400 });
  if (toUserId === req.user.id) throw Object.assign(new Error("You can't send points to yourself"), { status: 400 });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const dest = await client.query("SELECT id, username FROM users WHERE id = $1 FOR UPDATE", [toUserId]);
    if (!dest.rowCount) throw Object.assign(new Error("No such player"), { status: 404 });
    // conditional debit: only succeeds if they actually have the points
    const deb = await client.query(
      "UPDATE users SET balance = balance - $2 WHERE id = $1 AND balance >= $2 RETURNING balance",
      [req.user.id, amount]);
    if (!deb.rowCount) throw Object.assign(new Error("Not enough points"), { status: 400 });
    await client.query("UPDATE users SET balance = balance + $2 WHERE id = $1", [toUserId, amount]);
    await client.query("INSERT INTO transfers (id, from_user, to_user, amount, note) VALUES ($1,$2,$3,$4,$5)",
      [uid("t"), req.user.id, toUserId, amount, note]);
    await client.query("COMMIT");
    res.json({ ok: true, balance: deb.rows[0].balance, to: dest.rows[0].username });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));


// Tie a player to the account that plays as them (or clear it). Lets a person's
// playing trophies and betting trophies show together on one profile.
app.post("/players/:id/link", auth, ah(async (req, res) => {
  const org = await pool.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
  if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });
  const userId = req.body?.userId || null;
  if (userId) {
    const u = await pool.query("SELECT id FROM users WHERE id = $1", [userId]);
    if (!u.rowCount) throw Object.assign(new Error("No such account"), { status: 404 });
  }
  const r = await pool.query("UPDATE players SET user_id = $2 WHERE id = $1 RETURNING id", [req.params.id, userId]);
  if (!r.rowCount) throw Object.assign(new Error("No such player"), { status: 404 });
  res.json({ ok: true });
}));


/* ---------------- end-of-season voting ---------------- */
// After a season ends the league votes on the judgement-call awards. Ballots
// are secret while the round is open; only the tallies are published at close.
app.post("/votes", auth, ah(async (req, res) => {
  const season = Number(req.body?.season);
  const award = String(req.body?.award || "");
  const playerId = String(req.body?.playerId || "");
  const userTarget = String(req.body?.userTarget || "");
  const votable = [...VOTE_AWARDS, ...totsAwards("soccer"), ...totsAwards("basketball"), ...totyAwards("soccer"), ...totyAwards("basketball")];
  const awardDef = votable.find((a) => a.id === award);
  if (!awardDef) throw Object.assign(new Error("Unknown award"), { status: 400 });
  const forUsers = awardDef.subject === "user";
  const round = await pool.query("SELECT status FROM vote_rounds WHERE season = $1", [season]);
  if (!round.rowCount) throw Object.assign(new Error("Voting isn't open for that season"), { status: 409 });
  if (round.rows[0].status !== "open") throw Object.assign(new Error("Voting has closed"), { status: 409 });
  // no target at all = the voter is leaving this award blank; drop their line
  if (!playerId && !userTarget) {
    await pool.query("DELETE FROM votes WHERE season = $1 AND award = $2 AND voter_id = $3", [season, award, req.user.id]);
    return res.json({ ok: true, cleared: true });
  }
  if (forUsers) {
    const u = await pool.query("SELECT id FROM users WHERE id = $1", [userTarget]);
    if (!u.rowCount) throw Object.assign(new Error("No such person"), { status: 404 });
  } else {
    const p = await pool.query("SELECT id FROM players WHERE id = $1", [playerId]);
    if (!p.rowCount) throw Object.assign(new Error("No such player"), { status: 404 });
    // Team of the Year spans every season, so eligibility is "has ever played";
    // the seasonal awards stay limited to the season being voted on
    const ms = awardDef.toty
      ? await pool.query("SELECT data FROM matches WHERE status = 'settled'")
      : await pool.query("SELECT data FROM matches WHERE season = $1 AND status = 'settled'", [season]);
    const played = ms.rows.some(({ data }) =>
      [...(data.lineupPlayerIds || []), ...(data.lineupBPlayerIds || [])].includes(playerId) &&
      !(data.scratched || []).includes(playerId));
    if (ms.rows.length > 0 && !played)
      throw Object.assign(new Error("That player didn't play a game this season"), { status: 400 });
  }
  await pool.query(
    `INSERT INTO votes (season, award, voter_id, player_id, user_target) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (season, award, voter_id)
     DO UPDATE SET player_id = EXCLUDED.player_id, user_target = EXCLUDED.user_target, cast_at = now()`,
    [season, award, req.user.id, forUsers ? null : playerId, forUsers ? userTarget : null]);
  res.json({ ok: true });
}));

// Organizer closes the round: tally the ballots, award the trophies, publish.

// Tally a season's ballots, award the voted trophies and shut the round. Shared
// by the organizer's "close now" button and the automatic deadline.
async function tallyAndClose(client, season) {
  const vres = await client.query("SELECT season, award, voter_id, player_id, user_target FROM votes WHERE season = $1", [season]);
  const votes = vres.rows.map((v) => ({ season: v.season, award: v.award, voterId: v.voter_id, playerId: v.player_id, userTarget: v.user_target }));
  const ures = await client.query("SELECT id, username FROM users");
  const usersById = Object.fromEntries(ures.rows.map((u) => [u.id, { name: u.username }]));
  const pres = await client.query("SELECT id, name, user_id FROM players");
  const playersById = Object.fromEntries(pres.rows.map((p) => [p.id, { name: p.name, userId: p.user_id || null }]));
  const sres = await client.query("SELECT started_at FROM seasons WHERE number = $1", [season]);
  const sportRes = await client.query("SELECT sport, count(*) c FROM players GROUP BY sport ORDER BY c DESC LIMIT 1");
  const trophies = tallyVotes({
    votes, playersById, usersById, season,
    startedAt: sres.rows[0]?.started_at || null,
    sport: sportRes.rows[0]?.sport || "soccer",
  });
  for (const t of trophies) {
    await client.query(
      `INSERT INTO trophies (id, season, award, label, detail, value, player_id, user_id, name, started_at, source)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'vote') ON CONFLICT (id) DO NOTHING`,
      [t.id, t.season, t.award, t.label, t.detail, t.value, t.playerId, t.userId, t.name, t.startedAt]);
  }
  await client.query("UPDATE vote_rounds SET status = 'closed', closed_at = now() WHERE season = $1", [season]);
  return trophies.length;
}

// Any round whose deadline has passed closes itself. Called on every state read,
// so the ballot shuts on time without needing a background job.
async function closeExpiredRounds() {
  const due = await pool.query("SELECT season FROM vote_rounds WHERE status = 'open' AND closes_at IS NOT NULL AND closes_at <= now()");
  for (const row of due.rows) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const check = await client.query("SELECT status FROM vote_rounds WHERE season = $1 FOR UPDATE", [row.season]);
      if (check.rows[0]?.status === "open") {
        const n = await tallyAndClose(client, row.season);
        console.log(`Season ${row.season}: voting deadline reached, ${n} voted trophies awarded.`);
      }
      await client.query("COMMIT");
    } catch (e) { await client.query("ROLLBACK"); console.warn("Auto-close failed:", e.message); }
    finally { client.release(); }
  }
}


// Freeze man-of-the-match results once voting has been open long enough. The
// winner becomes part of the game's record instead of a count that can keep
// shifting months later. Ties are shared, like every other award.
async function freezeDueMotm() {
  const due = await pool.query(
    `SELECT id, data FROM matches
     WHERE status = 'settled' AND data->'motm' IS NULL
       AND settled_at IS NOT NULL AND settled_at < now() - ($1 || ' hours')::interval
       AND (
         data->>'motmReopenedAt' IS NULL
         OR (data->>'motmReopenedAt')::bigint < (extract(epoch from now()) * 1000)::bigint - ($1::int * 3600000)
       )`,
    [String(MOTM_LOCK_HOURS)]);
  for (const row of due.rows) {
    try {
      const v = await pool.query("SELECT player_id FROM match_votes WHERE match_id = $1", [row.id]);
      const counts = {};
      v.rows.forEach((x) => { counts[x.player_id] = (counts[x.player_id] || 0) + 1; });
      const entries = Object.entries(counts);
      // no votes = no winner, but still mark it closed so we stop checking
      const top = entries.length ? Math.max(...entries.map(([, n]) => n)) : 0;
      const motm = entries.filter(([, n]) => n === top && n > 0).map(([playerId, votes]) => ({ playerId, votes }));
      await pool.query("UPDATE matches SET data = $2 WHERE id = $1", [row.id, { ...row.data, motm }]);
    } catch (e) { console.warn("Could not freeze man of the match:", e.message); }
  }
}

// Organizer sets or changes the voting deadline.
app.post("/votes/deadline", auth, ah(async (req, res) => {
  const org = await pool.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
  if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });
  const season = Number(req.body?.season);
  const closesAt = req.body?.closesAt ? new Date(Number(req.body.closesAt)) : null;
  if (closesAt && isNaN(closesAt)) throw Object.assign(new Error("Bad deadline"), { status: 400 });
  const r = await pool.query("UPDATE vote_rounds SET closes_at = $2 WHERE season = $1 AND status = 'open' RETURNING season", [season, closesAt]);
  if (!r.rowCount) throw Object.assign(new Error("No open voting round for that season"), { status: 404 });
  res.json({ ok: true });
}));

// Remember that someone has watched a season's awards night.
app.post("/ceremony/seen", auth, ah(async (req, res) => {
  const season = Number(req.body?.season);
  if (!Number.isFinite(season)) throw Object.assign(new Error("Bad season"), { status: 400 });
  await pool.query("INSERT INTO ceremony_seen (user_id, season) VALUES ($1,$2) ON CONFLICT DO NOTHING", [req.user.id, season]);
  res.json({ ok: true });
}));

app.post("/votes/close", auth, ah(async (req, res) => {
  const season = Number(req.body?.season);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const org = await client.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
    if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });
    const round = await client.query("SELECT status FROM vote_rounds WHERE season = $1 FOR UPDATE", [season]);
    if (!round.rowCount) throw Object.assign(new Error("No voting round for that season"), { status: 404 });
    if (round.rows[0].status !== "open") throw Object.assign(new Error("Already closed"), { status: 409 });

    const n = await tallyAndClose(client, season);
    await client.query("COMMIT");
    res.json({ ok: true, awarded: n });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));


/* ---------------- league news ---------------- */
// Organizers post stories. A story can be pinned to a player with a percentage
// that shifts their odds (hurt, hungover, working nights) until it's cleared.
app.post("/news", auth, ah(async (req, res) => {
  const org = await pool.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
  if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });
  const headline = String(req.body?.headline || "").trim().slice(0, 120);
  const body = String(req.body?.body || "").trim().slice(0, 1000) || null;
  const playerId = req.body?.playerId || null;
  const effect = Math.max(-NEWS_EFFECT_MAX, Math.min(NEWS_EFFECT_MAX, Math.round(Number(req.body?.effect) || 0)));
  if (headline.length < 3) throw Object.assign(new Error("Give the story a headline"), { status: 400 });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    let appliedTo = null;
    if (playerId) {
      const p = await client.query("SELECT id, sport FROM players WHERE id = $1", [playerId]);
      if (!p.rowCount) throw Object.assign(new Error("No such player"), { status: 404 });
      // a player carries the effect of their latest active story
      await client.query("UPDATE players SET news_effect = $2 WHERE id = $1", [playerId, effect]);

      // "apply to this game" - reprice an open game now instead of waiting for
      // the next one. Existing market ids are kept, so bets already placed keep
      // the odds they were struck at.
      const targetId = req.body?.matchId || null;
      if (targetId && effect) {
        const mr = await client.query("SELECT data, status FROM matches WHERE id = $1 FOR UPDATE", [targetId]);
        const tRow = mr.rows[0];
        if (!tRow) throw Object.assign(new Error("No such game"), { status: 404 });
        if (tRow.status !== "open") throw Object.assign(new Error("That game is no longer open"), { status: 409 });
        const tMatch = tRow.data;
        const inGame = [...(tMatch.lineupPlayerIds || []), ...(tMatch.lineupBPlayerIds || [])].includes(playerId);
        if (!inGame) throw Object.assign(new Error("That player isn't in that game"), { status: 400 });

        const cfg = await getConfig(client);
        const pres = await client.query("SELECT * FROM players WHERE sport = $1", [tMatch.sport]);
        const byId = Object.fromEntries(pres.rows.map((r) => [r.id, rowToPlayer(r)]));
        const repriced = repriceMatch(tMatch, byId, cfg);
        await client.query("UPDATE matches SET data = $2 WHERE id = $1", [targetId, repriced]);
        appliedTo = targetId;
        // the story has done its job on this game, so it doesn't also hit the next one
        await client.query("UPDATE players SET news_effect = 0 WHERE id = $1", [playerId]);
      }
    }
    const id = uid("n");
    await client.query(
      "INSERT INTO news (id, headline, body, player_id, effect, author_id, active, applied_match_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
      [id, headline, body, playerId, effect, req.user.id, !appliedTo, appliedTo]);
    await client.query("COMMIT");
    res.json({ ok: true, id });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));

// Clear a story's effect (player recovered) or retire the story entirely.
app.post("/news/:id/clear", auth, ah(async (req, res) => {
  const org = await pool.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
  if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const n = await client.query("SELECT player_id FROM news WHERE id = $1 FOR UPDATE", [req.params.id]);
    if (!n.rowCount) throw Object.assign(new Error("No such story"), { status: 404 });
    await client.query("UPDATE news SET active = false, effect = 0 WHERE id = $1", [req.params.id]);
    const pid = n.rows[0].player_id;
    if (pid) {
      // fall back to whatever other active story still applies to them, else zero
      const rest = await client.query(
        "SELECT effect FROM news WHERE player_id = $1 AND active = true ORDER BY created_at DESC LIMIT 1", [pid]);
      await client.query("UPDATE players SET news_effect = $2 WHERE id = $1", [pid, Number(rest.rows[0]?.effect) || 0]);
    }
    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));

// Mark stories as read so the unread badge clears.
app.post("/news/read", auth, ah(async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.slice(0, 100) : [];
  for (const id of ids) {
    await pool.query("INSERT INTO news_reads (user_id, news_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [req.user.id, id]);
  }
  res.json({ ok: true });
}));


// Correct the record on a SETTLED game: someone in the lineup didn't actually
// play. Removes them from the lineup, drops the stats recorded for them and
// reverses that game's effect on their career numbers. Deliberately does NOT
// touch money — those bets have already been settled and paid; use "Amend
// results" if a payout needs correcting too.
app.post("/matches/:id/unplay", auth, ah(async (req, res) => {
  const { playerId } = req.body || {};
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const org = await client.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
    if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });

    const mr = await client.query("SELECT data, status FROM matches WHERE id = $1 FOR UPDATE", [req.params.id]);
    const row = mr.rows[0];
    if (!row) throw Object.assign(new Error("No match"), { status: 404 });
    if (row.status !== "settled") throw Object.assign(new Error("That game isn't settled — use the Lineup panel instead"), { status: 409 });
    const match = row.data;
    // check "already corrected" first — otherwise a second attempt reports the
    // confusing "not in this game" (they were just removed from the lineup)
    if ((match.scratched || []).includes(playerId)) throw Object.assign(new Error("Already marked as not playing"), { status: 409 });
    const inLineup = (match.lineupPlayerIds || []).includes(playerId) || (match.lineupBPlayerIds || []).includes(playerId);
    if (!inLineup) throw Object.assign(new Error("That player isn't in this game"), { status: 400 });

    // reverse this game's contribution to their career numbers
    if (match.ranked) {
      const cfg = await getConfig(client);
      const sp = SPORTS[match.sport || "soccer"];
      const ratio = match.durationRatio || 1, a = cfg.alpha;
      const pr = await client.query("SELECT * FROM players WHERE id = $1 FOR UPDATE", [playerId]);
      const p = pr.rows[0];
      if (p) {
        const recorded = (match.results || {})[playerId] || {};
        const stats = { ...p.stats };
        sp.markets.forEach((mk) => {
          const v = Number(recorded[mk] || 0);
          if (!v || !stats[mk]) return;
          stats[mk] = {
            totalEvents: Math.max(0, stats[mk].totalEvents - v),
            lambdaRecent: Math.max(0, stats[mk].lambdaRecent - a * (v / ratio)),
          };
        });
        await client.query("UPDATE players SET stats = $2, games_played = GREATEST(0, games_played - $3) WHERE id = $1",
          [playerId, stats, ratio]);
      }
    }

    // take them out of the lineup and drop what was recorded for them
    const results = { ...(match.results || {}) };
    delete results[playerId];
    const corrected = {
      ...match, results,
      lineupPlayerIds: (match.lineupPlayerIds || []).filter((id) => id !== playerId),
      lineupBPlayerIds: (match.lineupBPlayerIds || []).filter((id) => id !== playerId),
      scratched: [...(match.scratched || []), playerId],
    };
    await client.query("UPDATE matches SET data = $2 WHERE id = $1", [req.params.id, corrected]);
    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));


// Everything a team's page needs: every game they've played, all seasons.
// Computed from match records, so it covers seasons already finished.
app.get("/teams/:id/history", auth, ah(async (req, res) => {
  const t = await pool.query("SELECT id, name, sport, player_ids, record FROM teams WHERE id = $1", [req.params.id]);
  if (!t.rowCount) throw Object.assign(new Error("No such team"), { status: 404 });
  const ms = await pool.query(
    `SELECT data, season, settled_at FROM matches
     WHERE status = 'settled' AND (data->>'teamAId' = $1 OR data->>'teamBId' = $1)
     ORDER BY settled_at DESC`, [req.params.id]);
  const matches = ms.rows.map((r) => ({
    ...r.data,
    season: r.season ?? r.data.season ?? 1,
    settledAt: r.settled_at ? new Date(r.settled_at).getTime() : r.data.settledAt || null,
  }));
  res.json({ team: { id: t.rows[0].id, name: t.rows[0].name, sport: t.rows[0].sport,
    playerIds: t.rows[0].player_ids, record: t.rows[0].record }, matches });
}));


// Give the season a name — "Parlay Monsters 2026" reads better than "Season 3".
app.post("/season/label", auth, ah(async (req, res) => {
  const org = await pool.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
  if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });
  const label = String(req.body?.label || "").trim().slice(0, 40) || null;
  const number = req.body?.number ? Number(req.body.number) : (await currentSeason());
  const r = await pool.query("UPDATE seasons SET label = $2 WHERE number = $1 RETURNING number", [number, label]);
  if (!r.rowCount) throw Object.assign(new Error("No such season"), { status: 404 });
  res.json({ ok: true });
}));


// Set or change when betting closes on a game that's already running. Send null
// to clear it and go back to locking by hand.
app.post("/matches/:id/lock-at", auth, ah(async (req, res) => {
  const org = await pool.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
  if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });
  const raw = req.body?.lockAt;
  const lockAt = raw ? new Date(Number(raw)) : null;
  if (raw && isNaN(lockAt)) throw Object.assign(new Error("Bad time"), { status: 400 });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const mr = await client.query("SELECT data, status FROM matches WHERE id = $1 FOR UPDATE", [req.params.id]);
    const row = mr.rows[0];
    if (!row) throw Object.assign(new Error("No match"), { status: 404 });
    if (row.status !== "open") throw Object.assign(new Error("That game is no longer open"), { status: 409 });
    const updated = { ...row.data, lockAt: lockAt ? lockAt.getTime() : null };
    await client.query("UPDATE matches SET lock_at = $2, data = $3 WHERE id = $1", [req.params.id, lockAt, updated]);
    await client.query("COMMIT");
    res.json({ ok: true, lockAt: lockAt ? lockAt.getTime() : null });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));


// Switch Team of the Year on or off for an open round.
app.post("/votes/toty", auth, ah(async (req, res) => {
  const org = await pool.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
  if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });
  const season = Number(req.body?.season);
  const on = !!req.body?.on;
  const r = await pool.query("UPDATE vote_rounds SET include_toty = $2 WHERE season = $1 AND status = 'open' RETURNING season", [season, on]);
  if (!r.rowCount) throw Object.assign(new Error("No open voting round for that season"), { status: 404 });
  res.json({ ok: true, includeToty: on });
}));


/* ---------------- man of the match ---------------- */
// Once a game is settled, anyone in the league can pick their man of the match.
// One vote each, changeable; the running tally is public.
app.post("/matches/:id/mvp", auth, ah(async (req, res) => {
  const playerId = String(req.body?.playerId || "");
  const mr = await pool.query("SELECT data, status FROM matches WHERE id = $1", [req.params.id]);
  const row = mr.rows[0];
  if (!row) throw Object.assign(new Error("No match"), { status: 404 });
  if (row.status !== "settled") throw Object.assign(new Error("Wait until the game is settled"), { status: 409 });
  if (row.data.motm) throw Object.assign(new Error("Man of the match is settled for this game"), { status: 409 });
  if (!playerId) {
    await pool.query("DELETE FROM match_votes WHERE match_id = $1 AND voter_id = $2", [req.params.id, req.user.id]);
    return res.json({ ok: true, cleared: true });
  }
  const played = [...(row.data.lineupPlayerIds || []), ...(row.data.lineupBPlayerIds || [])]
    .filter((id) => !(row.data.scratched || []).includes(id));
  if (!played.includes(playerId)) throw Object.assign(new Error("That player didn't play in this game"), { status: 400 });
  await pool.query(
    `INSERT INTO match_votes (match_id, voter_id, player_id) VALUES ($1,$2,$3)
     ON CONFLICT (match_id, voter_id) DO UPDATE SET player_id = EXCLUDED.player_id, cast_at = now()`,
    [req.params.id, req.user.id, playerId]);
  res.json({ ok: true });
}));

// Tally for one game, plus what the caller voted.
app.get("/matches/:id/mvp", auth, ah(async (req, res) => {
  // Repair legacy data: a player who was pulled and later re-added used to stay
  // on the no-show list, which wrongly hid them from voting. Being in the
  // lineup wins.
  try {
    const mr0 = await pool.query("SELECT data FROM matches WHERE id = $1", [req.params.id]);
    const d = mr0.rows[0]?.data;
    if (d && (d.scratched || []).length) {
      const inLineup = new Set([...(d.lineupPlayerIds || []), ...(d.lineupBPlayerIds || [])]);
      const cleaned = (d.scratched || []).filter((id) => !inLineup.has(id));
      if (cleaned.length !== d.scratched.length) {
        await pool.query("UPDATE matches SET data = $2 WHERE id = $1", [req.params.id, { ...d, scratched: cleaned }]);
      }
    }
  } catch { /* voting still works without the repair */ }
  const r = await pool.query("SELECT player_id, voter_id FROM match_votes WHERE match_id = $1", [req.params.id]);
  const counts = {};
  r.rows.forEach((v) => { counts[v.player_id] = (counts[v.player_id] || 0) + 1; });
  const mine = r.rows.find((v) => v.voter_id === req.user.id)?.player_id || null;
  const mr2 = await pool.query("SELECT data, settled_at FROM matches WHERE id = $1", [req.params.id]);
  const d2 = mr2.rows[0]?.data || {};
  const settledAt = mr2.rows[0]?.settled_at ? new Date(mr2.rows[0].settled_at).getTime() : null;
  res.json({
    counts, mine, total: r.rows.length,
    motm: d2.motm || null,                                    // frozen winner(s), once decided
    closesAt: settledAt ? settledAt + MOTM_LOCK_HOURS * 3600000 : null,
  });
}));


// Don't like the Super Boost that came out? Roll another one. Refused once
// anyone has claimed it — their bet is priced on that exact prop, and changing
// it underneath them would be indefensible.
app.post("/matches/:id/reroll-boost", auth, ah(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const org = await client.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
    if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });

    const mr = await client.query("SELECT data, status FROM matches WHERE id = $1 FOR UPDATE", [req.params.id]);
    const row = mr.rows[0];
    if (!row) throw Object.assign(new Error("No match"), { status: 404 });
    if (row.status !== "open") throw Object.assign(new Error("That game is no longer open"), { status: 409 });
    const match = row.data;
    if (match.lockAt && Date.now() >= match.lockAt) throw Object.assign(new Error("Betting has closed on that game"), { status: 409 });

    const claimed = await client.query("SELECT 1 FROM boost_claims WHERE match_id = $1 LIMIT 1", [req.params.id]);
    if (claimed.rowCount) throw Object.assign(new Error("Someone has already taken this boost - it can't be changed now"), { status: 409 });

    const boost = rollBoost(match, match.boost?.selId || null);
    if (!boost) throw Object.assign(new Error("No player markets to boost"), { status: 400 });
    await client.query("UPDATE matches SET data = $2 WHERE id = $1", [req.params.id, { ...match, boost }]);
    await client.query("COMMIT");
    res.json({ ok: true, boost });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));


// Reroll the three boosted parlays. Refused once anyone has taken one, for the
// same reason as the Super Boost: their bet is priced on those exact legs.
app.post("/matches/:id/reroll-featured", auth, ah(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const org = await client.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
    if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });
    const mr = await client.query("SELECT data, status FROM matches WHERE id = $1 FOR UPDATE", [req.params.id]);
    const row = mr.rows[0];
    if (!row) throw Object.assign(new Error("No match"), { status: 404 });
    if (row.status !== "open") throw Object.assign(new Error("That game is no longer open"), { status: 409 });
    const match = row.data;
    if (match.lockAt && Date.now() >= match.lockAt) throw Object.assign(new Error("Betting has closed on that game"), { status: 409 });

    const taken = await client.query("SELECT 1 FROM bets WHERE match_id = $1 AND featured_id IS NOT NULL LIMIT 1", [req.params.id]);
    if (taken.rowCount) throw Object.assign(new Error("Someone has already taken one of these - they can't be changed now"), { status: 409 });

    const featured = rollFeatured(match);
    if (!featured.length) throw Object.assign(new Error("Not enough markets to build parlays"), { status: 400 });
    await client.query("UPDATE matches SET data = $2 WHERE id = $1", [req.params.id, { ...match, featured }]);
    await client.query("COMMIT");
    res.json({ ok: true, featured });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));


// Amend man of the match: an organizer can name the winner outright, or reopen
// voting for another round. Useful when the wrong name locks in, or when
// nobody voted before the window closed.
app.post("/matches/:id/motm-amend", auth, ah(async (req, res) => {
  const org = await pool.query("SELECT is_organizer FROM users WHERE id = $1", [req.user.id]);
  if (!org.rows[0]?.is_organizer) throw Object.assign(new Error("Organizer only"), { status: 403 });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const mr = await client.query("SELECT data, status FROM matches WHERE id = $1 FOR UPDATE", [req.params.id]);
    const row = mr.rows[0];
    if (!row) throw Object.assign(new Error("No match"), { status: 404 });
    if (row.status !== "settled") throw Object.assign(new Error("That game isn't settled"), { status: 409 });
    const match = row.data;

    if (req.body?.reopen) {
      // clear the result and give voting another full window
      await client.query("UPDATE matches SET data = $2 WHERE id = $1",
        [req.params.id, { ...match, motm: null, motmReopenedAt: Date.now() }]);
      await client.query("COMMIT");
      return res.json({ ok: true, reopened: true });
    }

    const playerId = String(req.body?.playerId || "");
    const played = [...(match.lineupPlayerIds || []), ...(match.lineupBPlayerIds || [])]
      .filter((id) => !(match.scratched || []).includes(id));
    if (!played.includes(playerId)) throw Object.assign(new Error("That player didn't play in this game"), { status: 400 });

    const v = await client.query("SELECT count(*)::int AS n FROM match_votes WHERE match_id = $1 AND player_id = $2",
      [req.params.id, playerId]);
    const motm = [{ playerId, votes: v.rows[0].n, awarded: true }];   // awarded = set by an organizer
    await client.query("UPDATE matches SET data = $2 WHERE id = $1", [req.params.id, { ...match, motm }]);
    await client.query("COMMIT");
    res.json({ ok: true, motm });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));

/* ---------------- leaderboard groups ---------------- */
// Small private leaderboards: create one, invite people, they accept or
// decline; the Board tab can then filter to just that group's members.
app.post("/groups", auth, ah(async (req, res) => {
  const name = String(req.body?.name || "").trim().slice(0, 30);
  if (name.length < 2) throw Object.assign(new Error("Group needs a name"), { status: 400 });
  const inviteIds = Array.isArray(req.body?.inviteIds) ? req.body.inviteIds.filter((x) => x !== req.user.id) : [];
  const id = uid("g");
  await pool.query("INSERT INTO groups (id, name, owner_id, member_ids, invited_ids) VALUES ($1,$2,$3,$4,$5)",
    [id, name, req.user.id, JSON.stringify([req.user.id]), JSON.stringify(inviteIds)]);
  res.json({ id, name, ownerId: req.user.id, memberIds: [req.user.id], invitedIds: inviteIds });
}));

app.post("/groups/:id/invite", auth, ah(async (req, res) => {
  const userIds = Array.isArray(req.body?.userIds) ? req.body.userIds : [];
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const gr = await client.query("SELECT * FROM groups WHERE id = $1 FOR UPDATE", [req.params.id]);
    const g = gr.rows[0];
    if (!g) throw Object.assign(new Error("No such group"), { status: 404 });
    if (!g.member_ids.includes(req.user.id)) throw Object.assign(new Error("Members only"), { status: 403 });
    const invited = [...new Set([...g.invited_ids, ...userIds])].filter((x) => !g.member_ids.includes(x));
    await client.query("UPDATE groups SET invited_ids = $2 WHERE id = $1", [g.id, JSON.stringify(invited)]);
    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));

app.post("/groups/:id/respond", auth, ah(async (req, res) => {
  const accept = !!req.body?.accept;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const gr = await client.query("SELECT * FROM groups WHERE id = $1 FOR UPDATE", [req.params.id]);
    const g = gr.rows[0];
    if (!g) throw Object.assign(new Error("No such group"), { status: 404 });
    if (!g.invited_ids.includes(req.user.id)) throw Object.assign(new Error("No invite to respond to"), { status: 409 });
    const invited = g.invited_ids.filter((x) => x !== req.user.id);
    const members = accept ? [...g.member_ids, req.user.id] : g.member_ids;
    await client.query("UPDATE groups SET invited_ids = $2, member_ids = $3 WHERE id = $1", [g.id, JSON.stringify(invited), JSON.stringify(members)]);
    await client.query("COMMIT");
    res.json({ ok: true, joined: accept });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));

app.post("/groups/:id/leave", auth, ah(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const gr = await client.query("SELECT * FROM groups WHERE id = $1 FOR UPDATE", [req.params.id]);
    const g = gr.rows[0];
    if (!g) throw Object.assign(new Error("No such group"), { status: 404 });
    const members = g.member_ids.filter((x) => x !== req.user.id);
    if (members.length === 0) await client.query("DELETE FROM groups WHERE id = $1", [g.id]);
    else await client.query("UPDATE groups SET member_ids = $2, owner_id = $3 WHERE id = $1",
      [g.id, JSON.stringify(members), g.owner_id === req.user.id ? members[0] : g.owner_id]);
    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));

app.delete("/groups/:id", auth, ah(async (req, res) => {
  const gr = await pool.query("SELECT owner_id FROM groups WHERE id = $1", [req.params.id]);
  if (!gr.rowCount) throw Object.assign(new Error("No such group"), { status: 404 });
  if (gr.rows[0].owner_id !== req.user.id) throw Object.assign(new Error("Only the group owner can delete it"), { status: 403 });
  await pool.query("DELETE FROM groups WHERE id = $1", [req.params.id]);
  res.json({ ok: true });
}));

/* ---------------- super boost (per match) ---------------- */
// Each match bakes in its own boosted prop (match.data.boost) at creation time.
// A player can claim each match's boost once, at the boosted odds, capped stake.
app.post("/boost/claim", auth, ah(async (req, res) => {
  const { matchId } = req.body || {};
  const amt = Math.min(BOOST_MAX_STAKE, Math.floor(Number(req.body?.stake)));
  if (!(amt > 0)) throw Object.assign(new Error("Bad stake"), { status: 400 });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const mr = await client.query("SELECT data, status, lock_at FROM matches WHERE id = $1 FOR UPDATE", [matchId]);
    const m = mr.rows[0];
    if (!m || m.status !== "open" || (m.lock_at && new Date(m.lock_at) <= new Date()))
      throw Object.assign(new Error("Boost match closed"), { status: 409 });
    const boost = m.data.boost;
    if (!boost) throw Object.assign(new Error("No boost on this match"), { status: 404 });

    // one claim per user per match
    const claim = await client.query("INSERT INTO boost_claims (user_id, match_id) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING 1", [req.user.id, matchId]);
    if (!claim.rowCount) throw Object.assign(new Error("Boost already claimed for this match"), { status: 409 });

    const baseSel = m.data.selections.find((s) => s.id === boost.selId);
    if (!baseSel) throw Object.assign(new Error("Boost selection missing"), { status: 500 });
    const sel = { ...baseSel, odds: boost.odds, boosted: true };

    const upd = await client.query("UPDATE users SET balance = balance - $2 WHERE id = $1 AND balance >= $2 RETURNING balance", [req.user.id, amt]);
    if (!upd.rowCount) throw Object.assign(new Error("Insufficient balance"), { status: 400 });
    const id = uid("b");
    await client.query("INSERT INTO bets (id, user_id, match_id, legs, stake, status, is_boost, season) VALUES ($1,$2,$3,$4,$5,'pending',true,$6)",
      [id, req.user.id, matchId, JSON.stringify([{ sel, oddsAtPlacement: sel.odds }]), amt, await currentSeason(client)]);
    await client.query("COMMIT");
    res.json({ id, balance: upd.rows[0].balance });
  } catch (e) { await client.query("ROLLBACK"); throw e; }
  finally { client.release(); }
}));

// Serve the built frontend. Prefer the sibling `dist/` (Vite's build output) so
// you NEVER have to copy files — just `npm run build` and refresh. Falls back to
// server/public if you'd rather copy a build in (e.g. on a cloud host).
const DIST = path.join(__dirname, "..", "dist");
const PUBLIC = path.join(__dirname, "public");
const WEB_ROOT = fs.existsSync(path.join(DIST, "index.html")) ? DIST : PUBLIC;
if (WEB_ROOT === PUBLIC) {
  console.warn("");
  console.warn("⚠ No built frontend found at " + DIST);
  console.warn("  Serving the fallback server/public folder instead — this is usually STALE.");
  console.warn("  Run `npm run build` in the project root, then restart this server.");
  console.warn("");
} else {
  const newest = fs.readdirSync(path.join(DIST, "assets")).map((f) => fs.statSync(path.join(DIST, "assets", f)).mtimeMs).sort((a, b) => b - a)[0];
  const ageDays = newest ? (Date.now() - newest) / 86400000 : null;
  console.log("Serving frontend from:", WEB_ROOT, ageDays != null ? `(built ${ageDays < 1 ? "today" : Math.round(ageDays) + " day(s) ago"})` : "");
}
app.use(express.static(WEB_ROOT));
// SPA fallback as a final middleware (works on Express 4 AND 5 — `app.get("*")`
// crashes on Express 5's stricter route parser).
app.use((req, res) => res.sendFile(path.join(WEB_ROOT, "index.html")));

const PORT = process.env.PORT || 3001;
// On boot, check the database has everything this build expects and say so
// plainly. A missing migration used to surface as an endless loading screen.
async function schemaCheck() {
  // Everything this build reads. Keep in step with schema.sql — an out-of-date
  // list here is worse than no check, because it reports "up to date" when it
  // isn't (which is exactly what happened with vote_rounds.include_toty).
  const needTables = [
    "users", "players", "matches", "bets", "teams", "config", "seasons",
    "boost_claims", "groups", "player_seasons", "transfers", "trophies",
    "vote_rounds", "votes", "news", "news_reads", "ceremony_seen", "match_votes",
  ];
  const needCols = [
    ["bets", "season"], ["bets", "boost_mult"], ["bets", "is_promo"], ["bets", "featured_id"],
    ["teams", "record"],
    ["players", "user_id"], ["players", "news_effect"],
    ["matches", "season"],
    ["seasons", "label"],
    ["trophies", "source"],
    ["vote_rounds", "closes_at"], ["vote_rounds", "include_toty"],
    ["votes", "user_target"],
    ["news", "applied_match_id"],
  ];
  try {
    const t = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'");
    const have = new Set(t.rows.map((r) => r.table_name));
    const missingTables = needTables.filter((n) => !have.has(n));
    const c = await pool.query("SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public'");
    const haveCols = new Set(c.rows.map((r) => `${r.table_name}.${r.column_name}`));
    const missingCols = needCols.filter(([tb, col]) => have.has(tb) && !haveCols.has(`${tb}.${col}`)).map(([tb, col]) => `${tb}.${col}`);
    if (missingTables.length || missingCols.length) {
      console.warn("");
      console.warn("\u26A0 DATABASE IS BEHIND THIS BUILD");
      if (missingTables.length) console.warn("  Missing tables: " + missingTables.join(", "));
      if (missingCols.length) console.warn("  Missing columns: " + missingCols.join(", "));
      console.warn("  Fix with:  psql -U postgres -d matchday -f server/schema.sql");
      console.warn("  (Safe to re-run: it only adds what's missing.)");
      console.warn("  The app will still load; affected features stay empty until you run it.");
      console.warn("");
    } else {
      console.log("Database schema is up to date.");
    }
  } catch (e) {
    console.warn("Could not verify database schema:", e.message);
  }
}

app.listen(PORT, () => { console.log(`Matchday API on :${PORT}`); schemaCheck(); });
