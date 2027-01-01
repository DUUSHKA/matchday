import React, { useState } from "react";
import { Check, Clock, ChevronDown, ChevronRight } from "lucide-react";
import { VOTE_AWARDS, VOTE_GROUPS, totsAwards, totyAwards } from "../../shared/engine.mjs";

// "2d 4h left" / "3h 12m left" / "8 minutes left" — tightens as it gets close
function timeLeft(ms) {
  if (ms <= 0) return "closing now";
  const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d >= 1) return `${d}d ${h % 24}h left`;
  if (h >= 1) return `${h}h ${m % 60}m left`;
  return `${m} minute${m === 1 ? "" : "s"} left`;
}

// End-of-season ballot, grouped into short sections. The first is open on
// arrival; finishing one opens the next automatically so you can work down the
// page without hunting for the next thing to do.
export function VotingView({ state, dispatch, currentUserId, isOrganizer, sport }) {
  const round = (state.voteRounds || []).find((r) => r.status === "open");
  const [confirmClose, setConfirmClose] = useState(false);
  const [deadlineDraft, setDeadlineDraft] = useState("");
  const [now, setNow] = useState(Date.now());
  const [openId, setOpenId] = useState(VOTE_GROUPS[0]?.id || null);
  const advanced = React.useRef({});

  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  if (!round) {
    return (
      <div className="view">
        <div className="stats-head"><h2>Voting</h2>
          <p className="fine">No vote is running right now. When a season ends, the league votes here for the awards the stats can't decide.</p>
        </div>
      </div>
    );
  }

  const season = round.season;
  const myVotes = (state.myVotes || []).filter((v) => v.season === season);
  const pickOf = (award) => {
    const mine = myVotes.find((v) => v.award === award);
    return mine ? (mine.userTarget || mine.playerId) : null;
  };
  // Player awards only list that sport's squad — a soccer ballot shouldn't offer
  // basketball players (and the same person can have a record in both).
  const allPlayers = Object.values(state.players || {});
  const sports = [...new Set(allPlayers.map((p) => p.sport))];
  const ballotSport = sport && sports.includes(sport) ? sport : (sports[0] || "soccer");
  // only players who actually turned out in the season being voted on
  const eligible = state.voteEligible;
  const roster = allPlayers
    .filter((p) => p.sport === ballotSport)
    .filter((p) => !Array.isArray(eligible) || eligible.length === 0 || eligible.includes(p.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  const benched = allPlayers.filter((p) => p.sport === ballotSport &&
    Array.isArray(eligible) && eligible.length > 0 && !eligible.includes(p.id)).length;
  const league = Object.values(state.users || {}).sort((a, b) => a.name.localeCompare(b.name));
  const tots = totsAwards(ballotSport);
  const toty = round.includeToty ? totyAwards(ballotSport) : [];
  // Team of the Year spans every season, so anyone who has ever played is eligible
  const totyRoster = allPlayers
    .filter((p) => p.sport === ballotSport)
    .filter((p) => !Array.isArray(state.everPlayed) || state.everPlayed.length === 0 || state.everPlayed.includes(p.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  const byId = Object.fromEntries(VOTE_AWARDS.map((a) => [a.id, a]));

  // resolve each section to the award objects it actually contains
  const sections = [
    ...VOTE_GROUPS.map((g) => ({
      ...g,
      items: g.tots ? tots : g.awards.map((id) => byId[id]).filter(Boolean),
    })),
    { id: "toty", label: "Team of the Year", note: "Any player, any position \u00b7 all seasons", items: toty },
  ].filter((g) => g.items.length > 0);

  const filledIn = (sec) => sec.items.filter((a) => pickOf(a.id)).length;
  const allAwards = sections.flatMap((s) => s.items);
  const done = allAwards.filter((a) => pickOf(a.id)).length;

  // finishing a section opens the next one, once
  const vote = (awardId, target, forUsers) => {
    const isClearing = pickOf(awardId) === target;
    dispatch({
      type: "CAST_VOTE", season, award: awardId, voterId: currentUserId,
      ...(isClearing ? { playerId: null, userTarget: null }
        : forUsers ? { userTarget: target } : { playerId: target }),
    });
    if (isClearing) return;
    const sec = sections.find((s) => s.items.some((a) => a.id === awardId));
    if (!sec || advanced.current[sec.id]) return;
    const willBeFilled = sec.items.every((a) => a.id === awardId || pickOf(a.id));
    if (!willBeFilled) return;
    advanced.current[sec.id] = true;
    const next = sections[sections.findIndex((s) => s.id === sec.id) + 1];
    setTimeout(() => setOpenId(next ? next.id : null), 260);
  };

  const renderAward = (aw) => {
    const picked = pickOf(aw.id);
    const forUsers = aw.subject === "user";
    // don't let the same player fill two slots in the same XI
    const takenElsewhere = aw.toty
      ? new Set(myVotes.filter((mv) => mv.award !== aw.id && mv.award.startsWith("toty_")).map((mv) => mv.playerId))
      : new Set();
    const candidates = aw.toty ? totyRoster
      : aw.positions ? roster.filter((p) => aw.positions.includes(p.position))
      : forUsers ? league : roster;
    return (
      <div className="vote-card" key={aw.id}>
        <div className="vote-head">
          <span className="vote-award">{aw.label.replace("Team of the Season · ", "").replace("Team of the Year · ", "")}</span>
          <span className="fine">{aw.blurb || (aw.positions ? aw.positions.join(" / ") : "")}</span>
        </div>
        {candidates.length === 0 ? (
          <p className="fine">Nobody in the squad plays there.</p>
        ) : (
          <div className="either-picks">
            {candidates.map((c) => (
              <button key={c.id} className={`epick ${picked === c.id ? "epick-on" : ""} ${takenElsewhere.has(c.id) ? "epick-used" : ""}`}
                disabled={takenElsewhere.has(c.id)}
                title={takenElsewhere.has(c.id) ? "Already in your XI in another slot"
                  : picked === c.id ? "Tap again to leave this award blank" : ""}
                onClick={() => vote(aw.id, c.id, forUsers)}>
                {picked === c.id && <Check size={11} />} {c.name}
                {(aw.positions || aw.toty) && <span className="pl-pos">{c.position}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="view">
      <div className="stats-head">
        <h2>Season {season} awards</h2>
        <p className="fine">
          Vote on the ones you have an opinion about — <strong>leaving an award blank is fine</strong>, and blanks
          count for nobody. Tap your pick again to clear it. Nobody sees your ballot, only the totals once voting
          closes. <strong>{done}</strong> of {allAwards.length} filled in.
        </p>
        {benched > 0 && (
          <p className="fine">Only players who turned out in season {season} can be voted for
            — {benched} squad member{benched === 1 ? " is" : "s are"} not on the ballot.</p>
        )}
        {sports.length > 1 && (
          <p className="fine">Player awards below cover the <strong>{ballotSport}</strong> squad
            ({roster.length} players) — switch sport in the header to vote on the other one.</p>
        )}
        {state.voteTurnout && state.voteTurnout.season === season && (
          <p className="fine turnout">
            <strong>{state.voteTurnout.voters}</strong> of {state.voteTurnout.of} {state.voteTurnout.of === 1 ? "person has" : "people have"} voted so far.
            {" "}Who they picked stays secret until the results are published.
          </p>
        )}
        {round.closesAt ? (
          <div className={`vote-clock ${round.closesAt - now < 3600000 ? "vote-clock-soon" : ""}`}>
            <Clock size={14} />
            <span><strong>{timeLeft(round.closesAt - now)}</strong> to vote</span>
            <span className="fine">closes {new Date(round.closesAt).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} at {new Date(round.closesAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</span>
          </div>
        ) : (
          <p className="fine">No deadline set — voting stays open until the organizer closes it.</p>
        )}
        {isOrganizer && (
          <label className="toty-toggle">
            <input type="checkbox" checked={!!round.includeToty}
              onChange={(e) => dispatch({ type: "TOGGLE_TOTY", season, on: e.target.checked })} />
            <span>Include <strong>Team of the Year</strong> in this vote — {totyAwards(ballotSport).length} slots, any player in any position, covering every season played.</span>
          </label>
        )}
        {isOrganizer && (
          <div className="deadline-row">
            <span className="fine">Deadline:</span>
            <input className="finput" type="datetime-local" value={deadlineDraft}
              onChange={(e) => setDeadlineDraft(e.target.value)} />
            <button className="ghost-btn" disabled={!deadlineDraft}
              onClick={() => { dispatch({ type: "SET_VOTE_DEADLINE", season, closesAt: new Date(deadlineDraft).getTime() }); setDeadlineDraft(""); }}>
              Set
            </button>
          </div>
        )}
      </div>

      {sections.map((sec) => {
        const open = openId === sec.id;
        const n = filledIn(sec);
        const complete = n === sec.items.length;
        return (
          <div className={`vsec ${open ? "vsec-open" : ""} ${complete ? "vsec-done" : ""}`} key={sec.id}>
            <button className="vsec-head" onClick={() => setOpenId(open ? null : sec.id)}>
              {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              <span className="vsec-title">{sec.label}</span>
              <span className="vsec-note fine">{sec.note}</span>
              <span className={`vsec-count ${complete ? "vsec-count-done" : ""}`}>
                {complete && <Check size={11} />} {n}/{sec.items.length}
              </span>
            </button>
            {open && <div className="vsec-body">{sec.items.map(renderAward)}</div>}
          </div>
        );
      })}

      {isOrganizer && (
        <div className="vote-close">
          {confirmClose ? (
            <>
              <p className="fine">Close voting now and start awards night? Ballots are final, and everyone gets the full presentation — stats awards and voted awards together — next time they open the app.</p>
              <div className="gi-btns">
                <button className="primary-btn" onClick={() => { dispatch({ type: "CLOSE_VOTING", season }); setConfirmClose(false); }}>
                  Publish results
                </button>
                <button className="ghost-btn" onClick={() => setConfirmClose(false)}>Not yet</button>
              </div>
            </>
          ) : (
            <button className="ghost-btn" onClick={() => setConfirmClose(true)}>Close voting early &amp; start awards night</button>
          )}
        </div>
      )}
    </div>
  );
}
