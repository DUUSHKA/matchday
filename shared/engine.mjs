/* MatchdayBets odds engine — pure, framework-agnostic. Auto-extracted; client + server + tests share this. */

export const SPORTS = {
  soccer: {
    id: "soccer", label: "Soccer", hasDraw: true,
    positions: { ST: "Striker", W: "Winger", AM: "Attacking Mid", CM: "Central Mid", FB: "Fullback", CB: "Center Back", GK: "Goalkeeper" },
    markets: ["goals", "headers", "freeKicks", "penalties", "outsideBox", "assists", "shots", "shotsOnTarget", "tackles", "interceptions", "saves", "yellowCards"],
    mlabel: { goals: "Goals", headers: "Headed Goals", freeKicks: "Free-kick Goals", penalties: "Penalty Goals", outsideBox: "Goals Outside Box", assists: "Assists", shots: "Shots", shotsOnTarget: "Shots on Target", tackles: "Tackles", interceptions: "Interceptions", saves: "Saves", yellowCards: "Yellow Cards", goalOrAssist: "Goals + Assists" },
    short: { goals: "Goals", headers: "Headers", freeKicks: "FK goals", penalties: "Pens", outsideBox: "Outside box", assists: "Assists", shots: "Shots", shotsOnTarget: "On Target", tackles: "Tackles", interceptions: "Intercep.", saves: "Saves", yellowCards: "Yellows" },
    // yes/no (≥1) markets and their button label; everything else is over/under
    yesNo: { goals: "To Score", headers: "Header Goal", freeKicks: "Free-kick Goal", penalties: "Penalty Goal", outsideBox: "Goal Outside Box", assists: "To Assist", yellowCards: "To Be Booked" },
    // derived per-player yes/no markets that combine several stats
    comboMarkets: [{ id: "goalOrAssist", label: "Goal or Assist", markets: ["goals", "assists"] }],
    // conditions offered in the multi-player "Either" builder
    eitherConditions: [
      { id: "score", label: "to score", markets: ["goals"] },
      { id: "ga", label: "for a goal or assist", markets: ["goals", "assists"] },
    ],
    scoreMarket: "goals", attackMarket: "goals", defenseMarkets: ["tackles", "interceptions", "saves"],
    offenseMarkets: ["goals", "headers", "freeKicks", "penalties", "outsideBox", "assists", "shots", "shotsOnTarget"],
    // each goal sub-type correlates with "to score" / shots (scoring a header IS a
    // goal), but the sub-types are alternatives, not correlated with each other —
    // so header + free-kick + penalty can be parlayed together.
    correlatedGroups: [
      ["goals", "shots", "shotsOnTarget", "headers"],
      ["goals", "shots", "shotsOnTarget", "freeKicks"],
      ["goals", "shots", "shotsOnTarget", "penalties"],
      ["goals", "shots", "shotsOnTarget", "outsideBox"],
    ],
    formMarkets: ["goals", "assists", "shots", "shotsOnTarget"],
    firstScorerLabel: "First Goalscorer", firstScorerVoid: "Refunded if no goals are scored.",
    teamProjLabel: "expected goals",
    // team-level markets (match totals, correct score, clean sheet) for two-team games
    teamMarkets: true,
    baselines: {
      ST: { goals: 0.45, headers: 0.12, freeKicks: 0.03, penalties: 0.07, outsideBox: 0.07, assists: 0.20, shots: 3.0, shotsOnTarget: 1.40, tackles: 0.6, interceptions: 0.3, saves: 0.0, yellowCards: 0.12 },
      W:  { goals: 0.30, headers: 0.03, freeKicks: 0.04, penalties: 0.02, outsideBox: 0.07, assists: 0.30, shots: 2.0, shotsOnTarget: 0.90, tackles: 1.0, interceptions: 0.6, saves: 0.0, yellowCards: 0.15 },
      AM: { goals: 0.25, headers: 0.03, freeKicks: 0.06, penalties: 0.05, outsideBox: 0.09, assists: 0.30, shots: 1.5, shotsOnTarget: 0.70, tackles: 1.2, interceptions: 0.8, saves: 0.0, yellowCards: 0.18 },
      CM: { goals: 0.12, headers: 0.02, freeKicks: 0.03, penalties: 0.02, outsideBox: 0.06, assists: 0.18, shots: 0.8, shotsOnTarget: 0.35, tackles: 2.5, interceptions: 1.6, saves: 0.0, yellowCards: 0.32 },
      FB: { goals: 0.05, headers: 0.01, freeKicks: 0.01, penalties: 0.01, outsideBox: 0.02, assists: 0.15, shots: 0.5, shotsOnTarget: 0.20, tackles: 2.2, interceptions: 1.8, saves: 0.0, yellowCards: 0.30 },
      CB: { goals: 0.04, headers: 0.07, freeKicks: 0.005, penalties: 0.01, outsideBox: 0.01, assists: 0.05, shots: 0.4, shotsOnTarget: 0.18, tackles: 2.0, interceptions: 2.0, saves: 0.0, yellowCards: 0.30 },
      GK: { goals: 0.005, headers: 0.001, freeKicks: 0.0, penalties: 0.005, outsideBox: 0.0, assists: 0.02, shots: 0.0, shotsOnTarget: 0.0, tackles: 0.1, interceptions: 0.1, saves: 4.0, yellowCards: 0.05 },
    },
  },
  basketball: {
    id: "basketball", label: "Basketball", hasDraw: false,
    positions: { PG: "Point Guard", SG: "Shooting Guard", SF: "Small Forward", PF: "Power Forward", C: "Center" },
    markets: ["points", "rebounds", "assists", "threes", "steals", "blocks", "turnovers"],
    mlabel: { points: "Points", rebounds: "Rebounds", assists: "Assists", threes: "3-Pointers Made", steals: "Steals", blocks: "Blocks", turnovers: "Turnovers" },
    short: { points: "Pts", rebounds: "Reb", assists: "Ast", threes: "3PM", steals: "Stl", blocks: "Blk", turnovers: "TO" },
    yesNo: {}, // basketball props are all over/under lines
    comboMarkets: [],
    eitherConditions: [{ id: "three", label: "to hit a three", markets: ["threes"] }],
    scoreMarket: "points", attackMarket: "points", defenseMarkets: ["steals", "blocks"],
    offenseMarkets: ["points", "assists", "threes", "rebounds"],
    correlatedGroups: [["points", "threes"], ["rebounds", "blocks"]],
    formMarkets: ["points", "rebounds", "assists", "threes"],
    firstScorerLabel: "First Basket", firstScorerVoid: "Refunded if the player's team is shut out.",
    teamProjLabel: "projected points",
    baselines: {
      PG: { points: 16, rebounds: 4.0, assists: 7.0, threes: 2.0, steals: 1.4, blocks: 0.3, turnovers: 2.6 },
      SG: { points: 18, rebounds: 4.0, assists: 4.0, threes: 2.4, steals: 1.2, blocks: 0.4, turnovers: 1.8 },
      SF: { points: 15, rebounds: 6.0, assists: 4.0, threes: 1.8, steals: 1.1, blocks: 0.6, turnovers: 1.6 },
      PF: { points: 14, rebounds: 9.0, assists: 3.0, threes: 1.0, steals: 0.8, blocks: 1.0, turnovers: 1.6 },
      C:  { points: 13, rebounds: 11.0, assists: 2.5, threes: 0.4, steals: 0.6, blocks: 1.6, turnovers: 1.5 },
    },
  },
};
export const SPORT_IDS = Object.keys(SPORTS);

// convenience accessors keyed off a player's own sport
export const sportOf = (player) => SPORTS[player.sport] || SPORTS.soccer;
export const baseOf = (player, market) => sportOf(player).baselines[player.position][market];

export const DEFAULT_CONFIG = { k: 1, alpha: 0.5, w: 0.55, margin: 0, standardMatchMinutes: 60, lineMode: "harsh" };
export const PROB_MIN = 0.005, PROB_MAX = 0.995;
export const START_BALANCE = 1000;

export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export const factorial = (n) => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; };
export const poissonPmf = (kk, lam) => (Math.pow(lam, kk) * Math.exp(-lam)) / factorial(kk);
export const pAtLeastOne = (lam) => 1 - Math.exp(-lam);
export const pTwoPlus = (lam) => 1 - Math.exp(-lam) * (1 + lam);
export const pOver = (line, lam) => { // P(X > line) for a .5 line
  const n = Math.floor(line); let cdf = 0;
  for (let i = 0; i <= n; i++) cdf += poissonPmf(i, lam);
  return 1 - cdf;
};
// standard normal CDF (for high-scoring moneylines where draws don't occur)
export const normalCdf = (z) => {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
};

// Step 2 — talent (blend baseline with real stats, low stubbornness k)
export const talentLambda = (baseline, totalEvents, gamesPlayed, k) =>
  (baseline * k + totalEvents) / (k + gamesPlayed);
// Step 4 — combine talent + recent form
export const finalLambda = (talent, recent, w) => (1 - w) * talent + w * recent;

// Optional mode multipliers (known opponent + practice duration), then duration scale
export function pricedLambda(lam, market, opponent, durationRatio, sp) {
  let out = lam;
  if (opponent) {
    const def = clamp(opponent.defense, 0.5, 2.0);
    const att = clamp(opponent.attack, 0.5, 2.0);
    if (sp.offenseMarkets.includes(market)) out = out / def;
    else if (sp.defenseMarkets.includes(market)) out = out * att;
  }
  return out * durationRatio;
}

