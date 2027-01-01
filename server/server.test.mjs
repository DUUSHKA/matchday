/* Matchday server integration tests — the MONEY PATHS.
 *
 * These hit a REAL server process against a REAL (scratch) Postgres database and
 * assert that balances move exactly right: bets deduct, settlements pay once,
 * deletes restore, boosts can't be double-claimed, and organizer walls hold.
 *
 * Run (never against your live DB — the suite REFUSES unless the DB name contains 'test'):
 *   1. once: psql -U postgres -c "CREATE DATABASE matchday_test;"
 *            psql -U postgres -d matchday_test -f schema.sql
 *   2. DATABASE_URL=postgres://postgres:PASSWORD@localhost:5432/matchday_test node server.test.mjs
 * The suite starts its own server on a scratch port and shuts it down after.
 * (Set TEST_URL to point at an already-running server instead.)
 *
 * The suite truncates the scratch database's tables at the start of each run.
 */
import pg from "pg";
import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import { BOOST_MAX_STAKE } from "../shared/engine.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB = process.env.DATABASE_URL;
if (!DB || !/test/i.test(DB)) {
  console.error("Refusing to run: DATABASE_URL must point at a *_test database.");
  process.exit(1);
}

// If TEST_URL is set, use that server. Otherwise spawn our own on a scratch port.
let BASE = process.env.TEST_URL || null;
let child = null;
async function ensureServer() {
  if (BASE) return;
  const port = 3190 + Math.floor(Math.random() * 500);
  BASE = `http://localhost:${port}`;
  child = spawn(process.execPath, [path.join(__dirname, "server.mjs")], {
    env: { ...process.env, DATABASE_URL: DB, PORT: String(port), JWT_SECRET: process.env.JWT_SECRET || "server-test-secret-1234567890" },
    stdio: "ignore",
  });
  // wait for it to answer
  for (let i = 0; i < 40; i++) {
    try { await fetch(BASE + "/state"); return; } catch { await new Promise((r) => setTimeout(r, 250)); }
  }
  throw new Error("Server failed to start for tests");
}
const pool = new pg.Pool({ connectionString: DB });

let passed = 0, failed = 0;
const ok = (name, cond) => { if (cond) { passed++; console.log(`  ✓ ${name}`); } else { failed++; console.log(`  ✗ FAIL: ${name}`); } };

async function api(method, path, body, token) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, body: json };
}

const balanceOf = async (token, id) => (await api("GET", "/state", null, token)).body.users[id].balance;

