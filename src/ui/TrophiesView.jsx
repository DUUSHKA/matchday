import React, { useState } from "react";
import { AWARD_ICON } from "./bits.jsx";
import { AWARDS, seasonName } from "../../shared/engine.mjs";

// The trophy cabinet. Every award ever handed out, newest season first, with
// the winner, what they did to earn it, and when. Awards are frozen at season
// end, so nothing here changes when an old game is edited.
export function TrophiesView({ state, currentUserId }) {
  const trophies = state.trophies || [];
  const [seasonFilter, setSeasonFilter] = useState("all");
  const seasons = [...new Set(trophies.map((t) => t.season))].sort((a, b) => b - a);
  const shown = seasonFilter === "all" ? trophies : trophies.filter((t) => t.season === seasonFilter);

  const nameFor = (t) => {
    if (t.playerId) {
      const p = state.players?.[t.playerId];
      const linked = p?.userId ? state.users?.[p.userId]?.name : null;
      return linked && linked !== t.name ? `${t.name} (${linked})` : t.name;
    }
    return t.name;
  };
  const isMine = (t) => {
    if (t.userId && t.userId === currentUserId) return true;
    const p = t.playerId ? state.players?.[t.playerId] : null;
    return !!(p && p.userId && p.userId === currentUserId);
  };

  // per-person tally for the honours board
  const tally = {};
  trophies.forEach((t) => {
    const key = nameFor(t);
    tally[key] = (tally[key] || 0) + 1;
  });
  const leaders = Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 3);

  // Team of the Season shows as a lineup, not as loose trophies
  const totsBySeason = {};
  shown.filter((x) => x.award.startsWith("tots_")).forEach((x) => {
    (totsBySeason[x.season] = totsBySeason[x.season] || []).push(x);
  });
  const totyBySeason = {};
  shown.filter((x) => x.award.startsWith("toty_")).forEach((x) => {
    (totyBySeason[x.season] = totyBySeason[x.season] || []).push(x);
  });

  const bySeason = {};
  shown.filter((x) => !x.award.startsWith("tots_") && !x.award.startsWith("toty_")).forEach((t) => { (bySeason[t.season] = bySeason[t.season] || []).push(t); });
  const orderOf = (t) => AWARDS.findIndex((a) => a.id === t.award);

  return (
    <div className="view">
      <div className="stats-head">
        <h2>Trophy cabinet</h2>
        {trophies.length === 0 ? (
          <p className="fine">No trophies yet. Awards are handed out when a season ends — start a new season from the Board tab to close this one and crown the winners.</p>
        ) : (
          <>
            <div className="scope-chips">
              <button className={`chip ${seasonFilter === "all" ? "chip-on" : ""}`} onClick={() => setSeasonFilter("all")}>All seasons</button>
              {seasons.map((n) => (
                <button key={n} className={`chip ${seasonFilter === n ? "chip-on" : ""}`} onClick={() => setSeasonFilter(n)}>{seasonName(n, state.seasonHistory)}</button>
              ))}
            </div>
            {leaders.length > 0 && (
              <div className="honours">
                {leaders.map(([name, n]) => (
                  <span key={name} className="honour"><strong>{name}</strong> {n} {n === 1 ? "trophy" : "trophies"}</span>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {[...new Set([...Object.keys(bySeason), ...Object.keys(totsBySeason), ...Object.keys(totyBySeason)])].sort((a, b) => b - a).map((season) => (
        <div className="tr-season" key={season}>
          <div className="tr-season-head">{seasonName(Number(season), state.seasonHistory)}</div>
          {(totyBySeason[season] || []).length > 0 && (
            <div className="tots-card toty-card">
              <div className="tots-title">Team of the Year</div>
              <div className="tots-lineup">
                {totyBySeason[season].map((x) => (
                  <div className="tots-slot" key={x.id}>
                    <span className="tots-pos">{x.label.replace("Team of the Year · ", "")}</span>
                    <span className="tots-name">{nameFor(x)}</span>
                    <span className="fine">{x.detail}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {(totsBySeason[season] || []).length > 0 && (
            <div className="tots-card">
              <div className="tots-title">Team of the Season</div>
              <div className="tots-lineup">
                {totsBySeason[season].map((x) => (
                  <div className="tots-slot" key={x.id}>
                    <span className="tots-pos">{x.label.replace("Team of the Season · ", "")}</span>
                    <span className="tots-name">{nameFor(x)}</span>
                    <span className="fine">{x.detail}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="tr-grid">
            {bySeason[season].slice().sort((a, b) => orderOf(a) - orderOf(b)).map((t) => (
              <div className={`tr-card ${isMine(t) ? "tr-mine" : ""}`} key={t.id}>
                <span className="tr-icon">{AWARD_ICON[t.award] || "\u{1F3C5}"}</span>
                <span className="tr-body">
                  <span className="tr-award">{t.label}{t.source === "vote" && <span className="tr-voted">voted</span>}</span>
                  <span className="tr-winner">{nameFor(t)}</span>
                  {t.detail && <span className="fine">{t.detail}</span>}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
