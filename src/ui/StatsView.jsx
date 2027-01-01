import React, { useState } from "react";
import { Flame, Crown, Target, TrendingUp } from "lucide-react";
import { leagueStats, playerBetStats, seasonName, SPORTS } from "../../shared/engine.mjs";
import { fmtPts } from "../format.js";

// The Stats tab — per-player league records, browsable by everyone, filterable
// to This season / Last season / All-time. All computed from the bets already
// in state (each tagged with the season it was placed in).
export function StatsView({ state }) {
  const season = state.season || { number: 1 };
  const curNum = season.number;
  const hasLast = curNum > 1;
  const [scope, setScope] = useState("current"); // current | last | all
  const [view, setView] = useState("bettors");   // bettors | players

  const seasonArg = scope === "all" ? "all" : scope === "last" ? curNum - 1 : curNum;
  const scopeLabel = scope === "all" ? "All-time" : seasonName(scope === "last" ? curNum - 1 : curNum, state.seasonHistory);

  return (
    <div className="view">
      <div className="stats-head">
        <h2>League stats</h2>
        <div className="scope-chips">
          <button className={`chip ${view === "bettors" ? "chip-on" : ""}`} onClick={() => setView("bettors")}>Bettors</button>
          <button className={`chip ${view === "players" ? "chip-on" : ""}`} onClick={() => setView("players")}>Players</button>
          <button className={`chip ${view === "careers" ? "chip-on" : ""}`} onClick={() => setView("careers")}>Careers</button>
        </div>
        {view !== "careers" && <div className="scope-chips">
          <button className={`chip ${scope === "current" ? "chip-on" : ""}`} onClick={() => setScope("current")}>This season</button>
          {hasLast && <button className={`chip ${scope === "last" ? "chip-on" : ""}`} onClick={() => setScope("last")}>Last season</button>}
          <button className={`chip ${scope === "all" ? "chip-on" : ""}`} onClick={() => setScope("all")}>All-time</button>
        </div>}
      </div>
      {view === "bettors" ? <BettorStats state={state} seasonArg={seasonArg} scopeLabel={scopeLabel} />
        : view === "players" ? <PlayerStats state={state} seasonArg={seasonArg} scopeLabel={scopeLabel} />
        : <CareerStats state={state} />}
    </div>
  );
}

