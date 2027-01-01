/* Engine test suite — run with:  node engine.test.mjs
   Guards the money-touching math (pricing, modes, settlement) against regressions. */
import {
  SPORTS, DEFAULT_CONFIG, poissonPmf, pAtLeastOne, pTwoPlus, pOver, probToOdds,
  talentLambda, finalLambda, pricedLambda, bestLine, winProbs, teamDefenseMult,
  teamAttackMult, lambdaForMarket, eitherSel, legResult, settleBet, buildMatch,
  applyGameToRecord, revertGameFromRecord, legsCorrelated, legsRedundant, parlayCorrelation, parlayContradiction, teamCustomSel, leagueStats, playerBetStats,
} from "./engine.mjs";

let passed = 0, failed = 0;
const approx = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;
function ok(name, cond) {
  if (cond) { passed++; }
  else { failed++; console.error("  ✗ FAIL:", name); }
}

// ---- helpers ----
const C = DEFAULT_CONFIG;
function mkP(sport, pos, gp, ev) {
  const sp = SPORTS[sport]; const stats = {};
  sp.markets.forEach((m) => { const t = ev[m] || 0; stats[m] = { totalEvents: t, lambdaRecent: gp ? t / gp : sp.baselines[pos][m] }; });
  return { id: pos + "_" + Math.random().toString(36).slice(2, 6), name: pos + " test", sport, position: pos, gamesPlayed: gp, stats };
}

// ---- Poisson core ----
{
  let s = 0; for (let i = 0; i <= 40; i++) s += poissonPmf(i, 12.3);
  ok("poisson pmf sums to 1", approx(s, 1, 1e-4));
  ok("P(>=1) = 1-e^-λ", approx(pAtLeastOne(0.7), 1 - Math.exp(-0.7)));
  ok("P(2+) < P(1+)", pTwoPlus(1.2) < pAtLeastOne(1.2));
  ok("pOver(0.5,λ) == P(>=1)", approx(pOver(0.5, 1.5), pAtLeastOne(1.5)));
}

// ---- odds conversion ----
{
  ok("probToOdds inverse", approx(probToOdds(0.25, 0), 4));
  ok("odds clamp prevents infinity", isFinite(probToOdds(0, 0)) && isFinite(probToOdds(1, 0)));
  ok("margin shortens odds", probToOdds(0.5, 0.1) < probToOdds(0.5, 0));
}

// ---- talent: stats beat position ----
{
  const cbT = talentLambda(SPORTS.soccer.baselines.CB.goals, 5, 10, C.k);
  const stT = talentLambda(SPORTS.soccer.baselines.ST.goals, 1, 10, C.k);
  ok("high-scoring CB out-scores low-scoring ST", cbT > stT);
  ok("CB talent matches formula", approx(cbT, (SPORTS.soccer.baselines.CB.goals * C.k + 5) / (C.k + 10), 1e-9));
}

// ---- line difficulty ----
{
  const lam = 2.5;
  ok("harsh line >= even line", bestLine(lam, "harsh") >= bestLine(lam, "even"));
  ok("harsh Over is < 50%", pOver(bestLine(lam, "harsh"), lam) < 0.45);
  ok("bestLine scales to high λ (points)", bestLine(24, "harsh") > 20);
}

// ---- mode multipliers ----
{
  const sp = SPORTS.soccer;
  ok("opponent defense lengthens scoring", pricedLambda(0.45, "goals", { defense: 1.4, attack: 1 }, 1, sp) < 0.45);
  ok("duration scales λ", approx(pricedLambda(0.45, "goals", null, 2, sp), 0.9));
  ok("non-offense market unaffected by defense", approx(pricedLambda(2.0, "tackles", { defense: 1.4, attack: 1 }, 1, sp), 2.0 * 1));
}

