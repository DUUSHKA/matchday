import { BetTicket, StakePicker, TrophyRow, trophiesFor } from "./bits.jsx";
import React, { useState } from "react";
import { Trophy, ChevronDown, ChevronRight, RotateCcw, Flame, Copy, X, Gift, Pencil } from "lucide-react";
import { START_BALANCE, parlayCorrelation, selText, betCombinedOdds, seasonName } from "../../shared/engine.mjs";
import { fmtAmerican, fmtPts } from "../format.js";

export function MyBetsView({ state, currentUserId, onTail, onCancelBet }) {
  const [confirmCancel, setConfirmCancel] = useState(null);
  const legText = (sel) => selText(sel, " · ");

  const bets = Object.values(state.bets || {})
    .filter((b) => b.userId === currentUserId)
    .sort((a, b) => (b.placedAt || 0) - (a.placedAt || 0));
  const open = bets.filter((b) => b.status === "pending");
  const done = bets.filter((b) => b.status !== "pending");

  const Card = (b) => {
    const combined = betCombinedOdds(b);
    const ret = Math.round(b.stake * combined);
    const m = state.matches[b.matchId];
    const isParlay = b.legs.length > 1;
    return (
      <BetTicket bet={b} matchName={m ? m.name : "match"} combinedOdds={combined} key={b.id}>
        <div className="tk-outcome">
          {b.status === "pending" && <span className="mybet-ret">to return {fmtPts(ret)}</span>}
          {b.status === "won" && <span className="mybet-ret up">won +{fmtPts(b.payout)}</span>}
          {b.status === "lost" && <span className="mybet-ret down">lost {fmtPts(b.stake)}</span>}
          {b.status === "void" && <span className="mybet-ret">refunded</span>}
          {(() => {
            const mm = state.matches[b.matchId];
            const live = mm && mm.status === "open" && !(mm.lockAt && Date.now() >= mm.lockAt);
            if (!live) return null;
            return (
              <span className="mybet-actions">
                {onTail && !b.boost && <button className="tail-btn" onClick={() => onTail(b)}><Copy size={12} /> Run it back</button>}
                {onCancelBet && b.status === "pending" && (confirmCancel === b.id ? (
                  <span className="cancel-confirm">
                    refund {fmtPts(b.stake)}?
                    <button className="tail-btn cancel-yes" onClick={() => { onCancelBet(b); setConfirmCancel(null); }}>Yes</button>
                    <button className="tail-btn" onClick={() => setConfirmCancel(null)}>No</button>
                  </span>
                ) : (
                  <button className="tail-btn cancel-btn" onClick={() => setConfirmCancel(b.id)}><X size={12} /> Cancel bet</button>
                ))}
              </span>
            );
          })()}
        </div>
      </BetTicket>
    );
  };

  return (
    <div className="view">
      <h2 className="board-title">My bets</h2>
      {bets.length === 0 && <p className="section-note">No bets yet. Build a slip from the Markets tab — singles or stack legs into a parlay.</p>}
      {open.length > 0 && <><label className="fl">Open ({open.length})</label><div className="mybet-list">{open.map(Card)}</div></>}
      {done.length > 0 && <><label className="fl" style={{ marginTop: 14 }}>Settled ({done.length})</label><div className="mybet-list">{done.map(Card)}</div></>}
    </div>
  );
}

// Bragging-rights stats from a user's settled bets. Voids don't break a streak.
export function userStats(bets) {
  const settled = bets.filter((b) => b.status === "won" || b.status === "lost")
    .sort((a, b) => (a.placedAt || 0) - (b.placedAt || 0));
  let cur = 0, best = 0, wins = 0, bigWin = 0;
  settled.forEach((b) => {
    if (b.status === "won") {
      cur += 1; wins += 1;
      if (cur > best) best = cur;
      const profit = (b.payout || 0) - b.stake;
      if (profit > bigWin) bigWin = profit;
    } else cur = 0;
  });
  return { streak: cur, best, wins, played: settled.length, bigWin };
}

