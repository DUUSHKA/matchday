import React, { useReducer, useState } from "react";
import { Trophy, Users, ClipboardList, Settings, Ticket, Gift, Layers, LogOut, User, AlertTriangle, Vote, Newspaper } from "lucide-react";
import { BOOST_MAX_STAKE, SPORTS, SPORT_IDS, parlayCorrelation, PROMO_MULT, PROMO_MIN_LEGS } from "../shared/engine.mjs";
import { fmtAmerican, fmtPts } from "./format.js";
import { reducer, initState, ACTION_LABELS } from "./state.js";
import { Confetti, CoinShower, ActivityTicker, TabBtn, NAV, getBackend, ResultsNight, AwardsCeremony } from "./ui/bits.jsx";
import CSS from "./styles.js";
import { AuthScreen } from "./ui/AuthScreen.jsx";
import { BetSlip, SettingsSheet } from "./ui/BetSlip.jsx";
import { MyBetsView, BoardView } from "./ui/BoardView.jsx";
import { MarketsView } from "./ui/MarketsView.jsx";
import { MatchesView } from "./ui/MatchesView.jsx";
import { SquadView } from "./ui/SquadView.jsx";
import { StatsView } from "./ui/StatsView.jsx";
import { TrophiesView } from "./ui/TrophiesView.jsx";
import { VotingView } from "./ui/VotingView.jsx";
import { NewsView } from "./ui/NewsView.jsx";

