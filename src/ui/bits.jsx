import React, { useState } from "react";
import { Trophy, Users, ClipboardList, Ticket, Goal, Shield, Clock, Swords, Flame, Snowflake, Zap, Skull, Radio, Layers, BarChart3, Award } from "lucide-react";
import { sportOf, talentLambda, selText, betCombinedOdds } from "../../shared/engine.mjs";
import { fmtAmerican, fmtPts } from "../format.js";

export const modeMeta = {
  unknownOpponent: { label: "Unknown opponent", Icon: Goal },
  knownOpponent: { label: "Known opponent", Icon: Swords },
  myTeam: { label: "My team plays", Icon: Shield },
  twoTeams: { label: "Two teams (moneyline)", Icon: Users },
  practice: { label: "Practice", Icon: Clock },
};

export const NAV = [
  { id: "markets", Icon: Ticket, label: "Markets" },
  { id: "bets", Icon: Layers, label: "My Bets" },
  { id: "matches", Icon: ClipboardList, label: "Matches" },
  { id: "squad", Icon: Users, label: "Squad" },
  { id: "board", Icon: Trophy, label: "Board" },
  { id: "stats", Icon: BarChart3, label: "Stats" },
  { id: "trophies", Icon: Award, label: "Trophies" },
];

/* ----- fun widgets ----------------------------------------------------- */


export function formHeat(player, config) {
  const sp = sportOf(player);
  let recent = 0, talent = 0;
  sp.formMarkets.forEach((m) => {
    const st = player.stats?.[m];
    if (!st) return;                       // nothing recorded for that market
    recent += st.lambdaRecent || 0;
    talent += talentLambda(sp.baselines[player.position]?.[m] || 0, st.totalEvents || 0, player.gamesPlayed, config.k);
  });
  if (talent <= 0.01) return 0;
  const r = recent / talent;
  return r > 1.2 ? 1 : r < 0.8 ? -1 : 0;
}
export function FormBadge({ heat }) {
  if (heat === 1) return <span className="heat hot"><Flame size={12} /> hot</span>;
  if (heat === -1) return <span className="heat cold"><Snowflake size={12} /> cold</span>;
  return null;
}

// confetti pop, re-runs whenever `burst` changes
export function Confetti({ burst }) {
  const [pieces, setPieces] = useState([]);
  React.useEffect(() => {
    if (!burst) return;
    const colors = ["#f2c14e", "#5cc98c", "#e2683f", "#f3efe2", "#d99a2b", "#7db8ff"];
    const ps = Array.from({ length: 30 }, (_, i) => ({
      id: `${burst}-${i}`, left: Math.random() * 100, color: colors[i % colors.length],
      delay: Math.random() * 0.12, dur: 1 + Math.random() * 0.7,
      dx: (Math.random() - 0.5) * 120, rot: Math.random() * 900 - 450,
      w: 6 + Math.random() * 5, h: 9 + Math.random() * 6,
    }));
    setPieces(ps);
    const t = setTimeout(() => setPieces([]), 1900);
    return () => clearTimeout(t);
  }, [burst]);
  if (!pieces.length) return null;
  return (
    <div className="confetti">
      {pieces.map((p) => (
        <span key={p.id} className="confetto" style={{
          left: `${p.left}%`, background: p.color, width: p.w, height: p.h,
          animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`,
          "--dx": `${p.dx}px`, "--rot": `${p.rot}deg`,
        }} />
      ))}
    </div>
  );
}

// gold coins raining down — fires whenever `burst` changes
export function CoinShower({ burst }) {
  const [coins, setCoins] = useState([]);
  React.useEffect(() => {
    if (!burst) return;
    const cs = Array.from({ length: 28 }, (_, i) => ({
      id: `${burst}-${i}`, left: Math.random() * 100, delay: Math.random() * 0.6,
      dur: 1.5 + Math.random() * 1.2, size: 16 + Math.random() * 14,
      drift: (Math.random() - 0.5) * 70, spin: Math.random() * 900 - 450,
    }));
    setCoins(cs);
    const t = setTimeout(() => setCoins([]), 3000);
    return () => clearTimeout(t);
  }, [burst]);
  if (!coins.length) return null;
  return (
    <div className="coins">
      {coins.map((c) => (
        <span key={c.id} className="coin" style={{
          left: `${c.left}%`, width: c.size, height: c.size,
          animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s`,
          "--drift": `${c.drift}px`, "--spin": `${c.spin}deg`,
        }}>★</span>
      ))}
    </div>
  );
}


