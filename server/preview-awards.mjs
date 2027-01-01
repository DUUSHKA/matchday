/* Preview this season's awards — READ ONLY.
 *
 * Shows exactly which trophies would be handed out if you ended the season
 * right now, using your real data. It opens the database, reads, prints, and
 * closes: it writes nothing, changes nothing, and ends no season.
 *
 * Run from the server folder:
 *   node preview-awards.mjs
 *
 * It reads DATABASE_URL the same way the server does, so:
 *   node --env-file=.env preview-awards.mjs
 */
import pg from "pg";
import {
  seasonAwards, seasonStatsFromMatches, AWARDS, VOTE_AWARDS, totsAwards,
  MIN_GAMES_FOR_AWARD, MIN_BETS_FOR_AWARD,
} from "../shared/engine.mjs";

const DB = process.env.DATABASE_URL;
if (!DB) {
  console.error("No DATABASE_URL. Run:  node --env-file=.env preview-awards.mjs");
  process.exit(1);
}
const pool = new pg.Pool({ connectionString: DB });

const line = (s = "") => console.log(s);
const rule = (t) => { line(); line("== " + t + " " + "=".repeat(Math.max(0, 54 - t.length))); };

try {
  const season = (await pool.query(
    "SELECT number, started_at FROM seasons WHERE ended_at IS NULL ORDER BY number DESC LIMIT 1")).rows[0];
  if (!season) { console.error("No open season found."); process.exit(1); }
  const num = season.number;

  const players = (await pool.query("SELECT id, name, sport, position, user_id, games_played FROM players")).rows;
  const playersById = Object.fromEntries(players.map((p) => [p.id, {
    name: p.name, userId: p.user_id || null, sport: p.sport, position: p.position,
  }]));
  const users = (await pool.query("SELECT id, username, balance FROM users")).rows;
  const usersById = Object.fromEntries(users.map((u) => [u.id, { id: u.id, name: u.username }]));

  const matches = (await pool.query(
    "SELECT data FROM matches WHERE season = $1 AND status = 'settled'", [num])).rows.map((r) => r.data);
  const betRows = (await pool.query(
    "SELECT id, user_id, match_id, legs, stake, status, payout, season, placed_at FROM bets WHERE season = $1", [num])).rows;
  const bets = Object.fromEntries(betRows.map((b) => [b.id, {
    id: b.id, userId: b.user_id, matchId: b.match_id, legs: b.legs, stake: b.stake,
    status: b.status, payout: b.payout, season: b.season, placedAt: new Date(b.placed_at).getTime(),
  }]));

  rule("SEASON " + num);
  line(`settled games this season : ${matches.length}`);
  line(`bets placed this season   : ${betRows.length}`);
  line(`players on the books      : ${players.length}`);
  line(`accounts                  : ${users.length}`);
  const linked = players.filter((p) => p.user_id).length;
  line(`players linked to accounts: ${linked} of ${players.length}`);
  if (linked < players.length) {
    line(`  ! ${players.length - linked} player(s) are NOT linked. Their trophies will show on`);
    line(`    the player card but not on anyone's profile. Link them on the Squad tab`);
    line(`    BEFORE ending the season — links are captured when trophies are minted.`);
  }

  const rows = seasonStatsFromMatches(matches, playersById);
  rule("WHO QUALIFIES");
  line(`needs ${MIN_GAMES_FOR_AWARD}+ games for player awards, ${MIN_BETS_FOR_AWARD}+ bets for bettor awards`);
  rows.sort((a, b) => b.gamesPlayed - a.gamesPlayed).forEach((r) => {
    const ok = r.gamesPlayed >= MIN_GAMES_FOR_AWARD ? "yes" : "no ";
    line(`  ${ok}  ${r.name.padEnd(20)} ${String(Math.round(r.gamesPlayed * 10) / 10).padStart(5)} games` +
      (r.noShows ? `   (${r.noShows} no-show${r.noShows === 1 ? "" : "s"})` : ""));
  });
  if (rows.length === 0) line("  (nobody — no settled games are tagged to this season)");

  const awards = seasonAwards({
    playerRows: rows, bets, users: usersById, season: num,
    startedAt: season.started_at ? new Date(season.started_at).getTime() : null,
  });

  rule("TROPHIES THAT WOULD BE AWARDED NOW");
  if (awards.length === 0) {
    line("  none — settle some games and place some bets first");
  } else {
    awards.forEach((a) => line(`  ${a.label.padEnd(18)} ${a.name.padEnd(20)} ${a.detail || ""}`));
    const shared = {};
    awards.forEach((a) => { shared[a.label] = (shared[a.label] || 0) + 1; });
    const ties = Object.entries(shared).filter(([, n]) => n > 1);
    if (ties.length) {
      line();
      ties.forEach(([label, n]) => line(`  (${label} is shared by ${n} — level at the top, so they all get it)`));
    }
  }

  const missing = AWARDS.filter((d) => !awards.some((a) => a.award === d.id));
  if (missing.length) {
    rule("NOT AWARDED (and why)");
    missing.forEach((d) => {
      let why = "nobody qualifies yet";
      if (d.id === "goldenGlove") why = "no saves recorded";
      if (d.id === "champion") why = "nobody is in profit";
      if (d.id === "degenerate" || d.id === "biggestWin" || d.id === "hotHand") why = `needs ${MIN_BETS_FOR_AWARD}+ settled bets`;
      line(`  ${d.label.padEnd(18)} ${why}`);
    });
  }

  rule("VOTED AWARDS (decided after the season ends)");
  line(`${VOTE_AWARDS.length} voted categories + ${totsAwards("soccer").length} Team of the Season slots`);
  line("These open for voting the moment you end the season. Nothing to check here —");
  line("an award nobody votes on simply isn't given.");

  rule("VERDICT");
  const problems = [];
  if (matches.length === 0) problems.push("no settled games are tagged to this season");
  if (rows.filter((r) => r.gamesPlayed >= MIN_GAMES_FOR_AWARD).length === 0) problems.push("nobody has played enough games to qualify");
  if (betRows.length === 0) problems.push("no bets placed this season");
  if (problems.length === 0) {
    line("Looks healthy. Ending the season would hand out the trophies listed above,");
    line("then open voting for the rest.");
  } else {
    problems.forEach((p) => line("  ! " + p));
  }
  line();
} catch (e) {
  console.error("Preview failed:", e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