// Step 6 — probability → fair decimal odds (no margin by default)
export const probToOdds = (p, margin) => 1 / (clamp(p, PROB_MIN, PROB_MAX) * (1 + margin));

// auto over/under line: pick the .5 line whose P(over) is closest to a target.
// Lower target = higher line = harsher (Over is tougher, pays longer).
export const LINE_TARGET = { even: 0.50, standard: 0.42, harsh: 0.33 };
export function bestLine(lam, lineMode = "standard") {
  const target = LINE_TARGET[lineMode] ?? 0.42;
  const maxN = Math.max(14, Math.ceil(lam * 2) + 6); // scale for high-count sports
  let best = 0.5, bestDiff = Infinity;
  for (let n = 0; n <= maxN; n++) {
    const line = n + 0.5;
    const d = Math.abs(pOver(line, lam) - target);
    if (d < bestDiff) { bestDiff = d; best = line; }
  }
  return best;
}

// --- team strength (derived from player stats) ---------------------------
export const teamScoreLambda = (players, config, sp) =>
  players.reduce((s, p) => s + lambdaForMarket(p, sp.scoreMarket, config), 0);

// --- team record (its own win/loss + goals for/against history) -----------
const TEAM_K = 3; // games before a team's record gets ~50% of the weight
export const teamRates = (rec) => {
  const g = rec?.games || 0;
  if (!g) return { games: 0, gfRate: null, gaRate: null, winRate: null };
  return { games: g, gfRate: rec.gf / g, gaRate: rec.ga / g, winRate: rec.wins / g };
};
const recordWeight = (games) => (games || 0) / ((games || 0) + TEAM_K);
// "I score about as much as my goals-for average and the opponent's goals-against average"
const recLam = (myGf, oppGa) => {
  const xs = [myGf, oppGa].filter((x) => x != null);
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
};
export const blankRecord = () => ({ games: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 });
export function applyGameToRecord(rec, gf, ga) {
  const r = rec || blankRecord();
  const res = gf > ga ? "wins" : gf < ga ? "losses" : "draws";
  return { games: r.games + 1, wins: r.wins + (res === "wins"), draws: r.draws + (res === "draws"), losses: r.losses + (res === "losses"), gf: r.gf + gf, ga: r.ga + ga };
}
export function revertGameFromRecord(rec, gf, ga) {
  const r = rec || blankRecord();
  const res = gf > ga ? "wins" : gf < ga ? "losses" : "draws";
  return { games: Math.max(0, r.games - 1), wins: Math.max(0, r.wins - (res === "wins")), draws: Math.max(0, r.draws - (res === "draws")), losses: Math.max(0, r.losses - (res === "losses")), gf: Math.max(0, r.gf - gf), ga: Math.max(0, r.ga - ga) };
}
// goals for/against for a team in a settled match (twoTeams or myTeam only)
export function teamGameScore(match, results, side) {
  const sp = SPORTS[match.sport || "soccer"];
  const sum = (ids) => (ids || []).reduce((s, pid) => s + Number(results[pid]?.[sp.scoreMarket] || 0), 0);
  if (match.mode === "twoTeams") {
    const a = sum(match.lineupPlayerIds), b = sum(match.lineupBPlayerIds);
    return side === "A" ? { gf: a, ga: b } : { gf: b, ga: a };
  }
  if (match.mode === "myTeam" && side === "A") return { gf: Number(results.__ourScore || 0), ga: Number(results.__oppScore || 0) };
  return null;
}

// Defensive rating → multiplier on the OPPONENT's scoring. A team whose
// defensive markets run above lineup baseline is harder to score against (<1).
export function teamDefenseMult(players, config, sp) {
  let actual = 0, baseline = 0;
  players.forEach((p) => {
    sp.defenseMarkets.forEach((m) => {
      actual += lambdaForMarket(p, m, config);
      baseline += sp.baselines[p.position][m];
    });
  });
  if (actual <= 0 || baseline <= 0) return 1;
  return clamp(baseline / actual, 0.6, 1.6);
}
// Attacking rating → multiplier on the opponent's defensive markets.
export function teamAttackMult(players, config, sp) {
  let actual = 0, baseline = 0;
  players.forEach((p) => {
    actual += lambdaForMarket(p, sp.attackMarket, config);
    baseline += sp.baselines[p.position][sp.attackMarket];
  });
  if (baseline <= 0) return 1;
  return clamp(actual / baseline, 0.6, 1.6);
}

// 1X2 outcome from two team score rates (independent Poisson). For draw sports
// (soccer) the tie has real mass; for no-draw sports (basketball) the tie is
// split via a normal approximation and folded into the two win probabilities.
export function winProbs(lamA, lamB, hasDraw) {
  if (!hasDraw) {
    const z = (lamA - lamB) / Math.sqrt(lamA + lamB || 1);
    const pA = normalCdf(z);
    return { pA, pD: 0, pB: 1 - pA };
  }
  const maxG = Math.min(40, Math.ceil(lamA + lamB) + 12);
  let pA = 0, pD = 0, pB = 0;
  for (let i = 0; i <= maxG; i++)
    for (let j = 0; j <= maxG; j++) {
      const pr = poissonPmf(i, lamA) * poissonPmf(j, lamB);
      if (i > j) pA += pr; else if (i === j) pD += pr; else pB += pr;
    }
  return { pA, pD, pB };
}

export function moneylineSel(side, label, teamName, prob, config) {
  return {
    id: `s_${++SEL_SEQ}`, type: "moneyline", side, market: "result",
    playerId: null, playerName: null, team: null, line: null, teamName,
    probability: clamp(prob, PROB_MIN, PROB_MAX),
    odds: probToOdds(prob, config.margin), label,
  };
}

// A news story can move a player's expected output — hurt, hungover, working
// late. `newsEffect` is a percentage (e.g. -30 or +15) held on the player and
// applied here, so every market they appear in re-prices consistently.
export const NEWS_EFFECT_MAX = 60;
export const newsMultiplier = (player) => {
  const pct = Number(player?.newsEffect || 0);
  if (!pct) return 1;
  const capped = clamp(pct, -NEWS_EFFECT_MAX, NEWS_EFFECT_MAX);
  return 1 + capped / 100;
};

export const lambdaForMarket = (player, market, config) => {
  const b = baseOf(player, market);
  const t = talentLambda(b, player.stats[market].totalEvents, player.gamesPlayed, config.k);
  return finalLambda(t, player.stats[market].lambdaRecent, config.w) * newsMultiplier(player);
};

export function selLabel(sp, type, market, side, line) {
  if (type === "atLeastOne") return sp.yesNo[market] || `1+ ${sp.mlabel[market]}`;
  if (type === "firstGoalscorer") return sp.firstScorerLabel;
  if (type === "overUnder") return `${side === "over" ? "Over" : "Under"} ${line} ${sp.mlabel[market]}`;
  return market;
}

export let SEL_SEQ = 0;
export function makeSel(player, market, type, side, line, prob, config) {
  const sp = sportOf(player);
  return {
    id: `s_${++SEL_SEQ}`,
    playerId: player.id, playerName: player.name, position: player.position, sport: player.sport,
    market, type, side: side || null, line: line ?? null,
    probability: clamp(prob, PROB_MIN, PROB_MAX),
    odds: probToOdds(prob, config.margin),
    label: selLabel(sp, type, market, side, line),
  };
}

// Two parlay legs on the same player are positively correlated if they share a
// market or fall in the same sport-defined correlation group (e.g. points+threes).
export function legsCorrelated(a, b) {
  if (a.type === "moneyline" || b.type === "moneyline") return false;
  if (!a.playerId || a.playerId !== b.playerId) return false;
  if (a.market === b.market) return true;
  const sp = SPORTS[a.sport || "soccer"];
  return (sp.correlatedGroups || []).some((g) => g.includes(a.market) && g.includes(b.market));
}

// ---- contradiction detection -------------------------------------------------
// Some parlays aren't just correlated — they're logically IMPOSSIBLE, e.g.
// "Under 2.5 total goals" + three different players each to score (three
// scorers means at least 3 goals). These are blocked outright.
const GOAL_FAMILY = ["goals", "headers", "freeKicks", "penalties", "outsideBox"];

// The minimum number of goals a player is GUARANTEED to score if a leg wins.
function legMinGoals(sel) {
  if (!sel.playerId) return 0;
  if (sel.type === "firstGoalscorer") return 1;
  if (sel.type === "atLeastOne" && !sel.comboOf && GOAL_FAMILY.includes(sel.market)) return 1;
  if (sel.type === "overUnder" && sel.side === "over" && sel.market === "goals") return Math.ceil(sel.line);
  return 0; // assists/combos imply a team goal but not THIS player's — stay conservative
}