// the more legs you stack, the more unhinged the label gets
const PARLAY_LEVELS = [
  { min: 2, label: "Spicy", Icon: Flame, cls: "p1" },
  { min: 3, label: "Sweaty", Icon: Flame, cls: "p2" },
  { min: 4, label: "Degenerate", Icon: Zap, cls: "p3" },
  { min: 5, label: "Certified Unhinged", Icon: Skull, cls: "p4" },
];
export function ParlayMeter({ legs }) {
  if (legs < 2) return null;
  const lvl = [...PARLAY_LEVELS].reverse().find((l) => legs >= l.min) || PARLAY_LEVELS[0];
  const pct = Math.min(100, (legs / 6) * 100);
  const { Icon } = lvl;
  return (
    <div className={`pmeter ${lvl.cls}`}>
      <div className="pmeter-top">
        <span><Icon size={13} /> {lvl.label}</span>
        <span>{legs}-leg parlay</span>
      </div>
      <div className="pmeter-bar"><div style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

// scrolling marquee of recent betting action
export function ActivityTicker({ state }) {
  const items = [];
  Object.values(state.bets)
    .sort((a, b) => b.placedAt - a.placedAt).slice(0, 14)
    .forEach((b) => {
      const u = state.users[b.userId]?.name || "Someone";
      const f = b.legs[0]?.sel;
      const what = f ? (f.type === "moneyline" || f.type === "either" || f.market === "team" ? f.label : `${f.playerName} ${f.label}`) : "a bet";
      const extra = b.legs.length > 1 ? ` +${b.legs.length - 1}` : "";
      if (b.status === "won") items.push({ k: "win", t: `${u} cashed ${fmtPts(b.payout)} pts` });
      else if (b.status === "lost") items.push({ k: "lost", t: `${u} lost ${fmtPts(b.stake)} on ${what}` });
      else if (b.status === "void") items.push({ k: "void", t: `${u} got a refund` });
      else items.push({ k: "bet", t: `${u} staked ${fmtPts(b.stake)} on ${what}${extra}` });
    });
  if (!items.length) items.push({ k: "bet", t: "No action yet — place the first bet of the day" });
  const loop = [...items, ...items];
  return (
    <div className="ticker">
      <span className="ticker-ico"><Radio size={12} /> LIVE</span>
      <div className="ticker-wrap">
        <div className="ticker-track">
          {loop.map((it, i) => (
            <span key={i} className={`tick ti-${it.k}`}>{it.t}<i className="tick-dot">●</i></span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   BACKEND SEAM (sync deferred)
   ----------------------------------------------------------------------------
   For now the app runs fully in memory — instant, no loading screen. When you
   host your own server + database, wire it here and nothing else has to change:

     • backend.load()            -> return the full state object (or null)
     • backend.save(action,next) -> POST the change to your server

   Suggested server endpoints to match the data model:
     GET  /state                      -> { config, players, users, matches, bets }
     POST /players                    (add / edit)        DELETE /players/:id
     POST /matches                    (create / lock)
     POST /matches/:id/settle         -> server settles bets, recomputes player
                                         stats + λ, returns updated lines
     POST /bets                       (place a bet)
     POST /users                      (add a bettor)

   Your PC holds the source-of-truth DB. Phones/computers GET the state to see
   current lines, POST their changes, and the server re-prices and stores them;
   clients re-fetch (or you add websockets) to see updated lines. Flip ENABLED
   to true and implement the two functions when that server exists.
   ========================================================================== */

// The backend is injected by main.jsx via window.__MATCHDAY_BACKEND__, which runs
// AFTER this module is imported. So we must NOT capture it at module-load time
// (it would always be the in-memory fallback). Read it lazily instead — inside
// components/effects, which run after main.jsx has set it.

export const BACKEND_OFF = {
  ENABLED: false,
  async load() { return null; },
  async save(/* action, nextState */) { /* no-op until a server exists */ },
};
export function getBackend() {
  return (typeof window !== "undefined" && window.__MATCHDAY_BACKEND__) || BACKEND_OFF;
}

/* ============================================================================
   APP
   ========================================================================== */


export function TabBtn({ id, tab, setTab, Icon, label, badge }) {
  return (
    <button className={`tab ${tab === id ? "tab-on" : ""}`} onClick={() => setTab(id)}>
      <span className="tab-icon-wrap">
        <Icon size={20} />
        {badge > 0 && <span className="tab-badge">{badge > 9 ? "9+" : badge}</span>}
      </span>
      <span>{label}</span>
    </button>
  );
}

/* ---------------------------------- MARKETS ------------------------------- */

// Per-match Super Boost — one boosted prop on this match, claimable once per person, max 100 pts.

export function OddsBtn({ sel, on, onClick, disabled }) {
  return (
    <button className={`odds-btn ${on ? "odds-on" : ""}`} onClick={onClick} disabled={disabled}>
      <span className="ob-label">{sel.label}</span>
      <span className="ob-odds">{fmtAmerican(sel.odds)}</span>
    </button>
  );
}

/* ---------------------------------- MATCHES ------------------------------- */


export function StatusBadge({ status }) {
  const map = {
    open: ["Open", "b-open"], locked: ["Locked", "b-lock"], settled: ["Settled", "b-done"],
  };
  const [t, c] = map[status];
  return <span className={`sbadge ${c}`}>{t}</span>;
}


export function StatStepper({ label, sub, value, onChange }) {
  const num = Number(value) || 0;
  return (
    <div className="stat-edit">
      <div className="stat-edit-label"><span>{label}</span>{sub != null && <small>{sub}</small>}</div>
      <div className="stat-edit-ctrl">
        <button type="button" className="se-btn" onClick={() => onChange(String(Math.max(0, num - 1)))} aria-label={`decrease ${label}`}>–</button>
        <input className="se-num" type="number" min="0" inputMode="numeric" pattern="[0-9]*"
          value={value} onFocus={(e) => e.target.select()}
          onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="se-btn" onClick={() => onChange(String(num + 1))} aria-label={`increase ${label}`}>+</button>
      </div>
    </div>
  );
}

export function SliderRow({ label, hint, value, min, max, step, onChange }) {
  return (
    <div className="slider-row">
      <div className="slider-top"><span>{label}</span><span className="slider-hint">{hint}</span></div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export function Empty({ Icon, title, body }) {
  return (
    <div className="empty">
      <Icon size={40} strokeWidth={1.4} />
      <h3>{title}</h3>
      <p>{body}</p>
    </div>
  );
}

/* ============================================================================
   STYLES — "floodlit Sunday-league betting board"
   ========================================================================== */

// StakePicker — build a stake the way you'd stack chips at a table. Tapping a
// chip ADDS its value; the big readout is tappable to type an exact amount;
// Max fills to the cap, Clear starts over. Chips grey out when they'd bust the
// cap or the balance. One control everywhere: bet slip, Super Boost, featured
// parlays — so it only has to be learned once.
export function StakePicker({ value, onChange, max, chips = [10, 25, 50, 100], compact = false }) {
  const [typing, setTyping] = React.useState(false);
  const cap = Math.max(1, Math.floor(max || 1));
  const cur = Math.max(0, Math.floor(Number(value) || 0));
  const set = (n) => onChange(Math.min(cap, Math.max(0, Math.floor(n) || 0)));
  return (
    <div className={`stakepick ${compact ? "sp-compact" : ""}`}>
      {typing ? (
        <input className="sp-type" type="number" min="1" max={cap} inputMode="numeric" autoFocus
          defaultValue={cur || ""}
          onFocus={(e) => e.target.select()}
          onBlur={(e) => { set(e.target.value); setTyping(false); }}
          onKeyDown={(e) => { if (e.key === "Enter") { set(e.target.value); setTyping(false); } }} />
      ) : (
        <button type="button" className="sp-display" onClick={() => setTyping(true)} aria-label="Type an exact stake">
          <strong>{cur}</strong><span>pts</span>
        </button>
      )}
      <div className="sp-chips">
        {chips.map((c) => (
          <button type="button" key={c} className="sp-chip" disabled={cur + c > cap}
            onClick={() => set(cur + c)}>+{c}</button>
        ))}
        <button type="button" className="sp-chip sp-max" disabled={cur === cap} onClick={() => set(cap)}>Max</button>
        <button type="button" className="sp-chip sp-clear" disabled={cur === 0} onClick={() => set(0)}>Clear</button>
      </div>
    </div>
  );
}

// ---- The Ticket ------------------------------------------------------------
// Every bet renders as a physical terrace ticket: cream paper stub against the
// dark pitch, perforated edge, tabular odds, and a rubber stamp once settled.
// This is the app's signature object — bets become things you keep.
export function ticketNo(id) {
  // stable, human-readable ticket number derived from the bet id
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return String(h % 1000000).padStart(6, "0");
}

export function BetTicket({ bet, matchName, combinedOdds, compact = false, children }) {
  const stamp = bet.status === "won" ? "WON" : bet.status === "lost" ? "LOST" : bet.status === "void" ? "VOID" : null;
  const boosted = bet.promo || bet.featuredId || bet.boost;
  const d = new Date(bet.placedAt || Date.now());
  const when = `${d.toLocaleDateString(undefined, { day: "2-digit", month: "short" })} ${d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
  return (
    <div className={`ticket ${compact ? "tk-compact" : ""} tk-${bet.status}`}>
      {boosted && <span className="tk-foil" title="Boosted">★</span>}
      <div className="tk-stub">
        <span className="tk-no">Nº {ticketNo(bet.id)}</span>
        <span className="tk-when">{when}</span>
        {matchName && <span className="tk-match">{matchName}</span>}
      </div>
      <div className="tk-perf" aria-hidden="true" />
      <div className="tk-body">
        <div className="tk-legs">
          {bet.legs.map((l, i) => (
            <div className={`tk-leg ${l.voided ? "tk-leg-void" : ""}`} key={i}>
              <span className="tk-leg-name">{selText(l.sel)}{l.voided && <span className="tk-void-tag">didn't play · voided</span>}</span>
              <span className="tk-leg-odds">{fmtAmerican(l.oddsAtPlacement || l.sel.odds)}</span>
            </div>
          ))}
        </div>
        <div className="tk-total">
          <span>{(() => {
            const live = bet.legs.filter((l) => !l.voided).length;
            const dropped = bet.legs.length - live;
            const base = live > 1 ? `${live}-leg parlay` : "Single";
            return dropped > 0 ? `${base} · ${dropped} leg${dropped > 1 ? "s" : ""} voided` : base;
          })()}{bet.promo ? " · promo +30%" : bet.featuredId ? " · boosted +20%" : bet.boost ? " · super boost" : ""}</span>
          <span className="tk-figures">{fmtPts(bet.stake)} pts @ {fmtAmerican(combinedOdds)}</span>
        </div>
        {children}
      </div>
      {stamp && <span className={`tk-stamp tk-stamp-${bet.status}`}>{stamp}</span>}
    </div>
  );
}

// ---- Results night ---------------------------------------------------------
// When a game you bet on settles, your next visit plays a short staged reveal:
// each ticket flips up, its stamp lands, then the balance total ticks over.
// One orchestrated moment — the payoff the whole app builds toward.
export function ResultsNight({ matchName, bets, delta, endBalance, onClose }) {
  const [shown, setShown] = React.useState(0);
  const [bal, setBal] = React.useState(endBalance - delta);
  React.useEffect(() => {
    if (shown < bets.length) {
      const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 450 : 900);
      return () => clearTimeout(t);
    }
    // all tickets revealed — tick the balance to its new value
    const startB = endBalance - delta;
    const t0 = Date.now(), dur = 900;
    let raf;
    const tick = () => {
      const p = Math.min(1, (Date.now() - t0) / dur);
      setBal(Math.round(startB + delta * (0.5 - Math.cos(Math.PI * p) / 2)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [shown, bets.length, delta, endBalance]);
  const won = bets.filter((b) => b.status === "won").length;
  return (
    <div className="rn-scrim" onClick={onClose}>
      <div className="rn-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="rn-head">
          <span className="rn-eyebrow">Results are in</span>
          <span className="rn-match">{matchName}</span>
        </div>
        <div className="rn-tickets">
          {bets.map((bet, i) => (
            <div key={bet.id} className={`rn-slot ${i < shown ? "rn-in" : ""}`}>
              {i < shown && (
                <BetTicket bet={bet} combinedOdds={betCombinedOdds(bet)}>
                  <div className="tk-outcome">
                    {bet.status === "won" && <span className="mybet-ret up">+{fmtPts(bet.payout)}</span>}
                    {bet.status === "lost" && <span className="mybet-ret down">lost {fmtPts(bet.stake)}</span>}
                    {bet.status === "void" && <span className="mybet-ret">refunded</span>}
                  </div>
                </BetTicket>
              )}
            </div>
          ))}
        </div>
        {shown >= bets.length && (
          <div className="rn-foot">
            <div className="rn-tally">
              <span className="rn-tally-lbl">{won > 0 ? `${won} winner${won > 1 ? "s" : ""}` : "No luck this time"}</span>
              <span className={`rn-delta ${delta >= 0 ? "up" : "down"}`}>{delta >= 0 ? "+" : ""}{fmtPts(delta)} pts</span>
            </div>
            <div className="rn-balance">{fmtPts(bal)}<small>pts</small></div>
            <button className="primary-btn" onClick={onClose}>{delta >= 0 ? "Collect" : "Onwards"}</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ---- trophies ---------------------------------------------------------------
// A row of small trophy icons. Tap one (phones have no hover) and a card shows
// the award, the season and when it was won. Used on profiles and squad cards.
export const AWARD_ICON = {
  mvp: "\u{1F31F}", goldenBoot: "\u{1F45F}", playmaker: "\u{1F3AF}", defender: "\u{1F6E1}\uFE0F",
  goldenGlove: "\u{1F9E4}", champion: "\u{1F3C6}", biggestWin: "\u{1F4B0}", hotHand: "\u{1F525}",
};

export function TrophyRow({ trophies, teamName }) {
  const [openId, setOpenId] = React.useState(null);
  if (!trophies || trophies.length === 0) return null;
  const open = trophies.find((t) => t.id === openId);
  const when = (t) => {
    const d = t.startedAt ? new Date(t.startedAt) : t.awardedAt ? new Date(t.awardedAt) : null;
    const end = t.awardedAt ? new Date(t.awardedAt) : null;
    if (!d) return `Season ${t.season}`;
    const f = (x) => x.toLocaleDateString(undefined, { month: "short", year: "numeric" });
    return end && f(end) !== f(d) ? `Season ${t.season} · ${f(d)} – ${f(end)}` : `Season ${t.season} · ${f(d)}`;
  };
  return (
    <div className="trophy-wrap">
      <div className="trophy-row">
        {trophies.map((t) => (
          <button key={t.id} className={`trophy ${openId === t.id ? "trophy-on" : ""}`}
            title={`${t.label} — ${when(t)}`}
            onClick={() => setOpenId(openId === t.id ? null : t.id)}>
            <span aria-hidden="true">{AWARD_ICON[t.award] || "\u{1F3C5}"}</span>
          </button>
        ))}
      </div>
      {open && (
        <div className="trophy-card">
          <span className="trophy-card-icon">{AWARD_ICON[open.award] || "\u{1F3C5}"}</span>
          <span className="trophy-card-body">
            <strong>{open.label}</strong>
            <span className="fine">{when(open)}{teamName ? ` · ${teamName}` : ""}</span>
            {open.detail && <span className="fine">{open.detail}</span>}
          </span>
          <button className="trophy-close" onClick={() => setOpenId(null)} aria-label="Close">×</button>
        </div>
      )}
    </div>
  );
}

// Trophies a person holds: their own betting awards plus the playing awards of
// any player they're linked to.
export function trophiesFor(state, { userId, playerId }) {
  const all = state.trophies || [];
  const linked = playerId ? [playerId]
    : Object.values(state.players || {}).filter((p) => p.userId === userId).map((p) => p.id);
  return all.filter((t) => (userId && t.userId === userId) || (t.playerId && linked.includes(t.playerId)))
    .sort((a, b) => b.season - a.season);
}

// ---- Awards night -----------------------------------------------------------
// The whole season's honours in one sitting, once voting has closed. Presented
// in three acts: the numbers, the league's vote, then the Team of the Season.
// Everything is labelled with how it was decided, so a Golden Boot earned on
// stats never gets confused with a People's Player won on charm.
export function AwardsCeremony({ season, trophies, onClose }) {
  const stats = trophies.filter((t) => t.source !== "vote");
  const voted = trophies.filter((t) => t.source === "vote" && !t.award.startsWith("tots_"));
  const tots = trophies.filter((t) => t.award.startsWith("tots_"));
  const acts = [
    { id: "stats", title: "Decided by the numbers", note: "Worked out from the season's stats", items: stats },
    { id: "voted", title: "Voted by the league", note: "You picked these", items: voted },
    { id: "tots", title: "Team of the Season", note: "The league's XI", items: tots },
  ].filter((a) => a.items.length > 0);

  const flat = acts.flatMap((a) => a.items.map((t) => ({ ...t, act: a.id })));
  const [shown, setShown] = React.useState(0);
  const [skipped, setSkipped] = React.useState(false);
  const done = skipped || shown >= flat.length;

  React.useEffect(() => {
    if (skipped || shown >= flat.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 700 : 950);
    return () => clearTimeout(t);
  }, [shown, flat.length, skipped]);

  const visibleCount = skipped ? flat.length : shown;
  let cursor = 0;

  return (
    <div className="rn-scrim">
      <div className="rn-sheet ceremony" onClick={(e) => e.stopPropagation()}>
        <div className="cer-top">
          <span className="rn-eyebrow">Season {season}</span>
          <span className="cer-title">Awards Night</span>
        </div>

        {acts.map((act) => {
          const start = cursor;
          cursor += act.items.length;
          if (visibleCount <= start) return null;
          return (
            <div className="cer-act" key={act.id}>
              <div className="cer-act-head">
                <span className={`cer-act-tag tag-${act.id}`}>{act.id === "stats" ? "Stats" : "Voted"}</span>
                <span className="cer-act-title">{act.title}</span>
                <span className="fine">{act.note}</span>
              </div>
              <div className={act.id === "tots" ? "cer-tots" : "cer-list"}>
                {act.items.map((t, i) => {
                  const idx = start + i;
                  if (visibleCount <= idx) return null;
                  return act.id === "tots" ? (
                    <div className="cer-tots-slot cer-in" key={t.id}>
                      <span className="tots-pos">{t.label.replace("Team of the Season · ", "")}</span>
                      <span className="tots-name">{t.name}</span>
                    </div>
                  ) : (
                    <div className="cer-row cer-in" key={t.id}>
                      <span className="cer-icon">{AWARD_ICON[t.award] || "\u{1F3C5}"}</span>
                      <span className="cer-body">
                        <span className="cer-award">{t.label}</span>
                        <span className="cer-name">{t.name}</span>
                        {t.detail && <span className="fine">{t.detail}</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        <div className="rn-foot">
          {done ? (
            <>
              <p className="fine cer-summary">{flat.length} trophies handed out · {stats.length} on the numbers, {voted.length + tots.length} by your votes</p>
              <button className="primary-btn" onClick={onClose}>To the cabinet</button>
            </>
          ) : (
            <button className="ghost-btn" onClick={() => setSkipped(true)}>Show me everything</button>
          )}
        </div>
      </div>
    </div>
  );
}