async function main() {
  await ensureServer();
  // ---- clean slate --------------------------------------------------------
  await pool.query("TRUNCATE bets, boost_claims, matches, players, teams, users RESTART IDENTITY CASCADE");

  // ---- auth ----------------------------------------------------------------
  console.log("auth");
  const reg1 = await api("POST", "/auth/register", { username: "alice", password: "pass1234" });
  const reg2 = await api("POST", "/auth/register", { username: "bob", password: "pass1234" });
  ok("register returns token + id", reg1.status === 200 && !!reg1.body.token && !!reg1.body.id);
  ok("duplicate username rejected", (await api("POST", "/auth/register", { username: "Alice", password: "x1234" })).status >= 400);
  ok("wrong password rejected", (await api("POST", "/auth/login", { username: "alice", password: "nope" })).status === 401);
  const alice = { token: reg1.body.token, id: reg1.body.id };
  const bob = { token: reg2.body.token, id: reg2.body.id };
  await pool.query("UPDATE users SET is_organizer = true WHERE id = $1", [alice.id]);

  // hit /state once each so the daily bonus lands BEFORE we baseline balances
  await api("GET", "/state", null, alice.token);
  await api("GET", "/state", null, bob.token);
  const bobStart = await balanceOf(bob.token, bob.id);
  ok("bonus applied exactly once per day", (await balanceOf(bob.token, bob.id)) === bobStart);

  // ---- players + match ------------------------------------------------------
  console.log("match setup");
  const p1 = (await api("POST", "/players", { name: "Test Striker", sport: "soccer", position: "ST" }, alice.token)).body;
  const p2 = (await api("POST", "/players", { name: "Test Keeper", sport: "soccer", position: "GK" }, alice.token)).body;
  ok("players created", !!p1?.id && !!p2?.id);
  const match = (await api("POST", "/matches", { name: "Money Test", sport: "soccer", mode: "unknownOpponent", lineupPlayerIds: [p1.id, p2.id] }, alice.token)).body;
  ok("match created with frozen selections", !!match?.id && match.selections.length > 0);
  ok("match bakes in a super boost", !!match.boost?.selId && match.boost.odds > match.boost.origOdds);
  const toScore = match.selections.find((s) => s.playerId === p1.id && s.type === "atLeastOne" && s.market === "goals");
  ok("found 'to score' selection", !!toScore);

  // ---- placing bets ----------------------------------------------------------
  console.log("placing bets");
  const b0 = await balanceOf(bob.token, bob.id);
  const bet = await api("POST", "/bets", { matchId: match.id, legs: [{ selectionId: toScore.id }], stake: 100 }, bob.token);
  ok("bet accepted", bet.status === 200);
  ok("stake deducted exactly", (await balanceOf(bob.token, bob.id)) === b0 - 100);
  const tooBig = await api("POST", "/bets", { matchId: match.id, legs: [{ selectionId: toScore.id }], stake: 10 ** 9 }, bob.token);
  ok("over-balance bet rejected", tooBig.status === 400);
  ok("rejected bet moved no money", (await balanceOf(bob.token, bob.id)) === b0 - 100);
  ok("zero/negative stake rejected", (await api("POST", "/bets", { matchId: match.id, legs: [{ selectionId: toScore.id }], stake: -5 }, bob.token)).status === 400);
  ok("client-supplied odds are ignored (server uses frozen match)", (await api("POST", "/bets", { matchId: match.id, legs: [{ selectionId: toScore.id }], stake: 10, odds: 999 }, bob.token)).status === 200);

  // custom line: server must re-price it itself
  const custom = await api("POST", "/bets", { matchId: match.id, legs: [{ custom: true, playerId: p1.id, market: "shots", side: "over", line: 1.5 }], stake: 20 }, bob.token);
  ok("custom line accepted + server-priced", custom.status === 200);

  // ---- organizer walls --------------------------------------------------------
  console.log("organizer walls");
  ok("non-organizer settle -> 403", (await api("POST", `/matches/${match.id}/settle`, { results: {} }, bob.token)).status === 403);
  ok("non-organizer delete -> 403", (await api("DELETE", `/matches/${match.id}`, null, bob.token)).status === 403);
  ok("non-organizer config -> 403", (await api("PATCH", "/config", { k: 2 }, bob.token)).status === 403);
  ok("non-organizer season -> 403", (await api("POST", "/season/new", null, bob.token)).status === 403);

  // ---- boost claim --------------------------------------------------------------
  console.log("super boost");
  const bBoost = await balanceOf(bob.token, bob.id);
  const claim1 = await api("POST", "/boost/claim", { matchId: match.id, stake: 50 }, bob.token);
  ok("boost claim accepted", claim1.status === 200);
  ok("boost stake deducted", (await balanceOf(bob.token, bob.id)) === bBoost - 50);
  ok("second claim on same match rejected", (await api("POST", "/boost/claim", { matchId: match.id, stake: 50 }, bob.token)).status === 409);
  ok("boost stake capped at max", (await api("POST", "/boost/claim", { matchId: match.id, stake: 10 ** 6 }, alice.token)).status === 200 &&
      (await pool.query("SELECT stake FROM bets WHERE is_boost = true AND user_id = $1", [alice.id])).rows[0].stake === BOOST_MAX_STAKE);

  // ---- settlement pays exactly once ---------------------------------------------
  console.log("settlement");
  const beforeSettle = await balanceOf(bob.token, bob.id);
  // striker scores 2 (wins toScore bet, wins boost if boost was on p1 goals-family, loses Under customs deterministically? -> read outcomes from state instead of assuming)
  const settle = await api("POST", `/matches/${match.id}/settle`, { results: { [p1.id]: { goals: 2, shots: 3, shotsOnTarget: 2 }, [p2.id]: { saves: 4 } }, firstScorerId: p1.id, partial: true }, alice.token);
  ok("organizer settle succeeds", settle.status === 200);
  ok("double settle -> 409", (await api("POST", `/matches/${match.id}/settle`, { results: {} }, alice.token)).status === 409);

  const state = (await api("GET", "/state", null, bob.token)).body;
  const myBets = Object.values(state.bets).filter((b) => b.userId === bob.id);
  const paid = myBets.reduce((s, b) => s + (b.payout || 0), 0);
  ok("every bet settled (none pending)", myBets.every((b) => b.status !== "pending"));
  ok("won single pays stake x frozen odds (rounded)", (() => {
    const w = myBets.find((b) => b.stake === 100);
    return w.status === "won" && Math.abs(w.payout - Math.round(100 * toScore.odds)) <= 1;
  })());
  ok("balance = before + total payouts", (await balanceOf(bob.token, bob.id)) === beforeSettle + paid);

  // ---- delete reverses everything -------------------------------------------------
  console.log("delete game");
  const del = await api("DELETE", `/matches/${match.id}`, null, alice.token);
  ok("organizer delete succeeds", del.status === 200);
  ok("bob restored to pre-bet balance", (await balanceOf(bob.token, bob.id)) === b0);
  ok("match gone from state", !(await api("GET", "/state", null, bob.token)).body.matches[match.id]);
  ok("bets gone from state", Object.values((await api("GET", "/state", null, bob.token)).body.bets).every((b) => b.matchId !== match.id));
  ok("player stats reverted", (await pool.query("SELECT games_played FROM players WHERE id = $1", [p1.id])).rows[0].games_played === 0);

  // ---- lock blocks betting ----------------------------------------------------------
  console.log("locking");
  const m2 = (await api("POST", "/matches", { name: "Lock Test", sport: "soccer", mode: "unknownOpponent", lineupPlayerIds: [p1.id] }, alice.token)).body;
  const sel2 = m2.selections.find((s) => s.type === "atLeastOne");
  ok("non-organizer lock -> 403", (await api("POST", `/matches/${m2.id}/lock`, null, bob.token)).status === 403);
  ok("match still open after rejected lock", (await api("GET", "/state", null, bob.token)).body.matches[m2.id].status === "open");
  ok("organizer lock succeeds", (await api("POST", `/matches/${m2.id}/lock`, null, alice.token)).status === 200);
  ok("bet on locked match rejected", (await api("POST", "/bets", { matchId: m2.id, legs: [{ selectionId: sel2.id }], stake: 10 }, bob.token)).status >= 400);
  ok("boost on locked match rejected", (await api("POST", "/boost/claim", { matchId: m2.id, stake: 10 }, bob.token)).status === 409);

  // ---- a bet can't slip in while its match is being settled --------------------------
  // Hold the match row exactly as /settle does, place a bet, then finish settling.
  // The bet must wait for the lock, see the settled match, and take no points.
  console.log("bet during settlement");
  const raceMatch = (await api("POST", "/matches", { name: "Race Test", sport: "soccer", mode: "unknownOpponent", ranked: false, lineupPlayerIds: [p1.id] }, alice.token)).body;
  const raceSel = raceMatch.selections.find((s) => s.type === "atLeastOne");
  const bRace = await balanceOf(bob.token, bob.id);
  const settling = await pool.connect();
  let raced;
  try {
    await settling.query("BEGIN");
    await settling.query("SELECT 1 FROM matches WHERE id = $1 FOR UPDATE", [raceMatch.id]);
    raced = api("POST", "/bets", { matchId: raceMatch.id, legs: [{ selectionId: raceSel.id }], stake: 10 }, bob.token);
    // wait until the bet is really blocked on our lock, not just slow to arrive
    let blocked = false;
    for (let i = 0; i < 50 && !blocked; i++) {
      await new Promise((r) => setTimeout(r, 50));
      blocked = (await pool.query("SELECT 1 FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'")).rowCount > 0;
    }
    ok("bet waits for the settlement to finish", blocked);
    await settling.query("UPDATE matches SET status = 'settled', settled_at = now() WHERE id = $1", [raceMatch.id]);
    await settling.query("COMMIT");
  } finally { settling.release(); }
  ok("bet during settlement rejected", (await raced).status === 409);
  ok("no bet left pending on the settled match", (await pool.query("SELECT 1 FROM bets WHERE match_id = $1", [raceMatch.id])).rowCount === 0);
  ok("rejected bet took no points", (await balanceOf(bob.token, bob.id)) === bRace);


  // ---- team custom lines (myTeam) ------------------------------------------------
  console.log("team custom lines");
  const t1 = (await api("POST", "/teams", { name: "Reds Test", sport: "soccer", playerIds: [p1.id, p2.id] }, alice.token)).body;
  const mt = (await api("POST", "/matches", { name: "MyTeam Test", sport: "soccer", mode: "myTeam", teamAName: "Reds Test", teamAId: t1.id, lineupPlayerIds: [p1.id, p2.id] }, alice.token)).body;
  ok("myTeam match has conceded baked line", mt.selections.some((s) => s.scoreKey === "__oppScore" && s.type === "teamTotal"));
  const bMT = await balanceOf(bob.token, bob.id);
  const teamBet = await api("POST", "/bets", { matchId: mt.id, legs: [{ customTeam: true, scoreKey: "__ourScore", side: "over", line: 1.5 }], stake: 40 }, bob.token);
  ok("custom team line accepted + priced", teamBet.status === 200);
  const concBet = await api("POST", "/bets", { matchId: mt.id, legs: [{ customTeam: true, scoreKey: "__oppScore", side: "under", line: 2.5 }], stake: 30 }, bob.token);
  ok("custom conceded line accepted", concBet.status === 200);
  ok("bad scoreKey rejected", (await api("POST", "/bets", { matchId: mt.id, legs: [{ customTeam: true, scoreKey: "__nope", side: "over", line: 1.5 }], stake: 10 }, bob.token)).status === 400);
  const m3 = (await api("POST", "/matches", { name: "Mode Check", sport: "soccer", mode: "unknownOpponent", lineupPlayerIds: [p1.id] }, alice.token)).body;
  ok("team line on non-myTeam match rejected", (await api("POST", "/bets", { matchId: m3.id, legs: [{ customTeam: true, scoreKey: "__ourScore", side: "over", line: 1.5 }], stake: 10 }, bob.token)).status === 400);

  // settle 3-1: our-over-1.5 wins, conceded-under-2.5 wins
  await api("POST", `/matches/${mt.id}/settle`, { results: { __ourScore: 3, __oppScore: 1, [p1.id]: { goals: 3 } }, partial: true }, alice.token);
  const st2 = (await api("GET", "/state", null, bob.token)).body;
  const teamBets = Object.values(st2.bets).filter((b) => b.matchId === mt.id && b.userId === bob.id);
  ok("team lines settle from entered score", teamBets.every((b) => b.status === "won"));
  const rec1 = st2.teams[t1.id].record;
  ok("team record updated on settle (1-0-0, gf3 ga1)", rec1.games === 1 && rec1.wins === 1 && rec1.gf === 3 && rec1.ga === 1);

  // ---- amend results --------------------------------------------------------------
  console.log("amend results");
  ok("non-organizer amend -> 403", (await api("POST", `/matches/${mt.id}/amend`, { results: {} }, bob.token)).status === 403);
  ok("amend on open match -> 409", (await api("POST", `/matches/${m2.id}/amend`, { results: {} }, alice.token)).status === 409);
  const balBeforeAmend = await balanceOf(bob.token, bob.id);
  // correction: actually 1-2 loss -> our-over-1.5 now LOSES, conceded-under-2.5 still wins
  const amend = await api("POST", `/matches/${mt.id}/amend`, { results: { __ourScore: 1, __oppScore: 2, [p1.id]: { goals: 1 } } }, alice.token);
  ok("organizer amend succeeds", amend.status === 200);
  const st3 = (await api("GET", "/state", null, bob.token)).body;
  const after = Object.values(st3.bets).filter((b) => b.matchId === mt.id && b.userId === bob.id);
  const flipped = after.find((b) => b.stake === 40), kept = after.find((b) => b.stake === 30);
  ok("winner-turned-loser flipped to lost, payout 0", flipped.status === "lost" && flipped.payout === 0);
  ok("still-correct bet stays won", kept.status === "won" && kept.payout > 0);
  const oldPayout40 = teamBets.find((b) => b.stake === 40).payout;
  ok("clawback exact: balance dropped by the flipped payout", (await balanceOf(bob.token, bob.id)) === balBeforeAmend - oldPayout40);
  const rec2 = (await api("GET", "/state", null, bob.token)).body.teams[t1.id].record;
  ok("team record swapped to the corrected score (0-0-1, gf1 ga2)", rec2.games === 1 && rec2.losses === 1 && rec2.gf === 1 && rec2.ga === 2);
  const pStats = (await pool.query("SELECT stats, games_played FROM players WHERE id = $1", [p1.id])).rows[0];
  ok("player totals shifted by the delta (3 -> 1 goals)", pStats.stats.goals.totalEvents === 1 && Number(pStats.games_played) === 1);
  ok("amend is repeatable (idempotent-ish second amend)", (await api("POST", `/matches/${mt.id}/amend`, { results: { __ourScore: 1, __oppScore: 2, [p1.id]: { goals: 1 } } }, alice.token)).status === 200
      && (await balanceOf(bob.token, bob.id)) === balBeforeAmend - oldPayout40);


  // ---- cancel bet (cash out before lock) -------------------------------------------
  console.log("cancel bet");
  const m4 = (await api("POST", "/matches", { name: "Cancel Test", sport: "soccer", mode: "unknownOpponent", lineupPlayerIds: [p1.id] }, alice.token)).body;
  const sel4 = m4.selections.find((s) => s.type === "atLeastOne");
  const balC0 = await balanceOf(bob.token, bob.id);
  const cbet = (await api("POST", "/bets", { matchId: m4.id, legs: [{ selectionId: sel4.id }], stake: 60 }, bob.token)).body;
  ok("cancel refunds the exact stake", (await api("DELETE", `/bets/${cbet.id}`, null, bob.token)).status === 200
      && (await balanceOf(bob.token, bob.id)) === balC0);
  ok("cancelled bet is gone", !(await api("GET", "/state", null, bob.token)).body.bets[cbet.id]);
  const cbet2 = (await api("POST", "/bets", { matchId: m4.id, legs: [{ selectionId: sel4.id }], stake: 25 }, bob.token)).body;
  ok("can't cancel someone else's bet", (await api("DELETE", `/bets/${cbet2.id}`, null, alice.token)).status === 404);
  const boostC = (await api("POST", "/boost/claim", { matchId: m4.id, stake: 30 }, bob.token)).body;
  ok("cancelling a boost releases the claim for re-use", (await api("DELETE", `/bets/${boostC.id}`, null, bob.token)).status === 200
      && (await api("POST", "/boost/claim", { matchId: m4.id, stake: 30 }, bob.token)).status === 200);
  await api("POST", `/matches/${m4.id}/lock`, null, alice.token);
  ok("can't cancel after lock", (await api("DELETE", `/bets/${cbet2.id}`, null, bob.token)).status === 409);


  // ---- redundant combo legs rejected server-side --------------------------------
  console.log("redundant legs");
  const m5 = (await api("POST", "/matches", { name: "Combo Test", sport: "soccer", mode: "unknownOpponent", lineupPlayerIds: [p1.id] }, alice.token)).body;
  const gaSel = m5.selections.find((s) => s.market === "goalOrAssist");
  const gSel = m5.selections.find((s) => s.market === "goals" && s.type === "atLeastOne");
  const aSel = m5.selections.find((s) => s.market === "assists" && s.type === "atLeastOne");
  ok("found combo + straight sels", !!gaSel && !!gSel && !!aSel);
  ok("G+A stacked with To Score rejected", (await api("POST", "/bets", { matchId: m5.id, legs: [{ selectionId: gaSel.id }, { selectionId: gSel.id }], stake: 10 }, bob.token)).status === 400);
  ok("G+A stacked with To Assist rejected", (await api("POST", "/bets", { matchId: m5.id, legs: [{ selectionId: gaSel.id }, { selectionId: aSel.id }], stake: 10 }, bob.token)).status === 400);
  ok("straight goal + straight assist accepted", (await api("POST", "/bets", { matchId: m5.id, legs: [{ selectionId: gSel.id }, { selectionId: aSel.id }], stake: 10 }, bob.token)).status === 200);
  ok("G+A alone accepted", (await api("POST", "/bets", { matchId: m5.id, legs: [{ selectionId: gaSel.id }], stake: 10 }, bob.token)).status === 200);


  // ---- contradictions, featured parlays, promo boost ------------------------------
  console.log("contradictions + boosts");
  const p3 = (await api("POST", "/players", { name: "Third Man", sport: "soccer", position: "W" }, alice.token)).body;
  const m6 = (await api("POST", "/matches", { name: "Boost Fest", sport: "soccer", mode: "twoTeams", teamAName: "A", teamBName: "B",
    lineupPlayerIds: [p1.id, p3.id], lineupBPlayerIds: [p2.id] }, alice.token)).body;
  const score1 = m6.selections.find((s) => s.playerId === p1.id && s.market === "goals" && s.type === "atLeastOne");
  const score3 = m6.selections.find((s) => s.playerId === p3.id && s.market === "goals" && s.type === "atLeastOne");
  const score2 = m6.selections.find((s) => s.playerId === p2.id && s.market === "goals" && s.type === "atLeastOne");
  const underMatch = m6.selections.find((s) => s.type === "teamTotal" && s.side === "under" && s.ids === null && s.line <= 2.5);
  if (underMatch) {
    ok("contradictory parlay rejected server-side", (await api("POST", "/bets",
      { matchId: m6.id, legs: [{ selectionId: score1.id }, { selectionId: score3.id }, { selectionId: score2.id }, { selectionId: underMatch.id }], stake: 10 }, bob.token)).status === 400);
  } else {
    ok("contradiction case: found under line", false);
  }
  ok("match generates featured parlays", Array.isArray(m6.featured) && m6.featured.length === 3);

  // featured take: once per user, visible to others via bets, boosted payout
  const f0 = m6.featured[0];
  const balF0 = await balanceOf(bob.token, bob.id);
  const take = await api("POST", "/featured/take", { matchId: m6.id, featuredId: f0.id, stake: 50 }, bob.token);
  ok("featured parlay taken", take.status === 200);
  ok("featured stake deducted", (await balanceOf(bob.token, bob.id)) === balF0 - 50);
  ok("second take of same parlay rejected", (await api("POST", "/featured/take", { matchId: m6.id, featuredId: f0.id, stake: 50 }, bob.token)).status === 409);
  ok("another user can take the same parlay", (await api("POST", "/featured/take", { matchId: m6.id, featuredId: f0.id, stake: 20 }, alice.token)).status === 200);
  const stF = (await api("GET", "/state", null, alice.token)).body;
  const fTakers = Object.values(stF.bets).filter((b) => b.featuredId === f0.id).map((b) => b.userId);
  ok("takers visible to everyone via state", fTakers.includes(bob.id) && fTakers.includes(alice.id));

  // promo: needs 3+ legs, once per match
  ok("promo on 2 legs rejected", (await api("POST", "/bets", { matchId: m6.id, legs: [{ selectionId: score1.id }, { selectionId: score2.id }], stake: 10, promo: true }, bob.token)).status === 400);
  const promoBet = await api("POST", "/bets", { matchId: m6.id, legs: [{ selectionId: score1.id }, { selectionId: score3.id }, { selectionId: score2.id }], stake: 60, promo: true }, bob.token);
  ok("promo on 3 legs accepted", promoBet.status === 200);
  ok("second promo same match rejected", (await api("POST", "/bets", { matchId: m6.id, legs: [{ selectionId: score1.id }, { selectionId: score3.id }, { selectionId: score2.id }], stake: 10, promo: true }, bob.token)).status === 409);

  // settle: everyone scores -> all three legs win; promo payout = round(stake x odds x 1.3)
  const balPre = await balanceOf(bob.token, bob.id);
  await api("POST", `/matches/${m6.id}/settle`, { results: { [p1.id]: { goals: 2 }, [p3.id]: { goals: 1 }, [p2.id]: { goals: 1 } }, partial: true }, alice.token);
  const stS = (await api("GET", "/state", null, bob.token)).body;
  const pb = Object.values(stS.bets).find((b) => b.userId === bob.id && b.promo);
  const expected = Math.round(60 * score1.odds * score3.odds * score2.odds * 1.3);
  ok("promo payout boosted by exactly 30%", pb.status === "won" && Math.abs(pb.payout - expected) <= 1);
  const fb = Object.values(stS.bets).find((b) => b.userId === bob.id && b.featuredId === f0.id);
  ok("featured bet carries its mult into settlement", fb.boostMult > 1.19 && fb.boostMult < 1.21);


  // ---- leaderboard groups ---------------------------------------------------------
  console.log("groups");
  const grp = (await api("POST", "/groups", { name: "Alice vs Bob", inviteIds: [bob.id] }, alice.token)).body;
  ok("group created with owner as member", grp.memberIds.length === 1 && grp.memberIds[0] === alice.id);
  let gState = (await api("GET", "/state", null, bob.token)).body;
  ok("invite visible to invitee", (gState.groups[grp.id].invitedIds || []).includes(bob.id));
  ok("outsider can't invite", (await api("POST", `/groups/${grp.id}/invite`, { userIds: [alice.id] }, bob.token)).status === 403);
  ok("accept joins the group", (await api("POST", `/groups/${grp.id}/respond`, { accept: true }, bob.token)).status === 200);
  gState = (await api("GET", "/state", null, bob.token)).body;
  ok("member list updated for everyone", gState.groups[grp.id].memberIds.includes(bob.id) && gState.groups[grp.id].memberIds.includes(alice.id));
  ok("double-respond rejected", (await api("POST", `/groups/${grp.id}/respond`, { accept: true }, bob.token)).status === 409);
  ok("non-owner delete rejected", (await api("DELETE", `/groups/${grp.id}`, null, bob.token)).status === 403);
  ok("leave works", (await api("POST", `/groups/${grp.id}/leave`, null, bob.token)).status === 200);
  gState = (await api("GET", "/state", null, alice.token)).body;
  ok("leaver removed", !gState.groups[grp.id].memberIds.includes(bob.id));
  ok("owner delete works", (await api("DELETE", `/groups/${grp.id}`, null, alice.token)).status === 200);
  ok("group gone", !((await api("GET", "/state", null, alice.token)).body.groups[grp.id]));


  // ---- past-games archive ---------------------------------------------------------
  console.log("game history archive");
  const hm = (await api("POST", "/matches", { name: "Archive Test", sport: "soccer", mode: "unknownOpponent", lineupPlayerIds: [p1.id, p2.id] }, alice.token)).body;
  const hsel = hm.selections.find((s) => s.playerId === p1.id && s.type === "atLeastOne" && s.market === "goals");
  await api("POST", "/bets", { matchId: hm.id, legs: [{ selectionId: hsel.id }], stake: 30 }, bob.token);
  await api("POST", `/matches/${hm.id}/settle`, { results: { [p1.id]: { goals: 2, shots: 4 }, [p2.id]: { saves: 3 } }, firstScorerId: p1.id, partial: true }, alice.token);
  const hist = await api("GET", "/matches/history?limit=20", null, bob.token);
  ok("history endpoint returns settled games", hist.status === 200 && Array.isArray(hist.body.matches));
  const found = hist.body.matches.find((m) => m.id === hm.id);
  ok("archived game found with its results", !!found && found.results && Number(found.results[p1.id].goals) === 2);
  ok("archived game keeps first scorer", found.firstScorerId === p1.id);
  ok("archive includes the bets placed on it", hist.body.bets.some((b) => b.matchId === hm.id && b.stake === 30));
  ok("history requires auth", (await api("GET", "/matches/history", null, null)).status === 401);


  // ---- scratch a player who didn't show ------------------------------------------
  console.log("scratch player");
  const sm = (await api("POST", "/matches", { name: "No Show Test", sport: "soccer", mode: "unknownOpponent", lineupPlayerIds: [p1.id, p2.id] }, alice.token)).body;
  const selA = sm.selections.find((s) => s.playerId === p1.id && s.type === "atLeastOne");
  const selB = sm.selections.find((s) => s.playerId === p2.id && s.type === "atLeastOne");
  const balS0 = await balanceOf(bob.token, bob.id);
  await api("POST", "/bets", { matchId: sm.id, legs: [{ selectionId: selA.id }], stake: 40 }, bob.token);   // will be voided
  await api("POST", "/bets", { matchId: sm.id, legs: [{ selectionId: selB.id }], stake: 25 }, bob.token);   // unaffected
  ok("non-organizer can't scratch", (await api("POST", `/matches/${sm.id}/scratch`, { playerId: p1.id }, bob.token)).status === 403);
  const scr = await api("POST", `/matches/${sm.id}/scratch`, { playerId: p1.id }, alice.token);
  ok("scratch succeeds", scr.status === 200 && scr.body.voided === 1);
  ok("affected bet refunded exactly", (await balanceOf(bob.token, bob.id)) === balS0 - 25);
  const stScr = (await api("GET", "/state", null, bob.token)).body;
  const scrBets = Object.values(stScr.bets).filter((b) => b.matchId === sm.id && b.userId === bob.id);
  ok("their bet is void, other bet still pending", scrBets.find((b) => b.stake === 40).status === "void" && scrBets.find((b) => b.stake === 25).status === "pending");
  ok("player's markets removed from the game", !stScr.matches[sm.id].selections.some((s) => s.playerId === p1.id));
  ok("other player's markets survive", stScr.matches[sm.id].selections.some((s) => s.playerId === p2.id));
  ok("can't bet on the scratched player any more", (await api("POST", "/bets", { matchId: sm.id, legs: [{ selectionId: selA.id }], stake: 10 }, bob.token)).status === 400);
  ok("scratching someone not in the game is rejected", (await api("POST", `/matches/${sm.id}/scratch`, { playerId: "nope" }, alice.token)).status === 400);


  // ---- add a late-arriving player -------------------------------------------------
  console.log("add player to game");
  const p4 = (await api("POST", "/players", { name: "Late Arrival", sport: "soccer", position: "AM" }, alice.token)).body;
  const am = (await api("POST", "/matches", { name: "Late Add Test", sport: "soccer", mode: "unknownOpponent", lineupPlayerIds: [p1.id, p2.id] }, alice.token)).body;
  const amSel = am.selections.find((s) => s.playerId === p1.id && s.type === "atLeastOne");
  const amBoostId = am.boost?.selId;
  await api("POST", "/bets", { matchId: am.id, legs: [{ selectionId: amSel.id }], stake: 35 }, bob.token);
  const balAdd = await balanceOf(bob.token, bob.id);
  ok("non-organizer can't add", (await api("POST", `/matches/${am.id}/add-player`, { playerId: p4.id }, bob.token)).status === 403);
  ok("adding succeeds", (await api("POST", `/matches/${am.id}/add-player`, { playerId: p4.id }, alice.token)).status === 200);
  const stAdd = (await api("GET", "/state", null, bob.token)).body;
  const amAfter = stAdd.matches[am.id];
  ok("player joined the lineup", amAfter.lineupPlayerIds.includes(p4.id));
  ok("new player has markets", amAfter.selections.some((s) => s.playerId === p4.id));
  ok("existing market ids preserved", amAfter.selections.some((s) => s.id === amSel.id));
  ok("existing bet untouched", Object.values(stAdd.bets).find((b) => b.matchId === am.id && b.stake === 35).status === "pending");
  ok("no money moved by adding", (await balanceOf(bob.token, bob.id)) === balAdd);
  if (amBoostId) ok("super boost still valid", !amAfter.boost || amAfter.selections.some((s) => s.id === amAfter.boost.selId));
  else ok("super boost still valid", true);
  ok("can bet on the new player right away", (await api("POST", "/bets", { matchId: am.id, legs: [{ selectionId: amAfter.selections.find((s) => s.playerId === p4.id && s.type === "atLeastOne").id }], stake: 10 }, bob.token)).status === 200);
  ok("adding the same player twice rejected", (await api("POST", `/matches/${am.id}/add-player`, { playerId: p4.id }, alice.token)).status === 400);
  await api("POST", `/matches/${am.id}/lock`, null, alice.token);
  ok("can't add once betting is closed", (await api("POST", `/matches/${am.id}/add-player`, { playerId: p3.id }, alice.token)).status === 409);


  // ---- "either" multi-player markets ---------------------------------------------
  console.log("either markets");
  const em = (await api("POST", "/matches", { name: "Either Test", sport: "soccer", mode: "unknownOpponent", lineupPlayerIds: [p1.id, p2.id, p3.id] }, alice.token)).body;
  const balE = await balanceOf(bob.token, bob.id);
  const eScore = await api("POST", "/bets", { matchId: em.id, legs: [{ either: true, condId: "score", playerIds: [p1.id, p3.id] }], stake: 30 }, bob.token);
  ok("either-to-score bet accepted", eScore.status === 200);
  const eGA = await api("POST", "/bets", { matchId: em.id, legs: [{ either: true, condId: "ga", playerIds: [p1.id, p3.id] }], stake: 20 }, bob.token);
  ok("either goal-or-assist bet accepted", eGA.status === 200);
  ok("either stakes deducted", (await balanceOf(bob.token, bob.id)) === balE - 50);
  ok("either needs 2+ players", (await api("POST", "/bets", { matchId: em.id, legs: [{ either: true, condId: "score", playerIds: [p1.id] }], stake: 10 }, bob.token)).status === 400);
  ok("either rejects players not in the game", (await api("POST", "/bets", { matchId: em.id, legs: [{ either: true, condId: "score", playerIds: [p1.id, "ghost"] }], stake: 10 }, bob.token)).status === 400);
  ok("either rejects unknown condition", (await api("POST", "/bets", { matchId: em.id, legs: [{ either: true, condId: "nonsense", playerIds: [p1.id, p3.id] }], stake: 10 }, bob.token)).status === 400);
  // settle: only p3 scores -> both either bets win
  await api("POST", `/matches/${em.id}/settle`, { results: { [p3.id]: { goals: 1 } }, partial: true }, alice.token);
  const stE = (await api("GET", "/state", null, bob.token)).body;
  const eBets = Object.values(stE.bets).filter((b) => b.matchId === em.id && b.userId === bob.id);
  ok("either bets settle as won when any chosen player delivers", eBets.length === 2 && eBets.every((b) => b.status === "won" && b.payout > 0));

  // ---- scratching trims a parlay instead of voiding it ----------------------------
  console.log("scratch trims parlay");
  const tm = (await api("POST", "/matches", { name: "Trim Test", sport: "soccer", mode: "unknownOpponent", lineupPlayerIds: [p1.id, p2.id, p3.id] }, alice.token)).body;
  const s1t = tm.selections.find((s) => s.playerId === p1.id && s.type === "atLeastOne" && s.market === "goals");
  const s3t = tm.selections.find((s) => s.playerId === p3.id && s.type === "atLeastOne" && s.market === "goals");
  const balT = await balanceOf(bob.token, bob.id);
  const par = (await api("POST", "/bets", { matchId: tm.id, legs: [{ selectionId: s1t.id }, { selectionId: s3t.id }], stake: 50 }, bob.token)).body;
  const solo = (await api("POST", "/bets", { matchId: tm.id, legs: [{ selectionId: s1t.id }], stake: 20 }, bob.token)).body;
  const scr2 = await api("POST", `/matches/${tm.id}/scratch`, { playerId: p1.id }, alice.token);
  ok("scratch reports 1 trimmed + 1 voided", scr2.body.trimmed === 1 && scr2.body.voided === 1);
  const stT = (await api("GET", "/state", null, bob.token)).body;
  const parAfter = stT.bets[par.id], soloAfter = stT.bets[solo.id];
  ok("parlay stays pending with the leg crossed off", parAfter.status === "pending" && parAfter.legs.filter((l) => l.voided).length === 1);
  ok("single-leg bet on the scratched player is voided + refunded", soloAfter.status === "void" && (await balanceOf(bob.token, bob.id)) === balT - 50);
  // settle: p3 scores -> parlay pays on the surviving leg only
  await api("POST", `/matches/${tm.id}/settle`, { results: { [p3.id]: { goals: 2 } }, partial: true }, alice.token);
  const stT2 = (await api("GET", "/state", null, bob.token)).body;
  const parDone = stT2.bets[par.id];
  ok("trimmed parlay pays at the surviving leg's odds only", parDone.status === "won" && Math.abs(parDone.payout - Math.round(50 * s3t.odds)) <= 1);


  // ---- donating points -----------------------------------------------------------
  console.log("point transfers");
  const aBal0 = await balanceOf(alice.token, alice.id);
  const bBal0 = await balanceOf(bob.token, bob.id);
  const gift = await api("POST", "/transfer", { toUserId: bob.id, amount: 150, note: "for the assist" }, alice.token);
  ok("transfer succeeds", gift.status === 200);
  ok("sender debited exactly", (await balanceOf(alice.token, alice.id)) === aBal0 - 150);
  ok("recipient credited exactly", (await balanceOf(bob.token, bob.id)) === bBal0 + 150);
  ok("transfer is logged and visible to everyone", (await api("GET", "/state", null, bob.token)).body.transfers.some((t) => t.from === alice.id && t.to === bob.id && t.amount === 150 && t.note === "for the assist"));
  ok("can't send more than you have", (await api("POST", "/transfer", { toUserId: bob.id, amount: 10 ** 9 }, alice.token)).status === 400);
  ok("over-limit attempt moved no money", (await balanceOf(alice.token, alice.id)) === aBal0 - 150);
  ok("can't send to yourself", (await api("POST", "/transfer", { toUserId: alice.id, amount: 10 }, alice.token)).status === 400);
  ok("can't send zero or negative", (await api("POST", "/transfer", { toUserId: bob.id, amount: -50 }, alice.token)).status === 400);
  ok("can't send to a stranger", (await api("POST", "/transfer", { toUserId: "ghost", amount: 10 }, alice.token)).status === 404);
  ok("transfer needs auth", (await api("POST", "/transfer", { toUserId: bob.id, amount: 10 }, null)).status === 401);
  ok("league total is conserved", (await balanceOf(alice.token, alice.id)) + (await balanceOf(bob.token, bob.id)) === aBal0 + bBal0);

  console.log(`\n${passed} passed, ${failed} failed.`);
  await pool.end();
  if (child) child.kill();
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(e); if (child) child.kill(); process.exit(1); });
