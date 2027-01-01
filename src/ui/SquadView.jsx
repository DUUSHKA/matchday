import React, { useState } from "react";
import { Plus, X, Pencil, Trash2, ArrowLeft, ChevronDown, ChevronRight } from "lucide-react";
import { SPORTS, sportOf, teamSeasonHistory, teamScorers } from "../../shared/engine.mjs";
import { formHeat, FormBadge, StatStepper, TrophyRow, trophiesFor, getBackend } from "./bits.jsx";

export function SquadView({ state, dispatch, sport, isOrganizer }) {
  const curNum = (state.season || { number: 1 }).number;
  const archive = state.playerSeasons || [];
  // "This season" must show what actually happened, not the carried-over career
  // numbers that drive the odds (those are fractional after a rollover).
  const liveSeason = Object.fromEntries((state.seasonPlayerStats || []).map((r) => [r.playerId, r]));
  const serverMode = getBackend().ENABLED;
  // a connected server that sends nothing means it's running an older build
  const staleServer = serverMode && !state.seasonPlayerStats;
  const archivedSeasons = [...new Set(archive.map((a) => a.season))].sort((a, b) => b - a);
  const [statSeason, setStatSeason] = React.useState("current"); // "current" | number
  const [adding, setAdding] = useState(false);
  const [editId, setEditId] = useState(null);
  const [subtab, setSubtab] = useState("players");
  const cfg = state.config;

  if (adding) return <AddPlayerForm sport={sport} onCancel={() => setAdding(false)}
    onAdd={(player) => { dispatch({ type: "ADD_PLAYER", player }); setAdding(false); }} />;

  if (editId && state.players[editId]) {
    const lockedInMatch = Object.values(state.matches).some(
      (m) => m.status !== "settled" &&
        (m.lineupPlayerIds.includes(editId) || (m.lineupBPlayerIds || []).includes(editId)));
    return <EditPlayerForm
      player={state.players[editId]} lockedInMatch={lockedInMatch}
      onCancel={() => setEditId(null)}
      onSave={(player) => { dispatch({ type: "EDIT_PLAYER", player }); setEditId(null); }}
      onRemove={() => { dispatch({ type: "REMOVE_PLAYER", id: editId }); setEditId(null); }} />;
  }

  const roster = Object.values(state.players).filter((p) => (p.sport || "soccer") === sport);

  return (
    <div className="view">
      <div className="subtabs">
        <button className={`subtab ${subtab === "players" ? "on" : ""}`} onClick={() => setSubtab("players")}>Players</button>
        <button className={`subtab ${subtab === "teams" ? "on" : ""}`} onClick={() => setSubtab("teams")}>Teams</button>
      </div>

      {subtab === "teams" ? (
        <TeamsView state={state} dispatch={dispatch} sport={sport} />
      ) : (
      <>
      <button className="primary-btn" onClick={() => setAdding(true)}><Plus size={18} /> Add {SPORTS[sport].label.toLowerCase()} player</button>
      {(archivedSeasons.length > 0 || (state.seasonPlayerStats || []).length > 0) && (
        <div className="scope-chips" style={{ marginBottom: 10 }}>
          <button className={`chip ${statSeason === "current" ? "chip-on" : ""}`} onClick={() => setStatSeason("current")}>This season</button>
          <button className={`chip ${statSeason === "career" ? "chip-on" : ""}`} onClick={() => setStatSeason("career")}>Career total</button>
          {archivedSeasons.map((n) => (
            <button key={n} className={`chip ${statSeason === n ? "chip-on" : ""}`} onClick={() => setStatSeason(n)}>Season {n}</button>
          ))}
        </div>
      )}
      {statSeason === "career" && <p className="fine">Every season added together.</p>}
      {statSeason === "current" && !staleServer && <p className="fine">Only what's been recorded in the current season.</p>}
      {statSeason === "current" && staleServer && (
        <p className="fine">This season's figures aren't coming through from the server — it's running an
          older build. Update <strong>server/server.mjs</strong> and restart it. Career totals still work.</p>
      )}
      <p className="section-note">
        Saved career stats per player — totals and per-game rate. These persist across matches and drive the odds (blended with position baseline, k={cfg.k}, and recent form, w={cfg.w}).
      </p>
      <div className="grid-cards">
      {roster.map((pLive) => {
        const arch = statSeason === "career"
          ? (() => {
              // every season this player has, added together
              const rows = [...archive.filter((a) => a.playerId === pLive.id)];
              const now = liveSeason[pLive.id];
              if (now) rows.push(now);
              if (rows.length === 0) return null;
              const stats = {};
              let games = 0;
              rows.forEach((r) => {
                games += r.gamesPlayed || 0;
                Object.entries(r.stats || {}).forEach(([k, v]) => {
                  stats[k] = stats[k] || { totalEvents: 0, lambdaRecent: 0 };
                  stats[k].totalEvents += v.totalEvents || 0;
                });
              });
              return { gamesPlayed: games, stats };
            })()
          : statSeason !== "current"
          ? archive.find((a) => a.playerId === pLive.id && a.season === statSeason)
          : liveSeason[pLive.id];
        // A player with no entry hasn't played that season at all — show zeros,
        // NOT their career record (which carries a share of previous seasons and
        // is full of fractions like 6.3 games). When we're talking to a server,
        // season stats are always authoritative even if the list is empty, so we
        // never fall back to career numbers under a "this season" heading.
        const haveSeasonData = statSeason !== "current" || serverMode || !!state.seasonPlayerStats;
        const p = arch
          ? { ...pLive, gamesPlayed: arch.gamesPlayed, stats: arch.stats }
          : haveSeasonData
          ? { ...pLive, gamesPlayed: 0, stats: {} }
          : pLive;
        const sp = sportOf(p);
        if (statSeason !== "current" && statSeason !== "career" && !arch) return null;
        if (statSeason === "career" && !arch) return null; // never played
        const tracked = sp.markets.filter((m) => (sp.baselines[p.position]?.[m] > 0) || (p.stats[m]?.totalEvents > 0));
        return (
          <div className="squad-card" key={p.id}>
            <div className="sq-head">
              <span className="pos-tag">{p.position}</span>
              <span className="sq-name">{p.name}</span>
              {statSeason === "current" && <FormBadge heat={formHeat(pLive, cfg)} />}
              <span className="sq-games">{Math.round(p.gamesPlayed * 10) / 10} games</span>
              {statSeason === "current" && (
                <button className="icon-btn" onClick={() => setEditId(p.id)} aria-label="Edit player">
                  <Pencil size={15} />
                </button>
              )}
            </div>
            <TrophyRow trophies={trophiesFor(state, { playerId: p.id })} />
            {isOrganizer && statSeason === "current" && (
              <div className="link-row">
                <span className="fine">Account:</span>
                <select className="finput link-select" value={p.userId || ""}
                  onChange={(e) => dispatch({ type: "LINK_PLAYER", playerId: p.id, userId: e.target.value || null })}>
                  <option value="">— not linked —</option>
                  {Object.values(state.users).map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="stat-grid">
              {tracked.map((m) => {
                const tot = p.stats[m]?.totalEvents || 0;
                const avg = p.gamesPlayed > 0 ? (tot / p.gamesPlayed) : 0;
                return (
                  <div className="stat-chip" key={m}>
                    <span className="stat-mk">{sp.short[m]}</span>
                    <span className="stat-tot">{Math.round(tot * 100) / 100}</span>
                    <span className="stat-avg">{p.gamesPlayed > 0 ? `${avg.toFixed(2)}/gm` : "—"}</span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      </div>
      </>
      )}
    </div>
  );
}

// Persistent teams: name + a roster of players, reusable in two-team matches.
export function TeamsView({ state, dispatch, sport }) {
  const [editing, setEditing] = useState(null); // team object or "new"
  const [viewing, setViewing] = useState(null); // team we're looking at in detail
  const teams = Object.values(state.teams || {}).filter((t) => (t.sport || "soccer") === sport);
  const roster = Object.values(state.players).filter((p) => (p.sport || "soccer") === sport);

  if (viewing) return <TeamDetail team={viewing} state={state} onBack={() => setViewing(null)} onEdit={() => { setEditing(viewing); setViewing(null); }} />;

  if (editing) {
    return <TeamForm sport={sport} roster={roster} team={editing === "new" ? null : editing}
      onCancel={() => setEditing(null)}
      onSave={(team) => { dispatch({ type: team.isNew ? "ADD_TEAM" : "EDIT_TEAM", team: { id: team.id, name: team.name, sport, playerIds: team.playerIds } }); setEditing(null); }}
      onRemove={(id) => { dispatch({ type: "REMOVE_TEAM", id }); setEditing(null); }} />;
  }

  return (
    <>
      <button className="primary-btn" onClick={() => setEditing("new")}><Plus size={18} /> Create a team</button>
      <p className="section-note">Save a squad once, then drop it straight into a two-team match. Team totals, clean sheets and the correct-score market all use these lineups.</p>
      <div className="grid-cards">
        {teams.map((t) => (
          <div className="squad-card team-card-tappable" key={t.id} onClick={() => setViewing(t)}>
            <div className="sq-head">
              <span className="sq-name">{t.name}</span>
              <span className="sq-games">{t.playerIds.length} players</span>
              <button className="icon-btn" onClick={() => setEditing(t)} aria-label="Edit team"><Pencil size={15} /></button>
            </div>
            {(() => {
              const rec = t.record || { games: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 };
              return rec.games > 0 ? (
                <div className="team-rec">
                  <span className="team-rec-wl">{rec.wins}-{rec.draws}-{rec.losses}</span>
                  <span className="team-rec-dot">·</span>
                  <span>{(rec.gf / rec.games).toFixed(1)} scored</span>
                  <span className="team-rec-dot">·</span>
                  <span>{(rec.ga / rec.games).toFixed(1)} conceded / game</span>
                    <span className="team-rec-dot">·</span>
                    <span>{rec.gf}-{rec.ga} over {rec.games} game{rec.games !== 1 ? "s" : ""}</span>
                </div>
              ) : <div className="team-rec team-rec-empty">No games played yet</div>;
            })()}
            <div className="team-roster">
              {t.playerIds.map((pid) => state.players[pid]).filter(Boolean).map((p) => (
                <span className="roster-chip" key={p.id}><span className="pos-tag">{p.position}</span>{p.name}</span>
              ))}
            </div>
          </div>
        ))}
        {teams.length === 0 && <p className="fine">No {SPORTS[sport].label.toLowerCase()} teams yet.</p>}
      </div>
    </>
  );
}

export function TeamForm({ sport, roster, team, onCancel, onSave, onRemove }) {
  const [name, setName] = useState(team?.name || "");
  const [picked, setPicked] = useState(team?.playerIds || []);
  const [confirmDel, setConfirmDel] = useState(false);
  const toggle = (id) => setPicked((ps) => ps.includes(id) ? ps.filter((x) => x !== id) : [...ps, id]);
  return (
    <div className="view">
      <div className="form-head">
        <button className="back" onClick={onCancel}><X size={18} /></button>
        <h2>{team ? "Edit team" : "Create team"}</h2>
      </div>
      <label className="fl">Team name</label>
      <input className="finput" value={name} placeholder="e.g. Northside Reds" onChange={(e) => setName(e.target.value)} maxLength={24} />
      <label className="fl">Players ({picked.length})</label>
      <div className="either-picks">
        {roster.map((p) => (
          <button key={p.id} className={`epick ${picked.includes(p.id) ? "epick-on" : ""}`} onClick={() => toggle(p.id)}>
            <span className="pos-tag">{p.position}</span>{p.name}
          </button>
        ))}
      </div>
      <button className="primary-btn wide" disabled={!name.trim() || picked.length === 0}
        onClick={() => onSave({ id: team?.id || `t_${Date.now()}`, name: name.trim(), playerIds: picked, isNew: !team })}>
        {team ? "Save team" : "Create team"}
      </button>
      {team && (confirmDel ? (
        <div className="confirm-bar">
          <p>Delete {team.name}?</p>
          <div className="confirm-btns">
            <button className="ghost-btn" onClick={() => setConfirmDel(false)}>Cancel</button>
            <button className="danger-btn" onClick={() => onRemove(team.id)}><Trash2 size={16} /> Delete team</button>
          </div>
        </div>
      ) : (
        <button className="danger-btn" onClick={() => setConfirmDel(true)}><Trash2 size={16} /> Delete team</button>
      ))}
    </div>
  );
}

// Big tap-and-type number control with -/+ nudge buttons. Selects all on focus so
// you can just type the new value. Used for player corrections and match results.
export function EditPlayerForm({ player, lockedInMatch, onCancel, onSave, onRemove }) {
  const sp = sportOf(player);
  const [name, setName] = useState(player.name);
  const [pos, setPos] = useState(player.position);
  const [games, setGames] = useState(player.gamesPlayed);
  const [confirmDel, setConfirmDel] = useState(false);
  const [totals, setTotals] = useState(() => {
    const t = {}; sp.markets.forEach((m) => t[m] = player.stats[m].totalEvents); return t;
  });

  function save() {
    const g = Math.max(0, Number(games) || 0);
    const stats = {};
    sp.markets.forEach((m) => {
      const total = Math.max(0, Number(totals[m]) || 0);
      stats[m] = { totalEvents: total, lambdaRecent: g > 0 ? total / g : sp.baselines[pos][m] };
    });
    onSave({ ...player, name: name.trim() || player.name, position: pos, gamesPlayed: g, stats });
  }

  return (
    <div className="view">
      <div className="form-head">
        <button className="back" onClick={onCancel}><X size={18} /></button>
        <h2>Edit player</h2>
      </div>
      <label className="fl">Name</label>
      <input className="finput" value={name} onChange={(e) => setName(e.target.value)} />
      <label className="fl">Position</label>
      <div className="pos-pick">
        {Object.entries(sp.positions).map(([k, v]) => (
          <button key={k} className={`pos-opt ${pos === k ? "pos-on" : ""}`} onClick={() => setPos(k)}>
            <strong>{k}</strong><span>{v}</span>
          </button>
        ))}
      </div>
      <label className="fl">Career totals</label>
      <div className="panel">
        <StatStepper label="Games played" value={games} onChange={setGames} />
        {sp.markets.map((m) => (
          <StatStepper key={m} label={sp.mlabel[m]} value={totals[m]}
            onChange={(v) => setTotals((t) => ({ ...t, [m]: v }))} />
        ))}
        <p className="hint">Tap a number and type to overwrite it, or use – / +. Editing totals recomputes the player's rates; settlement updates these automatically.</p>
      </div>
      <button className="primary-btn wide" onClick={save}>Save changes</button>
      {confirmDel ? (
        <div className="confirm-bar">
          <p>Remove {player.name} permanently?</p>
          <div className="confirm-btns">
            <button className="ghost-btn" onClick={() => setConfirmDel(false)}>Cancel</button>
            <button className="danger-btn" onClick={onRemove}><Trash2 size={16} /> Yes, remove</button>
          </div>
        </div>
      ) : (
        <button className="danger-btn" disabled={lockedInMatch} onClick={() => setConfirmDel(true)}>
          <Trash2 size={16} /> {lockedInMatch ? "In an open match — can't remove" : "Remove player"}
        </button>
      )}
    </div>
  );
}

export function AddPlayerForm({ sport, onCancel, onAdd }) {
  const sp = SPORTS[sport];
  const [name, setName] = useState("");
  const [pos, setPos] = useState(Object.keys(sp.positions)[0]);
  const canAdd = name.trim().length > 0;
  function submit() {
    const id = `p_${Date.now()}`;
    const stats = {};
    sp.markets.forEach((m) => stats[m] = { totalEvents: 0, lambdaRecent: sp.baselines[pos][m] });
    onAdd({ id, name: name.trim(), sport, position: pos, gamesPlayed: 0, stats });
  }
  return (
    <div className="view">
      <div className="form-head">
        <button className="back" onClick={onCancel}><X size={18} /></button>
        <h2>Add {sp.label.toLowerCase()} player</h2>
      </div>
      <label className="fl">Name</label>
      <input className="finput" value={name} onChange={(e) => setName(e.target.value)} placeholder="Player name" />
      <label className="fl">Position</label>
      <div className="pos-pick">
        {Object.entries(sp.positions).map(([k, v]) => (
          <button key={k} className={`pos-opt ${pos === k ? "pos-on" : ""}`} onClick={() => setPos(k)}>
            <strong>{k}</strong><span>{v}</span>
          </button>
        ))}
      </div>
      <p className="hint">New players start priced off their position baseline and drift toward real stats after a game or two.</p>
      <button className="primary-btn wide" disabled={!canAdd} onClick={submit}>Add to squad</button>
    </div>
  );
}

/* ---------------------------------- BOARD --------------------------------- */

// A player's own bet history — singles and parlays, open and settled.

// A team's own page: overall record, season-by-season history, every result and
// the club's top scorers. History is worked out from the games themselves, so
// it covers seasons that are already finished.
export function TeamDetail({ team, state, onBack, onEdit }) {
  const backend = getBackend();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [openSeason, setOpenSeason] = useState(null);
  const [openPlayer, setOpenPlayer] = useState(null);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      if (!backend.ENABLED || !backend.loadTeamHistory) { setErr("Team history needs the server."); return; }
      try {
        const r = await backend.loadTeamHistory(team.id);
        if (!alive) return;
        setData(r);
        const h = teamSeasonHistory(r.matches || [], team.id);
        setOpenSeason(h[0]?.season ?? null);
      } catch (e) { if (alive) setErr(e.message || "Couldn't load team history"); }
    })();
    return () => { alive = false; };
  }, [team.id]);

  const matches = data?.matches || [];
  const history = teamSeasonHistory(matches, team.id);
  const scorers = teamScorers(matches, team.id, state.players || {});
  const overall = history.reduce((t, h) => ({
    games: t.games + h.games, wins: t.wins + h.wins, draws: t.draws + h.draws,
    losses: t.losses + h.losses, gf: t.gf + h.gf, ga: t.ga + h.ga,
  }), { games: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 });

  return (
    <div>
      <div className="form-head">
        <button className="back" onClick={onBack}><ArrowLeft size={18} /></button>
        <h2>{team.name}</h2>
        <button className="ghost-btn" onClick={onEdit}><Pencil size={14} /> Squad</button>
      </div>

      <div className="team-squad">
        {(team.playerIds || []).map((pid) => (
          <span key={pid} className="hist-leg">{state.players?.[pid]?.name || "Player"}</span>
        ))}
        {(team.playerIds || []).length === 0 && <p className="fine">No players in this squad yet.</p>}
      </div>

      {err && <p className="fine">{err}</p>}
      {!data && !err && <p className="fine">Loading…</p>}

      {data && overall.games > 0 && (
        <div className="team-overall">
          <div className="to-line"><strong>{overall.wins}</strong><span>won</span></div>
          <div className="to-line"><strong>{overall.draws}</strong><span>drawn</span></div>
          <div className="to-line"><strong>{overall.losses}</strong><span>lost</span></div>
          <div className="to-line"><strong>{overall.gf}</strong><span>scored</span></div>
          <div className="to-line"><strong>{overall.ga}</strong><span>conceded</span></div>
        </div>
      )}
      {data && overall.games === 0 && <p className="fine">No settled games for this team yet.</p>}

      {scorers.length > 0 && (
        <>
          <div className="team-block">
            <div className="tr-season-head">Top scorers</div>
            {scorers.filter((s) => s.goals > 0).slice(0, 8).map((s) => (
              <button className="past-stat-row row-tap" key={"g" + s.playerId} onClick={() => setOpenPlayer(s.playerId)}>
                <span className="past-player">{s.name}</span>
                <span className="past-entries">{s.goals} goals · {s.games} games</span>
              </button>
            ))}
            {scorers.every((s) => s.goals === 0) && <p className="fine">No goals recorded yet.</p>}
          </div>
          <div className="team-block">
            <div className="tr-season-head">Top goals + assists</div>
            {[...scorers].sort((a, b) => (b.goals + b.assists) - (a.goals + a.assists) || b.goals - a.goals)
              .filter((s) => s.goals + s.assists > 0).slice(0, 8).map((s) => (
              <button className="past-stat-row row-tap" key={"ga" + s.playerId} onClick={() => setOpenPlayer(s.playerId)}>
                <span className="past-player">{s.name}</span>
                <span className="past-entries">{s.goals + s.assists} ({s.goals}g + {s.assists}a) · {s.games} games</span>
              </button>
            ))}
            {scorers.every((s) => s.goals + s.assists === 0) && <p className="fine">Nothing recorded yet.</p>}
          </div>
          <div className="team-block">
            <div className="tr-season-head">Top assisters</div>
            {[...scorers].sort((a, b) => b.assists - a.assists || b.goals - a.goals)
              .filter((s) => s.assists > 0).slice(0, 8).map((s) => (
              <button className="past-stat-row row-tap" key={"a" + s.playerId} onClick={() => setOpenPlayer(s.playerId)}>
                <span className="past-player">{s.name}</span>
                <span className="past-entries">{s.assists} assists · {s.games} games</span>
              </button>
            ))}
            {scorers.every((s) => s.assists === 0) && <p className="fine">No assists recorded yet.</p>}
          </div>
        </>
      )}

      {openPlayer && (
        <PlayerSeasonCard playerId={openPlayer} matches={matches} state={state}
          teamId={team.id} onClose={() => setOpenPlayer(null)} />
      )}

      {history.map((h) => (
        <div className="team-block" key={h.season}>
          <button className="past-head" onClick={() => setOpenSeason(openSeason === h.season ? null : h.season)}>
            {openSeason === h.season ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
            <span className="past-name">Season {h.season}</span>
            <span className="past-when">{h.wins}W {h.draws}D {h.losses}L · {h.gf}-{h.ga}</span>
          </button>
          {openSeason === h.season && (
            <div className="team-results">
              {h.results.map((r) => (
                <div className={`team-result tr-${r.outcome}`} key={r.matchId}>
                  <span className="tres-name">{r.name}</span>
                  <span className="tres-score">{r.gf}–{r.ga}</span>
                  <span className="tres-when">{r.at ? new Date(r.at).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : ""}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// One player's full record for this team, broken down by season, with every
// stat that was actually recorded for them.
export function PlayerSeasonCard({ playerId, matches, state, teamId, onClose }) {
  const p = state.players?.[playerId];
  const bySeason = {};
  matches.forEach((m) => {
    if (m.status !== "settled") return;
    const side = m.teamAId === teamId ? "A" : m.teamBId === teamId ? "B" : null;
    if (!side) return;
    const ids = side === "A" ? (m.lineupPlayerIds || []) : (m.lineupBPlayerIds || []);
    if (!ids.includes(playerId) || (m.scratched || []).includes(playerId)) return;
    const season = m.season ?? 1;
    const r = bySeason[season] = bySeason[season] || { season, games: 0, stats: {} };
    r.games += 1;
    Object.entries((m.results || {})[playerId] || {}).forEach(([k, v]) => {
      const n = Number(v) || 0;
      if (!n) return;
      r.stats[k] = (r.stats[k] || 0) + n;
    });
  });
  const seasons = Object.values(bySeason).sort((a, b) => b.season - a.season);
  const sp = SPORTS[p?.sport || "soccer"];
  return (
    <div className="rn-scrim" onClick={onClose}>
      <div className="rn-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="rn-head">
          <span className="rn-eyebrow">{p?.position || ""}</span>
          <span className="rn-match">{p?.name || "Player"}</span>
        </div>
        {seasons.length === 0 && <p className="fine">No settled games for this team.</p>}
        {seasons.map((s) => (
          <div className="team-block" key={s.season}>
            <div className="tr-season-head">Season {s.season} · {s.games} game{s.games === 1 ? "" : "s"}</div>
            <div className="ps-grid">
              {sp.markets.filter((mk) => s.stats[mk]).map((mk) => (
                <div className="ps-stat" key={mk}>
                  <span className="ps-label">{sp.mlabel[mk]}</span>
                  <span className="ps-tot">{Math.round(s.stats[mk] * 100) / 100}</span>
                  <span className="ps-avg">{(s.stats[mk] / s.games).toFixed(2)}/gm</span>
                </div>
              ))}
            </div>
            {sp.markets.every((mk) => !s.stats[mk]) && <p className="fine">Nothing recorded that season.</p>}
          </div>
        ))}
        <div className="rn-foot"><button className="primary-btn" onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
}