function BettorStats({ state, seasonArg, scopeLabel }) {
  // for a finished season we also have the final table it ended on
  const archived = typeof seasonArg === "number"
    ? (state.seasonHistory || []).find((h) => h.number === seasonArg)
    : null;
  const finalTable = archived?.standings || [];
  const rows = leagueStats(state.bets || {}, state.users || {}, { season: seasonArg });
  const active = rows.filter((r) => r.bets > 0);
  const top = (key) => active.slice().sort((a, b) => b[key] - a[key])[0];
  const mostProfit = top("profit");
  const bestStreak = top("bestStreak");
  const biggestWin = top("biggestWin");
  const sharpest = active.filter((r) => r.settled >= 3).sort((a, b) => b.winRate - a.winRate)[0];

  if (active.length === 0) return <p className="fine" style={{ marginTop: 20 }}>No bets recorded yet.</p>;
  return (
    <>
      <p className="fine">{scopeLabel} · {active.length} {active.length === 1 ? "bettor" : "bettors"}</p>
      {finalTable.length > 0 && (
        <div className="final-table">
          <div className="final-title">Final table · Season {seasonArg}</div>
          {finalTable.map((row, i) => (
            <div className="final-row" key={row.name + i}>
              <span className="final-rank">{i + 1}</span>
              <span className="final-name">{row.name}</span>
              <span className="final-pts">{fmtPts(row.balance)} pts</span>
              {typeof row.profit === "number" && (
                <span className={`final-pl ${row.profit >= 0 ? "up" : "down"}`}>{row.profit >= 0 ? "+" : ""}{fmtPts(row.profit)}</span>
              )}
            </div>
          ))}
        </div>
      )}
      <div className="super-grid">
        {mostProfit && mostProfit.profit > 0 && (
          <div className="super-card"><span className="super-lbl"><Crown size={13} /> Most profit</span>
            <span className="super-name">{mostProfit.name}</span><span className="super-val up">+{fmtPts(mostProfit.profit)}</span></div>
        )}
        {bestStreak && bestStreak.bestStreak >= 2 && (
          <div className="super-card"><span className="super-lbl"><Flame size={13} /> Best streak</span>
            <span className="super-name">{bestStreak.name}</span><span className="super-val">W{bestStreak.bestStreak}</span></div>
        )}
        {biggestWin && biggestWin.biggestWin > 0 && (
          <div className="super-card"><span className="super-lbl"><TrendingUp size={13} /> Biggest single win</span>
            <span className="super-name">{biggestWin.name}</span><span className="super-val up">+{fmtPts(biggestWin.biggestWin)}</span></div>
        )}
        {sharpest && (
          <div className="super-card"><span className="super-lbl"><Target size={13} /> Best win rate</span>
            <span className="super-name">{sharpest.name}</span><span className="super-val">{Math.round(sharpest.winRate * 100)}%</span></div>
        )}
      </div>
      <div className="stats-table">
        <div className="st-row st-head">
          <span className="st-name">Bettor</span><span>Bets</span><span>Win%</span><span>Streak</span><span className="st-pl">Profit</span>
        </div>
        {active.map((r) => (
          <details className="st-card" key={r.userId}>
            <summary className="st-row">
              <span className="st-name">{r.name}{r.curStreak >= 3 ? <span className="st-flame"><Flame size={11} /> W{r.curStreak}</span> : null}</span>
              <span>{r.bets}</span>
              <span>{r.settled ? Math.round(r.winRate * 100) + "%" : "—"}</span>
              <span>{r.bestStreak ? "W" + r.bestStreak : "—"}</span>
              <span className={`st-pl ${r.profit >= 0 ? "up" : "down"}`}>{r.profit >= 0 ? "+" : ""}{fmtPts(r.profit)}</span>
            </summary>
            <div className="st-detail">
              <div><span>Record</span><strong>{r.won}W · {r.lost}L{r.settled < r.bets ? ` · ${r.bets - r.settled} open` : ""}</strong></div>
              <div><span>Total staked</span><strong>{fmtPts(r.staked)}</strong></div>
              <div><span>Total returned</span><strong>{fmtPts(r.returned)}</strong></div>
              <div><span>Biggest win</span><strong>{r.biggestWin > 0 ? "+" + fmtPts(r.biggestWin) : "—"}</strong></div>
              <div><span>Best streak</span><strong>{r.bestStreak ? "W" + r.bestStreak : "—"}</strong></div>
              <div><span>Most-backed</span><strong>{r.favPlayer ? `${r.favPlayer} (${r.favCount}×)` : "—"}</strong></div>
            </div>
          </details>
        ))}
      </div>
    </>
  );
}