// Returns a human-readable reason if the legs can't all win together, else null.
export function parlayContradiction(sels) {
  // per-player guaranteed goals (max across that player's legs)
  const minBy = {};
  sels.forEach((s) => {
    const m = legMinGoals(s);
    if (m > 0) minBy[s.playerId] = Math.max(minBy[s.playerId] || 0, m);
  });
  const sumMin = (filter) => Object.entries(minBy).reduce((t, [pid, m]) => t + (filter(pid) ? m : 0), 0);

  for (const t of sels) {
    // Under on a team/game total vs guaranteed scorer goals
    if (t.type === "teamTotal" && t.side === "under" && t.scoreKey !== "__oppScore") {
      const min = t.ids ? sumMin((pid) => t.ids.includes(pid)) : sumMin(() => true);
      if (min > t.line) return `Your scorer picks guarantee at least ${min} goals, which busts "${t.label}"`;
    }
    // clean sheet vs an opposing scorer
    if (t.type === "cleanSheet" && t.oppIds) {
      const scorer = Object.keys(minBy).find((pid) => minBy[pid] >= 1 && t.oppIds.includes(pid));
      if (scorer) return `"${t.label}" can't win if an opposing player scores`;
    }
    // correct score vs guaranteed goals per side
    if (t.type === "correctScore") {
      if (sumMin((pid) => (t.aIds || []).includes(pid)) > t.score.a || sumMin((pid) => (t.bIds || []).includes(pid)) > t.score.b)
        return `Your scorer picks guarantee more goals than the ${t.score.a}\u2013${t.score.b} correct score allows`;
    }
  }

  // mutually exclusive pairs + impossible over/under bands on the same number
  const totalKey = (s) => s.scoreKey || (s.ids ? "ids:" + s.ids.slice().sort().join(",") : "match");
  for (let i = 0; i < sels.length; i++) for (let j = i + 1; j < sels.length; j++) {
    const a = sels[i], b = sels[j];
    if (a.type === "moneyline" && b.type === "moneyline" && a.side !== b.side)
      return "Two different match results can't both win";
    if (a.type === "teamResult" && b.type === "teamResult" && a.side !== b.side)
      return "Two different match results can't both win";
    if (a.type === "firstGoalscorer" && b.type === "firstGoalscorer" && a.playerId !== b.playerId)
      return "Only one player can score first";
    if (a.type === "correctScore" && b.type === "correctScore" && (a.score.a !== b.score.a || a.score.b !== b.score.b))
      return "Two different correct scores can't both win";
    // correct score implies a result — check against moneyline picks
    const cs = a.type === "correctScore" ? a : b.type === "correctScore" ? b : null;
    const ml = a.type === "moneyline" ? a : b.type === "moneyline" ? b : null;
    if (cs && ml) {
      const implied = cs.score.a > cs.score.b ? "A" : cs.score.a < cs.score.b ? "B" : "draw";
      if (ml.side !== implied) return `${cs.score.a}\u2013${cs.score.b} implies a different match result than "${ml.label}"`;
    }
    // over L1 + under L2 on the same number is impossible when L1 >= L2
    const band = (x, y, key) => x.side === "over" && y.side === "under" && key(x) === key(y) && x.line >= y.line;
    if (a.type === "overUnder" && b.type === "overUnder" && a.playerId === b.playerId && a.market === b.market) {
      if (band(a, b, () => 1) || band(b, a, () => 1))
        return `Over and Under on the same number can't both win`;
    }
    if (a.type === "teamTotal" && b.type === "teamTotal") {
      if (band(a, b, totalKey) || band(b, a, totalKey))
        return `Over and Under on the same total can't both win`;
    }
  }
  return null;
}

// Two legs are REDUNDANT (blocked outright, not just haircut) when one is a
// combo market that already contains the other — e.g. "Goal or Assist" with
// "To Score" or "To Assist" on the same player: if the contained leg hits, the
// combo hits automatically, so stacking them would be free odds. Straight
// goals + straight assists are different events and combine freely.
export function legsRedundant(a, b) {
  if (!a.playerId || a.playerId !== b.playerId) return false;
  if (!a.comboOf && !b.comboOf) return false;
  const setA = a.comboOf || [a.market];
  const setB = b.comboOf || [b.market];
  return setA.some((m) => setB.includes(m));
}

// Same-game-parlay correlation pricing. Real sportsbooks let you combine
// positively-correlated legs (e.g. "2+ goals" + "scores a header") but shrink the
// payout, because the joint probability is higher than the product of the singles.
// Using the standard SGP correlation identity:
//   ρ = [P(AB) − pA·pB] / √[pA(1−pA)·pB(1−pB)]   ⇒   P(AB) = pA·pB + ρ·√(…)
// The combined odds are scaled by ∏ over correlated pairs of (pA·pB)/P(AB) ≤ 1.
export const CORR_RHO = 0.35; // assumed positive correlation strength for related legs (gentle trim)
export function parlayCorrelation(sels) {
  let factor = 1;
  for (let i = 0; i < sels.length; i++) {
    for (let j = i + 1; j < sels.length; j++) {
      if (!legsCorrelated(sels[i], sels[j])) continue;
      const pA = 1 / sels[i].odds, pB = 1 / sels[j].odds;
      const cov = CORR_RHO * Math.sqrt(pA * (1 - pA) * pB * (1 - pB));
      const indep = pA * pB;
      const pAB = clamp(indep + cov, indep, Math.min(pA, pB) * 0.99);
      if (pAB > 0) factor *= indep / pAB; // ≤ 1, shrinks the parlay odds
    }
  }
  return factor;
}

// Build a multi-player "either" selection — wins if ANY chosen player hits the
// condition. Combined P(at least one) = 1 − Π(1 − p_i).
export function eitherSel(players, cond, lambdas, config, sport) {
  const prob = 1 - players.reduce((acc, p) => {
    const lam = cond.markets.reduce((s, m) => s + (lambdas[p.id]?.[m] || 0), 0);
    return acc * (1 - pAtLeastOne(lam));
  }, 1);
  const ids = players.map((p) => p.id).slice().sort();
  const names = players.map((p) => p.name.split(" ").slice(-1)[0]).join(" / ");
  return {
    id: `either_${cond.id}_${ids.join("-")}`, type: "either", condId: cond.id,
    playerIds: players.map((p) => p.id), condMarkets: cond.markets, condLabel: cond.label,
    market: "either", side: null, line: null, sport,
    probability: clamp(prob, PROB_MIN, PROB_MAX), odds: probToOdds(prob, config.margin),
    label: `Either ${names} ${cond.label}`,
  };
}

// Build a custom over/under selection from a stored λ and a user-chosen line.
export function customSel(player, market, side, line, lam, config) {
  const sp = sportOf(player);
  const combo = (sp.comboMarkets || []).find((c) => c.id === market);
  const po = pOver(line, lam);
  const prob = side === "over" ? po : 1 - po;
  return {
    id: `c_${player.id}_${market}_${side}_${line}`,
    playerId: player.id, playerName: player.name, position: player.position, sport: player.sport,
    market, type: "overUnder", side, line,
    ...(combo ? { comboOf: combo.markets } : {}),
    probability: clamp(prob, PROB_MIN, PROB_MAX),
    odds: probToOdds(prob, config.margin),
    label: `${side === "over" ? "Over" : "Under"} ${line} ${sp.mlabel[market] || (combo ? combo.label : market)}`,
    custom: true,
  };
}

// Custom over/under line on a TEAM number in a "my team plays" match:
// our score (__ourScore), goals conceded (__oppScore), or the whole game
// (__matchScore). Priced from the match's stored expected-score lambdas, so the
// client preview and the server's authoritative pricing always agree.
export function teamCustomSel(match, scoreKey, side, line, config) {
  const xg = match.teamXg;
  if (!xg) return null;
  const lam = scoreKey === "__ourScore" ? xg.lamA : scoreKey === "__oppScore" ? xg.lamB : xg.lamA + xg.lamB;
  const sp = SPORTS[match.sport || "soccer"];
  const word = sp.scoreMarket === "points" ? "points" : "goals";
  const name = scoreKey === "__ourScore" ? `${match.teamAName || "Our"} ${word}`
    : scoreKey === "__oppScore" ? `Conceded (opponent ${word})`
    : `Total game ${word}`;
  const po = pOver(line, lam);
  const prob = side === "over" ? po : 1 - po;
  return {
    id: `tc_${scoreKey}_${side}_${line}`,
    playerId: null, playerName: null, market: "team", type: "teamTotal",
    scoreKey, side, line, sport: match.sport,
    probability: clamp(prob, PROB_MIN, PROB_MAX),
    odds: probToOdds(prob, config.margin),
    label: `${name} ${side === "over" ? "Over" : "Under"} ${line}`,
    customTeam: true,
  };
}

// Super Boost: one random player prop per match gets its odds multiplied, with a
// capped stake. Lives in the engine section so client + server agree.
export const BOOST_MULT = 1.6, BOOST_MAX_STAKE = 1000;
export const FEATURED_MULT = 1.2;   // auto-generated boosted parlays per match
export const FEATURED_MAX_STAKE = 1000; // cap per take, like the Super Boost
const FEATURED_LEG_MAX_ODDS = 6;    // featured parlays avoid extreme longshot legs
export const PROMO_MULT = 1.3;      // once-per-match promo boost on a 3+ leg parlay
export const PROMO_MIN_LEGS = 3;

