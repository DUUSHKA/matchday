/* src/backend.js — real implementation of the app's `backend` seam.
 *
 * makeBackend(apiUrl) returns { ENABLED, load, save } plus auth helpers.
 * main.jsx assigns it to window.__MATCHDAY_BACKEND__ when VITE_API_URL is set,
 * and MatchdayBets.jsx picks it up automatically.
 *
 *  - load()        → GET /state (+ /boost), shaped into the app's state object
 *  - save(action)  → translates a reducer action into the matching API call
 *
 * The server is the source of truth: after each save the app's 5s poll re-loads
 * /state, so optimistic local updates get reconciled.
 */

const TOKEN_KEY = "matchday_token";
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export function makeBackend(apiUrl) {
  const base = apiUrl.replace(/\/$/, "");
  const headers = () => ({ "Content-Type": "application/json", ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}) });

  async function req(method, path, body) {
    const res = await fetch(base + path, { method, headers: headers(), body: body ? JSON.stringify(body) : undefined });
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try { msg = (await res.json()).error || msg; } catch {}
      throw new Error(msg);
    }
    return res.status === 204 ? null : res.json();
  }

  // ---- auth (call these from your login screen) ----
  async function register(username, password) { const r = await req("POST", "/auth/register", { username, password }); setToken(r.token); return r; }
  async function login(username, password) { const r = await req("POST", "/auth/login", { username, password }); setToken(r.token); return r; }
  function logout() { setToken(null); }

  // ---- load: server state → app state shape ----
  async function load() {
    if (!getToken()) return null; // not logged in yet
    const state = await req("GET", "/state");
    return {
      config: state.config,
      players: state.players,
      matches: state.matches,           // each match carries its own .boost
      users: state.users,               // current user includes boostsClaimed
      teams: state.teams || {},
      bets: state.bets || {},
      season: state.season,
      groups: state.groups || {},
      playerSeasons: state.playerSeasons || [],
      transfers: state.transfers || [],
      trophies: state.trophies || [],
      news: state.news || [],
      newsRead: state.newsRead || [],
      voteRounds: state.voteRounds || [],
      seasonPlayerStats: state.seasonPlayerStats || [],
      voteEligible: state.voteEligible || [],
      everPlayed: state.everPlayed || [],
      voteTurnout: state.voteTurnout || null,
      ceremonySeen: state.ceremonySeen || [],
      myVotes: state.myVotes || [],
      seasonHistory: state.seasonHistory,
    };
  }

  // ---- save: reducer action → API call ----
  async function save(action) {
    switch (action.type) {
      case "CREATE_MATCH":
        return req("POST", "/matches", action.input);
      case "LOCK_MATCH":
        return req("POST", `/matches/${action.matchId}/lock`);
      case "AMEND_MATCH":
        return req("POST", `/matches/${action.matchId}/amend`, { results: action.results, firstScorerId: action.firstScorerId });
      case "SETTLE_MATCH":
        return req("POST", `/matches/${action.matchId}/settle`, {
          results: action.results, firstScorerId: action.firstScorerId, partial: action.partial,
        });
      case "ADD_PLAYER":
        return req("POST", "/players", { name: action.player.name, sport: action.player.sport, position: action.player.position });
      case "PLACE_BET":
        return req("POST", "/bets", {
          promo: action.bet.promo || undefined,
          matchId: action.bet.matchId,
          legs: action.bet.legs.map((l) => l.sel.custom
            ? { custom: true, playerId: l.sel.playerId, market: l.sel.market, side: l.sel.side, line: l.sel.line }
            : l.sel.customTeam
            ? { customTeam: true, scoreKey: l.sel.scoreKey, side: l.sel.side, line: l.sel.line }
            : l.sel.type === "either"
            ? { either: true, condId: l.sel.condId, playerIds: l.sel.playerIds }
            : { selectionId: l.sel.id }),
          stake: action.bet.stake,
        });
      case "CREATE_GROUP":
        return req("POST", "/groups", { name: action.group.name, inviteIds: action.group.invitedIds });
      case "GROUP_INVITE":
        return req("POST", `/groups/${action.groupId}/invite`, { userIds: action.userIds });
      case "GROUP_RESPOND":
        return req("POST", `/groups/${action.groupId}/respond`, { accept: action.accept });
      case "GROUP_LEAVE":
        return req("POST", `/groups/${action.groupId}/leave`);
      case "DELETE_GROUP":
        return req("DELETE", `/groups/${action.groupId}`);
      case "PLACE_FEATURED":
        return req("POST", "/featured/take", { matchId: action.bet.matchId, featuredId: action.bet.featuredId, stake: action.bet.stake });
      case "ADD_PLAYER_TO_MATCH":
        return req("POST", `/matches/${action.matchId}/add-player`, { playerId: action.playerId, side: action.side || "A" });
      case "UNPLAY_PLAYER":
        return req("POST", `/matches/${action.matchId}/unplay`, { playerId: action.playerId });
      case "REROLL_FEATURED":
        return req("POST", `/matches/${action.matchId}/reroll-featured`);
      case "REROLL_BOOST":
        return req("POST", `/matches/${action.matchId}/reroll-boost`);
      case "SET_LOCK_TIME":
        return req("POST", `/matches/${action.matchId}/lock-at`, { lockAt: action.lockAt });
      case "SCRATCH_PLAYER":
        return req("POST", `/matches/${action.matchId}/scratch`, { playerId: action.playerId });
      case "POST_NEWS":
        return req("POST", "/news", { headline: action.item.headline, body: action.item.body, playerId: action.item.playerId, effect: action.item.effect, matchId: action.item.matchId });
      case "CLEAR_NEWS":
        return req("POST", `/news/${action.newsId}/clear`);
      case "MARK_NEWS_READ":
        return req("POST", "/news/read", { ids: action.ids });
      case "CAST_VOTE":
        return req("POST", "/votes", { season: action.season, award: action.award, playerId: action.playerId, userTarget: action.userTarget });
      case "TOGGLE_TOTY":
        return req("POST", "/votes/toty", { season: action.season, on: action.on });
      case "SET_VOTE_DEADLINE":
        return req("POST", "/votes/deadline", { season: action.season, closesAt: action.closesAt });
      case "NAME_SEASON":
        return req("POST", "/season/label", { label: action.label, number: action.number });
      case "CEREMONY_SEEN":
        return req("POST", "/ceremony/seen", { season: action.season });
      case "CLOSE_VOTING":
        return req("POST", "/votes/close", { season: action.season });
      case "LINK_PLAYER":
        return req("POST", `/players/${action.playerId}/link`, { userId: action.userId || null });
      case "DONATE_POINTS":
        return req("POST", "/transfer", { toUserId: action.toId, amount: action.amount, note: action.note });
      case "CANCEL_BET":
        return req("DELETE", `/bets/${action.betId}`);
      case "PLACE_BOOST":
        return req("POST", "/boost/claim", { matchId: action.matchId, stake: action.bet.stake });
      case "EDIT_PLAYER":
        return req("PATCH", `/players/${action.player.id}`, {
          name: action.player.name, position: action.player.position,
          gamesPlayed: action.player.gamesPlayed, stats: action.player.stats,
        });
      case "REMOVE_PLAYER":
        return req("DELETE", `/players/${action.id}`);
      case "START_SEASON":
        return req("POST", "/season/new");
      case "UPDATE_CONFIG":
        return req("PATCH", "/config", action.patch);
      case "ADD_TEAM":
        return req("POST", "/teams", { id: action.team.id, name: action.team.name, sport: action.team.sport, playerIds: action.team.playerIds });
      case "EDIT_TEAM":
        return req("PATCH", `/teams/${action.team.id}`, { name: action.team.name, playerIds: action.team.playerIds });
      case "REMOVE_TEAM":
        return req("DELETE", `/teams/${action.id}`);
      case "DELETE_MATCH":
        return req("DELETE", `/matches/${action.matchId}`);
      // CLAIM_BONUS happens automatically inside GET /state.
      default:
        return null;
    }
  }

  return { ENABLED: true,
    loadMatchMvp: (matchId) => req("GET", `/matches/${matchId}/mvp`),
    amendMatchMvp: (matchId, body) => req("POST", `/matches/${matchId}/motm-amend`, body),
    saveMatchMvp: (matchId, playerId) => req("POST", `/matches/${matchId}/mvp`, { playerId }),
    loadTeamHistory: (teamId) => req("GET", `/teams/${teamId}/history`),
    loadHistory: (before) => req("GET", `/matches/history?limit=20${before ? `&before=${before}` : ""}`), load, save, login, register, logout };
}