export default function App() {
  const backend = getBackend();
  const [state, rawDispatch] = useReducer(reducer, undefined, initState);
  const stateRef = React.useRef(state);
  React.useEffect(() => { stateRef.current = state; }, [state]);

  const [currentUserId, setCurrentUserId] = useState(null);
  const [tab, setTab] = useState("markets");
  const [sport, setSport] = useState("soccer");
  const [slip, setSlip] = useState({ matchId: null, items: [], stake: 50, promo: false });
  const [slipOpen, setSlipOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [burst, setBurst] = useState(0);
  const [coinBurst, setCoinBurst] = useState(0);
  const party = React.useCallback(() => { const t = Date.now(); setBurst(t); setCoinBurst(t); }, []);
  const [toast, setToast] = useState(null);
  const [reveal, setReveal] = useState(null);       // the ResultsNight currently showing
  const [ceremony, setCeremony] = useState(null);   // season-end awards night
  const seenSettles = React.useRef(null);           // Set of matchIds already revealed to this user
  const [now, setNow] = useState(Date.now());
  React.useEffect(() => { const id = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(id); }, []);

  const showToast = (msg) => { setToast({ msg, kind: msg.startsWith("⚠️") ? "err" : "ok", t: Date.now() }); };
  React.useEffect(() => {
    if (!toast) return;
    // errors stick around longer so there's time to actually read the reason
    const id = setTimeout(() => setToast(null), toast.kind === "err" ? 5200 : 2600);
    return () => clearTimeout(id);
  }, [toast]);

  // sign-in celebration — coins + confetti once, when you log in
  const greetedRef = React.useRef(false);
  React.useEffect(() => {
    if (currentUserId && !greetedRef.current) { greetedRef.current = true; party(); }
    if (!currentUserId) greetedRef.current = false;
  }, [currentUserId]);

  // bet-cashed celebration — fires when one of MY pending bets becomes "won"
  // (covers settling while you're online via polling). Doesn't replay old wins.
  const seenWonRef = React.useRef(null);
  React.useEffect(() => {
    if (!currentUserId) { seenWonRef.current = null; return; }
    const myWon = Object.values(state.bets || {}).filter((b) => b.userId === currentUserId && b.status === "won");
    const ids = myWon.map((b) => b.id);
    if (seenWonRef.current === null) { seenWonRef.current = new Set(ids); return; } // first sync: don't replay
    const fresh = myWon.filter((b) => !seenWonRef.current.has(b.id));
    if (fresh.length) {
      fresh.forEach((b) => seenWonRef.current.add(b.id));
      party();
      const total = fresh.reduce((s, b) => s + (b.payout || 0), 0);
      showToast(`🎉 Bet cashed! +${fmtPts(total)} pts`);
    }
  }, [state.bets, currentUserId]);

  // daily 100-point bonus: granted once per calendar day per bettor on log-on
  React.useEffect(() => {
    if (!currentUserId) return;
    const today = new Date().toISOString().slice(0, 10);
    const u = stateRef.current.users[currentUserId];
    if (u && u.lastBonus !== today) {
      dispatch({ type: "CLAIM_BONUS", userId: currentUserId, date: today });
      showToast(`Daily bonus claimed — +100 pts for ${u.name}`);
      setBurst(Date.now());
    }
  }, [currentUserId]);

  // If a backend is wired up, load its state on login and poll for updates.
  const pullRef = React.useRef(null);
  React.useEffect(() => {
    if (!backend.ENABLED || !currentUserId) return;
    let alive = true;
    const pull = () => backend.load().then((data) => { if (alive && data) rawDispatch({ type: "HYDRATE", data }); }).catch(() => {});
    pullRef.current = pull;
    pull();
    const id = setInterval(pull, 5000);
    return () => { alive = false; clearInterval(id); };
  }, [currentUserId]);

  // dispatch: update memory now; if a backend exists, send the change to it too,
  // then re-sync with the server so the result is authoritative (a rejected change
  // snaps back, a successful one — like a delete — sticks immediately).
  function dispatch(action) {
    const next = reducer(stateRef.current, action);
    stateRef.current = next;
    rawDispatch(action);
    if (backend.ENABLED) {
      const p = backend.save(action, next);
      if (p && typeof p.then === "function") {
        p.then(() => { if (pullRef.current) pullRef.current(); })
          .catch((err) => {
            // The server rejected the change (or the network failed). The re-pull
            // below snaps the UI back to the server's truth; this toast explains WHY
            // instead of leaving the person wondering what happened.
            const what = ACTION_LABELS[action.type] || "change";
            const why = err && err.message && !/^HTTP \d+$/.test(err.message)
              ? err.message
              : "couldn't reach the server";
            showToast(`⚠️ ${what} didn't go through — ${why}`);
            if (pullRef.current) pullRef.current();
          });
      }
    }
  }

  const me = state.users[currentUserId] || Object.values(state.users)[0] || { id: "u1", name: "—", balance: 0 };
  // the ballot tab only exists while a season vote is running
  const votingOpen = (state.voteRounds || []).some((r) => r.status === "open");
  const unreadNews = (state.news || []).filter((n) => !(state.newsRead || []).includes(n.id)).length;
  const navItems = [
    ...NAV,
    { id: "news", Icon: Newspaper, label: "News", badge: unreadNews },
    ...(votingOpen ? [{ id: "voting", Icon: Vote, label: "Vote" }] : []),
  ];

  // Tell people when there are stories they haven't seen yet, once per visit.
  const newsNotified = React.useRef(false);
  React.useEffect(() => {
    if (!currentUserId || newsNotified.current) return;
    const unread = (state.news || []).filter((n) => !(state.newsRead || []).includes(n.id));
    if (unread.length === 0) return;
    newsNotified.current = true;
    const headline = unread[0].headline;
    showToast(unread.length === 1
      ? `\u{1F4F0} ${headline.length > 46 ? headline.slice(0, 46) + "\u2026" : headline}`
      : `\u{1F4F0} ${unread.length} new stories in the paper`);
  }, [state.news, state.newsRead, currentUserId]);

  // Awards night: once a season's voting has CLOSED, everything that season won
  // is presented together — stats awards and voted awards in one sitting. It
  // plays once per person (tracked server-side so it doesn't replay per device).
  React.useEffect(() => {
    if (!currentUserId || ceremony) return;
    const seen = new Set(state.ceremonySeen || []);
    const finished = (state.voteRounds || [])
      .filter((r) => r.status === "closed" && !seen.has(r.season))
      .sort((a2, b2) => a2.season - b2.season)[0];
    if (!finished) return;
    const won = (state.trophies || []).filter((t) => t.season === finished.season);
    if (won.length === 0) return;
    setCeremony({ season: finished.season, trophies: won });
  }, [state.voteRounds, state.trophies, state.ceremonySeen, currentUserId, ceremony]);

  // Results-night reveal: when a match the user bet on becomes settled, play the
  // staged sequence once. We seed "seen" on first load so old settlements don't
  // all replay at login — only settlements that happen while they're here (or
  // since their last visit within the 7-day window) trigger it.
  React.useEffect(() => {
    if (!currentUserId) return;
    const settledIds = Object.values(state.matches || {})
      .filter((m) => m.status === "settled")
      .map((m) => m.id);
    if (seenSettles.current === null) { seenSettles.current = new Set(settledIds); return; }
    if (reveal) return;
    for (const m of Object.values(state.matches || {})) {
      if (m.status !== "settled" || seenSettles.current.has(m.id)) continue;
      const myBets = Object.values(state.bets || {}).filter((b) => b.matchId === m.id && b.userId === currentUserId);
      seenSettles.current.add(m.id);
      if (myBets.length === 0) continue;
      const delta = myBets.reduce((s, b) => s + ((b.payout || 0) - (b.status === "void" ? 0 : b.stake)), 0);
      setReveal({ matchName: m.name, bets: myBets.sort((x, y) => (x.payout || 0) - (y.payout || 0)), delta, endBalance: me.balance });
      break;
    }
  }, [state.matches, state.bets, currentUserId, reveal, me.balance]);
  // Without a server (in-memory demo) everyone can do everything. With a server,
  // only accounts flagged is_organizer can settle, start seasons, or change odds.
  const isOrganizer = !backend.ENABLED || !!me.isOrganizer;

  function toggleSelection(matchId, sel) {
    setSlip((prev) => {
      let items = prev.items, mid = prev.matchId;
      if (mid && mid !== matchId) { items = []; mid = matchId; } else mid = matchId;
      const exists = items.find((s) => s.id === sel.id);
      if (exists) items = items.filter((s) => s.id !== sel.id);
      else {
        items = items.filter(
          (s) => !(s.playerId === sel.playerId && s.market === sel.market &&
                   s.line === sel.line && sel.type === "overUnder" && s.type === "overUnder"));
        items = [...items, sel];
      }
      return { ...prev, matchId: items.length ? mid : null, items };
    });
    setSlipOpen(true);
  }

  const promoUsedFor = (matchId) => Object.values(state.bets || {}).some(
    (b) => b.userId === me.id && b.matchId === matchId && b.promo && b.status !== "void");

  function placeBet() {
    if (!slip.items.length || slip.stake <= 0 || slip.stake > me.balance) return;
    const bet = {
      id: `b_${Date.now()}_${Math.floor(Math.random() * 1e4)}`,
      userId: me.id, matchId: slip.matchId,
      legs: slip.items.map((s) => ({ sel: s, oddsAtPlacement: s.odds })),
      stake: Number(slip.stake), placedAt: Date.now(), status: "pending", payout: 0,
    };
    if (slip.promo && slip.items.length >= PROMO_MIN_LEGS && !promoUsedFor(slip.matchId)) {
      bet.promo = true; bet.boostMult = PROMO_MULT;
    }
    dispatch({ type: "PLACE_BET", bet });
    setSlip({ matchId: null, items: [], stake: slip.stake, promo: false });
    setSlipOpen(false);
    setBurst(Date.now());
    showToast(bet.promo ? '★ Ticket printed — promo boost on' : 'Ticket printed — good luck');
  }

  const inSlip = (id) => slip.items.some((s) => s.id === id);

  // Tail a bet: load someone's legs (or your own past bet) into your slip at the
  // match's live odds. Boost legs load at BASE odds (the boost itself is
  // once-per-person); custom lines are re-priced by the server at placement.
  function takeFeatured(match, f, stake) {
    const s = Math.floor(Number(stake) || 0);
    if (s <= 0 || s > me.balance) return;
    const legs = f.selIds.map((sid) => {
      const sel = match.selections.find((x) => x.id === sid);
      return { sel, oddsAtPlacement: sel.odds };
    });
    if (legs.some((l) => !l.sel)) return;
    const bet = {
      id: `b_${Date.now()}_${Math.floor(Math.random() * 1e4)}`,
      userId: me.id, matchId: match.id, featuredId: f.id, boostMult: f.mult,
      legs, stake: s, placedAt: Date.now(), status: "pending", payout: 0,
    };
    dispatch({ type: "PLACE_FEATURED", bet });
    party();
    showToast("Boosted parlay taken — good luck!");
  }

  function cancelBet(bet) {
    const m = state.matches[bet.matchId];
    if (!m || m.status !== "open" || (m.lockAt && now >= m.lockAt)) {
      showToast("⚠️ Too late to cancel — betting is closed on that game");
      return;
    }
    dispatch({ type: "CANCEL_BET", betId: bet.id });
    showToast(`Bet cancelled — ${fmtPts(bet.stake)} pts refunded`);
  }

  function tailBet(bet) {
    const m = state.matches[bet.matchId];
    if (!m || m.status !== "open" || (m.lockAt && now >= m.lockAt)) {
      showToast("⚠️ Can't tail that one — the game is closed");
      return;
    }
    const items = [];
    for (const leg of bet.legs) {
      const live = leg.sel.custom ? leg.sel : m.selections.find((s) => s.id === leg.sel.id);
      if (!live) { showToast("⚠️ Can't tail — a leg is no longer available"); return; }
      items.push(live);
    }
    setSlip({ matchId: m.id, items, stake: slip.stake || 50 });
    setSlipOpen(true);
    const who = state.users[bet.userId]?.name;
    showToast(bet.userId === me.id ? "Same legs loaded — run it back" : `Tailing ${who || "them"} — same legs loaded`);
  }

  function placeBoost(match, stake) {
    if (!match || !match.boost) return;
    if (me.boostsClaimed?.[match.id]) return;
    if (match.status !== "open" || (match.lockAt && now >= match.lockAt)) return;
    const baseSel = match.selections.find((s) => s.id === match.boost.selId);
    if (!baseSel) return;
    const sel = { ...baseSel, odds: match.boost.odds, boosted: true };
    const s = Math.min(BOOST_MAX_STAKE, Math.floor(Number(stake) || 0));
    if (s <= 0 || s > me.balance) return;
    const bet = {
      id: `b_${Date.now()}_${Math.floor(Math.random() * 1e4)}`,
      userId: me.id, matchId: match.id,
      legs: [{ sel, oddsAtPlacement: sel.odds }],
      stake: s, placedAt: Date.now(), status: "pending", payout: 0, boost: true,
    };
    dispatch({ type: "PLACE_BOOST", bet, matchId: match.id });
    party();
    showToast("Super Boost placed — good luck!");
  }

  if (!currentUserId || !state.users[currentUserId]) {
    // After a server login, currentUserId is set but the user list arrives a moment
    // later via HYDRATE. Show a loader instead of bouncing back to the login form.
    if (backend.ENABLED && currentUserId) {
      return (
        <div className="app app-plain">
          <style>{CSS}</style>
          <div className="auth"><div className="auth-card">
            <div className="auth-brand">MATCHDAY</div>
            <div className="auth-tag" style={{ marginTop: 12 }}>Loading your league…</div>
          </div></div>
        </div>
      );
    }
    return (
      <div className="app app-plain">
        <style>{CSS}</style>
        <AuthScreen state={state} dispatch={dispatch} onLogin={(id) => setCurrentUserId(id)} />
      </div>
    );
  }

  return (
    <div className="app">
      <style>{CSS}</style>
      <Confetti burst={burst} />
      <CoinShower burst={coinBurst} />
      {ceremony && (
        <AwardsCeremony season={ceremony.season} trophies={ceremony.trophies} onClose={() => { dispatch({ type: "CEREMONY_SEEN", season: ceremony.season }); setCeremony(null); setTab("trophies"); }} />
      )}
      {reveal && (
        <ResultsNight matchName={reveal.matchName} bets={reveal.bets} delta={reveal.delta}
          endBalance={reveal.endBalance} onClose={() => setReveal(null)} />
      )}
      {toast && (
        <div className={`toast ${toast.kind === "err" ? "toast-err" : ""}`}>
          {toast.kind === "err" ? <AlertTriangle size={15} /> : <Gift size={15} />} {toast.msg.replace(/^⚠️\s*/, "")}
        </div>
      )}

      <aside className="rail">
        <div className="rail-brand">MATCHDAY</div>
        {navItems.map(({ id, Icon, label }) => (
          <button key={id} className={`rbtn ${tab === id ? "on" : ""}`} onClick={() => setTab(id)}>
            <Icon size={18} /><span>{label}</span>
          </button>
        ))}
        <div className="rail-foot">fake points · no real money</div>
      </aside>

      <header className="hdr">
        <div className="hdr-row">
          <div className="brand">
            <span className="brand-mark">MATCHDAY</span>
            <span className="brand-tag">fake points · no real money</span>
          </div>
          <div className="hdr-right">
            <span className="whoami"><User size={14} /> {me.name}</span>
            <button className="gear" onClick={() => { if (backend.ENABLED && backend.logout) backend.logout(); setCurrentUserId(null); setSlip({ matchId: null, items: [], stake: 50 }); }} aria-label="Log out">
              <LogOut size={17} />
            </button>
            {isOrganizer && (
            <button className="gear" onClick={() => setSettingsOpen(true)} aria-label="Odds settings">
              <Settings size={18} />
            </button>
            )}
          </div>
        </div>
        <div className="bal-strip">
          <span className="bal-label">Balance</span>
          <span className="bal-amt">{fmtPts(me.balance)}</span>
          <span className="bal-unit">pts</span>
        </div>
      </header>

      <ActivityTicker state={state} />

      <div className="sportbar">
        {SPORT_IDS.map((s) => (
          <button key={s} className={`sportbtn ${sport === s ? "on" : ""}`} onClick={() => setSport(s)}>
            {SPORTS[s].label}
          </button>
        ))}
      </div>

      <main className="main">
        {tab === "markets" && <MarketsView state={state} config={state.config} sport={sport} now={now} inSlip={inSlip} onTap={toggleSelection} me={me} onPlaceBoost={placeBoost} onTakeFeatured={takeFeatured} isOrganizer={isOrganizer} dispatch={dispatch} />}
        {tab === "bets" && <MyBetsView state={state} currentUserId={currentUserId} onTail={tailBet} onCancelBet={cancelBet} />}
        {tab === "matches" && <MatchesView state={state} dispatch={dispatch} sport={sport} isOrganizer={isOrganizer} />}
        {tab === "squad" && <SquadView state={state} dispatch={dispatch} sport={sport} isOrganizer={isOrganizer} />}
        {tab === "board" && <BoardView state={state} currentUserId={currentUserId} dispatch={dispatch} isOrganizer={isOrganizer} onTail={tailBet} />}
        {tab === "stats" && <StatsView state={state} />}
        {tab === "trophies" && <TrophiesView state={state} currentUserId={currentUserId} />}
        {tab === "voting" && <VotingView state={state} dispatch={dispatch} currentUserId={currentUserId} isOrganizer={isOrganizer} sport={sport} />}
        {tab === "news" && <NewsView state={state} dispatch={dispatch} currentUserId={currentUserId} isOrganizer={isOrganizer} />}
      </main>

      {slip.items.length > 0 && !slipOpen && (
        <button className="slip-fab" onClick={() => setSlipOpen(true)}>
          <Ticket size={18} />
          <span>{slip.items.length} {slip.items.length > 1 ? "legs" : "leg"}</span>
          <span className="slip-fab-odds">{fmtAmerican(slip.items.reduce((a, s) => a * s.odds, 1) * parlayCorrelation(slip.items))}</span>
        </button>
      )}

      <BetSlip
        open={slipOpen} slip={slip} setSlip={setSlip} me={me} matches={state.matches}
        promoUsed={slip.matchId ? promoUsedFor(slip.matchId) : false}
        onClose={() => setSlipOpen(false)} onPlace={placeBet}
        onClear={() => setSlip({ matchId: null, items: [], stake: slip.stake, promo: false })}
        onRemove={(id) => setSlip((p) => {
          const items = p.items.filter((s) => s.id !== id);
          return { ...p, items, matchId: items.length ? p.matchId : null };
        })}
      />

      <nav className="tabbar" style={{ gridTemplateColumns: `repeat(${NAV.length}, 1fr)` }}>
        {navItems.map(({ id, Icon, label, badge }) => (
          <TabBtn key={id} id={id} tab={tab} setTab={setTab} Icon={Icon} label={label} badge={badge} />
        ))}
      </nav>

      {settingsOpen && (
        <SettingsSheet config={state.config} dispatch={dispatch} onClose={() => setSettingsOpen(false)} />
      )}
    </div>
  );
}