// ---- moneyline / win probs ----
{
  const soc = winProbs(1.6, 1.6, true);
  ok("soccer 1X2 sums to 1", approx(soc.pA + soc.pD + soc.pB, 1, 1e-4));
  ok("soccer even teams symmetric", approx(soc.pA, soc.pB, 1e-6));
  ok("soccer has real draw mass", soc.pD > 0.15);
  const bb = winProbs(108, 100, false);
  ok("basketball two-way sums to 1", approx(bb.pA + bb.pB, 1, 1e-9));
  ok("basketball no draw", bb.pD === 0);
  ok("basketball favors higher λ", bb.pA > bb.pB);
}

// ---- team strength bounds ----
{
  const team = [mkP("soccer", "CB", 10, { tackles: 40, interceptions: 40 }), mkP("soccer", "CM", 10, { tackles: 40 })];
  const d = teamDefenseMult(team, C, SPORTS.soccer);
  ok("defense mult within [0.6,1.6]", d >= 0.6 && d <= 1.6);
  ok("high-tackling team suppresses opponent (<1)", d < 1);
}

// ---- either combination ----
{
  const lambdas = { x: { goals: 0.5, assists: 0.2 }, y: { goals: 0.16, assists: 0.1 } };
  const px = { id: "x", name: "X" }, py = { id: "y", name: "Y" };
  const cond = SPORTS.soccer.eitherConditions[0]; // to score
  const one = eitherSel([px], cond, lambdas, C, "soccer");
  const two = eitherSel([px, py], cond, lambdas, C, "soccer");
  ok("either single = pAtLeastOne", approx(one.probability, pAtLeastOne(0.5), 1e-6));
  ok("either combined = 1 - prod", approx(two.probability, 1 - (1 - pAtLeastOne(0.5)) * (1 - pAtLeastOne(0.16)), 1e-6));
  ok("more players => higher prob (shorter odds)", two.probability > one.probability && two.odds < one.odds);
}

// ---- leg settlement ----
{
  const r = { p1: { goals: 1, assists: 0, tackles: 3 }, p2: { goals: 0, assists: 2 } };
  ok("overUnder over wins", legResult({ type: "overUnder", playerId: "p1", market: "tackles", side: "over", line: 2.5 }, r) === "won");
  ok("overUnder under loses", legResult({ type: "overUnder", playerId: "p1", market: "tackles", side: "under", line: 2.5 }, r) === "lost");
  ok("atLeastOne to score wins", legResult({ type: "atLeastOne", playerId: "p1", market: "goals" }, r) === "won");
  ok("goal-or-assist combo wins on assist", legResult({ type: "atLeastOne", playerId: "p2", market: "goalOrAssist", comboOf: ["goals", "assists"] }, r) === "won");
  ok("either wins if any player hits", legResult({ type: "either", playerIds: ["p2", "x"], condMarkets: ["goals"] }, r) === "lost");
  ok("either wins via p1", legResult({ type: "either", playerIds: ["p1", "p2"], condMarkets: ["goals"] }, r) === "won");
  ok("moneyline matches outcome", legResult({ type: "moneyline", side: "A" }, r, null, "A") === "won");
  ok("first scorer voids on no-score", legResult({ type: "firstGoalscorer", playerId: "p1" }, r, "NONE") === "void");
}

// ---- bet settlement ----
{
  const r = { p1: { goals: 1 }, p2: { goals: 0 } };
  const single = { stake: 100, legs: [{ sel: { type: "atLeastOne", playerId: "p1", market: "goals" }, oddsAtPlacement: 2.0 }] };
  ok("single win pays stake*odds", settleBet(single, r, "NONE").payout === 200);
  const parlay = { stake: 100, legs: [
    { sel: { type: "atLeastOne", playerId: "p1", market: "goals" }, oddsAtPlacement: 2.0 },
    { sel: { type: "atLeastOne", playerId: "p2", market: "goals" }, oddsAtPlacement: 3.0 } ] };
  ok("parlay loses if any leg loses", settleBet(parlay, r, "NONE").status === "lost");
  const voidParlay = { stake: 100, legs: [
    { sel: { type: "atLeastOne", playerId: "p1", market: "goals" }, oddsAtPlacement: 2.0 },
    { sel: { type: "firstGoalscorer", playerId: "p2" }, oddsAtPlacement: 5.0 } ] };
  const vp = settleBet(voidParlay, r, "NONE");
  ok("void leg collapses to 1.0 (200 not 1000)", vp.status === "won" && vp.payout === 200);
}

