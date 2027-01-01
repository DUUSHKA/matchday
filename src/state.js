import { DEFAULT_CONFIG, SPORTS, START_BALANCE, actualOutcome, applyGameToRecord, blankRecord, buildMatch, revertGameFromRecord, settleBet, sportOf, teamGameScore, addPlayerToMatch, seasonAwards, rollBoost, rollFeatured } from "../shared/engine.mjs";

export const SEASON_HISTORY_KEEP = 0.35;
export const ACTION_LABELS = {
  PLACE_BET: "Bet", SCRATCH_PLAYER: "Removing player", UNPLAY_PLAYER: "Correcting who played", SET_LOCK_TIME: "Betting deadline", REROLL_BOOST: "New boost", REROLL_FEATURED: "New parlays", ADD_PLAYER_TO_MATCH: "Adding player", LINK_PLAYER: "Linking player", CAST_VOTE: "Your vote", POST_NEWS: "Posting story", CLEAR_NEWS: "Clearing story", CLOSE_VOTING: "Closing voting", SET_VOTE_DEADLINE: "Voting deadline", TOGGLE_TOTY: "Team of the Year", NAME_SEASON: "Season name", DONATE_POINTS: "Sending points", PLACE_BOOST: "Super Boost", CREATE_MATCH: "New match",
  SETTLE_MATCH: "Settlement", DELETE_MATCH: "Delete", LOCK_MATCH: "Lock",
  ADD_PLAYER: "Add player", EDIT_PLAYER: "Player edit", REMOVE_PLAYER: "Remove player",
  ADD_TEAM: "New team", EDIT_TEAM: "Team edit", REMOVE_TEAM: "Remove team",
  START_SEASON: "New season", UPDATE_CONFIG: "Settings change",
};

const mkStats = (sport, pos, gp, ev) => {
  const sp = SPORTS[sport];
  const out = {};
  sp.markets.forEach((m) => {
    const total = ev[m] || 0;
    out[m] = { totalEvents: total, lambdaRecent: gp ? total / gp : sp.baselines[pos][m] };
  });
  return out;
};
const mkPlayer = (sport, id, name, pos, gp, ev) => ({
  id, name, sport, position: pos, gamesPlayed: gp, stats: mkStats(sport, pos, gp, ev),
});

