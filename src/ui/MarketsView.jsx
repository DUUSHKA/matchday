import React, { useState } from "react";
import { Ticket, Lock, Check, Sliders, Clock, Zap, Layers, Users, RefreshCw } from "lucide-react";
import { BOOST_MAX_STAKE, SPORTS, bestLine, clamp, customSel, eitherSel, sportOf, teamCustomSel, FEATURED_MAX_STAKE, selText } from "../../shared/engine.mjs";
import { fmtAmerican, lockCountdown } from "../format.js";
import { formHeat, FormBadge, OddsBtn, Empty, modeMeta, StakePicker } from "./bits.jsx";

export function BoostCard({ match, state, me, now, onPlaceBoost, isOrganizer, dispatch }) {
  const [stake, setStake] = useState(50);
  const boost = match?.boost;
  const baseSel = boost && match.selections.find((x) => x.id === boost.selId);
  if (!boost || !baseSel) return null;
  const claimed = !!me.boostsClaimed?.[match.id];
  const live = match.status === "open" && !(match.lockAt && now >= match.lockAt);
  // who's already grabbed this match's Super Boost (visible to everyone)
  const takers = Object.values(state?.bets || {})
    .filter((b) => b.boost && b.matchId === match.id)
    .map((b) => ({ id: b.userId, name: state.users?.[b.userId]?.name || "?" }));
  const takerLabel = takers.length === 0 ? null
    : takers.map((t) => t.id === me.id ? "you" : t.name).join(", ");
  const s = baseSel;
  return (
    <div className={`boost-card ${claimed ? "boost-done" : ""}`}>
      <div className="boost-head">
        <span className="boost-tag"><Zap size={13} /> Super Boost</span>
        {isOrganizer && takers.length === 0 && dispatch && (
          <button className="reroll-btn" title="Roll a different Super Boost"
            onClick={() => dispatch({ type: "REROLL_BOOST", matchId: match.id })}>
            <RefreshCw size={12} /> Reroll
          </button>
        )}
        {claimed && <span className="boost-claimed"><Check size={13} /> Claimed</span>}
      </div>
      <div className="boost-bet">
        <div>
          <div className="boost-player">{s.playerName}</div>
          <div className="boost-mk">{s.label} · {match.name}</div>
        </div>
        <div className="boost-odds">
          <span className="boost-was">{fmtAmerican(boost.origOdds)}</span>
          <span className="boost-now">{fmtAmerican(boost.odds)}</span>
        </div>
      </div>
      {takers.length > 0 && (
        <p className="boost-takers"><Users size={12} /> {takers.length} {takers.length === 1 ? "person has" : "people have"} taken this · {takerLabel}</p>
      )}
      {claimed ? (
        <p className="boost-note">You've used this match's boost.</p>
      ) : !live ? (
        <p className="boost-note">This match has closed — catch the next one.</p>
      ) : (
        <div className="boost-action">
          <StakePicker value={stake} max={Math.min(BOOST_MAX_STAKE, me.balance)} onChange={setStake} />
          <button className="boost-btn" disabled={!stake || stake > me.balance} onClick={() => onPlaceBoost(match, stake)}>
            Place boost · caps at {BOOST_MAX_STAKE} pts
          </button>
        </div>
      )}
    </div>
  );
}