// Build a full match (selections + frozen odds) from a setup input.
export function buildMatch(input, playersById, config) {
  const mode = input.mode;
  const sport = input.sport || "soccer";
  const sp = SPORTS[sport];
  const durationRatio = mode === "practice"
    ? (input.durationMinutes || config.standardMatchMinutes) / config.standardMatchMinutes
    : 1;

  const teamA = input.lineupPlayerIds.map((id) => playersById[id]).filter(Boolean);
  const teamB = mode === "twoTeams"
    ? (input.lineupBPlayerIds || []).map((id) => playersById[id]).filter(Boolean) : [];

  let oppA = null, oppB = null;
  if (mode === "knownOpponent") oppA = input.opponent;
  if (mode === "twoTeams") {
    oppA = { defense: teamDefenseMult(teamB, config, sp), attack: teamAttackMult(teamB, config, sp) };
    oppB = { defense: teamDefenseMult(teamA, config, sp), attack: teamAttackMult(teamA, config, sp) };
  }

  const selections = [];
  const lambdas = {};
  const sc = sp.scoreMarket;

  const addTeam = (players, oppo, tag) => {
    players.forEach((p) => {
      sp.markets.forEach((market) => {
        const b = sp.baselines[p.position][market];
        if (b === 0 && p.stats[market].totalEvents === 0) return;
        const lam = pricedLambda(lambdaForMarket(p, market, config), market, oppo, durationRatio, sp);
        (lambdas[p.id] = lambdas[p.id] || {})[market] = lam;
        if (sp.yesNo[market]) {
          selections.push({ ...makeSel(p, market, "atLeastOne", null, null, pAtLeastOne(lam), config), team: tag });
        } else {
          const line = bestLine(lam, config.lineMode);
          const po = pOver(line, lam);
          selections.push({ ...makeSel(p, market, "overUnder", "over", line, po, config), team: tag });
          selections.push({ ...makeSel(p, market, "overUnder", "under", line, 1 - po, config), team: tag });
        }
      });
      // derived combo markets (e.g. Goal or Assist) — ≥1 across several stats
      (sp.comboMarkets || []).forEach((combo) => {
        const lamSum = combo.markets.reduce((s, m) => s + (lambdas[p.id]?.[m] || 0), 0);
        if (lamSum <= 0) return;
        // expose the combined rate so custom over/under lines work on it too
        (lambdas[p.id] = lambdas[p.id] || {})[combo.id] = lamSum;
        selections.push({
          id: `s_${++SEL_SEQ}`, playerId: p.id, playerName: p.name, position: p.position, sport: p.sport,
          market: combo.id, type: "atLeastOne", comboOf: combo.markets, side: null, line: null, team: tag,
          probability: clamp(pAtLeastOne(lamSum), PROB_MIN, PROB_MAX),
          odds: probToOdds(pAtLeastOne(lamSum), config.margin), label: combo.label,
        });
      });
    });
  };
  addTeam(teamA, oppA, "A");
  if (mode === "twoTeams") addTeam(teamB, oppB, "B");

  // First scorer market across everyone (weighted by scoring rate)
  const everyone = mode === "twoTeams" ? [...teamA, ...teamB] : teamA;
  const sumScore = everyone.reduce((s, p) => s + (lambdas[p.id]?.[sc] || 0), 0);
  everyone.forEach((p) => {
    const prob = sumScore > 0 ? (lambdas[p.id]?.[sc] || 0) / sumScore : 0;
    const tag = teamB.includes(p) ? "B" : "A";
    selections.push({ ...makeSel(p, sc, "firstGoalscorer", null, null, prob, config), team: tag });
  });

  // --- team & match level markets ---
  let teamXg = null;
  const nameA = input.teamAName?.trim() || "Team A";
  const nameB = input.teamBName?.trim() || "Team B";
  const aIds = teamA.map((p) => p.id), bIds = teamB.map((p) => p.id);
  const tmSel = (o) => { const p = clamp(o.probability, PROB_MIN, PROB_MAX); return { id: `s_${++SEL_SEQ}`, playerId: null, playerName: null, market: "team", line: null, side: null, ...o, probability: p, odds: probToOdds(o.probability, config.margin) }; };

  // team scoring rates (opponent-adjusted), blended with each team's own record
  let lamTeamA = null, lamTeamB = null;
  const recA = teamRates(input.teamARecord), recB = teamRates(input.teamBRecord);
  if (mode === "twoTeams" && teamA.length && teamB.length) {
    let pA = teamScoreLambda(teamA, config, sp) * teamDefenseMult(teamB, config, sp) * durationRatio;
    let pB = teamScoreLambda(teamB, config, sp) * teamDefenseMult(teamA, config, sp) * durationRatio;
    const rA = recLam(recA.gfRate, recB.gaRate), rB = recLam(recB.gfRate, recA.gaRate);
    const w = recordWeight(Math.max(recA.games, recB.games));
    lamTeamA = rA != null ? (1 - w) * pA + w * rA * durationRatio : pA;
    lamTeamB = rB != null ? (1 - w) * pB + w * rB * durationRatio : pB;
    const { pA: wpA, pD, pB: wpB } = winProbs(lamTeamA, lamTeamB, sp.hasDraw);
    selections.push(moneylineSel("A", `${nameA} to win`, nameA, wpA, config));
    if (sp.hasDraw) selections.push(moneylineSel("draw", "Draw", null, pD, config));
    selections.push(moneylineSel("B", `${nameB} to win`, nameB, wpB, config));
    teamXg = { lamA: lamTeamA, lamB: lamTeamB };
  } else if (teamA.length) {
    const def = oppA ? clamp(oppA.defense, 0.5, 2.0) : 1;
    let pLam = (teamScoreLambda(teamA, config, sp) / def) * durationRatio;
    if (recA.gfRate != null) { const w = recordWeight(recA.games); pLam = (1 - w) * pLam + w * recA.gfRate * durationRatio; }
    lamTeamA = pLam;
  }

  if (sp.teamMarkets) {
    const totalLine = (lam, label, opts = {}) => {
      const line = bestLine(lam, config.lineMode), po = pOver(line, lam);
      const base = { type: "teamTotal", line, ...opts };
      selections.push(tmSel({ ...base, side: "over", probability: po, label: `${label} Over ${line}` }));
      selections.push(tmSel({ ...base, side: "under", probability: 1 - po, label: `${label} Under ${line}` }));
    };

    if (mode === "myTeam" && lamTeamA != null) {
      // One team, unknown opponent. Bet the team to win, totals, players. Settled
      // from the final score you enter (__ourScore / __oppScore). Opponent strength
      // comes from this team's own goals-against record when it has one, else even.
      const strength = strengthOf(input.opponentStrength);
      const baseOpp = recA.gaRate != null ? recA.gaRate * durationRatio : lamTeamA;
      const oppLam = Math.max(0.05, baseOpp * strength.theirs);
      lamTeamA = Math.max(0.05, lamTeamA * strength.ours);
      const score = sp.scoreMarket === "points" ? "points" : "goals";
      totalLine(lamTeamA, `${nameA} ${score}`, { scoreKey: "__ourScore" });
      totalLine(oppLam, `Conceded (opponent ${score})`, { scoreKey: "__oppScore" });
      totalLine(lamTeamA + oppLam, `Total game ${score}`, { scoreKey: "__matchScore" });
      // exact final score — settles off the score you enter at settlement
      {
        const cs = [];
        for (let i = 0; i <= 5; i++) for (let j = 0; j <= 5; j++)
          cs.push({ i, j, p: poissonPmf(i, lamTeamA) * poissonPmf(j, oppLam) });
        cs.sort((x, y) => y.p - x.p).slice(0, 8).forEach(({ i, j, p }) =>
          selections.push(tmSel({ type: "correctScore", scoreKeys: true, aIds, score: { a: i, b: j },
            probability: p, label: `Exact score ${i}\u2013${j} (${nameA} ${i}, opponent ${j})` })));
      }
      const { pA, pD, pB } = winProbs(lamTeamA, oppLam, sp.hasDraw);
      selections.push(tmSel({ type: "teamResult", side: "win", probability: pA, label: `${nameA} to win` }));
      if (sp.hasDraw) selections.push(tmSel({ type: "teamResult", side: "draw", probability: pD, label: "Draw" }));
      selections.push(tmSel({ type: "teamResult", side: "loss", probability: pB, label: `${nameA} to lose` }));
      if (sp.hasDraw) selections.push(tmSel({ type: "cleanSheet", scoreKey: "__oppScore", teamName: nameA, probability: Math.exp(-oppLam), label: `${nameA} clean sheet` }));
      teamXg = { lamA: lamTeamA, lamB: oppLam };
    } else {
      // team total goals (single team sums its players; two-team has both)
      if (lamTeamA != null) totalLine(lamTeamA, `${nameA} goals`, { ids: aIds });
      if (lamTeamB != null) totalLine(lamTeamB, `${nameB} goals`, { ids: bIds });

      if (mode === "twoTeams" && lamTeamA != null && lamTeamB != null) {
        totalLine(lamTeamA + lamTeamB, "Total match goals", { ids: null });
        selections.push(tmSel({ type: "cleanSheet", oppIds: bIds, teamName: nameA, probability: Math.exp(-lamTeamB), label: `${nameA} clean sheet` }));
        selections.push(tmSel({ type: "cleanSheet", oppIds: aIds, teamName: nameB, probability: Math.exp(-lamTeamA), label: `${nameB} clean sheet` }));
        const scores = [];
        for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++)
          scores.push({ i, j, p: poissonPmf(i, lamTeamA) * poissonPmf(j, lamTeamB) });
        scores.sort((x, y) => y.p - x.p).slice(0, 8).forEach(({ i, j, p }) =>
          selections.push(tmSel({ type: "correctScore", aIds, bIds, score: { a: i, b: j }, probability: p, label: `${i}–${j} (${nameA} ${i}, ${nameB} ${j})` })));
      }
    }
  }

  // Per-match Super Boost: pick one random player prop and store its boosted odds.
  const boostable = selections.filter((s) => s.playerId && (s.type === "atLeastOne" || s.type === "overUnder"));
  // "Over 1.5 shots" is a far better boost than "Under 0.5 interceptions" —
  // something happening is more fun to watch for than something not happening.
  const punchy = boostable.filter((s) => s.type === "atLeastOne" || s.side === "over");
  let boost = null;
  if (boostable.length) {
    const boostPool = punchy.length ? punchy : boostable;
    const pick = boostPool[Math.floor(Math.random() * boostPool.length)];
    boost = { selId: pick.id, origOdds: pick.odds, odds: pick.odds * BOOST_MULT, mult: BOOST_MULT };
  }

  // Three auto-generated boosted parlays: distinct players, one prop each (so
  // they're never correlated, redundant, or contradictory), combined odds x1.2.
  const featured = [];
  {
    const byPlayer = {};
    // prefer sensible legs — a random stack of longshots produces absurd four-,
    // five-figure odds; fall back to the full pool only if the filter is too strict
    let pool = (punchy.length ? punchy : boostable).filter((sel) => sel.odds <= FEATURED_LEG_MAX_ODDS);
    if (new Set(pool.map((s2) => s2.playerId)).size < 2) pool = boostable.filter((sel) => sel.odds <= FEATURED_LEG_MAX_ODDS);
    if (new Set(pool.map((s2) => s2.playerId)).size < 2) pool = boostable;
    pool.forEach((sel) => { (byPlayer[sel.playerId] = byPlayer[sel.playerId] || []).push(sel); });
    const pids = Object.keys(byPlayer);
    const seen = new Set();
    for (let attempt = 0; attempt < 24 && featured.length < 3 && pids.length >= 2; attempt++) {
      const shuffled = pids.slice().sort(() => Math.random() - 0.5).slice(0, Math.min(3, pids.length));
      const legs = shuffled.map((pid) => byPlayer[pid][Math.floor(Math.random() * byPlayer[pid].length)]);
      const key = legs.map((l) => l.id).sort().join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      const orig = legs.reduce((acc, l) => acc * l.odds, 1);
      featured.push({
        id: `f_${featured.length + 1}_${Math.floor(Math.random() * 1e4)}`,
        selIds: legs.map((l) => l.id),
        origOdds: orig, odds: orig * FEATURED_MULT, mult: FEATURED_MULT,
      });
    }
  }

  return {
    id: `m_${Date.now()}_${Math.floor(Math.random() * 1e4)}`,
    name: input.name, mode, sport, status: "open",
    lineupPlayerIds: input.lineupPlayerIds,
    lineupBPlayerIds: mode === "twoTeams" ? (input.lineupBPlayerIds || []) : undefined,
    teamAName: nameA, teamBName: nameB,
    teamAId: input.teamAId || undefined, teamBId: input.teamBId || undefined,
    selections, opponent: oppA || undefined,
    durationMinutes: mode === "practice" ? (input.durationMinutes || config.standardMatchMinutes) : undefined,
    ranked: mode === "practice" ? !!input.ranked : true,
    lockAt: input.lockAt || undefined,
    createdAt: input.createdAt || Date.now(),
    durationRatio, lambdas, teamXg, boost,
    featured: featured.length ? featured : undefined,
  };
}