// ---- buildMatch integration ----
{
  const players = {};
  ["ST", "W", "CM", "CB", "GK"].forEach((pos, i) => { const p = mkP("soccer", pos, 8, { goals: 4, assists: 3 }); p.id = "s" + i; players[p.id] = p; });
  const m = buildMatch({ name: "T", sport: "soccer", mode: "unknownOpponent", lineupPlayerIds: Object.keys(players) }, players, C);
  ok("soccer match builds selections", m.selections.length > 10);
  ok("first goalscorer market present", m.selections.some((s) => s.type === "firstGoalscorer"));
  ok("goal-or-assist combo present", m.selections.some((s) => s.market === "goalOrAssist"));

  const bb = {};
  ["PG", "SG", "C"].forEach((pos, i) => { const p = mkP("basketball", pos, 10, { points: 150 }); p.id = "a" + i; bb[p.id] = p; });
  const bbB = {};
  ["PG", "SG", "C"].forEach((pos, i) => { const p = mkP("basketball", pos, 10, { points: 140 }); p.id = "b" + i; bbB[p.id] = p; });
  const allBB = { ...bb, ...bbB };
  const m2 = buildMatch({ name: "H2H", sport: "basketball", mode: "twoTeams", lineupPlayerIds: Object.keys(bb), lineupBPlayerIds: Object.keys(bbB), teamAName: "A", teamBName: "B" }, allBB, C);
  const ml = m2.selections.filter((s) => s.type === "moneyline");
  ok("basketball two-team moneyline is 2-way", ml.length === 2);

  const soc2 = buildMatch({ name: "H2H", sport: "soccer", mode: "twoTeams", lineupPlayerIds: ["s0", "s1"], lineupBPlayerIds: ["s2", "s3"], teamAName: "A", teamBName: "B" }, players, C);
  ok("soccer two-team moneyline is 3-way (has draw)", soc2.selections.filter((s) => s.type === "moneyline").length === 3);
}