function PlayerStats({ state, seasonArg, scopeLabel }) {
  const rows = playerBetStats(state.bets || {}, state.players || {}, { season: seasonArg });
  if (rows.length === 0) return <p className="fine" style={{ marginTop: 20 }}>No players have been bet on yet.</p>;
  const mostBacked = rows[0];
  const bestForBettors = rows.filter((r) => r.settled >= 3).sort((a, b) => b.hitRate - a.hitRate)[0];
  const worstForBettors = rows.filter((r) => r.settled >= 3).sort((a, b) => a.hitRate - b.hitRate)[0];
  return (
    <>
      <p className="fine">{scopeLabel} · {rows.length} {rows.length === 1 ? "player" : "players"} backed</p>
      <div className="super-grid">
        <div className="super-card"><span className="super-lbl"><TrendingUp size={13} /> Most backed</span>
          <span className="super-name">{mostBacked.name}</span><span className="super-val">{mostBacked.backed} bets</span></div>
        {bestForBettors && (
          <div className="super-card"><span className="super-lbl"><Target size={13} /> Safest bet</span>
            <span className="super-name">{bestForBettors.name}</span><span className="super-val up">{Math.round(bestForBettors.hitRate * 100)}% hit</span></div>
        )}
        {worstForBettors && worstForBettors !== bestForBettors && (
          <div className="super-card"><span className="super-lbl"><Flame size={13} /> Biggest trap</span>
            <span className="super-name">{worstForBettors.name}</span><span className="super-val">{Math.round(worstForBettors.hitRate * 100)}% hit</span></div>
        )}
      </div>
      <div className="stats-table">
        <div className="st-row st-head pl-head">
          <span className="st-name">Player</span><span>Backed</span><span>Hit%</span><span className="st-pl">Staked</span>
        </div>
        {rows.map((r) => (
          <div className="st-card" key={r.playerId}>
            <div className="st-row pl-head">
              <span className="st-name">{r.name}{r.position ? <span className="pl-pos">{r.position}</span> : null}</span>
              <span>{r.backed}</span>
              <span>{r.settled ? Math.round(r.hitRate * 100) + "%" : "—"}</span>
              <span className="st-pl">{fmtPts(r.staked)}</span>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

// Every player's whole career: this season, each past season, and the total.
// Built from the per-season archive plus the live season, so the numbers are
// what actually happened rather than the carried-over figures used for odds.
function CareerStats({ state }) {
  const [openId, setOpenId] = useState(null);
  const archive = state.playerSeasons || [];
  const live = state.seasonPlayerStats || [];
  const curNum = (state.season || { number: 1 }).number;

  // one row per player, with every season they appear in
  const byPlayer = {};
  const push = (r, season) => {
    const key = r.playerId;
    const e = byPlayer[key] = byPlayer[key] || { playerId: key, name: r.name, sport: r.sport, seasons: [] };
    if (!e.seasons.some((s) => s.season === season)) e.seasons.push({ ...r, season });
  };
  archive.forEach((r) => push(r, r.season));
  live.forEach((r) => push(r, curNum));

  const rows = Object.values(byPlayer).map((p) => {
    const total = { games: 0, stats: {} };
    p.seasons.forEach((s) => {
      total.games += s.gamesPlayed || 0;
      Object.entries(s.stats || {}).forEach(([k, v]) => {
        total.stats[k] = (total.stats[k] || 0) + (v.totalEvents || 0);
      });
    });
    return { ...p, total, seasons: p.seasons.sort((a, b) => b.season - a.season) };
  }).sort((a, b) => (b.total.stats.goals || b.total.stats.points || 0) - (a.total.stats.goals || a.total.stats.points || 0));

  if (rows.length === 0) {
    return <p className="fine" style={{ marginTop: 18 }}>No player history yet — it builds up as games are settled.</p>;
  }

  return (
    <>
      <p className="fine">Everyone who has played, season by season, with their career total. Tap a name for the breakdown.</p>
      <div className="stats-table">
        <div className="st-row st-head pl-head">
          <span className="st-name">Player</span><span>Games</span><span>Goals</span><span className="career-assists">Assists</span>
        </div>
        {rows.map((p) => {
          const sp = SPORTS[p.sport || "soccer"];
          const open = openId === p.playerId;
          const g = p.total.stats[sp.scoreMarket] || p.total.stats.goals || 0;
          const a = p.total.stats.assists || 0;
          return (
            <div className="st-card" key={p.playerId}>
              <button className="st-row pl-head career-row" onClick={() => setOpenId(open ? null : p.playerId)}>
                <span className="st-name">{p.name}</span>
                <span>{Math.round(p.total.games * 10) / 10}</span>
                <span>{Math.round(g * 100) / 100}</span>
                <span className="career-assists">{Math.round(a * 100) / 100}</span>
              </button>
              {open && (
                <div className="st-detail" style={{ gridTemplateColumns: "1fr" }}>
                  {p.seasons.map((s) => (
                    <div className="career-season" key={s.season}>
                      <div className="career-head">
                        {seasonName(s.season, state.seasonHistory)}
                        {s.season === curNum ? " · in progress" : ""}
                        <span className="fine"> · {Math.round((s.gamesPlayed || 0) * 10) / 10} games</span>
                      </div>
                      <div className="ps-grid">
                        {sp.markets.filter((mk) => s.stats?.[mk]?.totalEvents).map((mk) => (
                          <div className="ps-stat" key={mk}>
                            <span className="ps-label">{sp.mlabel[mk]}</span>
                            <span className="ps-tot">{Math.round(s.stats[mk].totalEvents * 100) / 100}</span>
                            <span className="ps-avg">{s.gamesPlayed > 0 ? (s.stats[mk].totalEvents / s.gamesPlayed).toFixed(2) : "0.00"}/gm</span>
                          </div>
                        ))}
                      </div>
                      {sp.markets.every((mk) => !s.stats?.[mk]?.totalEvents) && <p className="fine">Nothing recorded.</p>}
                    </div>
                  ))}
                  <div className="career-season career-total">
                    <div className="career-head">Career total · {Math.round(p.total.games * 10) / 10} games</div>
                    <div className="ps-grid">
                      {sp.markets.filter((mk) => p.total.stats[mk]).map((mk) => (
                        <div className="ps-stat" key={mk}>
                          <span className="ps-label">{sp.mlabel[mk]}</span>
                          <span className="ps-tot">{Math.round(p.total.stats[mk] * 100) / 100}</span>
                          <span className="ps-avg">{p.total.games > 0 ? (p.total.stats[mk] / p.total.games).toFixed(2) : "0.00"}/gm</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