export function BoardView({ state, currentUserId, dispatch, isOrganizer, onTail }) {
  const [openUser, setOpenUser] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [groupId, setGroupId] = useState(null);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [gName, setGName] = useState("");
  const [gInvites, setGInvites] = useState([]);
  const [inviting, setInviting] = useState(false);
  const [namingSeason, setNamingSeason] = useState(null);   // { number, label }
  const [giftTo, setGiftTo] = useState(null);
  const [giftAmt, setGiftAmt] = useState(50);

  const groups = Object.values(state.groups || {});
  const myGroups = groups.filter((g) => g.memberIds.includes(currentUserId));
  const myInvites = groups.filter((g) => (g.invitedIds || []).includes(currentUserId));
  const activeGroup = groupId ? (state.groups || {})[groupId] : null;
  if (groupId && (!activeGroup || !activeGroup.memberIds.includes(currentUserId))) setGroupId(null);

  const allUsers = Object.values(state.users).sort((a, b) => b.balance - a.balance);
  const users = activeGroup ? allUsers.filter((u) => activeGroup.memberIds.includes(u.id)) : allUsers;
  const toggleInvite = (id) => setGInvites((v) => v.includes(id) ? v.filter((x) => x !== id) : [...v, id]);
  const betsByUser = (uid) => Object.values(state.bets)
    .filter((b) => b.userId === uid).sort((a, b) => b.placedAt - a.placedAt);
  const season = state.season || { number: 1, startedAt: Date.now() };
  const history = state.seasonHistory || [];
  const leader = users[0];
  const liveMatchG = (b) => { const m = state.matches[b.matchId]; return m && m.status === "open" && !(m.lockAt && Date.now() >= m.lockAt); };
  const renderHistory = (u) => {
    const bets = betsByUser(u.id);
    const st = userStats(bets);
    const me = state.users[currentUserId];
    const gifts = (state.transfers || []).filter((t) => t.to === u.id || t.from === u.id).slice(0, 4);
    const myTrophies = trophiesFor(state, { userId: u.id });
    return (
      <div className="hist">
        <TrophyRow trophies={myTrophies} />
        {u.id !== currentUserId && me && (
          giftTo === u.id ? (
            <div className="gift-panel">
              <p className="lineup-lbl">Send points to {u.name}</p>
              <StakePicker value={giftAmt} max={me.balance} onChange={setGiftAmt} />
              <div className="gi-btns">
                <button className="primary-btn" disabled={!giftAmt || giftAmt > me.balance}
                  onClick={() => { dispatch({ type: "DONATE_POINTS", fromId: currentUserId, toId: u.id, amount: giftAmt }); setGiftTo(null); }}>
                  Send {fmtPts(giftAmt)} pts
                </button>
                <button className="ghost-btn" onClick={() => setGiftTo(null)}>Cancel</button>
              </div>
              <p className="fine">Gifts are recorded and shown to everyone — they raise a balance without any betting behind it.</p>
            </div>
          ) : (
            <button className="ghost-btn gift-btn" onClick={() => { setGiftTo(u.id); setGiftAmt(50); }}>
              <Gift size={14} /> Send points
            </button>
          )
        )}
        {gifts.length > 0 && (
          <div className="gift-log">
            {gifts.map((t) => (
              <span key={t.id} className="gift-line">
                {t.from === u.id
                  ? `sent ${fmtPts(t.amount)} to ${state.users[t.to]?.name || "?"}`
                  : `received ${fmtPts(t.amount)} from ${state.users[t.from]?.name || "?"}`}
              </span>
            ))}
          </div>
        )}
        {st.played > 0 && (
          <div className="streak-strip">
            <span><Flame size={12} /> streak <strong>W{st.streak}</strong></span>
            <span>best <strong>W{st.best}</strong></span>
            <span>wins <strong>{st.wins}/{st.played}</strong> ({Math.round((st.wins / st.played) * 100)}%)</span>
            {st.bigWin > 0 && <span>biggest <strong>+{fmtPts(st.bigWin)}</strong></span>}
          </div>
        )}
        {bets.length === 0 && <p className="fine">No bets yet.</p>}
        {bets.map((b) => (
          <BetTicket key={b.id} bet={b} compact
            matchName={state.matches[b.matchId]?.name}
            combinedOdds={betCombinedOdds(b)}>
            <div className="tk-outcome">
              {b.status === "won" && <span className="mybet-ret up">+{fmtPts(b.payout)}</span>}
              {b.status === "void" && <span className="mybet-ret">refund</span>}
              {onTail && liveMatchG(b) && !b.boost && (
                <button className="tail-btn" onClick={() => onTail(b)}><Copy size={12} /> Tail</button>
              )}
            </div>
          </BetTicket>
        ))}
      </div>
    );
  };

  return (
    <div className="view">
      <div className="season-bar">
        <div>
          <h2 className="board-title">Leaderboard</h2>
          <span className="season-sub">
            {seasonName(season)} · started {new Date(season.startedAt).toLocaleDateString()}
            {isOrganizer && (
              <button className="name-season" onClick={() => setNamingSeason({ number: season.number, label: season.label || "" })} aria-label="Name this season">
                <Pencil size={12} />
              </button>
            )}
          </span>
        </div>
        {isOrganizer && <button className="ghost-btn" onClick={() => setConfirmReset(true)}><RotateCcw size={14} /> New season</button>}
      </div>

      {namingSeason !== null && (
        <div className="group-panel">
          <p className="fine">Name for <strong>Season {namingSeason.number}</strong> — e.g. "Parlay Monsters 2026". Leave it empty to go back to the number.</p>
          <input className="finput" maxLength={40} value={namingSeason.label} placeholder="Parlay Monsters 2026"
            onChange={(e) => setNamingSeason((s) => ({ ...s, label: e.target.value }))} />
          <div className="gi-btns">
            <button className="primary-btn" onClick={() => { dispatch({ type: "NAME_SEASON", number: namingSeason.number, label: namingSeason.label.trim() }); setNamingSeason(null); }}>Save name</button>
            <button className="ghost-btn" onClick={() => setNamingSeason(null)}>Cancel</button>
          </div>
        </div>
      )}

      {myInvites.map((g) => (
        <div key={g.id} className="group-invite">
          <span><strong>{state.users[g.ownerId]?.name || "Someone"}</strong> invited you to <strong>{g.name}</strong></span>
          <span className="gi-btns">
            <button className="tail-btn" onClick={() => dispatch({ type: "GROUP_RESPOND", groupId: g.id, userId: currentUserId, accept: true })}>Join</button>
            <button className="ghost-btn" onClick={() => dispatch({ type: "GROUP_RESPOND", groupId: g.id, userId: currentUserId, accept: false })}>Decline</button>
          </span>
        </div>
      ))}

      <div className="group-chips">
        <button className={`chip ${!groupId ? "chip-on" : ""}`} onClick={() => setGroupId(null)}>Everyone</button>
        {myGroups.map((g) => (
          <button key={g.id} className={`chip ${groupId === g.id ? "chip-on" : ""}`} onClick={() => setGroupId(g.id)}>
            {g.name} <small>({g.memberIds.length})</small>
          </button>
        ))}
        <button className="chip chip-new" onClick={() => { setCreatingGroup((v) => !v); setGName(""); setGInvites([]); }}>+ New group</button>
      </div>

      {creatingGroup && (
        <div className="group-panel">
          <input className="finput" value={gName} maxLength={30} placeholder="Group name (e.g. Me vs Sam)"
            onChange={(e) => setGName(e.target.value)} />
          <p className="fine">Invite people — they'll get a Join/Decline prompt here on their Board tab.</p>
          <div className="either-picks">
            {allUsers.filter((u) => u.id !== currentUserId).map((u) => (
              <button key={u.id} className={`epick ${gInvites.includes(u.id) ? "epick-on" : ""}`} onClick={() => toggleInvite(u.id)}>{u.name}</button>
            ))}
          </div>
          <button className="primary-btn" disabled={gName.trim().length < 2}
            onClick={() => {
              dispatch({ type: "CREATE_GROUP", group: { id: `g_${Date.now()}`, name: gName.trim(), ownerId: currentUserId, memberIds: [currentUserId], invitedIds: gInvites } });
              setCreatingGroup(false);
            }}>Create group{gInvites.length ? ` & invite ${gInvites.length}` : ""}</button>
        </div>
      )}

      {activeGroup && (
        <div className="group-panel group-active">
          <span className="fine">{activeGroup.name} — {activeGroup.memberIds.length} member{activeGroup.memberIds.length !== 1 ? "s" : ""}{(activeGroup.invitedIds || []).length ? ` · ${activeGroup.invitedIds.length} invited` : ""}</span>
          <span className="gi-btns">
            <button className="ghost-btn" onClick={() => setInviting((v) => !v)}>Invite</button>
            <button className="ghost-btn" onClick={() => { dispatch({ type: "GROUP_LEAVE", groupId: activeGroup.id, userId: currentUserId }); setGroupId(null); }}>Leave</button>
            {activeGroup.ownerId === currentUserId && (
              <button className="ghost-btn danger-ghost" onClick={() => { dispatch({ type: "DELETE_GROUP", groupId: activeGroup.id }); setGroupId(null); }}>Delete</button>
            )}
          </span>
          {inviting && (
            <div className="either-picks" style={{ width: "100%" }}>
              {allUsers.filter((u) => !activeGroup.memberIds.includes(u.id) && !(activeGroup.invitedIds || []).includes(u.id)).map((u) => (
                <button key={u.id} className="epick" onClick={() => { dispatch({ type: "GROUP_INVITE", groupId: activeGroup.id, userIds: [u.id] }); }}>{u.name}</button>
              ))}
            </div>
          )}
        </div>
      )}

      {confirmReset && (
        <div className="confirm-bar">
          <p>End {seasonName(season)} and start the next one? Everyone resets to {fmtPts(START_BALANCE)} pts, this season's table is archived, open bets are voided, and long-term player history is softened so new-season form drives the odds.</p>
          <div className="confirm-btns">
            <button className="ghost-btn" onClick={() => setConfirmReset(false)}>Cancel</button>
            <button className="primary-btn" onClick={() => { dispatch({ type: "START_SEASON" }); setConfirmReset(false); }}>Reset & start</button>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="hist-wrap">
          <button className="ghost-btn wide-ghost" onClick={() => setShowHistory((s) => !s)}>
            <Trophy size={14} /> Past champions ({history.length}) {showHistory ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
          {showHistory && [...history].reverse().map((h) => (
            <div className="hist-season" key={h.number}>
              <span className="hist-num">
                {seasonName(h.number, history)}
                {isOrganizer && (
                  <button className="name-season" aria-label="Rename this season"
                    onClick={() => setNamingSeason({ number: h.number, label: h.label || "" })}>
                    <Pencil size={11} />
                  </button>
                )}
              </span>
              <span className="hist-champ"><Trophy size={12} /> {h.standings[0]?.name || "—"}</span>
              <span className="hist-bal">{fmtPts(h.standings[0]?.balance || 0)} pts</span>
            </div>
          ))}
        </div>
      )}

      {(() => {
        const podium = users.length >= 3;
        if (!podium) return null;
        const top = users.slice(0, 3);
        // visual order: 2nd, 1st, 3rd — champion raised in the centre
        const order = [top[1], top[0], top[2]];
        const place = [2, 1, 3];
        return (
          <div className="podium">
            {order.map((u, idx) => {
              const rank = place[idx];
              const st = userStats(betsByUser(u.id));
              const profit = u.balance - START_BALANCE;
              return (
                <button key={u.id} className={`pod pod-${rank} ${u.id === currentUserId ? "pod-you" : ""}`}
                  onClick={() => setOpenUser(openUser === u.id ? null : u.id)}>
                  <span className="pod-medal">{rank === 1 ? "\u{1F3C6}" : rank === 2 ? "\u{1F948}" : "\u{1F949}"}</span>
                  <span className="pod-name">{u.name}{u.id === currentUserId ? " · you" : ""}</span>
                  <span className="pod-bal">{fmtPts(u.balance)}</span>
                  <span className={`pod-pl ${profit >= 0 ? "up" : "down"}`}>{profit >= 0 ? "+" : ""}{fmtPts(profit)}</span>
                  {st.streak >= 3 && <span className="pod-flame"><Flame size={11} /> W{st.streak}</span>}
                  <span className="pod-plinth"><span className="pod-rank">{rank}</span></span>
                </button>
              );
            })}
          </div>
        );
      })()}

      {users.length >= 3 && openUser && users.slice(0, 3).some((u) => u.id === openUser) && (
        <div className="lb-card pod-hist">{renderHistory(users.find((u) => u.id === openUser))}</div>
      )}

      {users.map((u, i) => {
        if (users.length >= 3 && i < 3) return null;
        const profit = u.balance - START_BALANCE;
        const open = openUser === u.id;
        const bets = betsByUser(u.id);
        const st = userStats(bets);
        const liveMatch = (b) => {
          const m = state.matches[b.matchId];
          return m && m.status === "open" && !(m.lockAt && Date.now() >= m.lockAt);
        };
        return (
          <div className="lb-card" key={u.id}>
            <button className="lb-row" onClick={() => setOpenUser(open ? null : u.id)}>
              <span className="lb-rank">{i + 1}</span>
              <span className="lb-name">
                {u.name}{u.id === currentUserId ? " · you" : ""}
                {st.streak >= 3 && <span className="lb-flame"><Flame size={12} /> W{st.streak}</span>}
              </span>
              <span className="lb-bal">{fmtPts(u.balance)}</span>
              <span className={`lb-pl ${profit >= 0 ? "up" : "down"}`}>
                {profit >= 0 ? "+" : ""}{fmtPts(profit)}
              </span>
              {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </button>
            {open && renderHistory(u)}
          </div>
        );
      })}
      <p className="section-note">Everyone starts at {fmtPts(START_BALANCE)} pts. The board ranks pure prediction skill — there's no house margin.</p>
    </div>
  );
}

/* ---------------------------------- BET SLIP ------------------------------ */