// ---- new soccer & team-level markets ----
{
  // sub-goal markets exist in the registry
  ok("soccer has header/freekick/penalty/outsideBox markets",
    ["headers", "freeKicks", "penalties", "outsideBox"].every((m) => SPORTS.soccer.markets.includes(m)));

  const r = { a1: { goals: 2 }, a2: { goals: 1 }, b1: { goals: 0 }, b2: { goals: 0 } };
  ok("teamTotal over (A scored 3 > 2.5)", legResult({ type: "teamTotal", ids: ["a1", "a2"], side: "over", line: 2.5 }, r) === "won");
  ok("teamTotal under (B scored 0 < 1.5)", legResult({ type: "teamTotal", ids: ["b1", "b2"], side: "under", line: 1.5 }, r) === "won");
  ok("matchTotal over (3 total > 2.5)", legResult({ type: "teamTotal", ids: null, side: "over", line: 2.5 }, r) === "won");
  ok("clean sheet wins when opp scores 0", legResult({ type: "cleanSheet", oppIds: ["b1", "b2"] }, r) === "won");
  ok("clean sheet loses when opp scores", legResult({ type: "cleanSheet", oppIds: ["a1", "a2"] }, r) === "lost");
  ok("correct score wins on exact 3-0", legResult({ type: "correctScore", aIds: ["a1", "a2"], bIds: ["b1", "b2"], score: { a: 3, b: 0 } }, r) === "won");
  ok("correct score loses on wrong line", legResult({ type: "correctScore", aIds: ["a1", "a2"], bIds: ["b1", "b2"], score: { a: 2, b: 1 } }, r) === "lost");

  // buildMatch generates team markets for a two-team soccer game
  const pl = {};
  ["ST", "AM", "CB", "GK"].forEach((pos, i) => { const p = mkP("soccer", pos, 8, { goals: 4 }); p.id = "x" + i; pl[p.id] = p; });
  ["ST", "W", "CB", "GK"].forEach((pos, i) => { const p = mkP("soccer", pos, 8, { goals: 3 }); p.id = "y" + i; pl[p.id] = p; });
  const tm = buildMatch({ name: "T", sport: "soccer", mode: "twoTeams", teamAName: "A", teamBName: "B", lineupPlayerIds: ["x0", "x1", "x2", "x3"], lineupBPlayerIds: ["y0", "y1", "y2", "y3"] }, pl, C);
  ok("two-team soccer has team totals", tm.selections.some((s) => s.type === "teamTotal"));
  ok("two-team soccer has clean sheets", tm.selections.filter((s) => s.type === "cleanSheet").length === 2);
  ok("two-team soccer has correct-score market", tm.selections.some((s) => s.type === "correctScore"));
}

  // ---- my team plays (single team vs unknown opponent) ----
  const mtPlayers = {};
  ["ST", "AM", "CB", "GK"].forEach((pos, i) => { const p = mkP("soccer", pos, 8, { goals: 5 }); p.id = "mt" + i; mtPlayers[p.id] = p; });
  const mt = buildMatch({ name: "Reds", sport: "soccer", mode: "myTeam", teamAName: "Reds", lineupPlayerIds: ["mt0", "mt1", "mt2", "mt3"] }, mtPlayers, C);
  ok("myTeam has team-result market", mt.selections.filter((s) => s.type === "teamResult").length === 3);
  ok("myTeam team total settles by entered score", mt.selections.some((s) => s.type === "teamTotal" && s.scoreKey === "__ourScore"));
  // exact-score market for myTeam settles off the final score you enter
  const mtCS = mt.selections.filter((s) => s.type === "correctScore");
  ok("myTeam offers exact-score lines", mtCS.length > 0 && mtCS.every((s) => s.scoreKeys));
  ok("exact score wins only on the entered score", (() => {
    const s = mtCS[0];
    const rWin = { __ourScore: s.score.a, __oppScore: s.score.b };
    const rLose = { __ourScore: s.score.a + 1, __oppScore: s.score.b };
    return legResult(s, rWin) === "won" && legResult(s, rLose) === "lost";
  })());
  const mWin = mt.selections.find((s) => s.type === "teamResult" && s.side === "win");
  const mLoss = mt.selections.find((s) => s.type === "teamResult" && s.side === "loss");
  ok("win settles from final score", legResult(mWin, { __ourScore: 2, __oppScore: 1 }) === "won");
  ok("loss settles from final score", legResult(mLoss, { __ourScore: 0, __oppScore: 2 }) === "won");
  ok("win loses on a defeat", legResult(mWin, { __ourScore: 0, __oppScore: 2 }) === "lost");

  // ---- team records affect the line ----
  {
    const mk = (pos) => mkP("soccer", pos, 8, {});
    const A = {}, B = {}, ai = [], bi = [];
    ["ST", "AM", "CB", "GK"].forEach((pos) => { let p = mk(pos); p.id = "ta" + ai.length; A[p.id] = p; ai.push(p.id); p = mk(pos); p.id = "tb" + bi.length; B[p.id] = p; bi.push(p.id); });
    const pls = { ...A, ...B };
    const strong = { games: 8, wins: 7, draws: 0, losses: 1, gf: 24, ga: 6 };
    const weak = { games: 8, wins: 1, draws: 0, losses: 7, gf: 6, ga: 22 };
    const base = buildMatch({ name: "x", sport: "soccer", mode: "twoTeams", teamAName: "A", teamBName: "B", lineupPlayerIds: ai, lineupBPlayerIds: bi }, pls, C);
    const rec = buildMatch({ name: "x", sport: "soccer", mode: "twoTeams", teamAName: "A", teamBName: "B", lineupPlayerIds: ai, lineupBPlayerIds: bi, teamARecord: strong, teamBRecord: weak }, pls, C);
    const winOdds = (m) => m.selections.find((s) => s.type === "moneyline" && s.side === "A").odds;
    ok("equal rosters price ~even without record", approx(base.teamXg.lamA, base.teamXg.lamB, 1e-6));
    ok("strong record raises team xG", rec.teamXg.lamA > base.teamXg.lamA);
    ok("strong record shortens win odds", winOdds(rec) < winOdds(base));
    ok("record applies a game", applyGameToRecord(strong, 3, 1).games === 9 && applyGameToRecord(strong, 3, 1).wins === 8);
    ok("record reverts a game", revertGameFromRecord(applyGameToRecord(strong, 3, 1), 3, 1).gf === strong.gf);
  }

  // ---- goal sub-types can be parlayed together; real correlations still blocked ----
  {
    const leg = (m) => ({ playerId: "p1", sport: "soccer", market: m, type: "atLeastOne" });
    ok("header + free-kick allowed", !legsCorrelated(leg("headers"), leg("freeKicks")));
    ok("penalty + free-kick allowed", !legsCorrelated(leg("penalties"), leg("freeKicks")));
    ok("header + penalty allowed", !legsCorrelated(leg("headers"), leg("penalties")));
    ok("goals + header still blocked", legsCorrelated(leg("goals"), leg("headers")));
    ok("header + shots-on-target still blocked", legsCorrelated(leg("headers"), leg("shotsOnTarget")));
  }

  // ---- correlated same-game-parlay pricing (allowed, but odds shaved) ----
  {
    const a = { id: "a", playerId: "p1", sport: "soccer", market: "goals", type: "overUnder", side: "over", line: 1.5, odds: 4.0 };
    const b = { id: "b", playerId: "p1", sport: "soccer", market: "headers", type: "atLeastOne", odds: 3.0 };
    const c = { id: "c", playerId: "p2", sport: "soccer", market: "goals", type: "atLeastOne", odds: 2.5 };
    ok("correlated pair shaves the odds (<1)", parlayCorrelation([a, b]) < 1);
    ok("uncorrelated pair untouched (=1)", approx(parlayCorrelation([a, c]), 1, 1e-9));
    ok("single leg untouched", approx(parlayCorrelation([a]), 1, 1e-9));
    // settlement pays the shaved amount, not the naive product
    const bet = { stake: 50, legs: [{ sel: a, oddsAtPlacement: 4.0 }, { sel: b, oddsAtPlacement: 3.0 }] };
    const r = settleBet(bet, { p1: { goals: 2, headers: 1 } }, "NONE", null);
    ok("correlated parlay wins", r.status === "won");
    ok("payout is shaved below naive", r.payout < 50 * 12 && r.payout > 50);
  }

  // ---- team custom lines + baked conceded market (myTeam) ----
  {
    const mtP = {};
    ["ST", "AM", "CB", "GK"].forEach((pos, i) => { const p = mkP("soccer", pos, 8, {}); p.id = "tc" + i; mtP[p.id] = p; });
    const m = buildMatch({ name: "x", sport: "soccer", mode: "myTeam", teamAName: "Reds", lineupPlayerIds: Object.keys(mtP) }, mtP, C);
    ok("myTeam bakes a conceded O/U pair", m.selections.filter((s) => s.scoreKey === "__oppScore" && s.type === "teamTotal").length === 2);
    const over = teamCustomSel(m, "__ourScore", "over", 3.5, C);
    const conc = teamCustomSel(m, "__oppScore", "under", 2.5, C);
    const tot = teamCustomSel(m, "__matchScore", "over", 4.5, C);
    ok("team custom sels price", over.odds > 1 && conc.odds > 1 && tot.odds > 1);
    ok("our-score line settles from final score", legResult(over, { __ourScore: 4, __oppScore: 1 }) === "won");
    ok("conceded line settles from opponent score", legResult(conc, { __ourScore: 4, __oppScore: 1 }) === "won");
    ok("total-game line sums both scores", legResult(tot, { __ourScore: 4, __oppScore: 1 }) === "won" && legResult(tot, { __ourScore: 2, __oppScore: 1 }) === "lost");
    ok("over+under complementary", Math.abs((1 / over.odds) + (1 / teamCustomSel(m, "__ourScore", "under", 3.5, C).odds) - 1) < 0.02);
  }

  // ---- redundant combo legs blocked; straight goal + straight assist free ----
  {
    const ga = { playerId: "p1", sport: "soccer", market: "goalOrAssist", type: "atLeastOne", comboOf: ["goals", "assists"], odds: 1.5 };
    const g = { playerId: "p1", sport: "soccer", market: "goals", type: "atLeastOne", odds: 2.2 };
    const a = { playerId: "p1", sport: "soccer", market: "assists", type: "atLeastOne", odds: 2.8 };
    const g2 = { playerId: "p2", sport: "soccer", market: "goals", type: "atLeastOne", odds: 2.0 };
    ok("G+A x To Score is redundant", legsRedundant(ga, g));
    ok("G+A x To Assist is redundant", legsRedundant(ga, a));
    ok("straight goal x straight assist NOT redundant", !legsRedundant(g, a));
    ok("G+A x other player's goals NOT redundant", !legsRedundant(ga, g2));
    ok("goal x assist same player carries no haircut", Math.abs(parlayCorrelation([g, a]) - 1) < 1e-9);
  }

  // ---- contradiction detection ----
  {
    const scorer = (pid) => ({ playerId: pid, sport: "soccer", market: "goals", type: "atLeastOne", odds: 2.5, label: "To Score" });
    const u25 = { type: "teamTotal", side: "under", line: 2.5, ids: null, label: "Total Under 2.5" };
    ok("3 scorers bust Under 2.5", !!parlayContradiction([scorer("a"), scorer("b"), scorer("c"), u25]));
    ok("2 scorers + Under 2.5 allowed", !parlayContradiction([scorer("a"), scorer("b"), u25]));
    ok("over 1.5 counts as 2 guaranteed goals", !!parlayContradiction([{ playerId: "a", market: "goals", type: "overUnder", side: "over", line: 1.5 }, scorer("b"), u25]));
    ok("win + lose blocked", !!parlayContradiction([{ type: "teamResult", side: "win", label: "w" }, { type: "teamResult", side: "loss", label: "l" }]));
    ok("two first scorers blocked", !!parlayContradiction([{ type: "firstGoalscorer", playerId: "a" }, { type: "firstGoalscorer", playerId: "b" }]));
    ok("clean sheet + opposing scorer blocked", !!parlayContradiction([{ type: "cleanSheet", oppIds: ["z"], label: "cs" }, scorer("z")]));
    ok("over/under same band blocked", !!parlayContradiction([{ playerId: "a", market: "goals", type: "overUnder", side: "over", line: 2.5 }, { playerId: "a", market: "goals", type: "overUnder", side: "under", line: 1.5 }]));
    ok("normal 2-player parlay fine", !parlayContradiction([scorer("a"), { playerId: "b", market: "assists", type: "atLeastOne" }]));
  }

  // ---- featured parlays + boosted payouts ----
  {
    const P = {};
    ["ST", "AM", "W", "CB"].forEach((pos, i) => { const p = mkP("soccer", pos, 8, { goals: 4 }); p.id = "fp" + i; P[p.id] = p; });
    const m = buildMatch({ name: "x", sport: "soccer", mode: "unknownOpponent", lineupPlayerIds: Object.keys(P) }, P, C);
    ok("match generates 3 featured parlays", (m.featured || []).length === 3);
    ok("featured legs are distinct players", m.featured.every((f) => {
      const pids = f.selIds.map((id) => m.selections.find((s) => s.id === id).playerId);
      return new Set(pids).size === pids.length;
    }));
    ok("featured odds boosted by mult", m.featured.every((f) => Math.abs(f.odds - f.origOdds * f.mult) < 1e-9));
    const legs = [{ sel: { playerId: "x", market: "goals", type: "atLeastOne", odds: 2 }, oddsAtPlacement: 2 }];
    const plain = settleBet({ stake: 100, legs }, { x: { goals: 1 } }, "NONE", null);
    const boosted = settleBet({ stake: 100, legs, boostMult: 1.3 }, { x: { goals: 1 } }, "NONE", null);
    ok("boostMult multiplies winning payout", Math.abs(boosted.payout - plain.payout * 1.3) < 1e-9);
    ok("boostMult doesn't rescue a loser", settleBet({ stake: 100, legs, boostMult: 1.3 }, { x: { goals: 0 } }, "NONE", null).payout === 0);
  }

  // ---- leagueStats: season filtering + superlatives ----
  {
    const users = { a: { name: "A" }, b: { name: "B" } };
    const leg = (pn) => ({ sel: { playerName: pn } });
    const bets = {
      w1: { userId: "a", season: 1, status: "won", stake: 50, payout: 150, placedAt: 1, legs: [leg("Sam")] },
      w2: { userId: "a", season: 1, status: "won", stake: 50, payout: 120, placedAt: 2, legs: [leg("Sam")] },
      l1: { userId: "a", season: 1, status: "lost", stake: 50, payout: 0, placedAt: 3, legs: [leg("Max")] },
      w3: { userId: "a", season: 2, status: "won", stake: 100, payout: 400, placedAt: 4, legs: [leg("Sam")] },
      v1: { userId: "a", season: 2, status: "void", stake: 20, payout: 20, placedAt: 5, legs: [leg("Sam")] },
      b1: { userId: "b", season: 1, status: "lost", stake: 80, payout: 0, placedAt: 6, legs: [leg("Joe")] },
    };
    const s1 = leagueStats(bets, users, { season: 1 });
    const a1 = s1.find((r) => r.name === "A");
    ok("season1 win rate 2/3", Math.abs(a1.winRate - 2 / 3) < 1e-9);
    ok("season1 best streak 2", a1.bestStreak === 2);
    ok("season1 biggest win 100", a1.biggestWin === 100);
    ok("season1 fav player Sam", a1.favPlayer === "Sam");
    ok("season1 profit 120", a1.profit === 120);
    const s2 = leagueStats(bets, users, { season: 2 });
    ok("season2 excludes void (1 bet)", s2.find((r) => r.name === "A").bets === 1);
    const all = leagueStats(bets, users, { season: "all" });
    ok("all-time A has 4 bets (void excluded)", all.find((r) => r.name === "A").bets === 4);
    ok("all-time ranked by profit", all[0].profit >= all[all.length - 1].profit);
  }

  // ---- playerBetStats ----
  {
    const players = { p1: { position: "ST", sport: "soccer" }, p2: { position: "GK", sport: "soccer" } };
    const L = (id, nm) => ({ sel: { playerId: id, playerName: nm } });
    const bets = {
      b1: { season:1, status:"won", stake:60, legs:[L("p1","Sam")] },
      b2: { season:1, status:"lost", stake:40, legs:[L("p1","Sam")] },
      b3: { season:1, status:"won", stake:50, legs:[L("p1","Sam"), L("p2","Kev")] },
      v:  { season:1, status:"void", stake:20, legs:[L("p1","Sam")] },
    };
    const s1 = playerBetStats(bets, players, { season: 1 });
    ok("most-backed is Sam with 3", s1[0].name === "Sam" && s1[0].backed === 3);
    ok("void excluded from player counts", s1[0].backed === 3);
    ok("Sam hit rate 2/3", Math.abs(s1[0].hitRate - 2/3) < 1e-9);
    ok("player carries position", s1[0].position === "ST");
  }

console.log(`\n${passed} passed, ${failed} failed.`);
process.exit(failed ? 1 : 0);