// Actual win/draw/loss from entered scoring across two lineups.
export function actualOutcome(match, results) {
  if (match.mode !== "twoTeams") return null;
  const sc = SPORTS[match.sport || "soccer"].scoreMarket;
  const sum = (ids) => ids.reduce((s, pid) => s + Number(results[pid]?.[sc] || 0), 0);
  const a = sum(match.lineupPlayerIds), b = sum(match.lineupBPlayerIds || []);
  return a > b ? "A" : a < b ? "B" : "draw";
}

// Evaluate one bet leg against entered results. Returns 'won' | 'lost' | 'void'.
// One place that turns a SELECTION into display text. Team/match markets have
// no player, so they show their label alone (never "null — ...").
export function selText(sel, sep = " — ") {
  return sel && sel.playerName ? `${sel.playerName}${sep}${sel.label}` : (sel ? sel.label : "");
}

export function legResult(sel, results, firstScorerId, outcome) {
  if (sel.type === "moneyline") {
    if (outcome == null) return "void";
    return sel.side === outcome ? "won" : "lost";
  }
  // team & match level markets
  if (sel.type === "teamResult") {
    const our = Number(results.__ourScore || 0), opp = Number(results.__oppScore || 0);
    const r = our > opp ? "win" : our < opp ? "loss" : "draw";
    return sel.side === r ? "won" : "lost";
  }
  if (sel.type === "teamTotal") {
    let total;
    if (sel.scoreKey === "__matchScore") total = Number(results.__ourScore || 0) + Number(results.__oppScore || 0);
    else if (sel.scoreKey) total = Number(results[sel.scoreKey] || 0);
    else {
      const pids = sel.ids || Object.keys(results).filter((k) => !k.startsWith("__"));
      total = pids.reduce((s, pid) => s + Number((results[pid] || {}).goals || 0), 0);
    }
    const over = total > sel.line;
    return (sel.side === "over" ? over : !over) ? "won" : "lost";
  }
  if (sel.type === "cleanSheet") {
    const conceded = sel.scoreKey
      ? Number(results[sel.scoreKey] || 0)
      : (sel.oppIds || []).reduce((s, pid) => s + Number((results[pid] || {}).goals || 0), 0);
    return conceded === 0 ? "won" : "lost";
  }
  if (sel.type === "correctScore") {
    if (sel.scoreKeys) {
      return (Number(results.__ourScore || 0) === sel.score.a && Number(results.__oppScore || 0) === sel.score.b) ? "won" : "lost";
    }
    const a = (sel.aIds || []).reduce((s, pid) => s + Number((results[pid] || {}).goals || 0), 0);
    const b = (sel.bIds || []).reduce((s, pid) => s + Number((results[pid] || {}).goals || 0), 0);
    return (a === sel.score.a && b === sel.score.b) ? "won" : "lost";
  }
  // multi-player "either" — wins if ANY chosen player meets the condition
  if (sel.type === "either") {
    const hit = (sel.playerIds || []).some((pid) =>
      (sel.condMarkets || []).some((m) => Number((results[pid] || {})[m] || 0) >= 1));
    return hit ? "won" : "lost";
  }
  const r = results[sel.playerId] || {};
  switch (sel.type) {
    case "atLeastOne": {
      // combo markets (goal-or-assist) hit if ANY component stat ≥ 1
      const markets = sel.comboOf || [sel.market];
      return markets.some((m) => Number(r[m] || 0) >= 1) ? "won" : "lost";
    }
    case "twoPlus": return Number(r.goals || 0) >= 2 ? "won" : "lost";
    case "overUnder": {
      // a combo line (e.g. Goals + Assists) totals its component stats
      const mks = sel.comboOf || [sel.market];
      const v = mks.reduce((s, m) => s + Number(r[m] || 0), 0);
      const over = v > sel.line;
      return (sel.side === "over" ? over : !over) ? "won" : "lost";
    }
    case "firstGoalscorer":
      if (firstScorerId === "NONE") return "void";
      return firstScorerId === sel.playerId ? "won" : "lost";
    default: return "lost";
  }
}

// Settle a single bet → { status, payout } (payout includes returned stake).
// The odds a ticket is actually running at right now: voided legs (a player
// pulled from the game) are excluded, exactly as settleBet does when it pays
// out. Display and payout therefore always agree.
export function betCombinedOdds(bet) {
  const live = (bet.legs || []).filter((l) => !l.voided);
  if (live.length === 0) return 1;
  const raw = live.reduce((a, l) => a * (l.oddsAtPlacement || l.sel.odds), 1);
  return raw * parlayCorrelation(live.map((l) => l.sel)) * (bet.boostMult || 1);
}