const SEED_PLAYERS = {
  // soccer
  p1: mkPlayer("soccer", "p1", "Marcus Reed", "ST", 10, { goals: 6, headers: 2, penalties: 1, outsideBox: 1, assists: 2, tackles: 5, interceptions: 4, shots: 28, shotsOnTarget: 13, yellowCards: 1 }),
  p2: mkPlayer("soccer", "p2", "Dylan Cho", "ST", 10, { goals: 1, outsideBox: 1, assists: 1, tackles: 4, interceptions: 3, shots: 18, shotsOnTarget: 7, yellowCards: 2 }),
  p3: mkPlayer("soccer", "p3", "Priya Nair", "W", 10, { goals: 3, freeKicks: 1, outsideBox: 1, assists: 6, tackles: 9, interceptions: 7, shots: 16, shotsOnTarget: 7, yellowCards: 1 }),
  p4: mkPlayer("soccer", "p4", "Sofia Marin", "AM", 10, { goals: 2, freeKicks: 1, penalties: 1, assists: 7, tackles: 12, interceptions: 9, shots: 14, shotsOnTarget: 6, yellowCards: 2 }),
  p5: mkPlayer("soccer", "p5", "Tariq Bello", "CM", 10, { goals: 1, outsideBox: 1, assists: 2, tackles: 26, interceptions: 17, shots: 7, shotsOnTarget: 3, yellowCards: 4 }),
  p6: mkPlayer("soccer", "p6", "Jordan Slade", "CB", 10, { goals: 5, headers: 4, assists: 1, tackles: 21, interceptions: 22, shots: 9, shotsOnTarget: 5, yellowCards: 3 }),
  p7: mkPlayer("soccer", "p7", "Evan Cole", "FB", 10, { goals: 0, assists: 3, tackles: 23, interceptions: 19, shots: 5, shotsOnTarget: 2, yellowCards: 3 }),
  p8: mkPlayer("soccer", "p8", "Noah Frost", "GK", 10, { saves: 41, tackles: 1, interceptions: 1, yellowCards: 0 }),
  // basketball — includes a high-scoring guard and a defensive big so stats clearly beat position
  b1: mkPlayer("basketball", "b1", "Andre Watts", "PG", 12, { points: 290, rebounds: 52, assists: 102, threes: 34, steals: 22, blocks: 4, turnovers: 38 }),
  b2: mkPlayer("basketball", "b2", "Cole Jensen", "SG", 12, { points: 246, rebounds: 48, assists: 40, threes: 41, steals: 16, blocks: 6, turnovers: 26 }),
  b3: mkPlayer("basketball", "b3", "Marcus Vale", "SF", 12, { points: 198, rebounds: 78, assists: 50, threes: 24, steals: 18, blocks: 10, turnovers: 22 }),
  b4: mkPlayer("basketball", "b4", "Theo Banks", "PF", 12, { points: 168, rebounds: 120, assists: 36, threes: 8, steals: 12, blocks: 18, turnovers: 20 }),
  b5: mkPlayer("basketball", "b5", "Big Sal Romano", "C", 12, { points: 156, rebounds: 142, assists: 28, threes: 2, steals: 8, blocks: 34, turnovers: 24 }),
  b6: mkPlayer("basketball", "b6", "Quincy Park", "SG", 12, { points: 132, rebounds: 40, assists: 60, threes: 30, steals: 20, blocks: 5, turnovers: 30 }),
  b7: mkPlayer("basketball", "b7", "Devin Cross", "SF", 12, { points: 210, rebounds: 66, assists: 44, threes: 38, steals: 24, blocks: 8, turnovers: 28 }),
  b8: mkPlayer("basketball", "b8", "Ray Okafor", "C", 12, { points: 188, rebounds: 110, assists: 20, threes: 0, steals: 6, blocks: 40, turnovers: 22 }),
};
const SEED_USERS = {
  u1: { id: "u1", name: "demo", balance: START_BALANCE, password: "demo1234" },
  u2: { id: "u2", name: "Sam", balance: START_BALANCE, password: "password" },
  u3: { id: "u3", name: "Maya", balance: START_BALANCE, password: "password" },
  u4: { id: "u4", name: "Leo", balance: START_BALANCE, password: "password" },
};

export function initState() {
  const soccerIds = Object.keys(SEED_PLAYERS).filter((id) => SEED_PLAYERS[id].sport === "soccer");
  const hoopIds = Object.keys(SEED_PLAYERS).filter((id) => SEED_PLAYERS[id].sport === "basketball");
  const m1 = buildMatch({ name: "Sunday Kickabout", sport: "soccer", mode: "unknownOpponent", lineupPlayerIds: soccerIds }, SEED_PLAYERS, DEFAULT_CONFIG);
  const m2 = buildMatch({ name: "Friday Night Hoops", sport: "basketball", mode: "unknownOpponent", lineupPlayerIds: hoopIds }, SEED_PLAYERS, DEFAULT_CONFIG);
  const m3 = buildMatch({
    name: "Riverside vs Eastside", sport: "basketball", mode: "twoTeams",
    teamAName: "Riverside Run", teamBName: "Eastside Elite",
    lineupPlayerIds: ["b1", "b3", "b4", "b8"],
    lineupBPlayerIds: ["b2", "b7", "b5", "b6"],
  }, SEED_PLAYERS, DEFAULT_CONFIG);
  return {
    config: DEFAULT_CONFIG,
    players: SEED_PLAYERS,
    users: SEED_USERS,
    matches: { [m1.id]: m1, [m2.id]: m2, [m3.id]: m3 },
    bets: {},
    teams: {
      t1: { id: "t1", name: "Northside Reds", sport: "soccer", playerIds: ["p1", "p3", "p5", "p6"], record: { games: 6, wins: 4, draws: 1, losses: 1, gf: 13, ga: 7 } },
      t2: { id: "t2", name: "Harbour Blues", sport: "soccer", playerIds: ["p2", "p4", "p7", "p8"], record: { games: 6, wins: 2, draws: 1, losses: 3, gf: 8, ga: 11 } },
    },
    season: { number: 1, startedAt: Date.now() },
    playerSeasons: [],
    transfers: [],
    trophies: [],
    news: [],
    newsRead: [],
    voteRounds: [],
    ceremonySeen: [],
    myVotes: [],
    groups: {},
    seasonHistory: [],
  };
}