export function MarketsView({ state, config, sport, now, inSlip, onTap, me, onPlaceBoost, onTakeFeatured, isOrganizer, dispatch }) {
  const matches = Object.values(state.matches).filter((m) => m.status !== "settled" && (m.sport || "soccer") === sport);
  const [activeId, setActiveId] = useState(matches[0]?.id || null);
  const active = state.matches[activeId] && (state.matches[activeId].sport || "soccer") === sport
    ? state.matches[activeId] : matches[0];

  const boostCard = active && active.boost
    ? <BoostCard match={active} state={state} me={me} now={now} onPlaceBoost={onPlaceBoost} isOrganizer={isOrganizer} dispatch={dispatch} />
    : null;
  const featuredCard = active && active.featured?.length
    ? <FeaturedParlays isOrganizer={isOrganizer} dispatch={dispatch} match={active} state={state} me={me} now={now} onTake={onTakeFeatured} />
    : null;

  if (!active) {
    return (
      <div className="view">
        {boostCard}
      {featuredCard}
        <Empty Icon={Ticket} title={`No open ${SPORTS[sport].label.toLowerCase()} markets`}
          body="Create a match in the Matches tab to generate odds and start betting." />
      </div>
    );
  }

  const sp = SPORTS[active.sport || "soccer"];
  const timeLocked = active.lockAt && (now || Date.now()) >= active.lockAt;
  const open = active.status === "open" && !timeLocked;
  const { Icon } = modeMeta[active.mode];
  const isTwo = active.mode === "twoTeams";

  const moneyline = active.selections.filter((s) => s.type === "moneyline");
  const teamMk = active.selections.filter((s) => s.type === "teamTotal" || s.type === "cleanSheet" || s.type === "correctScore" || s.type === "teamResult");
  const byPlayer = {};
  active.selections.forEach((s) => {
    if (s.type === "firstGoalscorer" || s.type === "moneyline" || s.market === "team") return;
    (byPlayer[s.playerId] = byPlayer[s.playerId] || []).push(s);
  });
  const firstScorers = active.selections
    .filter((s) => s.type === "firstGoalscorer").sort((a, b) => b.probability - a.probability);

  // ---- market categories: one slice at a time instead of a 150-button wall ----
  const [filter, setFilter] = useState("popular");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState({});
  const primaryMk = sp.scoreMarket || "goals";
  const CAT_KEYS = {
    goals: ["goals", "headers", "freeKicks", "penalties", "outsideBox", "goalOrAssist", "points", "threes"],
    shooting: ["shots", "shotsOnTarget"],
    assists: ["assists"],
    defense: ["tackles", "interceptions", "saves", "rebounds", "blocks", "steals"],
  };
  const catOf = (mk) => Object.keys(CAT_KEYS).find((k) => CAT_KEYS[k].includes(mk)) || "more";
  const presentCats = new Set(Object.values(byPlayer).flat().map((x) => catOf(x.market)));
  const CHIPS = [
    { id: "popular", label: "Popular" },
    { id: "goals", label: sp.scoreMarket === "points" ? "Points" : "Goals" },
    { id: "shooting", label: "Shooting" },
    { id: "assists", label: "Assists" },
    { id: "defense", label: "Defense" },
    { id: "more", label: "More" },
    { id: "team", label: "Team" },
    { id: "build", label: "Build your own" },
  ].filter((c) => c.id === "popular" || c.id === "team" || c.id === "build" || presentCats.has(c.id));
  const nameHit = (pid) => !search.trim() || (state.players[pid]?.name || "").toLowerCase().includes(search.trim().toLowerCase());

  const teamResults = teamMk.filter((s) => s.type === "teamResult");
  const teamTotals = teamMk.filter((s) => s.type === "teamTotal");
  const cleanSheets = teamMk.filter((s) => s.type === "cleanSheet");
  const correctScores = teamMk.filter((s) => s.type === "correctScore");

  const renderPlayer = (pid) => {
    const p = state.players[pid];
    if (!p || !nameHit(pid)) return null;
    const all = byPlayer[pid] || [];

    // Build-your-own view: just the line builder per player
    if (filter === "build") {
      if (!open || !active.lambdas[pid]) return null;
      return (
        <div className="pcard" key={pid}>
          <div className="pcard-head">
            <span className="pos-tag">{p.position}</span>
            <span className="pcard-name">{p.name}</span>
            <FormBadge heat={formHeat(p, config)} />
          </div>
          <CustomLine player={p} lambdas={active.lambdas[pid]} config={config}
            inSlip={inSlip} onTap={(sel) => onTap(active.id, sel)} />
        </div>
      );
    }

    // Popular: collapsed card with the headline market; tap for everything
    if (filter === "popular") {
      const isExp = !!expanded[pid];
      const headline = all.filter((x) => x.market === primaryMk).slice(0, 3);
      const shown = isExp ? all : (headline.length ? headline : all.slice(0, 3));
      return (
        <div className="pcard" key={pid}>
          <button type="button" className="pcard-head pcard-toggle"
            onClick={() => setExpanded((v) => ({ ...v, [pid]: !v[pid] }))}>
            <span className="pos-tag">{p.position}</span>
            <span className="pcard-name">{p.name}</span>
            <FormBadge heat={formHeat(p, config)} />
            <span className="pcard-more">{isExp ? "Less" : `All markets (${all.length})`}</span>
          </button>
          <div className="odds-grid">
            {shown.map((x) => (
              <OddsBtn key={x.id} sel={x} on={inSlip(x.id)} disabled={!open}
                onClick={() => open && onTap(active.id, x)} />
            ))}
          </div>
          {isExp && open && active.lambdas[pid] && (
            <CustomLine player={p} lambdas={active.lambdas[pid]} config={config}
              inSlip={inSlip} onTap={(sel) => onTap(active.id, sel)} />
          )}
        </div>
      );
    }

    // Category view: only that family's markets, flat
    const sels = all.filter((x) => catOf(x.market) === filter);
    if (!sels.length) return null;
    return (
      <div className="pcard" key={pid}>
        <div className="pcard-head">
          <span className="pos-tag">{p.position}</span>
          <span className="pcard-name">{p.name}</span>
          <FormBadge heat={formHeat(p, config)} />
        </div>
        <div className="odds-grid">
          {sels.map((x) => (
            <OddsBtn key={x.id} sel={x} on={inSlip(x.id)} disabled={!open}
              onClick={() => open && onTap(active.id, x)} />
          ))}
        </div>
      </div>
    );
  };

  const teamAIds = active.lineupPlayerIds.filter((pid) => state.players[pid]);
  const teamBIds = (active.lineupBPlayerIds || []).filter((pid) => state.players[pid]);

  return (
    <div className="view">
      {boostCard}
      {featuredCard}
      {matches.length > 1 && (
        <div className="match-chips">
          {matches.map((m) => (
            <button key={m.id} className={`chip ${m.id === active.id ? "chip-on" : ""}`}
              onClick={() => setActiveId(m.id)}>{m.name}</button>
          ))}
        </div>
      )}

      <div className="market-head">
        <div>
          <div className="mh-name">{active.name}</div>
          <div className="mh-sub"><Icon size={13} /><span>{matchSubtitle(active, state.players)}</span></div>
        </div>
        {!open
          ? <span className="lock-badge"><Lock size={12} /> {timeLocked ? "Locked · kicked off" : "Locked"}</span>
          : active.lockAt
            ? <span className="lock-badge soft"><Clock size={12} /> {lockCountdown(active.lockAt, now)}</span>
            : null}
      </div>

      <div className="cat-chips">
        {CHIPS.map((c) => (
          <button key={c.id} className={`chip ${filter === c.id ? "chip-on" : ""}`}
            onClick={() => setFilter(c.id)}>{c.label}</button>
        ))}
      </div>
      {filter !== "team" && (
        <input className="finput m-search" value={search} placeholder="Find a player…"
          onChange={(e) => setSearch(e.target.value)} />
      )}

      {(filter === "popular" || filter === "team") && moneyline.length > 0 && (
        <div className="pcard ml-card">
          <div className="pcard-head"><span className="market-eyebrow">Match result · Moneyline</span></div>
          <div className={`ml-grid ${moneyline.length === 2 ? "ml-2" : ""}`}>
            {moneyline.map((s) => (
              <button key={s.id} className={`ml-btn ${inSlip(s.id) ? "ml-on" : ""}`}
                disabled={!open} onClick={() => open && onTap(active.id, s)}>
                <span className="ml-label">{s.side === "draw" ? "Draw" : s.teamName}</span>
                <span className="ml-odds">{fmtAmerican(s.odds)}</span>
              </button>
            ))}
          </div>
          {active.teamXg && (
            <p className="fine">Priced from team strength · {sp.teamProjLabel} {active.teamXg.lamA.toFixed(1)} – {active.teamXg.lamB.toFixed(1)}</p>
          )}
        </div>
      )}

      {(filter === "popular" || filter === "team") && teamResults.length > 0 && (
        <div className="pcard ml-card">
          <div className="pcard-head"><span className="market-eyebrow">Match result</span></div>
          <div className={`ml-grid ${teamResults.length === 2 ? "ml-2" : ""}`}>
            {teamResults.map((s) => (
              <button key={s.id} className={`ml-btn ${inSlip(s.id) ? "ml-on" : ""}`} disabled={!open} onClick={() => open && onTap(active.id, s)}>
                <span className="ml-label">{s.label}</span>
                <span className="ml-odds">{fmtAmerican(s.odds)}</span>
              </button>
            ))}
          </div>
          {(() => {
            const t = active.teamAId && state.teams?.[active.teamAId];
            const r = t?.record;
            return r && r.games > 0 ? (
              <p className="fine rec-fine">{t.name}: <strong>{r.wins}-{r.draws}-{r.losses}</strong> · {(r.gf / r.games).toFixed(1)} scored · {(r.ga / r.games).toFixed(1)} conceded / game — this record is baked into the lines above.</p>
            ) : <p className="fine">Settled by the final score you enter. {r ? "No record yet — opponent assumed evenly matched." : "Opponent assumed evenly matched. Tip: load a saved team when creating the game so results count toward its record."}</p>;
          })()}
        </div>
      )}

      {(filter === "popular" || filter === "team") && teamTotals.length > 0 && (
        <div className="pcard">
          <div className="pcard-head"><span className="market-eyebrow">Goals · Totals</span></div>
          <div className="tm-rows">
            {Object.values(teamTotals.reduce((g, s) => { (g[s.label.replace(/ (Over|Under).*/, "")] ||= []).push(s); return g; }, {})).map((pair, i) => (
              <div className="tm-row" key={i}>
                <span className="tm-label">{pair[0].label.replace(/ (Over|Under).*/, "")} {pair[0].line}</span>
                <div className="tm-btns">
                  {pair.sort((a) => (a.side === "over" ? -1 : 1)).map((s) => (
                    <button key={s.id} className={`tm-btn ${inSlip(s.id) ? "tm-on" : ""}`} disabled={!open} onClick={() => open && onTap(active.id, s)}>
                      <span>{s.side === "over" ? "Over" : "Under"}</span><span className="tm-odds">{fmtAmerican(s.odds)}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {(filter === "team" || filter === "build") && active.mode === "myTeam" && active.teamXg && open && (
        <TeamCustomLine match={active} config={config} inSlip={inSlip} onTap={(sel) => onTap(active.id, sel)} />
      )}

      {filter === "team" && cleanSheets.length > 0 && (
        <div className="pcard">
          <div className="pcard-head"><span className="market-eyebrow">Clean sheet</span></div>
          <div className="odds-grid">
            {cleanSheets.map((s) => (
              <button key={s.id} className={`fs-row ${inSlip(s.id) ? "fs-on" : ""}`} disabled={!open} onClick={() => open && onTap(active.id, s)}>
                <span className="fs-name">{s.teamName}</span><span className="fs-odds">{fmtAmerican(s.odds)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {filter === "team" && correctScores.length > 0 && (
        <div className="pcard">
          <div className="pcard-head"><span className="market-eyebrow">Correct score</span></div>
          <div className="cs-grid">
            {correctScores.map((s) => (
              <button key={s.id} className={`cs-btn ${inSlip(s.id) ? "cs-on" : ""}`} disabled={!open} onClick={() => open && onTap(active.id, s)}>
                <span className="cs-score">{s.score.a}–{s.score.b}</span><span className="cs-odds">{fmtAmerican(s.odds)}</span>
              </button>
            ))}
          </div>
          <p className="fine">{active.teamAName} score first, then {active.teamBName}.</p>
        </div>
      )}

      {filter !== "team" && (isTwo ? (
        <>
          <div className="team-head">{active.teamAName}</div>
          <div className="grid-cards">{teamAIds.map(renderPlayer)}</div>
          <div className="team-head">{active.teamBName}</div>
          <div className="grid-cards">{teamBIds.map(renderPlayer)}</div>
        </>
      ) : (
        <div className="grid-cards">{teamAIds.map(renderPlayer)}</div>
      ))}

      {filter === "build" && open && (sp.eitherConditions || []).length > 0 && (
        <EitherBuilder
          players={[...teamAIds, ...teamBIds].map((pid) => state.players[pid]).filter(Boolean)}
          lambdas={active.lambdas} sp={sp} config={config}
          inSlip={inSlip} onTap={(sel) => onTap(active.id, sel)} />
      )}

      {filter === "popular" && firstScorers.length > 0 && (
        <div className="pcard">
          <div className="pcard-head"><span className="market-eyebrow">{sp.firstScorerLabel}</span></div>
          <div className="odds-list">
            {firstScorers.map((s) => (
              <button key={s.id} className={`fs-row ${inSlip(s.id) ? "fs-on" : ""}`}
                disabled={!open} onClick={() => open && onTap(active.id, s)}>
                <span className="fs-name">{s.playerName}{isTwo ? ` · ${s.team === "B" ? active.teamBName : active.teamAName}` : ""}</span>
                <span className="fs-odds">{fmtAmerican(s.odds)}</span>
              </button>
            ))}
          </div>
          <p className="fine">{sp.firstScorerVoid}</p>
        </div>
      )}
    </div>
  );
}

// Inline custom over/under builder — dial any line, price it live off stored λ.
export function CustomLine({ player, lambdas, config, inSlip, onTap }) {
  const sp = sportOf(player);
  // base markets plus combo markets (Goals + Assists) — anything with a rate
  const comboIds = (sp.comboMarkets || []).map((c) => c.id);
  const available = [...sp.markets, ...comboIds].filter((m) => lambdas[m] != null);
  const mkLabel = (m) => sp.mlabel[m] || (sp.comboMarkets || []).find((c) => c.id === m)?.label || m;
  const [open, setOpen] = useState(false);
  const [market, setMarket] = useState(available[0]);
  const [line, setLine] = useState(() => bestLine(lambdas[available[0]], config.lineMode));

  if (!available.length) return null;
  const lam = lambdas[market];
  const maxLine = Math.max(12.5, Math.ceil(lam * 2) + 10.5);
  const overSel = customSel(player, market, "over", line, lam, config);
  const underSel = customSel(player, market, "under", line, lam, config);

  function pickMarket(m) { setMarket(m); setLine(bestLine(lambdas[m], config.lineMode)); }
  const step = (d) => setLine((l) => clamp(Math.round((l + d) * 2) / 2, 0.5, maxLine));

  return (
    <div className="custom">
      <button className="custom-toggle" onClick={() => setOpen((o) => !o)}>
        <Sliders size={13} /> {open ? "Hide custom line" : "Build a custom line"}
      </button>
      {open && (
        <div className="custom-body">
          <div className="custom-markets">
            {available.map((m) => (
              <button key={m} className={`cm ${market === m ? "cm-on" : ""}`} onClick={() => pickMarket(m)}>
                {sp.short[m] || mkLabel(m)}
              </button>
            ))}
          </div>
          <div className="line-stepper">
            <button onClick={() => step(-1)} aria-label="Lower line">−</button>
            <div className="line-val"><span>{line.toFixed(1)}</span><small>{sp.short[market]}</small></div>
            <button onClick={() => step(1)} aria-label="Raise line">+</button>
          </div>
          <div className="custom-odds">
            <OddsBtn sel={overSel} on={inSlip(overSel.id)} onClick={() => onTap(overSel)} />
            <OddsBtn sel={underSel} on={inSlip(underSel.id)} onClick={() => onTap(underSel)} />
          </div>
        </div>
      )}
    </div>
  );
}

// Multi-player "Either" builder — pick a condition + 2+ players, bet that at
// least one of them does it (e.g. "Either Reed / Nair to score").
export function EitherBuilder({ players, lambdas, sp, config, inSlip, onTap }) {
  const [open, setOpen] = useState(false);
  const [condId, setCondId] = useState(sp.eitherConditions[0].id);
  const [picked, setPicked] = useState([]);
  const cond = sp.eitherConditions.find((c) => c.id === condId) || sp.eitherConditions[0];

  const eligible = players.filter((p) => cond.markets.some((m) => (lambdas[p.id]?.[m] || 0) > 0));
  const toggle = (id) => setPicked((ps) => ps.includes(id) ? ps.filter((x) => x !== id) : [...ps, id]);
  const chosen = eligible.filter((p) => picked.includes(p.id));
  const sel = chosen.length >= 2 ? eitherSel(chosen, cond, lambdas, config, sp.id) : null;

  return (
    <div className="pcard either-card">
      <button className="custom-toggle" onClick={() => setOpen((o) => !o)}>
        <Layers size={13} /> {open ? "Hide Either builder" : "Build an \u2018Either\u2019 bet"}
      </button>
      {open && (
        <div className="either-body">
          <div className="custom-markets">
            {sp.eitherConditions.map((c) => (
              <button key={c.id} className={`cm ${condId === c.id ? "cm-on" : ""}`}
                onClick={() => setCondId(c.id)}>Either {c.label}</button>
            ))}
          </div>
          <p className="fine">Pick two or more players — the bet wins if any one of them comes through.</p>
          <div className="either-picks">
            {eligible.map((p) => (
              <button key={p.id} className={`epick ${picked.includes(p.id) ? "epick-on" : ""}`} onClick={() => toggle(p.id)}>
                <span className="pos-tag">{p.position}</span>{p.name.split(" ").slice(-1)[0]}
              </button>
            ))}
          </div>
          {sel ? (
            <button className={`either-add ${inSlip(sel.id) ? "either-on" : ""}`} onClick={() => onTap(sel)}>
              <span>{sel.label}</span>
              <span className="either-odds">{fmtAmerican(sel.odds)}</span>
            </button>
          ) : (
            <p className="fine">Select at least two players to price it.</p>
          )}
        </div>
      )}
    </div>
  );
}

export function matchSubtitle(m, players) {
  if (m.mode === "twoTeams")
    return `${m.teamAName} vs ${m.teamBName} · derived from team stats`;
  if (m.mode === "knownOpponent")
    return `vs opponent · def ${m.opponent.defense.toFixed(2)} · att ${m.opponent.attack.toFixed(2)}`;
  if (m.mode === "practice")
    return `Practice · ${m.durationMinutes} min${m.ranked ? " · ranked" : " · casual"}`;
  return "vs unknown opponent";
}

// Build-your-own line on a team number in a "my team plays" game: your team's
// score, goals conceded, or the whole game. Priced from the match's stored
// expected scores via the shared engine (server re-prices at placement).
export function TeamCustomLine({ match, config, inSlip, onTap }) {
  const sp = SPORTS[match.sport || "soccer"];
  const word = sp.scoreMarket === "points" ? "points" : "goals";
  const KEYS = [
    { key: "__ourScore", label: `${match.teamAName || "Our"} ${word}`, lam: match.teamXg.lamA },
    { key: "__oppScore", label: "Conceded", lam: match.teamXg.lamB },
    { key: "__matchScore", label: "Total game", lam: match.teamXg.lamA + match.teamXg.lamB },
  ];
  const [openB, setOpenB] = useState(false);
  const [key, setKey] = useState(KEYS[0].key);
  const [line, setLine] = useState(() => bestLine(KEYS[0].lam, config.lineMode));
  const cur = KEYS.find((k) => k.key === key);
  const maxLine = Math.max(6.5, Math.ceil(cur.lam * 2) + 6.5);
  const over = teamCustomSel(match, key, "over", line, config);
  const under = teamCustomSel(match, key, "under", line, config);
  const pick = (k) => { setKey(k.key); setLine(bestLine(k.lam, config.lineMode)); };
  const step = (d) => setLine((l) => clamp(Math.round((l + d) * 2) / 2, 0.5, maxLine));
  if (!over || !under) return null;
  return (
    <div className="pcard">
      <div className="pcard-head"><span className="market-eyebrow">Team lines · build your own</span></div>
      <button className="custom-toggle" onClick={() => setOpenB((v) => !v)}>
        <Sliders size={13} /> {openB ? "Hide team line builder" : `Set your own ${word} line`}
      </button>
      {openB && (
        <div className="custom-body">
          <div className="custom-markets">
            {KEYS.map((k) => (
              <button key={k.key} className={`cm ${key === k.key ? "cm-on" : ""}`} onClick={() => pick(k)}>{k.label}</button>
            ))}
          </div>
          <div className="line-stepper">
            <button onClick={() => step(-1)} aria-label="Lower line">−</button>
            <div className="line-val"><span>{line.toFixed(1)}</span><small>{word}</small></div>
            <button onClick={() => step(1)} aria-label="Raise line">+</button>
          </div>
          <div className="custom-odds">
            <OddsBtn sel={over} on={inSlip(over.id)} onClick={() => onTap(over)} />
            <OddsBtn sel={under} on={inSlip(under.id)} onClick={() => onTap(under)} />
          </div>
          <p className="fine">Settled from the final score you enter — "{cur.label}" {key === "__matchScore" ? "counts both teams." : key === "__oppScore" ? "is what the opponent scores on you." : "is your team's score."}</p>
        </div>
      )}
    </div>
  );
}

// The match's three auto-generated boosted parlays. Everyone sees who's taken
// each one (takers are read straight from the bets), and each person can take
// each parlay once, at combined odds boosted by the parlay's mult.
export function FeaturedParlays({ match, state, me, now, onTake, isOrganizer, dispatch }) {
  const [stakes, setStakes] = useState({});
  const live = match.status === "open" && !(match.lockAt && now >= match.lockAt);
  const selById = (id) => match.selections.find((s) => s.id === id);
  const anyTaken = Object.values(state.bets || {}).some((b) => b.matchId === match.id && b.featuredId);
  const takersOf = (fid) => Object.values(state.bets || {})
    .filter((b) => b.featuredId === fid)
    .map((b) => ({ id: b.userId, name: state.users[b.userId]?.name || "?" }));
  return (
    <div className="pcard featured-card">
      <div className="pcard-head">
        <span className="market-eyebrow"><Zap size={12} /> Boosted parlays · +{Math.round(((match.featured[0]?.mult || 1.2) - 1) * 100)}%</span>
        {isOrganizer && dispatch && live && !anyTaken && (
          <button className="reroll-btn" title="Roll three different parlays"
            onClick={() => dispatch({ type: "REROLL_FEATURED", matchId: match.id })}>
            <RefreshCw size={12} /> Reroll
          </button>
        )}
      </div>
      {match.featured.map((f) => {
        const legs = f.selIds.map(selById).filter(Boolean);
        if (legs.length !== f.selIds.length) return null;
        const takers = takersOf(f.id);
        const mine = takers.some((t) => t.id === me.id);
        const stake = stakes[f.id] ?? 25;
        return (
          <div key={f.id} className={`fp-row ${mine ? "fp-mine" : ""}`}>
            <div className="fp-legs">
              {legs.map((l) => (
                <span key={l.id} className="hist-leg">{selText(l)}</span>
              ))}
            </div>
            <div className="fp-foot">
              <span className="fp-odds"><s>{fmtAmerican(f.origOdds)}</s> <strong>{fmtAmerican(f.odds)}</strong></span>
              {takers.length > 0 && (
                <span className="fp-takers"><Users size={11} /> {takers.length} taken · {takers.map((t) => t.id === me.id ? "you" : t.name).join(", ")}</span>
              )}
              {mine ? (
                <span className="fp-taken">★ On your slip of bets</span>
              ) : live ? (
                <span className="fp-take">
                  <StakePicker compact value={stake} max={Math.min(FEATURED_MAX_STAKE, me.balance)}
                    onChange={(nv) => setStakes((v) => ({ ...v, [f.id]: nv }))} />
                  <button className="tail-btn" disabled={!stake || stake > me.balance} onClick={() => onTake(match, f, stake)}>Take it</button>
                </span>
              ) : null}
            </div>
          </div>
        );
      })}
      <p className="fine">Fresh random parlays every game, paid at {Math.round(((match.featured[0]?.mult || 1.2) - 1) * 100)}% over true combined odds. Takes cap at {FEATURED_MAX_STAKE} pts.</p>
    </div>
  );
}