export function settleBet(bet, results, firstScorerId, outcome) {
  // A leg marked voided (e.g. the player was pulled from the game) is dropped
  // from the parlay: it neither wins nor loses, and the payout is recalculated
  // on the remaining legs only — exactly as if it had never been added.
  const outcomes = bet.legs.map((l) => (l.voided ? "void" : legResult(l.sel, results, firstScorerId, outcome)));
  if (outcomes.includes("lost")) return { status: "lost", payout: 0 };
  if (outcomes.every((o) => o === "void")) return { status: "void", payout: bet.stake };
  const eff = bet.legs.reduce((acc, l, i) =>
    acc * (outcomes[i] === "void" ? 1 : l.oddsAtPlacement), 1);
  // shave for positively-correlated same-game legs that didn't void
  const liveSels = bet.legs.filter((l, i) => outcomes[i] !== "void").map((l) => l.sel);
  const corr = parlayCorrelation(liveSels);
  // promo / featured-parlay boosts multiply the winning payout
  return { status: "won", payout: bet.stake * eff * corr * (bet.boostMult || 1) };
}
// ---- per-player league stats (season-filterable) ----------------------------
// Pure aggregation over bets. Pass a season number to filter, or "all" for
// all-time. Returns one row per user with the fun numbers, ranked by profit.
export function leagueStats(bets, users, { season = "all" } = {}) {
  const pool = Object.values(bets).filter((b) => {
    if (b.status === "void") return false;
    if (season === "all") return true;
    return (b.season ?? 1) === season;
  });
  const rows = {};
  const ensure = (uid) => (rows[uid] = rows[uid] || {
    userId: uid, name: users[uid]?.name || "?",
    bets: 0, won: 0, lost: 0, settled: 0, staked: 0, returned: 0,
    biggestWin: 0, curStreak: 0, bestStreak: 0, _run: 0, mostOdds: 0, mostOddsWon: false,
    backed: {},
  });
  // chronological for streaks
  pool.slice().sort((a, b) => (a.placedAt || 0) - (b.placedAt || 0)).forEach((b) => {
    const r = ensure(b.userId);
    r.bets += 1; r.staked += b.stake;
    (b.legs || []).forEach((l) => { const n = l.sel?.playerName; if (n) r.backed[n] = (r.backed[n] || 0) + 1; });
    if (b.status === "won" || b.status === "lost") {
      r.settled += 1;
      if (b.status === "won") {
        r.won += 1; r.returned += b.payout || 0; r._run += 1;
        if (r._run > r.bestStreak) r.bestStreak = r._run;
        const profit = (b.payout || 0) - b.stake;
        if (profit > r.biggestWin) r.biggestWin = profit;
      } else { r.lost += 1; r._run = 0; }
      r.curStreak = r._run;
    }
  });
  return Object.values(rows).map((r) => {
    const fav = Object.entries(r.backed).sort((a, b) => b[1] - a[1])[0];
    return {
      userId: r.userId, name: r.name,
      bets: r.bets, won: r.won, lost: r.lost, settled: r.settled,
      winRate: r.settled ? r.won / r.settled : 0,
      staked: r.staked, returned: Math.round(r.returned),
      profit: Math.round(r.returned - r.staked),
      biggestWin: Math.round(r.biggestWin),
      bestStreak: r.bestStreak, curStreak: r.curStreak,
      favPlayer: fav ? fav[0] : null, favCount: fav ? fav[1] : 0,
    };
  }).sort((a, b) => b.profit - a.profit);
}
// ---- per-athlete betting stats: which players people back, and how it goes ----
// Aggregates every leg that names a player, season-filterable like leagueStats.
export function playerBetStats(bets, players, { season = "all" } = {}) {
  const rows = {};
  Object.values(bets).forEach((b) => {
    if (b.status === "void") return;
    if (season !== "all" && (b.season ?? 1) !== season) return;
    const seen = new Set();
    (b.legs || []).forEach((l) => {
      const pid = l.sel?.playerId, pn = l.sel?.playerName;
      if (!pid || !pn || seen.has(pid)) return; // count a player once per bet
      seen.add(pid);
      const r = rows[pid] = rows[pid] || { playerId: pid, name: pn, backed: 0, onWon: 0, onLost: 0, staked: 0 };
      r.backed += 1;
      r.staked += b.stake / (b.legs.length || 1);
      if (b.status === "won") r.onWon += 1;
      else if (b.status === "lost") r.onLost += 1;
    });
  });
  return Object.values(rows).map((r) => {
    const p = players[r.playerId];
    return {
      ...r, staked: Math.round(r.staked),
      position: p?.position, sport: p?.sport,
      settled: r.onWon + r.onLost,
      hitRate: (r.onWon + r.onLost) ? r.onWon / (r.onWon + r.onLost) : 0,
    };
  }).sort((a, b) => b.backed - a.backed);
}
// ---- late arrival: add a player to an already-created game -------------------
// Rebuilds the market list for the new lineup (so team totals re-price with the
// extra body) while KEEPING the ids of markets that already existed. That means
// the Super Boost, featured parlays and every placed bet still resolve — bets
// store their own selection snapshot, so nothing already staked is disturbed.
// Re-price an open game against the players' current numbers, keeping every
// market's id. Used when a news story is applied to a game that's already up:
// the odds move, but bets already placed keep the price they were struck at.
export function repriceMatch(match, playersById, config) {
  const rebuilt = buildMatch({ ...match }, playersById, config);
  const sig = (s) => [s.playerId || "", s.market || "", s.type || "", s.side || "", s.line ?? "",
    s.scoreKey || "", s.score ? `${s.score.a}-${s.score.b}` : "", (s.playerIds || []).join("+")].join("|");
  const oldBySig = new Map((match.selections || []).map((s) => [sig(s), s]));
  const selections = rebuilt.selections.map((s) => {
    const prev = oldBySig.get(sig(s));
    return prev ? { ...s, id: prev.id } : s;
  });
  const liveIds = new Set(selections.map((s) => s.id));
  return {
    ...match,
    selections,
    lambdas: rebuilt.lambdas,
    teamXg: rebuilt.teamXg,
    // keep the boost and parlays pointing at markets that still exist, and
    // re-price them from the new odds
    boost: match.boost && liveIds.has(match.boost.selId)
      ? (() => {
          const sel = selections.find((s) => s.id === match.boost.selId);
          return { ...match.boost, origOdds: sel.odds, odds: sel.odds * (match.boost.mult || BOOST_MULT) };
        })()
      : match.boost,
    featured: (match.featured || []).map((f) => {
      if (!f.selIds.every((id) => liveIds.has(id))) return f;
      const orig = f.selIds.reduce((acc, id) => acc * selections.find((s) => s.id === id).odds, 1);
      return { ...f, origOdds: orig, odds: orig * (f.mult || FEATURED_MULT) };
    }),
  };
}

export function addPlayerToMatch(match, playersById, config, playerId, side = "A") {
  const inA = (match.lineupPlayerIds || []).includes(playerId);
  const inB = (match.lineupBPlayerIds || []).includes(playerId);
  if (inA || inB) return { match, error: "That player is already in this game" };
  if (!playersById[playerId]) return { match, error: "Unknown player" };

  const lineupPlayerIds = side === "B" ? (match.lineupPlayerIds || []) : [...(match.lineupPlayerIds || []), playerId];
  const lineupBPlayerIds = side === "B" ? [...(match.lineupBPlayerIds || []), playerId] : (match.lineupBPlayerIds || []);

  const rebuilt = buildMatch({
    ...match, lineupPlayerIds, lineupBPlayerIds,
  }, playersById, config);

  // keep ids stable for markets that already existed
  const sig = (s) => [s.playerId || "", s.market || "", s.type || "", s.side || "", s.line ?? "",
    s.scoreKey || "", s.score ? `${s.score.a}-${s.score.b}` : "", (s.playerIds || []).join("+")].join("|");
  const oldBySig = new Map((match.selections || []).map((s) => [sig(s), s]));
  const selections = rebuilt.selections.map((s) => {
    const prev = oldBySig.get(sig(s));
    return prev ? { ...s, id: prev.id, odds: prev.odds, probability: prev.probability } : s;
  });
  const liveIds = new Set(selections.map((s) => s.id));

  return {
    match: {
      ...match,
      lineupPlayerIds, lineupBPlayerIds,
      // if they were pulled earlier and have now turned up, they're no longer a
      // no-show: leaving them on this list would quietly exclude them from MVP
      // voting, appearance counts and Iron Man
      scratched: (match.scratched || []).filter((id) => id !== playerId),
      selections,
      lambdas: rebuilt.lambdas,
      teamXg: rebuilt.teamXg,
      // boost / featured survive only if the markets they point at still exist
      boost: match.boost && liveIds.has(match.boost.selId) ? match.boost : null,
      featured: (match.featured || []).filter((f) => f.selIds.every((id) => liveIds.has(id))),
      added: [...(match.added || []), playerId],
    },
    error: null,
  };
}
// ---- season awards ----------------------------------------------------------
// Computed from the RAW season stats archive + that season's bets, then frozen
// into the trophies table at rollover. Minimum qualifications stop a one-game
// cameo winning Golden Boot on rate.
export const AWARDS = [
  { id: "mvp",        label: "MVP",              kind: "player" },
  { id: "goldenBoot", label: "Golden Boot",      kind: "player" },
  { id: "playmaker",  label: "Playmaker",        kind: "player" },
  { id: "defender",   label: "Best Defender",    kind: "player" },
  { id: "goldenGlove",label: "Golden Glove",     kind: "player" },
  { id: "ironMan",    label: "Iron Man",         kind: "player" },
  { id: "motm",       label: "Man of the Matches", kind: "player" },
  { id: "champion",   label: "Champion",         kind: "bettor" },
  { id: "biggestWin", label: "Biggest Win",      kind: "bettor" },
  { id: "hotHand",    label: "Hot Hand",         kind: "bettor" },
  { id: "degenerate", label: "The Degenerate",   kind: "bettor" },
];
// Awards the league votes on at season end — judgement calls the stats can't
// make. Each is won by a player; ties produce co-winners.
export const VOTE_AWARDS = [
  { id: "vAttacker",  label: "Best Attacker",        blurb: "Most dangerous going forward" },
  { id: "vMidfielder",label: "Best Midfielder",      blurb: "Ran the game from the middle" },
  { id: "vDefender",  label: "Best Defensive Player",blurb: "Nothing got past them" },
  { id: "vMvp",       label: "Players' MVP",         blurb: "The one you'd pick first" },
  { id: "vPeoples",   label: "People's Player",      blurb: "Everyone's favourite to have around" },
  { id: "vGoal",      label: "Pusk\u00E1s Award",        blurb: "Goal of the season \u2014 who scored it" },
  { id: "vAssist",    label: "Assist of the Season", blurb: "Who played it" },
  { id: "vClutch",    label: "Most Clutch",          blurb: "Shows up when it matters" },
  { id: "vImproved",  label: "Most Improved",        blurb: "Biggest step up this season" },
  { id: "vHandsome",  label: "Most Handsome",        blurb: "The important one" },
  { id: "vInjured",   label: "Most Injured",         blurb: "Always carrying something" },
  { id: "vCelebration",label: "Best Celebration",    blurb: "Knee slide, corner flag, the works" },
  { id: "vBestHair",  label: "Best Haircut",         blurb: "Turned up fresh every week" },
  { id: "vWorstHair", label: "Worst Haircut",        blurb: "What happened there" },
  { id: "vConsistent",label: "Most Consistent",      blurb: "Turns it in every single week" },
  { id: "vCheeks",    label: "Fattest Cheeks",       blurb: "You know the ones" },
  { id: "vBestFan",   label: "Best Fan",             blurb: "Loudest supporter in the group", subject: "user" },
  { id: "vCrashout",  label: "Biggest Crashout",     blurb: "Lost the plot most spectacularly" },
  { id: "vTrashTalk", label: "Trash Talker",         blurb: "All mouth, all season" },
  { id: "vLockedIn",  label: "Most Locked In",       blurb: "Dialled in every week, no excuses" },
  { id: "vLeastLocked",label: "Least Locked In",     blurb: "Physically present, mentally elsewhere" },
  { id: "vTeammate",  label: "Best Teammate",        blurb: "The one everybody wants alongside them" },
  { id: "vReliable",  label: "Most Reliable",        blurb: "Always there, always delivers" },
  { id: "vMiles",     label: "Most Miles Covered",   blurb: "Never stopped running all season" },
  { id: "vUnsung",    label: "Unsung Hero",          blurb: "Does the work nobody notices" },
  { id: "vSkipper",   label: "Skipper",              blurb: "Captain material — leads the side" },
  { id: "vUnderrated",label: "Most Underrated",      blurb: "Never gets the credit they deserve" },
  { id: "vCoach",     label: "Best Coach",           blurb: "Ran the touchline, organised the lot", subject: "user" },
  { id: "vAngriest",  label: "Angriest",             blurb: "Shortest fuse in the league" },
  { id: "vNicest",    label: "Nicest Guy",           blurb: "Never a bad word all season" },
];