/* ============================================================================
   REDUCER
   ========================================================================== */


export function reducer(state, action) {
  switch (action.type) {
    case "HYDRATE":
      return { ...state, ...action.data };
    case "UPDATE_CONFIG":
      return { ...state, config: { ...state.config, ...action.patch } };
    case "ADD_USER":
    case "CREATE_ACCOUNT": {
      const u = action.user;
      return { ...state, users: { ...state.users, [u.id]: u } };
    }
    case "CLAIM_BONUS": {
      const u = state.users[action.userId];
      if (!u || u.lastBonus === action.date) return state;
      return { ...state, users: { ...state.users, [u.id]: { ...u, balance: u.balance + 100, lastBonus: action.date } } };
    }
    case "ADD_TEAM":
    case "EDIT_TEAM":
      return { ...state, teams: { ...state.teams, [action.team.id]: { record: blankRecord(), ...state.teams[action.team.id], ...action.team } } };
    case "REMOVE_TEAM": {
      const teams = { ...state.teams }; delete teams[action.id];
      return { ...state, teams };
    }
    case "DELETE_MATCH": {
      const match = state.matches[action.matchId];
      if (!match) return state;
      const users = { ...state.users };
      const bets = { ...state.bets };
      const players = { ...state.players };
      // reverse every bet's money: refund stake if pending, else undo (stake - payout)
      Object.values(state.bets).forEach((b) => {
        if (b.matchId !== action.matchId) return;
        const u = users[b.userId];
        if (u) {
          const adj = b.status === "pending" ? b.stake : b.stake - (b.payout || 0);
          users[b.userId] = { ...u, balance: Math.max(0, u.balance + adj) };
        }
        delete bets[b.id];
      });
      // reverse the additive stat effects of a settled ranked game (totals + games)
      const teams = { ...state.teams };
      if (match.status === "settled" && match.results) {
        const revertTeam = (teamId, side) => {
          if (!teamId || !teams[teamId]) return;
          const sc = teamGameScore(match, match.results, side);
          if (sc) teams[teamId] = { ...teams[teamId], record: revertGameFromRecord(teams[teamId].record, sc.gf, sc.ga) };
        };
        revertTeam(match.teamAId, "A");
        revertTeam(match.teamBId, "B");
      }
      if (match.status === "settled" && match.ranked && match.results) {
        const ratio = match.durationRatio || 1;
        [...match.lineupPlayerIds, ...(match.lineupBPlayerIds || [])].forEach((pid) => {
          const p = players[pid]; if (!p) return;
          const r = match.results[pid] || {};
          const stats = { ...p.stats };
          sportOf(p).markets.forEach((m) => {
            stats[m] = { ...stats[m], totalEvents: Math.max(0, stats[m].totalEvents - Number(r[m] || 0)) };
          });
          players[pid] = { ...p, gamesPlayed: Math.max(0, p.gamesPlayed - ratio), stats };
        });
      }
      const matches = { ...state.matches }; delete matches[action.matchId];
      return { ...state, matches, bets, users, players, teams };
    }
    case "START_SEASON": {
      const standings = Object.values(state.users)
        .map((u) => ({ name: u.name, balance: u.balance, profit: u.balance - START_BALANCE }))
        .sort((a, b) => b.balance - a.balance);
      const season = state.season || { number: 1, startedAt: Date.now() };
      const history = [...(state.seasonHistory || []), { number: season.number, startedAt: season.startedAt, endedAt: Date.now(), standings }];
      const users = {};
      Object.values(state.users).forEach((u) => { users[u.id] = { ...u, balance: START_BALANCE, boostsClaimed: undefined }; });
      // pending bets don't carry across seasons — void them (no payout)
      const bets = {};
      Object.values(state.bets).forEach((b) => { bets[b.id] = b.status === "pending" ? { ...b, status: "void" } : b; });
      // Soften career history: keep the player's established LEVEL (the per-game
      // rate) but shrink the sample so new-season games move the line fast. Form
      // (lambdaRecent) resets to that level, then this season's results define it.
      // award + freeze this season's trophies from the raw numbers
      const awardRows = Object.values(state.players).map((p) => ({
        playerId: p.id, name: p.name, userId: p.userId || null, sport: p.sport,
        gamesPlayed: p.gamesPlayed, stats: p.stats,
      }));
      const newTrophies = seasonAwards({
        playerRows: awardRows, bets: state.bets, users: state.users,
        season: season.number, startedAt: season.startedAt,
      });
      // archive each player's RAW totals for the season that just ended
      const playerSeasons = [...(state.playerSeasons || [])];
      Object.values(state.players).forEach((p) => {
        playerSeasons.push({ playerId: p.id, season: season.number, name: p.name, sport: p.sport, position: p.position, gamesPlayed: p.gamesPlayed, stats: JSON.parse(JSON.stringify(p.stats)) });
      });
      const players = {};
      Object.values(state.players).forEach((p) => {
        const gp = p.gamesPlayed * SEASON_HISTORY_KEEP;
        const stats = {};
        sportOf(p).markets.forEach((m) => {
          const rate = p.gamesPlayed > 0 ? p.stats[m].totalEvents / p.gamesPlayed : p.stats[m].lambdaRecent;
          stats[m] = { totalEvents: p.stats[m].totalEvents * SEASON_HISTORY_KEEP, lambdaRecent: rate };
        });
        players[p.id] = { ...p, gamesPlayed: gp, stats };
      });
      return { ...state, users, bets, players, playerSeasons, trophies: [...newTrophies, ...(state.trophies || [])], season: { number: season.number + 1, startedAt: Date.now() }, seasonHistory: history };
    }
    case "PLACE_BOOST": {
      const bet = action.bet;
      const u = state.users[bet.userId];
      return {
        ...state,
        bets: { ...state.bets, [bet.id]: bet },
        users: { ...state.users, [u.id]: { ...u, balance: u.balance - bet.stake, boostsClaimed: { ...(u.boostsClaimed || {}), [action.matchId]: true } } },
      };
    }
    case "ADD_PLAYER":
    case "EDIT_PLAYER": {
      const p = action.player;
      return { ...state, players: { ...state.players, [p.id]: p } };
    }
    case "REMOVE_PLAYER": {
      const players = { ...state.players };
      delete players[action.id];
      return { ...state, players };
    }
    case "CREATE_MATCH": {
      const m = action.match || buildMatch(action.input, state.players, state.config);
      // a story shapes the next game only — spend it now
      const lineupIds = [...(m.lineupPlayerIds || []), ...(m.lineupBPlayerIds || [])];
      const spentNews = (state.news || []).map((n) =>
        n.active && n.effect !== 0 && n.playerId && lineupIds.includes(n.playerId)
          ? { ...n, active: false, appliedMatchId: m.id } : n);
      const clearedPlayers = { ...state.players };
      lineupIds.forEach((pid) => {
        if (clearedPlayers[pid]?.newsEffect) clearedPlayers[pid] = { ...clearedPlayers[pid], newsEffect: 0 };
      });
      return { ...state, news: spentNews, players: clearedPlayers, matches: { ...state.matches, [m.id]: m } };
    }
    case "LOCK_MATCH": {
      const m = state.matches[action.matchId];
      return { ...state, matches: { ...state.matches, [m.id]: { ...m, status: "locked" } } };
    }
    case "ADD_PLAYER_TO_MATCH": {
      const match = state.matches[action.matchId];
      if (!match || match.status !== "open") return state;
      const { match: updated, error } = addPlayerToMatch(match, state.players, state.config, action.playerId, action.side || "A");
      if (error) return state;
      return { ...state, matches: { ...state.matches, [action.matchId]: updated } };
    }
    case "UNPLAY_PLAYER": {
      // settled game: they were in the lineup but didn't actually play
      const { matchId, playerId } = action;
      const match = state.matches[matchId];
      if (!match || match.status !== "settled" || (match.scratched || []).includes(playerId)) return state;
      const results = { ...(match.results || {}) };
      delete results[playerId];
      const next = {
        ...match, results,
        lineupPlayerIds: (match.lineupPlayerIds || []).filter((id) => id !== playerId),
        lineupBPlayerIds: (match.lineupBPlayerIds || []).filter((id) => id !== playerId),
        scratched: [...(match.scratched || []), playerId],
      };
      return { ...state, matches: { ...state.matches, [matchId]: next } };
    }
    case "REROLL_FEATURED": {
      const m4 = state.matches[action.matchId];
      if (!m4 || m4.status !== "open") return state;
      const featured = rollFeatured(m4);
      if (!featured.length) return state;
      return { ...state, matches: { ...state.matches, [action.matchId]: { ...m4, featured } } };
    }
    case "REROLL_BOOST": {
      const m3 = state.matches[action.matchId];
      if (!m3 || m3.status !== "open") return state;
      const boost = rollBoost(m3, m3.boost?.selId || null);
      if (!boost) return state;
      return { ...state, matches: { ...state.matches, [action.matchId]: { ...m3, boost } } };
    }
    case "SET_LOCK_TIME": {
      const m2 = state.matches[action.matchId];
      if (!m2 || m2.status !== "open") return state;
      return { ...state, matches: { ...state.matches, [action.matchId]: { ...m2, lockAt: action.lockAt || null } } };
    }
    case "SCRATCH_PLAYER": {
      // player didn't show: pull them from the game, void + refund affected bets
      const { matchId, playerId } = action;
      const match = state.matches[matchId];
      if (!match || match.status === "settled") return state;
      const bets = { ...state.bets };
      const users = { ...state.users };
      Object.values(state.bets).forEach((b) => {
        if (b.matchId !== matchId || b.status !== "pending") return;
        const hits = (l) => l.sel?.playerId === playerId
          || (Array.isArray(l.sel?.playerIds) && l.sel.playerIds.includes(playerId));
        if (!b.legs.some((l) => !l.voided && hits(l))) return;
        const nextLegs = b.legs.map((l) => (hits(l) ? { ...l, voided: true } : l));
        const survivors = nextLegs.filter((l) => !l.voided);
        if (survivors.length === 0) {
          bets[b.id] = { ...b, legs: nextLegs, status: "void", payout: b.stake };
          const u = users[b.userId];
          if (u) users[u.id] = { ...u, balance: u.balance + b.stake,
            ...(b.boost ? { boostsClaimed: Object.fromEntries(Object.entries(u.boostsClaimed || {}).filter(([k]) => k !== matchId)) } : {}) };
        } else {
          bets[b.id] = { ...b, legs: nextLegs };
        }
      });
      const selections = (match.selections || []).filter((s) => s.playerId !== playerId
        && !(Array.isArray(s.playerIds) && s.playerIds.includes(playerId)));
      const liveIds = new Set(selections.map((s) => s.id));
      const next = {
        ...match,
        lineupPlayerIds: (match.lineupPlayerIds || []).filter((id) => id !== playerId),
        lineupBPlayerIds: (match.lineupBPlayerIds || []).filter((id) => id !== playerId),
        selections, scratched: [...(match.scratched || []), playerId],
        featured: (match.featured || []).filter((f) => f.selIds.every((id) => liveIds.has(id))),
        boost: match.boost && liveIds.has(match.boost.selId) ? match.boost : null,
      };
      return { ...state, bets, users, matches: { ...state.matches, [matchId]: next } };
    }
    case "POST_NEWS": {
      const n = action.item;
      const players = n.playerId && state.players[n.playerId]
        ? { ...state.players, [n.playerId]: { ...state.players[n.playerId], newsEffect: n.effect || 0 } }
        : state.players;
      return { ...state, players, news: [n, ...(state.news || [])].slice(0, 40) };
    }
    case "CLEAR_NEWS": {
      const news = (state.news || []).map((n) => n.id === action.newsId ? { ...n, active: false, effect: 0 } : n);
      const target = (state.news || []).find((n) => n.id === action.newsId);
      let players = state.players;
      if (target?.playerId && state.players[target.playerId]) {
        const still = news.find((n) => n.active && n.playerId === target.playerId);
        players = { ...state.players, [target.playerId]: { ...state.players[target.playerId], newsEffect: still?.effect || 0 } };
      }
      return { ...state, news, players };
    }
    case "TOGGLE_TOTY": {
      const rounds = (state.voteRounds || []).map((r) => r.season === action.season ? { ...r, includeToty: action.on } : r);
      return { ...state, voteRounds: rounds };
    }
    case "SET_VOTE_DEADLINE": {
      const rounds = (state.voteRounds || []).map((r) => r.season === action.season ? { ...r, closesAt: action.closesAt } : r);
      return { ...state, voteRounds: rounds };
    }
    case "NAME_SEASON": {
      const num = action.number ?? (state.season || {}).number;
      const season = (state.season || {}).number === num ? { ...state.season, label: action.label || undefined } : state.season;
      const seasonHistory = (state.seasonHistory || []).map((h) => h.number === num ? { ...h, label: action.label || undefined } : h);
      return { ...state, season, seasonHistory };
    }
    case "CEREMONY_SEEN":
      return { ...state, ceremonySeen: [...new Set([...(state.ceremonySeen || []), action.season])] };
    case "MARK_NEWS_READ":
      return { ...state, newsRead: [...new Set([...(state.newsRead || []), ...action.ids])] };
    case "CAST_VOTE": {
      const { season, award, playerId, userTarget, voterId } = action;
      const others = (state.myVotes || []).filter((v) => !(v.season === season && v.award === award));
      // no target = leaving this award blank, so the ballot line goes away
      if (!playerId && !userTarget) return { ...state, myVotes: others };
      return { ...state, myVotes: [...others, { season, award, playerId, userTarget, voterId }] };
    }
    case "CLOSE_VOTING": {
      const season = action.season;
      const rounds = (state.voteRounds || []).map((r) => r.season === season ? { ...r, status: "closed" } : r);
      const trophies = [...(action.trophies || []), ...(state.trophies || [])];
      return { ...state, voteRounds: rounds, trophies };
    }
    case "LINK_PLAYER": {
      const p = state.players[action.playerId];
      if (!p) return state;
      return { ...state, players: { ...state.players, [p.id]: { ...p, userId: action.userId || undefined } } };
    }
    case "DONATE_POINTS": {
      const { fromId, toId, amount, note } = action;
      const amt = Math.floor(Number(amount) || 0);
      const from = state.users[fromId], to = state.users[toId];
      if (!from || !to || fromId === toId || amt <= 0 || from.balance < amt) return state;
      return {
        ...state,
        users: {
          ...state.users,
          [fromId]: { ...from, balance: from.balance - amt },
          [toId]: { ...to, balance: to.balance + amt },
        },
        transfers: [{ id: `t_${Date.now()}`, from: fromId, to: toId, amount: amt, note: note || undefined, at: Date.now() },
          ...(state.transfers || [])].slice(0, 60),
      };
    }
    case "CANCEL_BET": {
      const b = state.bets[action.betId];
      if (!b || b.status !== "pending") return state;
      const m = state.matches[b.matchId];
      if (!m || m.status !== "open" || (m.lockAt && Date.now() >= m.lockAt)) return state;
      const bets = { ...state.bets }; delete bets[action.betId];
      const u = state.users[b.userId];
      const users = u ? { ...state.users, [u.id]: {
        ...u, balance: u.balance + b.stake,
        ...(b.boost ? { boostsClaimed: Object.fromEntries(Object.entries(u.boostsClaimed || {}).filter(([k]) => k !== b.matchId)) } : {}),
      } } : state.users;
      return { ...state, bets, users };
    }
    case "CREATE_GROUP": {
      const g = action.group;
      return { ...state, groups: { ...(state.groups || {}), [g.id]: g } };
    }
    case "GROUP_INVITE": {
      const g = (state.groups || {})[action.groupId];
      if (!g) return state;
      const invited = [...new Set([...(g.invitedIds || []), ...action.userIds])].filter((x) => !g.memberIds.includes(x));
      return { ...state, groups: { ...state.groups, [g.id]: { ...g, invitedIds: invited } } };
    }
    case "GROUP_RESPOND": {
      const g = (state.groups || {})[action.groupId];
      if (!g || !(g.invitedIds || []).includes(action.userId)) return state;
      const invitedIds = g.invitedIds.filter((x) => x !== action.userId);
      const memberIds = action.accept ? [...g.memberIds, action.userId] : g.memberIds;
      return { ...state, groups: { ...state.groups, [g.id]: { ...g, invitedIds, memberIds } } };
    }
    case "GROUP_LEAVE": {
      const g = (state.groups || {})[action.groupId];
      if (!g) return state;
      const memberIds = g.memberIds.filter((x) => x !== action.userId);
      const groups = { ...state.groups };
      if (memberIds.length === 0) delete groups[g.id];
      else groups[g.id] = { ...g, memberIds, ownerId: g.ownerId === action.userId ? memberIds[0] : g.ownerId };
      return { ...state, groups };
    }
    case "DELETE_GROUP": {
      const groups = { ...(state.groups || {}) };
      delete groups[action.groupId];
      return { ...state, groups };
    }
    case "PLACE_FEATURED": {
      const bet = action.bet;
      const u = state.users[bet.userId];
      return { ...state, bets: { ...state.bets, [bet.id]: bet },
        users: { ...state.users, [u.id]: { ...u, balance: u.balance - bet.stake } } };
    }
    case "PLACE_BET": {
      const bet = action.bet;
      const u = state.users[bet.userId];
      return {
        ...state,
        bets: { ...state.bets, [bet.id]: bet },
        users: { ...state.users, [u.id]: { ...u, balance: u.balance - bet.stake } },
      };
    }
    case "AMEND_MATCH": {
      // Correct a settled game's stats: claw back / top up payouts by the
      // difference, shift player totals by the exact delta (form corrected
      // exactly: L += alpha * delta / ratio), and swap the team-record score.
      const { matchId, results, firstScorerId } = action;
      const match = state.matches[matchId];
      if (!match || match.status !== "settled") return state;
      const sp = SPORTS[match.sport || "soccer"];
      const oldResults = match.results || {};
      const outcome = actualOutcome(match, results);

      const users = { ...state.users };
      const bets = { ...state.bets };
      Object.values(state.bets).forEach((b) => {
        if (b.matchId !== matchId) return;
        const { status, payout } = settleBet(b, results, firstScorerId, outcome);
        const newPay = Math.round(payout), diff = newPay - (b.payout || 0);
        bets[b.id] = { ...b, status, payout: newPay };
        if (diff !== 0 && users[b.userId]) {
          users[b.userId] = { ...users[b.userId], balance: Math.max(0, users[b.userId].balance + diff) };
        }
      });

      const players = { ...state.players };
      if (match.ranked) {
        const ratio = match.durationRatio || 1, a = state.config.alpha;
        [...match.lineupPlayerIds, ...(match.lineupBPlayerIds || [])].forEach((pid) => {
          const p = players[pid]; if (!p) return;
          const oldR = oldResults[pid] || {}, newR = results[pid] || {};
          const stats = { ...p.stats };
          let changed = false;
          sp.markets.forEach((mk) => {
            const delta = Number(newR[mk] || 0) - Number(oldR[mk] || 0);
            if (!delta) return;
            changed = true;
            stats[mk] = {
              totalEvents: Math.max(0, stats[mk].totalEvents + delta),
              lambdaRecent: Math.max(0, stats[mk].lambdaRecent + a * (delta / ratio)),
            };
          });
          if (changed) players[pid] = { ...p, stats };
        });
      }

      const teams = { ...state.teams };
      const swapTeam = (teamId, side) => {
        if (!teamId || !teams[teamId]) return;
        const oldSc = teamGameScore(match, oldResults, side), newSc = teamGameScore(match, results, side);
        if (!oldSc || !newSc) return;
        let rec = revertGameFromRecord(teams[teamId].record, oldSc.gf, oldSc.ga);
        rec = applyGameToRecord(rec, newSc.gf, newSc.ga);
        teams[teamId] = { ...teams[teamId], record: rec };
      };
      swapTeam(match.teamAId, "A");
      swapTeam(match.teamBId, "B");

      return {
        ...state, users, bets, players, teams,
        matches: { ...state.matches, [matchId]: { ...match, results, firstScorerId, outcome } },
      };
    }
    case "SETTLE_MATCH": {
      const { matchId, results, firstScorerId } = action;
      const match = state.matches[matchId];
      const outcome = actualOutcome(match, results);

      // 1) settle bets against frozen odds
      const users = { ...state.users };
      const bets = { ...state.bets };
      Object.values(state.bets).forEach((bet) => {
        if (bet.matchId !== matchId || bet.status !== "pending") return;
        const { status, payout } = settleBet(bet, results, firstScorerId, outcome);
        bets[bet.id] = { ...bet, status, payout };
        if (payout > 0) {
          const u = users[bet.userId];
          users[bet.userId] = { ...u, balance: u.balance + payout };
        }
      });

      // 2) then update player stats (Step 7), duration-normalized, only if ranked
      const players = { ...state.players };
      if (match.ranked) {
        const ratio = match.durationRatio || 1;
        const a = state.config.alpha;
        const allIds = [...match.lineupPlayerIds, ...(match.lineupBPlayerIds || [])];
        allIds.forEach((pid) => {
          const p = players[pid];
          if (!p) return;
          const r = results[pid] || {};
          const stats = { ...p.stats };
          sportOf(p).markets.forEach((mk) => {
            if (action.partial && !(mk in r)) return; // quick settle: only entered stats
            const raw = Number(r[mk] || 0);
            const prev = p.stats[mk];
            stats[mk] = {
              totalEvents: prev.totalEvents + raw,
              lambdaRecent: a * (raw / ratio) + (1 - a) * prev.lambdaRecent,
            };
          });
          players[pid] = { ...p, stats, gamesPlayed: p.gamesPlayed + ratio };
        });
      }

      // 3) update team records (twoTeams / myTeam, where a final score exists)
      const teams = { ...state.teams };
      const bumpTeam = (teamId, side) => {
        if (!teamId || !teams[teamId]) return;
        const sc = teamGameScore(match, results, side);
        if (sc) teams[teamId] = { ...teams[teamId], record: applyGameToRecord(teams[teamId].record, sc.gf, sc.ga) };
      };
      bumpTeam(match.teamAId, "A");
      bumpTeam(match.teamBId, "B");

      return {
        ...state, users, bets, players, teams,
        matches: { ...state.matches, [matchId]: { ...match, status: "settled", results, firstScorerId, outcome, settledAt: Date.now() } },
      };
    }
    default:
      return state;
  }
}

/* ============================================================================
   UI HELPERS
   ========================================================================== */
