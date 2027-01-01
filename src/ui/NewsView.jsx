import React, { useState } from "react";
import { Newspaper, X, TrendingDown, TrendingUp } from "lucide-react";
import { NEWS_EFFECT_MAX } from "../../shared/engine.mjs";
import { fmtPts } from "../format.js";

// The league paper. Organizers post what's happened — someone's hurt, someone
// was out until 4am, someone's working nights — and can attach a percentage
// that shifts that player's odds until the story is cleared.
export function NewsView({ state, dispatch, currentUserId, isOrganizer }) {
  const news = state.news || [];
  const readIds = new Set(state.newsRead || []);
  const [writing, setWriting] = useState(false);
  const [headline, setHeadline] = useState("");
  const [body, setBody] = useState("");
  const [playerId, setPlayerId] = useState("");
  const [effect, setEffect] = useState(0);
  const [target, setTarget] = useState("next");   // "next" or an open match id

  // opening the tab marks everything read
  React.useEffect(() => {
    const unread = news.filter((n) => !readIds.has(n.id)).map((n) => n.id);
    if (unread.length) dispatch({ type: "MARK_NEWS_READ", ids: unread });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [news.length]);

  const roster = Object.values(state.players || {}).sort((a, b) => a.name.localeCompare(b.name));
  // open games this player is actually in — a story can be pointed at one of
  // them instead of waiting for their next appearance
  const openGamesFor = (pid) => Object.values(state.matches || {}).filter((m) =>
    m.status === "open" && !(m.lockAt && Date.now() >= m.lockAt) &&
    [...(m.lineupPlayerIds || []), ...(m.lineupBPlayerIds || [])].includes(pid));
  const post = () => {
    if (headline.trim().length < 3) return;
    dispatch({ type: "POST_NEWS", item: {
      id: `n_${Date.now()}`, headline: headline.trim(), body: body.trim() || undefined,
      playerId: playerId || undefined, effect: Number(effect) || 0, active: true, at: Date.now(),
      matchId: target !== "next" ? target : undefined,
    } });
    setWriting(false); setHeadline(""); setBody(""); setPlayerId(""); setEffect(0); setTarget("next");
  };

  return (
    <div className="view">
      <div className="stats-head">
        <h2>The paper</h2>
        <p className="fine">What's happening around the league. A story about a player shifts their odds for the <strong>next game only</strong> — once that game is created, the story stays here as a record but stops affecting prices.</p>
        {isOrganizer && !writing && (
          <button className="ghost-btn" onClick={() => setWriting(true)}><Newspaper size={14} /> Write a story</button>
        )}
      </div>

      {writing && (
        <div className="news-form">
          <input className="finput" maxLength={120} placeholder="Headline — e.g. Sam limps out of five-a-side"
            value={headline} onChange={(e) => setHeadline(e.target.value)} />
          <textarea className="finput news-body" rows={3} maxLength={1000}
            placeholder="The story (optional) — what happened, how long they're out…"
            value={body} onChange={(e) => setBody(e.target.value)} />
          <div className="news-attach">
            <select className="finput" value={playerId} onChange={(e) => setPlayerId(e.target.value)}>
              <option value="">No player attached</option>
              {roster.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            {playerId && (
              <div className="effect-row">
                <span className="fine">Odds effect</span>
                <input className="finput effect-input" type="number" min={-NEWS_EFFECT_MAX} max={NEWS_EFFECT_MAX}
                  value={effect} onChange={(e) => setEffect(e.target.value)} />
                <span className="fine">%</span>
              </div>
            )}
          </div>
          {playerId && Number(effect) !== 0 && (
            <div className="news-target">
              <span className="fine">Affects</span>
              <select className="finput" value={target} onChange={(e) => setTarget(e.target.value)}>
                <option value="next">the next game they play</option>
                {openGamesFor(playerId).map((m) => (
                  <option key={m.id} value={m.id}>{m.name} (re-prices it now)</option>
                ))}
              </select>
            </div>
          )}
          {playerId && (
            <p className="fine">
              {Number(effect) < 0
                ? `${roster.find((p) => p.id === playerId)?.name} is expected to do ${Math.abs(Number(effect))}% less in the next game — their odds get longer.`
                : Number(effect) > 0
                ? `${roster.find((p) => p.id === playerId)?.name} is expected to do ${Number(effect)}% more in the next game — their odds get shorter.`
                : "No odds change — just a story."}
            </p>
          )}
          <div className="gi-btns">
            <button className="primary-btn" disabled={headline.trim().length < 3} onClick={post}>Publish</button>
            <button className="ghost-btn" onClick={() => setWriting(false)}>Cancel</button>
          </div>
        </div>
      )}

      {news.length === 0 && <p className="fine" style={{ marginTop: 16 }}>No stories yet.</p>}

      {news.map((n) => {
        const p = n.playerId ? state.players?.[n.playerId] : null;
        const fresh = !readIds.has(n.id);
        return (
          <div className={`news-card ${n.active ? "" : "news-old"}`} key={n.id}>
            <div className="news-top">
              {fresh && <span className="news-new">new</span>}
              <span className="news-when">{new Date(n.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
              {isOrganizer && n.active && (
                <button className="news-clear" onClick={() => dispatch({ type: "CLEAR_NEWS", newsId: n.id })} aria-label="Cancel this story's effect" title="Cancel the odds effect">
                  <X size={13} />
                </button>
              )}
            </div>
            <div className="news-headline">{n.headline}</div>
            {n.body && <p className="news-body-text">{n.body}</p>}
            {p && n.effect !== 0 && n.active && (
              <span className={`news-effect ${n.effect < 0 ? "down" : "up"}`}>
                {n.effect < 0 ? <TrendingDown size={12} /> : <TrendingUp size={12} />}
                {p.name} {n.effect > 0 ? "+" : ""}{n.effect}% — applies to the next game
              </span>
            )}
            {p && !n.active && (
              <span className="fine news-spent">
                {p.name} · {n.appliedMatchId
                  ? `affected ${state.matches?.[n.appliedMatchId]?.name || "one game"}`
                  : "effect cleared"}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