// Team of the Season: one slot per position group, voted like the other awards
// but with the candidate list restricted to players who play there.
export const TOTS_GROUPS = {
  soccer: [
    { id: "GK", label: "Keeper", positions: ["GK"] },
    { id: "DEF", label: "Defence", positions: ["CB", "FB"] },
    { id: "MID", label: "Midfield", positions: ["CM", "AM"] },
    { id: "ATT", label: "Attack", positions: ["ST", "W"] },
  ],
  basketball: [
    { id: "G", label: "Guards", positions: ["PG", "SG"] },
    { id: "F", label: "Forwards", positions: ["SF", "PF"] },
    { id: "C", label: "Center", positions: ["C"] },
  ],
};
// Team of the Year: one slot per position, and ANY player can be voted into
// ANY slot. Rarer than Team of the Season and covers everything played so far,
// so the organizer switches it on when they want it.
// The XI as it's actually lined up: a keeper, two centre-backs, a midfielder,
// two wingers and a striker. Slots with two places get their own ids so both
// can be filled independently.
export const TOTY_SLOTS = {
  soccer: [
    { id: "GK", label: "Keeper" },
    { id: "CB1", label: "Centre-back" }, { id: "CB2", label: "Centre-back" },
    { id: "CM", label: "Midfield" },
    { id: "W1", label: "Winger" }, { id: "W2", label: "Winger" },
    { id: "ST", label: "Striker" },
  ],
  basketball: [
    { id: "PG", label: "Point guard" }, { id: "SG", label: "Shooting guard" },
    { id: "SF", label: "Small forward" }, { id: "PF", label: "Power forward" },
    { id: "C", label: "Center" },
  ],
};
export const totyAwards = (sport = "soccer") =>
  (TOTY_SLOTS[sport] || TOTY_SLOTS.soccer).map((slot) => ({
    id: `toty_${slot.id}`, label: `Team of the Year \u00b7 ${slot.label}`,
    blurb: "Anyone can fill this slot, whatever they normally play", toty: true,
  }));

export const totsAwards = (sport = "soccer") =>
  (TOTS_GROUPS[sport] || TOTS_GROUPS.soccer).map((g) => ({
    id: `tots_${g.id}`, label: `Team of the Season · ${g.label}`,
    blurb: `Best ${g.label.toLowerCase()} of the season`, positions: g.positions, tots: true,
  }));

// Tally a season's ballots into trophies. Ties are co-winners — better than an
// arbitrary tiebreak when the league genuinely split.
export function tallyVotes({ votes = [], playersById = {}, usersById = {}, season = 1, startedAt = null, sport = "soccer" }) {
  const out = [];
  [...VOTE_AWARDS, ...totsAwards(sport), ...totyAwards(sport)].forEach((aw) => {
    const forUsers = aw.subject === "user";
    const counts = {};
    votes.filter((v) => v.award === aw.id && v.season === season).forEach((v) => {
      const key = forUsers ? v.userTarget : v.playerId;
      if (key) counts[key] = (counts[key] || 0) + 1;
    });
    const entries = Object.entries(counts);
    if (!entries.length) return;
    const top = Math.max(...entries.map(([, n]) => n));
    entries.filter(([, n]) => n === top).forEach(([id]) => {
      const subject = forUsers ? usersById[id] : playersById[id];
      if (!subject) return;
      out.push({
        id: `tv_${season}_${aw.id}_${id}`, season, award: aw.id, label: aw.label,
        playerId: forUsers ? null : id,
        userId: forUsers ? id : (subject.userId || null),
        name: subject.name, value: top,
        detail: `${top} vote${top === 1 ? "" : "s"} from the league`,
        source: "vote", tots: aw.tots || undefined, toty: aw.toty || undefined, startedAt,
      });
    });
  });
  return out;
}

// True per-season player stats, summed from that season's settled ranked games.
// Career totals can't be used for awards: at each rollover a share of previous
// seasons is carried over for odds purposes, which would let old form win this
// season's Golden Boot.
export function seasonStatsFromMatches(matches, playersById = {}) {
  const rows = {};
  matches.forEach((m) => {
    if (m.status !== "settled" || m.ranked === false) return;
    const ids = [...(m.lineupPlayerIds || []), ...(m.lineupBPlayerIds || [])];
    const ratio = m.durationRatio || 1;
    // someone pulled from the game didn't turn up — that's a no-show, and they
    // don't get credited with playing it
    (m.scratched || []).forEach((pid) => {
      const p = playersById[pid];
      const r = rows[pid] = rows[pid] || {
        playerId: pid, name: p?.name || "Player", userId: p?.userId || null,
        sport: p?.sport || m.sport || "soccer", position: p?.position, gamesPlayed: 0, stats: {}, noShows: 0,
      };
      r.noShows = (r.noShows || 0) + 1;
    });
    ids.forEach((pid) => {
      if ((m.scratched || []).includes(pid)) return;
      const p = playersById[pid];
      const r = rows[pid] = rows[pid] || {
        playerId: pid, name: p?.name || "Player", userId: p?.userId || null,
        sport: p?.sport || m.sport || "soccer", position: p?.position, gamesPlayed: 0, stats: {}, noShows: 0, motm: 0,
      };
      r.gamesPlayed += ratio;
      if ((m.motm || []).some((w) => w.playerId === pid)) r.motm += 1;
      const res = (m.results || {})[pid] || {};
      Object.entries(res).forEach(([mk, v]) => {
        const n = Number(v) || 0;
        if (!n) return;
        r.stats[mk] = r.stats[mk] || { totalEvents: 0, lambdaRecent: 0 };
        r.stats[mk].totalEvents += n;
      });
    });
  });
  return Object.values(rows);
}

// The ballot, grouped so it reads as five short lists instead of one long wall.
// Order here is the order they're presented in, on the ballot and at awards night.
export const VOTE_GROUPS = [
  { id: "pitch",     label: "On the pitch",       note: "How they actually played",
    awards: ["vAttacker", "vMidfielder", "vDefender", "vMvp", "vGoal", "vAssist", "vClutch", "vSkipper", "vUnderrated"] },
  { id: "character", label: "Character & effort", note: "Turning up and doing the work",
    awards: ["vConsistent", "vReliable", "vMiles", "vUnsung", "vLockedIn", "vLeastLocked", "vTeammate", "vImproved", "vPeoples"] },
  { id: "laughs",    label: "Just for the laughs", note: "The important ones",
    awards: ["vHandsome", "vCheeks", "vInjured", "vCelebration", "vBestHair", "vWorstHair", "vCrashout", "vTrashTalk", "vAngriest", "vNicest"] },
  { id: "people",    label: "About the people",   note: "Anyone in the league, playing or not",
    awards: ["vBestFan", "vCoach"] },
  { id: "tots",      label: "Team of the Season", note: "One player per position", tots: true, awards: [] },
];

// How good the opposition is in a "my team plays" game. Scales what they're
// expected to score against you, and (less sharply) how freely you score.
export const OPPONENT_STRENGTHS = [
  { id: "weak",   label: "Weaker side",   blurb: "You should be on top",     theirs: 0.65, ours: 1.25 },
  { id: "even",   label: "Evenly matched", blurb: "Anyone's game",           theirs: 1.00, ours: 1.00 },
  { id: "strong", label: "Stronger side",  blurb: "You'll be up against it", theirs: 1.45, ours: 0.78 },
];
export const strengthOf = (id) =>
  OPPONENT_STRENGTHS.find((s) => s.id === id) || OPPONENT_STRENGTHS[1];

// "Parlay Monsters 2026" if it's been named, otherwise "Season 3".
export function seasonName(season, history = []) {
  if (!season && season !== 0) return "Season";
  const num = typeof season === "object" ? season.number : season;
  const label = typeof season === "object" && season.label
    ? season.label
    : (history.find((h) => h.number === num) || {}).label;
  return label || `Season ${num}`;
}

// Man-of-the-match votes stay open for two days after a game is settled, then
// the result is frozen so it becomes a fact rather than a rolling count.
export const MOTM_LOCK_HOURS = 48;

