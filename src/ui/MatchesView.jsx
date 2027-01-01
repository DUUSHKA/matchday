import React, { useState, useMemo } from "react";
import { Plus, X, Lock, Check, Trash2, Pencil, History, ChevronDown, ChevronRight, UserMinus, Users, UserPlus, Clock, Star } from "lucide-react";
import { SPORTS, OPPONENT_STRENGTHS, MOTM_LOCK_HOURS } from "../../shared/engine.mjs";
import { StatusBadge, SliderRow, modeMeta, getBackend } from "./bits.jsx";
import { fmtPts, lockCountdown } from "../format.js";

// "Sat 2 Aug · 19:30" — kickoff if we have one, otherwise when it was created
function fmtWhen(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })
    + " · " + d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

export function MatchesView({ state, dispatch, sport, isOrganizer }) {
  const [creating, setCreating] = useState(false);
  const [settleId, setSettleId] = useState(null);
  const [amending, setAmending] = useState(null);   // the match object being amended
  const [scratchId, setScratchId] = useState(null);
  const [mvpId, setMvpId] = useState(null);        // settled game whose MVP vote is open
  const [timerId, setTimerId] = useState(null);      // match we're setting a deadline on
  const [timerDraft, setTimerDraft] = useState("");
  const [confirmDel, setConfirmDel] = useState(null);
  const matches = Object.values(state.matches)
    .filter((m) => (m.sport || "soccer") === sport)
    .sort((a, b) => (b.id > a.id ? 1 : -1));

  if (creating) {
    return <NewMatchForm state={state} sport={sport}
      onCancel={() => setCreating(false)}
      onCreate={(input) => { dispatch({ type: "CREATE_MATCH", input }); setCreating(false); }} />;
  }
  if (amending) {
    const am = amending;
    return <SettleForm match={am} players={state.players} bets={state.bets} amend
      initialResults={am.results || {}} initialFirstScorer={am.firstScorerId || "NONE"}
      onCancel={() => setAmending(null)}
      onSettle={(results, firstScorerId) => {
        dispatch({ type: "AMEND_MATCH", matchId: am.id, results, firstScorerId });
        setAmending(null);
      }} />;
  }
  if (settleId) {
    return <SettleForm match={state.matches[settleId]} players={state.players} bets={state.bets}
      onCancel={() => setSettleId(null)}
      onSettle={(results, firstScorerId, partial) => {
        dispatch({ type: "SETTLE_MATCH", matchId: settleId, results, firstScorerId, partial });
        setSettleId(null);
      }} />;
  }

  return (
    <div className="view">
      <button className="primary-btn" onClick={() => setCreating(true)}>
        <Plus size={18} /> New {SPORTS[sport].label.toLowerCase()} match
      </button>
      <div className="grid-cards">
      {matches.map((m) => {
        const { Icon, label } = modeMeta[m.mode];
        const nBets = Object.values(state.bets).filter((b) => b.matchId === m.id).length;
        return (
          <div className="mrow" key={m.id}>
            <div className="mrow-top">
              <span className="mrow-name">{m.name}</span>
              {m.status === "open" && m.lockAt && Date.now() >= m.lockAt
                ? <span className="lock-badge"><Clock size={12} /> Locked · kicked off</span>
                : <StatusBadge status={m.status} />}
            </div>
            {(m.lockAt || m.createdAt) && (
              <div className="mrow-when">
                <Clock size={12} />
                <span>{fmtWhen(m.lockAt || m.createdAt)}</span>
                {m.status === "open" && m.lockAt && Date.now() < m.lockAt && (
                  <span className="mrow-until">· bets close {lockCountdown(m.lockAt, Date.now())}</span>
                )}
              </div>
            )}
            <div className="mrow-sub">
              <Icon size={13} /> <span>{label}</span>
              <span className="dot">·</span>
              <span>{m.lineupPlayerIds.length} players</span>
              <span className="dot">·</span>
              <span>{nBets} bet{nBets !== 1 ? "s" : ""}</span>
            </div>
            <div className="mrow-actions">
              {m.status === "open" && isOrganizer && (
                <button className="ghost-btn" onClick={() => dispatch({ type: "LOCK_MATCH", matchId: m.id })}>
                  <Lock size={14} /> Lock betting
                </button>
              )}
              {m.status === "open" && isOrganizer && (
                <button className="ghost-btn" onClick={() => setScratchId(scratchId === m.id ? null : m.id)}>
                  <Users size={14} /> Lineup
                </button>
              )}
              {m.status === "open" && isOrganizer && (
                <button className="ghost-btn" onClick={() => {
                  setTimerId(timerId === m.id ? null : m.id);
                  setTimerDraft(m.lockAt ? new Date(m.lockAt - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
                }}>
                  <Clock size={14} /> {m.lockAt ? "Change timer" : "Set timer"}
                </button>
              )}
              {(m.status === "open" || m.status === "locked") && isOrganizer && (
                <button className="ghost-btn accent" onClick={() => setSettleId(m.id)}>
                  <Check size={14} /> Enter results
                </button>
              )}
              {m.status === "settled" && (
                <span className="settled-note">Settled · stats updated{m.ranked ? "" : " (casual: stats untouched)"}</span>
              )}
              {m.status === "settled" && (
                <button className="ghost-btn" onClick={() => setMvpId(mvpId === m.id ? null : m.id)}>
                  <Star size={14} /> Man of the match
                </button>
              )}
              {m.status === "settled" && isOrganizer && (
                <button className="ghost-btn" onClick={() => setAmending(m)}>
                  <Pencil size={14} /> Amend results
                </button>
              )}
              {isOrganizer && (confirmDel === m.id ? (
                <div className="del-confirm">
                  <span>Delete this game{m.status === "settled" ? " and reverse its points" : ""}?</span>
                  <button className="ghost-btn" onClick={() => setConfirmDel(null)}>Cancel</button>
                  <button className="danger-btn sm" onClick={() => { dispatch({ type: "DELETE_MATCH", matchId: m.id }); setConfirmDel(null); }}>
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              ) : (
                <button className="ghost-btn danger-ghost" onClick={() => setConfirmDel(m.id)}>
                  <Trash2 size={14} /> Delete game
                </button>
              ))}
            </div>
            {mvpId === m.id && m.status === "settled" && (
              <div className="scratch-panel">
                <MatchMvp match={m} state={state} isOrganizer={isOrganizer} />
              </div>
            )}
            {timerId === m.id && m.status === "open" && (
              <div className="scratch-panel">
                <p className="lineup-lbl"><Clock size={12} /> Close betting automatically</p>
                <p className="fine">Bets, boosts and featured takes all stop at this time — no need to lock it by hand.
                  {m.lockAt ? ` Currently ${fmtWhen(m.lockAt)}.` : " No timer set right now."}</p>
                <div className="deadline-row">
                  <input className="finput" type="datetime-local" value={timerDraft}
                    onChange={(e) => setTimerDraft(e.target.value)} />
                  <button className="primary-btn" disabled={!timerDraft}
                    onClick={() => { dispatch({ type: "SET_LOCK_TIME", matchId: m.id, lockAt: new Date(timerDraft).getTime() }); setTimerId(null); }}>
                    Set
                  </button>
                </div>
                <div className="gi-btns">
                  {[30, 60, 120].map((mins) => (
                    <button key={mins} className="ghost-btn"
                      onClick={() => { dispatch({ type: "SET_LOCK_TIME", matchId: m.id, lockAt: Date.now() + mins * 60000 }); setTimerId(null); }}>
                      in {mins < 60 ? `${mins}m` : `${mins / 60}h`}
                    </button>
                  ))}
                  {m.lockAt && (
                    <button className="ghost-btn" onClick={() => { dispatch({ type: "SET_LOCK_TIME", matchId: m.id, lockAt: null }); setTimerId(null); }}>
                      Clear timer
                    </button>
                  )}
                </div>
              </div>
            )}
            {scratchId === m.id && m.status === "open" && (() => {
              const inGame = [...(m.lineupPlayerIds || []), ...(m.lineupBPlayerIds || [])];
              const bench = Object.values(state.players)
                .filter((p) => p.sport === m.sport && !inGame.includes(p.id))
                .sort((a, b) => a.name.localeCompare(b.name));
              const isTwoTeam = (m.lineupBPlayerIds || []).length > 0;
              return (
                <div className="scratch-panel">
                  <p className="lineup-lbl"><UserMinus size={12} /> Didn't turn up — tap to remove</p>
                  <p className="fine">Their markets go, and pending bets involving them are <strong>voided and fully refunded</strong>.</p>
                  <div className="either-picks">
                    {inGame.map((pid) => (
                      <button key={pid} className="epick"
                        onClick={() => dispatch({ type: "SCRATCH_PLAYER", matchId: m.id, playerId: pid })}>
                        {state.players[pid]?.name || "Player"}
                      </button>
                    ))}
                  </div>

                  <p className="lineup-lbl"><UserPlus size={12} /> Turned up late — tap to add</p>
                  {bench.length === 0 ? (
                    <p className="fine">Everyone in the squad is already in this game.</p>
                  ) : (
                    <>
                      <p className="fine">Their markets are added and team lines re-price. Bets already placed keep the odds they were struck at.</p>
                      <div className="either-picks">
                        {bench.map((p) => (
                          <span key={p.id} className="add-pick">
                            <button className="epick"
                              onClick={() => dispatch({ type: "ADD_PLAYER_TO_MATCH", matchId: m.id, playerId: p.id, side: "A" })}>
                              {p.name}{isTwoTeam ? ` → ${m.teamAName || "A"}` : ""}
                            </button>
                            {isTwoTeam && (
                              <button className="epick"
                                onClick={() => dispatch({ type: "ADD_PLAYER_TO_MATCH", matchId: m.id, playerId: p.id, side: "B" })}>
                                → {m.teamBName || "B"}
                              </button>
                            )}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                  {(m.scratched || []).length > 0 && (
                    <p className="fine">Removed earlier: {(m.scratched || []).map((pid) => state.players[pid]?.name || "?").join(", ")}</p>
                  )}
                </div>
              );
            })()}
          </div>
        );
      })}
      </div>

      <PastGames state={state} dispatch={dispatch} isOrganizer={isOrganizer} onAmend={setAmending} />
    </div>
  );
}


export function NewMatchForm({ state, sport, onCreate, onCancel }) {
  const [name, setName] = useState("");
  const [mode, setMode] = useState("unknownOpponent");
  const [lineup, setLineup] = useState([]);
  const [assign, setAssign] = useState({});     // twoTeams: pid -> 'A' | 'B'
  const [teamAName, setTeamAName] = useState("");
  const [oppStrength, setOppStrength] = useState("even");
  const [teamBName, setTeamBName] = useState("");
  const [teamAId, setTeamAId] = useState(null);
  const [teamBId, setTeamBId] = useState(null);
  const [defense, setDefense] = useState(3);
  const [attack, setAttack] = useState(3);
  const [duration, setDuration] = useState(60);
  const [ranked, setRanked] = useState(false);
  const [kickoff, setKickoff] = useState("");

  const roster = Object.values(state.players).filter((p) => (p.sport || "soccer") === sport);
  const savedTeams = Object.values(state.teams || {}).filter((t) => (t.sport || "soccer") === sport);
  const sliderToMult = (v) => 0.6 + (v - 1) * (0.9 / 4);
  const toggle = (id) => setLineup((l) => l.includes(id) ? l.filter((x) => x !== id) : [...l, id]);
  const setTeam = (id, t) => setAssign((a) => ({ ...a, [id]: a[id] === t ? undefined : t }));
  function loadTeam(teamId, side) {
    const t = state.teams[teamId]; if (!t) return;
    setAssign((a) => { const next = { ...a }; t.playerIds.forEach((pid) => { next[pid] = side; }); return next; });
    if (side === "A") { setTeamAName(t.name); setTeamAId(t.id); } else { setTeamBName(t.name); setTeamBId(t.id); }
  }

  const teamA = Object.keys(assign).filter((id) => assign[id] === "A");
  const teamB = Object.keys(assign).filter((id) => assign[id] === "B");
  const isTwo = mode === "twoTeams";
  const canCreate = name.trim() && (isTwo ? (teamA.length >= 1 && teamB.length >= 1) : lineup.length >= 1);

  function submit() {
    const input = { name: name.trim() || "Match", mode, sport };
    const recOf = (id) => (id && state.teams[id] ? state.teams[id].record : undefined);
    if (isTwo) {
      input.lineupPlayerIds = teamA;
      input.lineupBPlayerIds = teamB;
      input.teamAName = teamAName.trim() || "Team A";
      input.teamBName = teamBName.trim() || "Team B";
      input.teamAId = teamAId; input.teamBId = teamBId;
      input.teamARecord = recOf(teamAId); input.teamBRecord = recOf(teamBId);
    } else {
      input.lineupPlayerIds = lineup;
      if (mode === "myTeam") {
        input.teamAName = teamAName.trim() || "Your team";
        input.teamAId = teamAId;
        input.teamARecord = recOf(teamAId);
        input.opponentStrength = oppStrength;
      }
    }
    if (mode === "knownOpponent")
      input.opponent = { defense: sliderToMult(defense), attack: sliderToMult(attack) };
    if (mode === "practice") { input.durationMinutes = Number(duration); input.ranked = ranked; }
    if (kickoff) { const t = Date.parse(kickoff); if (!isNaN(t)) input.lockAt = t; }
    onCreate(input);
  }

  return (
    <div className="view">
      <div className="form-head">
        <button className="back" onClick={onCancel}><X size={18} /></button>
        <h2>New match</h2>
      </div>

      <label className="fl">Match name</label>
      <input className="finput" value={name} placeholder="e.g. Friday 5-a-side"
        onChange={(e) => setName(e.target.value)} />

      <label className="fl">Mode</label>
      <div className="mode-pick">
        {Object.entries(modeMeta).map(([k, { label, Icon }]) => (
          <button key={k} className={`mode-opt ${mode === k ? "mode-on" : ""}`} onClick={() => setMode(k)}>
            <Icon size={16} /><span>{label}</span>
          </button>
        ))}
      </div>

      {mode === "myTeam" && (
        <div className="opp-strength">
          <span className="lineup-lbl">How good are the opposition?</span>
          <div className="either-picks">
            {OPPONENT_STRENGTHS.map((s) => (
              <button key={s.id} className={`epick ${oppStrength === s.id ? "epick-on" : ""}`}
                onClick={() => setOppStrength(s.id)}>{s.label}</button>
            ))}
          </div>
          <p className="fine">{OPPONENT_STRENGTHS.find((s) => s.id === oppStrength)?.blurb} — this moves the win, total and clean-sheet odds.</p>
        </div>
      )}
      {mode === "myTeam" && (
        <p className="hint">Bet your team to win, its goals, goals conceded and the total — you enter the final score at settlement. <strong>Load a saved team</strong> so the result counts toward its record (and its record sharpens the lines).</p>
      )}
      {mode === "unknownOpponent" && (
        <p className="hint">Every market is priced against an average opponent — no opponent details needed.</p>
      )}

      {mode === "knownOpponent" && (
        <div className="panel">
          <p className="hint">Set the opponent's strength. Tougher defense lengthens scorer odds; stronger attack shortens defensive markets.</p>
          <SliderRow label="Opponent defense" hint={`×${sliderToMult(defense).toFixed(2)} on goals/assists/shots`}
            value={defense} min={1} max={5} step={1} onChange={setDefense} />
          <SliderRow label="Opponent attack" hint={`×${sliderToMult(attack).toFixed(2)} on tackles/saves`}
            value={attack} min={1} max={5} step={1} onChange={setAttack} />
        </div>
      )}

      {mode === "practice" && (
        <div className="panel">
          <SliderRow label="Session length" hint={`${duration} min (×${(duration / state.config.standardMatchMinutes).toFixed(2)} of a game)`}
            value={duration} min={15} max={120} step={5} onChange={setDuration} />
          <label className="switch-row">
            <span>Ranked — update career stats & balances</span>
            <input type="checkbox" checked={ranked} onChange={(e) => setRanked(e.target.checked)} />
          </label>
          <p className="hint">Casual sessions still pay out fake points but leave the season untouched.</p>
        </div>
      )}

      <label className="fl">Kickoff / lock time (optional)</label>
      <p className="fine">Bets lock automatically at kickoff — leave blank to lock the game manually.</p>
      <input className="finput" type="datetime-local" value={kickoff}
        onChange={(e) => setKickoff(e.target.value)} />
      <p className="hint">Betting auto-locks at this time so no one can bet once the game starts. Leave blank to lock manually.</p>

      {isTwo ? (
        <>
          <p className="hint">Assign players to each side, or load a saved team. Odds are priced against the opposing team's real defensive strength, and a moneyline is generated from how the two squads compare.</p>
          <div className="team-names">
            <input className="finput" value={teamAName} placeholder="Team A name"
              onChange={(e) => setTeamAName(e.target.value)} />
            <input className="finput" value={teamBName} placeholder="Team B name"
              onChange={(e) => setTeamBName(e.target.value)} />
          </div>
          {savedTeams.length > 0 && (
            <div className="team-names">
              <select className="finput" defaultValue="" onChange={(e) => loadTeam(e.target.value, "A")}>
                <option value="">Load team → A</option>
                {savedTeams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <select className="finput" defaultValue="" onChange={(e) => loadTeam(e.target.value, "B")}>
                <option value="">Load team → B</option>
                {savedTeams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          )}
          <label className="fl">Assign players ({teamA.length} v {teamB.length})</label>
          <div className="pick-list">
            {roster.map((p) => (
              <div key={p.id} className="assign-row">
                <span className="pos-tag">{p.position}</span>
                <span className="assign-name">{p.name}</span>
                <div className="assign-btns">
                  <button className={`ab ${assign[p.id] === "A" ? "ab-a" : ""}`} onClick={() => setTeam(p.id, "A")}>A</button>
                  <button className={`ab ${assign[p.id] === "B" ? "ab-b" : ""}`} onClick={() => setTeam(p.id, "B")}>B</button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <label className="fl">Lineup ({lineup.length})</label>
          {mode === "myTeam" && (
            <input className="finput" value={teamAName} placeholder="Your team name (or load a saved team below)"
              onChange={(e) => setTeamAName(e.target.value)} />
          )}
          {savedTeams.length > 0 && (
            <select className="finput" defaultValue="" onChange={(e) => {
              const t = state.teams[e.target.value];
              if (t) { setLineup(t.playerIds.filter((id) => state.players[id])); setTeamAName(t.name); setTeamAId(t.id); if (!name.trim()) setName(`${t.name} game`); }
            }}>
              <option value="">Load a saved team…</option>
              {savedTeams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          )}
          <div className="pick-list">
            {roster.map((p) => (
              <button key={p.id} className={`pick ${lineup.includes(p.id) ? "pick-on" : ""}`} onClick={() => toggle(p.id)}>
                <span className="pos-tag">{p.position}</span>
                <span>{p.name}</span>
                {lineup.includes(p.id) && <Check size={15} className="pick-check" />}
              </button>
            ))}
          </div>
        </>
      )}

      <button className="primary-btn wide" disabled={!canCreate} onClick={submit}>
        Generate odds & open betting
      </button>
    </div>
  );
}

export function SettleForm({ match, players, bets, onCancel, onSettle, amend = false, initialResults = {}, initialFirstScorer = "NONE" }) {
  const [results, setResults] = useState(initialResults);
  const [firstScorer, setFirstScorer] = useState(initialFirstScorer);
  const [showAll, setShowAll] = useState(amend);
  const [confirming, setConfirming] = useState(false);
  const sp = SPORTS[match.sport || "soccer"];
  const fields = sp.markets;
  const sc = sp.scoreMarket;
  const isTwo = match.mode === "twoTeams";

  // which (player, market) pairs actually have a pending bet → focused entry
  const needed = useMemo(() => {
    const map = {};
    const add = (pid, mk) => { (map[pid] = map[pid] || new Set()).add(mk); };
    const allIds = [...match.lineupPlayerIds, ...(match.lineupBPlayerIds || [])];
    allIds.forEach((pid) => add(pid, sc)); // score market always needed (outcome + first scorer)
    Object.values(bets || {}).forEach((b) => {
      if (b.matchId !== match.id || b.status !== "pending") return;
      b.legs.forEach(({ sel }) => {
        if (sel.type === "either") (sel.playerIds || []).forEach((pid) => (sel.condMarkets || []).forEach((m) => add(pid, m)));
        else if (sel.type === "atLeastOne") (sel.comboOf || [sel.market]).forEach((m) => add(sel.playerId, m));
        else if (sel.type === "overUnder") add(sel.playerId, sel.market);
      });
    });
    return map;
  }, [match, bets, sc]);

  function setVal(pid, mk, v) {
    setResults((r) => ({ ...r, [pid]: { ...(r[pid] || {}), [mk]: v === "" ? "" : Number(v) } }));
  }
  const sumScore = (ids) => ids.reduce((s, pid) => s + Number(results[pid]?.[sc] || 0), 0);
  const aGoals = isTwo ? sumScore(match.lineupPlayerIds) : 0;
  const bGoals = isTwo ? sumScore(match.lineupBPlayerIds || []) : 0;

  const renderPlayer = (pid) => {
    const p = players[pid];
    if (!p) return null;
    const need = needed[pid] || new Set();
    const show = fields.filter((f) => {
      const valid = sp.baselines[p.position][f] > 0 || (results[pid] && results[pid][f]);
      return showAll ? valid : need.has(f);
    });
    if (!show.length) return null;
    return (
      <div className="settle-card" key={pid}>
        <div className="settle-name"><span className="pos-tag">{p.position}</span>{p.name}</div>
        <div className="settle-grid">
          {show.map((f) => (
            <label key={f} className="settle-field">
              <span>{sp.short[f]}</span>
              <input type="number" min="0" inputMode="numeric" pattern="[0-9]*"
                value={results[pid]?.[f] ?? ""} onFocus={(e) => e.target.select()}
                onChange={(e) => setVal(pid, f, e.target.value)} />
            </label>
          ))}
        </div>
      </div>
    );
  };

  const allIds = isTwo ? [...match.lineupPlayerIds, ...(match.lineupBPlayerIds || [])] : match.lineupPlayerIds;

  return (
    <div className="view">
      <div className="form-head">
        <button className="back" onClick={onCancel}><X size={18} /></button>
        <h2>{amend ? "Amend results" : "Enter results"}</h2>
      </div>
      <div className="settle-toggle">
        <span>{showAll ? "Showing every stat" : "Showing only stats with bets"}</span>
        <button className="ghost-btn" onClick={() => setShowAll((s) => !s)}>
          {showAll ? "Show bets only" : "Show all stats"}
        </button>
      </div>
      <p className="hint">Bets settle against locked odds first, then stats carry over. {showAll ? "" : "Quick mode updates only the stats you enter."}</p>

      {match.mode === "myTeam" && (
        <div className="panel">
          <label className="fl">Final score</label>
          <div className="team-names">
            <label className="settle-field"><span>{match.teamAName || "Us"}</span>
              <input type="number" min="0" inputMode="numeric" value={results.__ourScore ?? ""}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setResults((r) => ({ ...r, __ourScore: e.target.value === "" ? "" : Number(e.target.value) }))} /></label>
            <label className="settle-field"><span>Opponent</span>
              <input type="number" min="0" inputMode="numeric" value={results.__oppScore ?? ""}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setResults((r) => ({ ...r, __oppScore: e.target.value === "" ? "" : Number(e.target.value) }))} /></label>
          </div>
          <p className="hint">This score settles your team-to-win, totals and clean-sheet bets. Player props below settle from each player's stats.</p>
        </div>
      )}

      {isTwo ? (
        <>
          <div className="score-line">
            <span>{match.teamAName} {aGoals}</span><span className="score-dash">–</span><span>{bGoals} {match.teamBName}</span>
            <span className="score-tag">{aGoals > bGoals ? `${match.teamAName} win` : aGoals < bGoals ? `${match.teamBName} win` : "draw"}</span>
          </div>
          <div className="team-head">{match.teamAName}</div>
          {match.lineupPlayerIds.map(renderPlayer)}
          <div className="team-head">{match.teamBName}</div>
          {(match.lineupBPlayerIds || []).map(renderPlayer)}
        </>
      ) : (
        match.lineupPlayerIds.map(renderPlayer)
      )}

      <label className="fl">{sp.firstScorerLabel}</label>
      <select className="finput" value={firstScorer} onChange={(e) => setFirstScorer(e.target.value)}>
        <option value="NONE">{sp.hasDraw ? "No score — void these bets" : "Tip-off / no first basket — void"}</option>
        {allIds.map((pid) => players[pid] && (
          <option key={pid} value={pid}>{players[pid].name}</option>
        ))}
      </select>

      {confirming ? (
        <div className="confirm-bar">
          <p>{amend
            ? "Re-settle with these corrections? Payouts adjust to the new results — winners that become losers pay back, and vice versa."
            : "Settle now? This pays out bets and updates stats — it can't be undone."}</p>
          <div className="confirm-btns">
            <button className="ghost-btn" onClick={() => setConfirming(false)}>Cancel</button>
            <button className="primary-btn" onClick={() => onSettle(results, firstScorer, !showAll)}>{amend ? "Confirm corrections" : "Confirm settle"}</button>
          </div>
        </div>
      ) : (
        <button className="primary-btn wide" onClick={() => setConfirming(true)}>
          {amend ? "Re-settle with corrections" : <>Settle bets &amp; update stats</>}
        </button>
      )}
    </div>
  );
}

/* ---------------------------------- SQUAD --------------------------------- */

// ---- Past games archive ----------------------------------------------------
// The app only keeps recent settled games in memory (payload size), so older
// ones are fetched on demand. Nothing is ever deleted from the database — this
// is the full history, with each game's recorded stats.
export function PastGames({ state, dispatch, isOrganizer, onAmend }) {
  const backend = getBackend();
  const [open, setOpen] = useState(false);
  const [games, setGames] = useState(null);
  const [bets, setBets] = useState([]);
  const [busy, setBusy] = useState(false);
  const [amending, setAmending] = useState(false);
  const [err, setErr] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [openId, setOpenId] = useState(null);

  const load = async (before) => {
    if (!backend.ENABLED || !backend.loadHistory) { setErr("Past games need the server."); return; }
    setBusy(true); setErr(null);
    try {
      const r = await backend.loadHistory(before);
      setGames((prev) => (before && prev ? [...prev, ...r.matches] : r.matches));
      setBets((prev) => (before ? [...prev, ...(r.bets || [])] : r.bets || []));
      setHasMore(!!r.hasMore);
    } catch (e) { setErr(e.message || "Couldn't load past games"); }
    setBusy(false);
  };

  const openArchive = () => { setOpen((v) => !v); if (!games) load(); };

  return (
    <div className="past-wrap">
      <button className="ghost-btn past-toggle" onClick={openArchive}>
        <History size={14} /> {open ? "Hide past games" : "Past games"}
      </button>
      {open && (
        <div className="past-list">
          {err && <p className="fine">{err}</p>}
          {busy && !games && <p className="fine">Loading…</p>}
          {games && games.length === 0 && <p className="fine">No settled games yet.</p>}
          {games && games.map((m) => (
            <div className="past-card" key={m.id}>
              <button className="past-head" onClick={() => setOpenId(openId === m.id ? null : m.id)}>
                {openId === m.id ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                <span className="past-name">{m.name}</span>
                <span className="past-when">{fmtWhen(m.lockAt || m.settledAt)}</span>
              </button>
              {openId === m.id && <Scorecard match={m} state={state} bets={bets.filter((b) => b.matchId === m.id)} dispatch={dispatch} isOrganizer={isOrganizer} onChanged={() => load()} onAmend={onAmend} />}
            </div>
          ))}
          {hasMore && (
            <button className="ghost-btn" disabled={busy}
              onClick={() => load(games[games.length - 1]?.settledAt)}>
              {busy ? "Loading…" : "Load older games"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// A single game's recorded result: final score (if entered), every stat that was
// recorded, who scored first, and what the bets did.
function Scorecard({ match, state, bets, dispatch, isOrganizer, onChanged, onAmend }) {
  const [fixing, setFixing] = useState(false);
  const sp = SPORTS[match.sport || "soccer"];
  const results = match.results || {};
  const nameOf = (pid) => state.players?.[pid]?.name || match.selections?.find((s) => s.playerId === pid)?.playerName || "Player";
  const lines = Object.entries(results)
    .filter(([pid]) => !pid.startsWith("__"))
    .map(([pid, r]) => ({
      pid, name: nameOf(pid),
      entries: sp.markets.filter((mk) => Number(r?.[mk]) > 0).map((mk) => `${r[mk]} ${sp.mlabel[mk]}`),
    }))
    .filter((l) => l.entries.length > 0)
    .sort((a, b) => b.entries.length - a.entries.length);
  const hasScore = results.__ourScore != null || results.__oppScore != null;
  const won = bets.filter((b) => b.status === "won");
  const totalStaked = bets.reduce((s, b) => s + b.stake, 0);
  const totalPaid = bets.reduce((s, b) => s + (b.payout || 0), 0);
  return (
    <div className="past-body">
      {hasScore && (
        <div className="past-score">
          <span>{match.teamAName || "Us"} <strong>{results.__ourScore ?? 0}</strong></span>
          <span className="past-dash">–</span>
          <span><strong>{results.__oppScore ?? 0}</strong> {match.teamBName || "Opponent"}</span>
        </div>
      )}
      {match.firstScorerId && match.firstScorerId !== "NONE" && (
        <p className="fine">First goal: <strong>{nameOf(match.firstScorerId)}</strong></p>
      )}
      {lines.length === 0 ? (
        <p className="fine">No player stats were recorded for this game.</p>
      ) : (
        <div className="past-stats">
          {lines.map((l) => (
            <div className="past-stat-row" key={l.pid}>
              <span className="past-player">{l.name}</span>
              <span className="past-entries">{l.entries.join(" · ")}</span>
            </div>
          ))}
        </div>
      )}
      <MatchMvp match={match} state={state} isOrganizer={isOrganizer} />

      {isOrganizer && onAmend && (
        <button className="ghost-btn" onClick={() => onAmend(match)}>
          <Pencil size={13} /> Amend results
        </button>
      )}

      {isOrganizer && (
        <div className="unplay">
          {!fixing ? (
            <button className="ghost-btn" onClick={() => setFixing(true)}>
              <UserMinus size={13} /> Someone here didn't actually play
            </button>
          ) : (
            <>
              <p className="fine">Tap whoever wasn't there. They stop counting as having played this game
                (so it won't count toward Iron Man), and the stats recorded for them are undone.
                <strong> Bets already settled on this game are not changed</strong> — use Amend results for that.</p>
              <div className="either-picks">
                {[...(match.lineupPlayerIds || []), ...(match.lineupBPlayerIds || [])].map((pid) => (
                  <button key={pid} className="epick"
                    onClick={() => { dispatch({ type: "UNPLAY_PLAYER", matchId: match.id, playerId: pid }); setFixing(false); if (onChanged) setTimeout(onChanged, 400); }}>
                    {state.players?.[pid]?.name || "Player"}
                  </button>
                ))}
              </div>
              <button className="ghost-btn" onClick={() => setFixing(false)}>Cancel</button>
            </>
          )}
          {(match.scratched || []).length > 0 && (
            <p className="fine">Marked as not playing: {(match.scratched || []).map((pid) => state.players?.[pid]?.name || "?").join(", ")}</p>
          )}
        </div>
      )}
      {bets.length > 0 && (
        <p className="fine past-bets">
          {bets.length} bet{bets.length !== 1 ? "s" : ""} · {won.length} won · {fmtPts(totalStaked)} staked, {fmtPts(Math.round(totalPaid))} returned
        </p>
      )}
    </div>
  );
}

// Man of the match — voted by anyone in the league once the game is settled.
// The running tally is public; it's a bit of fun rather than a secret ballot.
export function MatchMvp({ match, state, isOrganizer }) {
  const backend = getBackend();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [amending, setAmending] = useState(false);
  const played = [...(match.lineupPlayerIds || []), ...(match.lineupBPlayerIds || [])]
    .filter((id) => !(match.scratched || []).includes(id));

  const load = async () => {
    if (!backend.ENABLED || !backend.loadMatchMvp) return;
    try { setData(await backend.loadMatchMvp(match.id)); } catch { /* leave it empty */ }
  };
  React.useEffect(() => { load(); /* eslint-disable-next-line */ }, [match.id]);

  const amend = async (body) => {
    if (!backend.amendMatchMvp || busy) return;
    setBusy(true);
    try { await backend.amendMatchMvp(match.id, body); await load(); setAmending(false); }
    catch { /* ignore */ }
    setBusy(false);
  };

  const pick = async (pid) => {
    if (!backend.saveMatchMvp || busy) return;
    setBusy(true);
    try {
      await backend.saveMatchMvp(match.id, data?.mine === pid ? null : pid);
      await load();
    } catch { /* ignore */ }
    setBusy(false);
  };

  if (!backend.ENABLED || played.length === 0) return null;
  const counts = data?.counts || {};
  const top = Math.max(0, ...Object.values(counts));
  const leading = Object.entries(counts).filter(([, n]) => n === top && n > 0).map(([id]) => id);
  const decided = data?.motm || null;          // frozen once voting closes
  const nameOf = (id) => state.players?.[id]?.name || "Player";
  const left = data?.closesAt ? data.closesAt - Date.now() : null;
  const closing = left === null ? "" : left <= 0 ? "closing now"
    : left > 3600000 ? `${Math.floor(left / 3600000)}h left to vote`
    : `${Math.max(1, Math.floor(left / 60000))}m left to vote`;

  // once decided, show the result rather than a ballot
  if (decided) {
    return (
      <div className="mvp-block">
        <p className="lineup-lbl"><Star size={12} /> Man of the match</p>
        {decided.length === 0 ? (
          <p className="fine">Nobody voted before it closed.</p>
        ) : (
          <div className="motm-won">
            <Star size={16} />
            <span className="motm-name">{decided.map((w) => nameOf(w.playerId)).join(" & ")}</span>
            <span className="fine">
              {decided[0].awarded ? "awarded by the organizer" : `${decided[0].votes} vote${decided[0].votes === 1 ? "" : "s"}`}
            </span>
          </div>
        )}
        {isOrganizer && !amending && (
          <button className="ghost-btn" onClick={() => setAmending(true)}>
            <Pencil size={13} /> Change it
          </button>
        )}
        {isOrganizer && amending && (
          <>
            <p className="fine">Pick the winner directly, or reopen voting for another {MOTM_LOCK_HOURS} hours.</p>
            <div className="either-picks">
              {played.map((pid) => (
                <button key={pid} className={`epick ${decided.some((w) => w.playerId === pid) ? "epick-on" : ""}`}
                  disabled={busy} onClick={() => amend({ playerId: pid })}>
                  {nameOf(pid)}
                </button>
              ))}
            </div>
            <div className="gi-btns">
              <button className="ghost-btn" disabled={busy} onClick={() => amend({ reopen: true })}>Reopen voting</button>
              <button className="ghost-btn" onClick={() => setAmending(false)}>Cancel</button>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="mvp-block">
      <p className="lineup-lbl"><Star size={12} /> Man of the match</p>
      <p className="fine">
        {top > 0 && <>Leading: <strong>{leading.map(nameOf).join(" & ")}</strong> with {top} vote{top === 1 ? "" : "s"} · {data?.total || 0} cast · </>}
        {closing || "voting is open"}
      </p>
      <div className="either-picks">
        {played.map((pid) => {
          const n = counts[pid] || 0;
          const mine = data?.mine === pid;
          return (
            <button key={pid} className={`epick ${mine ? "epick-on" : ""}`} disabled={busy}
              title={mine ? "Tap again to take your vote back" : ""}
              onClick={() => pick(pid)}>
              {nameOf(pid)}
              {n > 0 && <span className="mvp-count">{n}</span>}
            </button>
          );
        })}
      </div>
      {!data && <p className="fine">Loading votes…</p>}
    </div>
  );
}