// Pick a fresh Super Boost from a match's existing markets. Used when the
// organizer doesn't like the one that came out. `avoidSelId` stops the reroll
// handing back the same prop it just replaced.
// Regenerate the three boosted parlays for a match from its existing markets.
// Same rules as at creation: distinct players, sensible odds, overs preferred.
export function rollFeatured(match) {
  const boostable = (match.selections || []).filter(
    (s) => s.playerId && (s.type === "atLeastOne" || s.type === "overUnder"));
  const punchy = boostable.filter((s) => s.type === "atLeastOne" || s.side === "over");
  let pool = (punchy.length ? punchy : boostable).filter((s) => s.odds <= FEATURED_LEG_MAX_ODDS);
  if (new Set(pool.map((s) => s.playerId)).size < 2) pool = boostable.filter((s) => s.odds <= FEATURED_LEG_MAX_ODDS);
  if (new Set(pool.map((s) => s.playerId)).size < 2) pool = boostable;

  const byPlayer = {};
  pool.forEach((sel) => { (byPlayer[sel.playerId] = byPlayer[sel.playerId] || []).push(sel); });
  const pids = Object.keys(byPlayer);
  const featured = [];
  const seen = new Set();
  for (let attempt = 0; attempt < 24 && featured.length < 3 && pids.length >= 2; attempt++) {
    const shuffled = pids.slice().sort(() => Math.random() - 0.5).slice(0, Math.min(3, pids.length));
    const legs = shuffled.map((pid) => byPlayer[pid][Math.floor(Math.random() * byPlayer[pid].length)]);
    const key = legs.map((l) => l.id).sort().join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    const orig = legs.reduce((acc, l) => acc * l.odds, 1);
    featured.push({
      id: `f_${featured.length + 1}_${Math.floor(Math.random() * 1e4)}`,
      selIds: legs.map((l) => l.id),
      origOdds: orig, odds: orig * FEATURED_MULT, mult: FEATURED_MULT,
    });
  }
  return featured;
}

export function rollBoost(match, avoidSelId = null) {
  const boostable = (match.selections || []).filter(
    (s) => s.playerId && (s.type === "atLeastOne" || s.type === "overUnder"));
  if (!boostable.length) return null;
  // prefer things happening (overs, to-score) over things not happening
  const punchy = boostable.filter((s) => s.type === "atLeastOne" || s.side === "over");
  let pool = punchy.length ? punchy : boostable;
  if (pool.length > 1 && avoidSelId) pool = pool.filter((s) => s.id !== avoidSelId);
  if (!pool.length) pool = boostable;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return { selId: pick.id, origOdds: pick.odds, odds: pick.odds * BOOST_MULT, mult: BOOST_MULT };
}

export const MIN_GAMES_FOR_AWARD = 2;
export const MIN_BETS_FOR_AWARD = 3;

export function seasonAwards({ playerRows = [], bets = {}, users = {}, season = 1, startedAt = null }) {
  const out = [];
  const add = (award, label, subject, value, detail) => {
    if (!subject) return;
    out.push({
      id: `tr_${season}_${award}` + (subject.playerId || subject.userId ? `_${subject.playerId || subject.userId}` : ""), season, award, label,
      playerId: subject.playerId || null, userId: subject.userId || null,
      name: subject.name, value: Math.round((value + Number.EPSILON) * 100) / 100,
      detail, source: "stats", startedAt,
    });
  };

  // ---- player awards, from the raw per-season archive ----
  const eligible = playerRows.filter((p) => (p.gamesPlayed || 0) >= MIN_GAMES_FOR_AWARD);
  const tot = (p, m) => Number(p.stats?.[m]?.totalEvents || 0);
  const per = (p, m) => (p.gamesPlayed > 0 ? tot(p, m) / p.gamesPlayed : 0);
  // Everyone level at the top shares the award — an arbitrary single winner
  // would be unfair, and ties are common (games played especially).
  const best = (rows, score) => {
    const scored = rows.map((p) => ({ p, v: score(p) })).filter((x) => x.v > 0);
    if (!scored.length) return [];
    const top = Math.max(...scored.map((x) => x.v));
    return scored.filter((x) => Math.abs(x.v - top) < 1e-9);
  };
  const subj = (p) => ({ playerId: p.playerId, userId: p.userId || null, name: p.name });
  const isSoccer = (playerRows[0]?.sport || "soccer") === "soccer";
  const G = isSoccer ? "goals" : "points", A = "assists";
  const DEF = isSoccer ? ["tackles", "interceptions"] : ["steals", "blocks", "rebounds"];

  // Iron Man: turned out the most. Counts games played, not performance.
  best(playerRows, (p) => p.motm || 0).forEach(({ p, v }) =>
    add("motm", "Man of the Matches", subj(p), v, `Man of the match ${v} time${v === 1 ? "" : "s"}`));
  best(playerRows, (p) => p.gamesPlayed || 0).forEach(({ p, v }) =>
    add("ironMan", "Iron Man", subj(p), v, `Played ${Math.round(v * 10) / 10} game${v === 1 ? "" : "s"}`));

  best(eligible, (p) => per(p, G) + per(p, A) * 0.75).forEach(({ p, v }) =>
    add("mvp", "MVP", subj(p), v, `${per(p, G).toFixed(2)} ${G} + ${per(p, A).toFixed(2)} assists per game`));
  best(eligible, (p) => tot(p, G)).forEach(({ p, v }) =>
    add("goldenBoot", "Golden Boot", subj(p), v, `${v} ${G} in ${Math.round(p.gamesPlayed * 10) / 10} games`));
  best(eligible, (p) => tot(p, A)).forEach(({ p, v }) =>
    add("playmaker", "Playmaker", subj(p), v, `${v} assists in ${Math.round(p.gamesPlayed * 10) / 10} games`));
  best(eligible, (p) => DEF.reduce((s, m) => s + per(p, m), 0)).forEach(({ p, v }) =>
    add("defender", "Best Defender", subj(p), v, `${v.toFixed(2)} ${DEF.join(" + ")} per game`));
  if (isSoccer) {
    best(eligible, (p) => per(p, "saves")).forEach(({ p, v }) =>
      add("goldenGlove", "Golden Glove", subj(p), v, `${v.toFixed(2)} saves per game`));
  }

  // ---- bettor awards, from that season's bets ----
  const stats = leagueStats(bets, users, { season });
  const active = stats.filter((r) => r.bets >= MIN_BETS_FOR_AWARD);
  const bsubj = (r) => ({ userId: r.userId, name: r.name });
  const champ = stats.filter((r) => r.bets > 0).sort((a, b) => b.profit - a.profit)[0];
  if (champ && champ.profit > 0) add("champion", "Champion", bsubj(champ), champ.profit, `+${champ.profit} pts profit over the season`);
  const bigWin = active.slice().sort((a, b) => b.biggestWin - a.biggestWin)[0];
  if (bigWin && bigWin.biggestWin > 0) add("biggestWin", "Biggest Win", bsubj(bigWin), bigWin.biggestWin, `+${bigWin.biggestWin} pts from a single bet`);
  const degen = stats.slice().sort((a, b) => b.bets - a.bets)[0];
  if (degen && degen.bets >= MIN_BETS_FOR_AWARD) add("degenerate", "The Degenerate", bsubj(degen), degen.bets,
    `${degen.bets} bets placed, ${degen.staked} pts through the door`);

  const streak = active.slice().sort((a, b) => b.bestStreak - a.bestStreak)[0];
  if (streak && streak.bestStreak >= 2) add("hotHand", "Hot Hand", bsubj(streak), streak.bestStreak, `${streak.bestStreak} winning bets in a row`);

  return out;
}
// ---- team history -----------------------------------------------------------
// Per-season team records, worked out from the games themselves rather than a
// stored snapshot. That means history covers seasons already played, and stays
// honest if a game is later amended, deleted or corrected.
export function teamSeasonHistory(matches, teamId) {
  const bySeason = {};
  matches.forEach((m) => {
    if (m.status !== "settled") return;
    const side = m.teamAId === teamId ? "A" : m.teamBId === teamId ? "B" : null;
    if (!side) return;
    const sc = teamGameScore(m, m.results || {}, side);
    if (!sc) return;
    const season = m.season ?? 1;
    const r = bySeason[season] = bySeason[season] || {
      season, games: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, results: [],
    };
    const outcome = sc.gf > sc.ga ? "win" : sc.gf < sc.ga ? "loss" : "draw";
    r.games += 1;
    r[outcome === "win" ? "wins" : outcome === "loss" ? "losses" : "draws"] += 1;
    r.gf += sc.gf; r.ga += sc.ga;
    r.results.push({
      matchId: m.id, name: m.name, at: m.settledAt || m.lockAt || m.createdAt || null,
      gf: sc.gf, ga: sc.ga, outcome,
    });
  });
  return Object.values(bySeason)
    .map((r) => ({ ...r, results: r.results.sort((a, b) => (b.at || 0) - (a.at || 0)) }))
    .sort((a, b) => b.season - a.season);
}

// Who scored for a team across a set of games — the club's own top scorers.
export function teamScorers(matches, teamId, playersById = {}) {
  const tally = {};
  matches.forEach((m) => {
    if (m.status !== "settled") return;
    const side = m.teamAId === teamId ? "A" : m.teamBId === teamId ? "B" : null;
    if (!side) return;
    const ids = side === "A" ? (m.lineupPlayerIds || []) : (m.lineupBPlayerIds || []);
    ids.forEach((pid) => {
      if ((m.scratched || []).includes(pid)) return;
      const res = (m.results || {})[pid] || {};
      const sp = SPORTS[m.sport || "soccer"];
      const g = Number(res[sp.scoreMarket] || res.goals || 0);
      const a = Number(res.assists || 0);
      const t = tally[pid] = tally[pid] || { playerId: pid, name: playersById[pid]?.name || "Player", games: 0, goals: 0, assists: 0 };
      t.games += 1; t.goals += g; t.assists += a;
    });
  });
  return Object.values(tally).sort((x, y) => y.goals - x.goals || y.assists - x.assists);
}
