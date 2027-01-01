// All app styling in one template string, injected by App.
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');

* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
html { overflow-x:hidden; }
body { margin:0; padding:0; background:#0c1411; overflow-x:hidden; width:100%; }
#root { min-height:100vh; background:#0c1411; }
/* buttons default to the app text color so none ever render UA black on dark.
   Amber/selected buttons set their own dark color and override this. */
/* my bets */
.mybet-list { display:flex; flex-direction:column; gap:9px; }
.mybet { background:var(--ink2); border:1px solid var(--line); border-radius:12px; padding:11px 12px; }
.mybet-top { display:flex; align-items:center; gap:8px; margin-bottom:8px; }
.mybet-tag { font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:.04em; color:var(--amber);
  background:rgba(242,193,78,.12); border:1px solid rgba(242,193,78,.3); border-radius:6px; padding:2px 7px; }
.mybet-tag.boost { color:#7ec8ff; background:rgba(126,200,255,.12); border-color:rgba(126,200,255,.3); }
.mybet-when { margin-left:auto; font-size:12px; color:var(--muted); }
.mybet-legs { display:flex; flex-direction:column; gap:5px; }
.mybet-leg { display:flex; justify-content:space-between; align-items:center; gap:10px;
  padding:6px 8px; background:var(--ink3); border-radius:8px; }
.mybet-leg-txt { font-size:13px; color:var(--chalk); }
.mybet-leg-od { font-family:var(--disp); font-weight:700; font-size:14px; color:var(--muted); font-variant-numeric:tabular-nums; }
.mybet-foot { display:flex; justify-content:space-between; align-items:center; margin-top:8px;
  font-size:13px; color:var(--muted); }
.mybet-ret { font-weight:600; color:var(--chalk); }
.mybet-ret.up { color:var(--grass); }
.mybet-ret.down { color:var(--clay); }

button { color: #f3efe2; cursor: pointer; }
.app {
  --ink:#0c1411; --ink2:#111c18; --ink3:#17241e; --line:rgba(243,239,226,.10);
  --chalk:#f3efe2; --muted:#8fa098; --amber:#f2c14e; --amber-deep:#d99a2b;
  --grass:#5cc98c; --grass-deep:#2f8f5e; --clay:#e2683f;
  --disp:'Barlow Condensed','Arial Narrow',system-ui,sans-serif;
  --body:'Inter',system-ui,-apple-system,sans-serif;
  position:relative; width:100%; max-width:none; margin:0 auto; min-height:100vh;
  background:var(--ink); color:var(--chalk); font-family:var(--body);
  display:flex; flex-direction:column;
}
.grid-cards { display:grid; gap:11px; grid-template-columns:repeat(auto-fill, minmax(min(100%, 300px), 1fr)); }
.rail { display:none; }
.app input, .app select, .app button { font-family:var(--body); }
.app h2,.app h3 { margin:0; }

/* header */
.hdr { position:sticky; top:0; z-index:30; background:linear-gradient(180deg,#0c1411,#0c1411f2);
  border-bottom:1px solid var(--line); padding:12px 16px 10px; backdrop-filter:blur(8px); }
.hdr-row { display:flex; align-items:center; justify-content:space-between; }
.brand { display:flex; flex-direction:column; line-height:1; }
.brand-mark { font-family:var(--disp); font-weight:700; font-size:23px; letter-spacing:.14em; color:var(--chalk); }
.brand-tag { font-size:9.5px; letter-spacing:.18em; text-transform:uppercase; color:var(--amber-deep); margin-top:3px; }
.hdr-right { display:flex; align-items:center; gap:8px; }
.user-pill { background:var(--ink3); border:1px solid var(--line); border-radius:999px; padding:0; }
.user-select { background:transparent; border:none; color:var(--chalk); font-weight:600; font-size:13px;
  padding:7px 10px; border-radius:999px; appearance:none; outline:none; }
.gear { width:34px; height:34px; display:grid; place-items:center; background:var(--ink3);
  border:1px solid var(--line); border-radius:999px; color:var(--muted); }
.bal-strip { display:flex; align-items:baseline; gap:7px; margin-top:9px; }
.bal-label { font-size:10px; letter-spacing:.16em; text-transform:uppercase; color:var(--muted); }
.bal-amt { font-family:var(--disp); font-weight:700; font-size:26px; color:var(--amber); letter-spacing:.01em;
  font-variant-numeric:tabular-nums; line-height:1; }
.bal-unit { font-size:11px; color:var(--muted); }

/* layout */
.main { flex:1; padding-bottom:84px; }
.view { padding:14px 16px 28px; display:flex; flex-direction:column; gap:11px; }

/* markets */
.match-chips,.match-chips{ display:flex; gap:8px; overflow-x:auto; padding-bottom:2px; }
.chip { white-space:nowrap; background:var(--ink2); border:1px solid var(--line); color:var(--muted);
  padding:7px 13px; border-radius:999px; font-size:13px; font-weight:500; }
.chip-on { background:var(--amber); color:#1a1206; border-color:var(--amber); font-weight:600; }
.market-head { display:flex; justify-content:space-between; align-items:flex-start; padding:2px 2px 4px; }
.mh-name { font-family:var(--disp); font-weight:700; font-size:22px; letter-spacing:.02em; }
.mh-sub { display:flex; align-items:center; gap:5px; color:var(--muted); font-size:12px; margin-top:2px; }
.lock-badge { display:inline-flex; align-items:center; gap:4px; font-size:11px; color:var(--amber-deep);
  border:1px solid var(--line); padding:4px 8px; border-radius:6px; }

.pcard { background:var(--ink2); border:1px solid var(--line); border-radius:14px; padding:12px 12px 13px; }
.pcard-head { display:flex; align-items:center; gap:8px; margin-bottom:10px; }
.pcard-name { font-weight:600; font-size:15px; }
.pos-tag { font-family:var(--disp); font-weight:700; font-size:11px; letter-spacing:.08em;
  background:var(--ink3); color:var(--grass); border:1px solid var(--line); padding:3px 6px; border-radius:5px; }
.market-eyebrow { font-family:var(--disp); font-weight:700; font-size:13px; letter-spacing:.12em;
  text-transform:uppercase; color:var(--amber); }

.odds-grid { display:grid; grid-template-columns:1fr 1fr; gap:7px; }
.odds-btn { display:flex; flex-direction:column; align-items:flex-start; gap:3px;
  background:var(--ink3); border:1px solid var(--line); border-radius:10px; padding:9px 11px; text-align:left; }
.ob-label { font-size:11.5px; color:var(--muted); line-height:1.15; }
.ob-odds { font-family:var(--disp); font-weight:700; font-size:19px; color:var(--chalk);
  font-variant-numeric:tabular-nums; line-height:1; }
.odds-btn:active { transform:scale(.98); }
.odds-on { background:var(--amber); border-color:var(--amber); }
.odds-on .ob-label { color:#5a4410; }
.odds-on .ob-odds { color:#1a1206; }
.odds-btn:disabled { opacity:.5; }

.odds-list { display:flex; flex-direction:column; gap:6px; }
.fs-row { display:flex; justify-content:space-between; align-items:center; background:var(--ink3); color:var(--chalk);
  border:1px solid var(--line); border-radius:9px; padding:10px 12px; }
.fs-name { font-size:14px; font-weight:500; }
.fs-odds { font-family:var(--disp); font-weight:700; font-size:18px; font-variant-numeric:tabular-nums; }
.fs-on { background:var(--amber); border-color:var(--amber); color:#1a1206; }
.fs-on .fs-name, .fs-on .fs-odds { color:#1a1206; }
.fine { font-size:11px; color:var(--muted); margin:8px 2px 0; }

/* matches */
.primary-btn { display:inline-flex; align-items:center; justify-content:center; gap:7px;
  background:var(--amber); color:#1a1206; border:none; border-radius:11px; padding:13px;
  font-weight:600; font-size:15px; }
.primary-btn.wide { width:100%; margin-top:6px; }
.primary-btn:disabled { opacity:.4; }
.mrow { background:var(--ink2); border:1px solid var(--line); border-radius:14px; padding:13px; }
.mrow-top { display:flex; justify-content:space-between; align-items:center; }
.mrow-name { font-family:var(--disp); font-weight:600; font-size:18px; }
.mrow-sub { display:flex; align-items:center; gap:6px; color:var(--muted); font-size:12px; margin-top:5px; }
.mrow-sub .dot { opacity:.5; }
.mrow-actions { display:flex; gap:8px; margin-top:11px; flex-wrap:wrap; }
.ghost-btn { display:inline-flex; align-items:center; gap:6px; background:var(--ink3);
  border:1px solid var(--line); color:var(--chalk); padding:8px 12px; border-radius:9px; font-size:13px; font-weight:500; }
.ghost-btn.accent { color:var(--grass); border-color:rgba(92,201,140,.3); }
.settled-note { font-size:12px; color:var(--muted); }
.danger-ghost { color:#e2683f; border-color:rgba(226,104,63,.35); }
.del-confirm { display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:12.5px; color:var(--chalk);
  background:rgba(226,104,63,.10); border:1px solid rgba(226,104,63,.3); border-radius:9px; padding:8px 10px; width:100%; }
.danger-btn.sm { padding:7px 11px; font-size:12.5px; border-radius:8px; }
.sbadge { font-size:10.5px; font-weight:600; letter-spacing:.04em; padding:3px 8px; border-radius:6px; text-transform:uppercase; }
.b-open { background:rgba(92,201,140,.16); color:var(--grass); }
.b-lock { background:rgba(242,193,78,.16); color:var(--amber); }
.b-done { background:var(--ink3); color:var(--muted); }

/* forms */
.form-head { display:flex; align-items:center; gap:10px; margin-bottom:4px; }
.form-head h2 { font-family:var(--disp); font-weight:700; font-size:24px; letter-spacing:.02em; }
.back { width:34px; height:34px; display:grid; place-items:center; background:var(--ink3);
  border:1px solid var(--line); border-radius:9px; color:var(--chalk); }
.fl { font-size:11px; letter-spacing:.12em; text-transform:uppercase; color:var(--muted); margin-top:6px; }
.finput { background:var(--ink2); border:1px solid var(--line); border-radius:10px; padding:12px;
  color:var(--chalk); font-size:16px; outline:none; }
.finput:focus { border-color:var(--amber-deep); }
.hint { font-size:12.5px; color:var(--muted); line-height:1.45; margin:2px 0; }
.section-note { font-size:12px; color:var(--muted); line-height:1.5; margin:2px 2px 4px; }

.mode-pick { display:flex; flex-direction:column; gap:7px; }
.mode-opt { display:flex; align-items:center; gap:9px; background:var(--ink2); border:1px solid var(--line);
  color:var(--chalk); padding:12px; border-radius:10px; font-size:14px; font-weight:500; }
.mode-on { border-color:var(--amber); background:rgba(242,193,78,.08); color:var(--amber); }

.panel { background:var(--ink2); border:1px solid var(--line); border-radius:12px; padding:13px; display:flex; flex-direction:column; gap:13px; }
.switch-row { display:flex; align-items:center; justify-content:space-between; font-size:13.5px; }
.switch-row input { width:20px; height:20px; accent-color:var(--amber); }

.pick-list { display:flex; flex-direction:column; gap:6px; }
.pick { display:flex; align-items:center; gap:9px; background:var(--ink2); border:1px solid var(--line);
  color:var(--chalk); padding:11px 12px; border-radius:10px; font-size:14px; }
.pick-on { border-color:var(--grass-deep); background:rgba(92,201,140,.07); }
.pick-check { margin-left:auto; color:var(--grass); }

.pos-pick { display:grid; grid-template-columns:1fr 1fr; gap:7px; }
.pos-opt { display:flex; flex-direction:column; align-items:flex-start; gap:2px; background:var(--ink2);
  border:1px solid var(--line); color:var(--chalk); padding:10px 12px; border-radius:10px; }
.pos-opt strong { font-family:var(--disp); font-size:15px; letter-spacing:.06em; }
.pos-opt span { font-size:11px; color:var(--muted); }
.pos-on { border-color:var(--amber); background:rgba(242,193,78,.08); }
.pos-on span { color:var(--amber); }

/* settle */
.settle-card { background:var(--ink2); border:1px solid var(--line); border-radius:12px; padding:12px; }
.settle-name { display:flex; align-items:center; gap:8px; font-weight:600; font-size:14px; margin-bottom:9px; }
.settle-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; }
.settle-field { display:flex; flex-direction:column; gap:4px; }
.settle-field span { font-size:10.5px; letter-spacing:.06em; text-transform:uppercase; color:var(--muted); }
.settle-field input { background:var(--ink3); border:1px solid var(--line); border-radius:8px; padding:9px;
  color:var(--chalk); font-size:16px; width:100%; outline:none; font-variant-numeric:tabular-nums; }
.settle-field input:focus { border-color:var(--amber-deep); }

/* squad */
.squad-card { background:var(--ink2); border:1px solid var(--line); border-radius:13px; padding:12px; }
.sq-head { display:flex; align-items:center; gap:8px; margin-bottom:11px; }
.sq-name { font-weight:600; font-size:15px; }
.sq-games { margin-left:auto; font-size:11px; color:var(--muted); }
.lam-row { display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; }
.lam { background:var(--ink3); border:1px solid var(--line); border-radius:9px; padding:9px; display:flex; flex-direction:column; gap:2px; }
.lam-mk { font-size:10px; letter-spacing:.08em; text-transform:uppercase; color:var(--muted); }
.lam-val { font-family:var(--disp); font-weight:700; font-size:21px; color:var(--grass); font-variant-numeric:tabular-nums; line-height:1; }
.lam-sub { font-size:10px; color:var(--muted); }

/* board */
.board-title,.lb-card .lb-row { }
.board-title { font-family:var(--disp); font-weight:700; font-size:24px; letter-spacing:.03em; }
.lb-card { background:var(--ink2); border:1px solid var(--line); border-radius:13px; overflow:hidden; }
.lb-row { width:100%; display:flex; align-items:center; gap:11px; padding:13px; background:transparent; border:none; color:var(--chalk); }
.lb-rank { font-family:var(--disp); font-weight:700; font-size:18px; color:var(--muted); width:18px; }
.lb-name { font-weight:600; font-size:14px; flex:1; text-align:left; }
.lb-bal { font-family:var(--disp); font-weight:700; font-size:18px; font-variant-numeric:tabular-nums; }
.lb-pl { font-size:12px; font-weight:600; font-variant-numeric:tabular-nums; min-width:48px; text-align:right; }
.lb-pl.up { color:var(--grass); } .lb-pl.down { color:var(--clay); }
.hist { border-top:1px solid var(--line); padding:10px 13px; display:flex; flex-direction:column; gap:9px; }
.hist-bet { background:var(--ink3); border:1px solid var(--line); border-radius:9px; padding:9px 11px; }
.hist-top { display:flex; align-items:center; gap:8px; }
.hist-status { font-size:10px; font-weight:700; letter-spacing:.06em; text-transform:uppercase; padding:2px 7px; border-radius:5px; }
.hs-pending { background:rgba(242,193,78,.16); color:var(--amber); }
.hs-won { background:rgba(92,201,140,.18); color:var(--grass); }
.hs-lost { background:rgba(226,104,63,.16); color:var(--clay); }
.hs-void { background:var(--ink2); color:var(--muted); }
.hist-stake { font-size:12px; color:var(--muted); font-variant-numeric:tabular-nums; }
.hist-pay { margin-left:auto; font-size:13px; font-weight:600; font-variant-numeric:tabular-nums; }
.hist-pay.up { color:var(--grass); }
.hist-legs { display:flex; flex-wrap:wrap; gap:6px; margin-top:7px; }
.hist-leg { font-size:11px; color:var(--chalk); background:var(--ink2); border:1px solid var(--line); padding:3px 7px; border-radius:6px; }
.lb-flame { display:inline-flex; align-items:center; gap:2px; margin-left:7px; font-size:11px; font-weight:800;
  color:var(--amber); background:rgba(242,193,78,.12); border:1px solid rgba(242,193,78,.3); padding:1px 6px; border-radius:999px; vertical-align:1px; }
.streak-strip { display:flex; flex-wrap:wrap; gap:6px 14px; align-items:center; font-size:12px; color:var(--muted);
  background:var(--ink2); border:1px solid var(--line); border-radius:9px; padding:8px 11px; margin-bottom:9px; }
.streak-strip span { display:inline-flex; align-items:center; gap:4px; }
.streak-strip strong { color:var(--chalk); font-weight:800; }
.streak-strip svg { color:var(--amber); }
.tail-btn { display:inline-flex; align-items:center; gap:4px; margin-left:auto; font-size:11.5px; font-weight:700;
  color:var(--grass); background:rgba(92,201,140,.10); border:1px solid rgba(92,201,140,.35); padding:4px 9px; border-radius:999px; }
.tail-btn:active { transform:scale(.96); }
.rec-fine strong { color:var(--chalk); }
.mybet-actions { display:inline-flex; align-items:center; gap:6px; margin-left:auto; flex-wrap:wrap; }
.mybet-actions .tail-btn { margin-left:0; }
.cancel-btn { color:var(--clay); background:rgba(226,104,63,.10); border-color:rgba(226,104,63,.35); }
.cancel-confirm { display:inline-flex; align-items:center; gap:6px; font-size:11.5px; color:var(--chalk); }
.cancel-yes { color:var(--clay); background:rgba(226,104,63,.14); border-color:rgba(226,104,63,.4); }
.featured-card .market-eyebrow { display:inline-flex; align-items:center; gap:5px; color:var(--amber); }
.fp-row { border:1px solid var(--line); border-radius:11px; padding:10px 12px; margin-bottom:9px; background:var(--ink2); }
.fp-mine { border-color:rgba(242,193,78,.45); background:rgba(242,193,78,.05); }
.fp-legs { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px; }
.fp-foot { display:flex; align-items:center; gap:10px; flex-wrap:wrap; font-size:12.5px; }
.fp-odds s { color:var(--muted); font-size:12px; }
.fp-odds strong { color:var(--amber); font-family:var(--disp); font-size:15px; margin-left:4px; }
.fp-takers { color:var(--muted); font-size:11.5px; display:inline-flex; align-items:center; gap:4px; }
.boost-takers { display:flex; align-items:center; gap:6px; font-size:11.5px; color:var(--amber);
  background:rgba(242,193,78,.08); border:1px solid rgba(242,193,78,.22); border-radius:8px;
  padding:6px 10px; margin:2px 0 4px; }
.boost-takers svg { flex-shrink:0; }
.fp-taken { color:var(--amber); font-weight:700; font-size:12px; margin-left:auto; }
.fp-take { display:inline-flex; align-items:center; gap:7px; margin-left:auto; }
.stake-input.sm input { width:56px; padding:6px 7px; font-size:16px; }
.promo-row { display:flex; align-items:center; gap:8px; font-size:12.5px; color:var(--chalk);
  background:rgba(242,193,78,.08); border:1px solid rgba(242,193,78,.3); border-radius:9px; padding:9px 11px; margin-bottom:10px; cursor:pointer; }
.promo-row { width:100%; text-align:left; }
.promo-row.promo-on { border-color:rgba(242,193,78,.6); background:rgba(242,193,78,.14); }
.promo-check { width:17px; height:17px; flex-shrink:0; border-radius:5px; border:1.5px solid rgba(242,193,78,.6);
  display:inline-flex; align-items:center; justify-content:center; font-size:12px; font-weight:900; color:#1c1508; background:transparent; }
.pc-on { background:var(--amber); }
.promo-used { opacity:.55; cursor:default; }
.promo-row small { color:var(--muted); }
.promo-star { color:var(--amber); font-size:15px; }
.stakepick { display:flex; flex-direction:column; gap:7px; align-items:flex-end; }
.sp-display { display:inline-flex; align-items:baseline; gap:5px; background:var(--ink2); border:1px solid var(--line);
  border-radius:10px; padding:8px 14px; cursor:text; }
.sp-display strong { font-family:var(--disp); font-size:22px; letter-spacing:.02em; color:var(--chalk); line-height:1; }
.sp-display span { font-size:11.5px; color:var(--muted); }
.sp-type { width:96px; background:var(--ink2); border:1px solid var(--grass); border-radius:10px; padding:8px 12px;
  font-family:var(--disp); font-size:20px; color:var(--chalk); text-align:right; }
.sp-chips { display:flex; gap:6px; flex-wrap:wrap; justify-content:flex-end; }
.sp-chip { font-size:12px; font-weight:800; color:var(--chalk); background:transparent; border:1.5px solid var(--line);
  border-radius:999px; padding:6px 11px; letter-spacing:.02em; }
.sp-chip:not(:disabled):active { transform:scale(.94); border-color:var(--grass); }
.sp-chip:disabled { opacity:.35; }
.sp-max { border-color:rgba(242,193,78,.45); color:var(--amber); }
.sp-clear { color:var(--muted); }
.sp-compact .sp-display { padding:6px 11px; }
.sp-compact .sp-display strong { font-size:17px; }
.sp-compact .sp-chip { padding:5px 9px; font-size:11px; }

/* ---- The Ticket: cream terrace stub against the dark pitch ---- */
.ticket { position:relative; background:linear-gradient(174deg, #f2ead6 0%, var(--paper, #efe6d0) 55%, #e9dec4 100%);
  color:#221c10; border-radius:10px; padding:0; margin-bottom:12px; overflow:hidden;
  box-shadow:0 3px 14px rgba(0,0,0,.45), inset 0 0 0 1px rgba(140,120,80,.25);
  font-variant-numeric: tabular-nums; }
.ticket::before { /* perforated left edge */
  content:""; position:absolute; left:-1px; top:0; bottom:0; width:8px;
  background:radial-gradient(circle at 0 6px, var(--ink, #0c1410) 3.2px, transparent 3.4px) repeat-y;
  background-size:8px 13px; }
.tk-stub { display:flex; align-items:baseline; gap:10px; flex-wrap:wrap; padding:9px 13px 7px 19px;
  font-size:10.5px; letter-spacing:.14em; text-transform:uppercase; color:#6c5f45; }
.tk-no { font-weight:800; color:#4a3f2a; }
.tk-when { margin-left:auto; }
.tk-match { width:100%; letter-spacing:.06em; font-weight:700; color:#221c10; font-size:11.5px; }
.tk-perf { border-top:2px dashed rgba(108,95,69,.5); margin:0 12px 0 18px; }
.tk-body { padding:9px 13px 11px 19px; }
.tk-legs { display:flex; flex-direction:column; gap:5px; margin-bottom:8px; }
.tk-leg { display:flex; justify-content:space-between; gap:10px; font-size:13px; }
.tk-leg-name { color:#2b2417; }
.tk-leg-odds { font-family:var(--disp); font-weight:700; color:#221c10; }
.tk-leg-void { opacity:.5; }
.tk-leg-void .tk-leg-name, .tk-leg-void .tk-leg-odds { text-decoration:line-through; }
.tk-void-tag { display:block; font-size:9.5px; letter-spacing:.08em; text-transform:uppercase;
  color:#a03826; text-decoration:none; margin-top:1px; }
.tk-total { display:flex; justify-content:space-between; gap:10px; align-items:baseline;
  border-top:1px solid rgba(108,95,69,.35); padding-top:7px; font-size:11.5px; color:#6c5f45;
  text-transform:uppercase; letter-spacing:.08em; }
.tk-figures { font-family:var(--disp); font-size:15px; letter-spacing:.02em; color:#221c10; text-transform:none; }
.tk-outcome { display:flex; align-items:center; gap:9px; flex-wrap:wrap; margin-top:8px; font-size:12.5px; }
.tk-outcome .mybet-ret { color:#4a3f2a; }
.tk-outcome .mybet-ret.up { color:#1f6e46; font-weight:800; }
.tk-outcome .mybet-ret.down { color:#a03826; font-weight:800; }
.tk-stamp { position:absolute; right:14px; top:50%; transform:translateY(-50%) rotate(-12deg);
  font-family:var(--disp); font-weight:700; font-size:26px; letter-spacing:.24em; padding:3px 12px 2px 14px;
  border:3px double currentColor; border-radius:6px; opacity:.82; pointer-events:none;
  mix-blend-mode:multiply; }
.tk-stamp-won { color:#2f8f5e; }
.tk-stamp-lost { color:#b3402f; }
.tk-stamp-void { color:#7a7264; }
.tk-foil { position:absolute; right:10px; top:8px; color:#b8860b; font-size:15px;
  text-shadow:0 0 6px rgba(242,193,78,.65); }
.tk-lost .tk-body, .tk-lost .tk-stub { opacity:.78; }
.tk-compact .tk-stub { padding:7px 11px 5px 17px; }
.tk-compact .tk-body { padding:7px 11px 9px 17px; }
.tk-compact .tk-leg { font-size:12px; }
.tk-compact .tk-stamp { font-size:18px; right:10px; }
.tk-compact { margin-bottom:9px; }

/* auth floodlight sweep — one orchestrated moment on the curtain-raiser */
.auth-brand { position:relative; overflow:hidden; }
.auth-brand::after { content:""; position:absolute; inset:-40% -20%;
  background:linear-gradient(105deg, transparent 42%, rgba(255,255,255,.28) 50%, transparent 58%);
  animation:floodsweep 2.6s ease-out .3s 1 both; pointer-events:none; }
@keyframes floodsweep { from { transform:translateX(-70%); } to { transform:translateX(70%); } }

/* markets: sticky context + category slices */
.market-head { position:sticky; top:0; z-index:12; background:rgba(12,20,16,.92);
  backdrop-filter:blur(8px); -webkit-backdrop-filter:blur(8px);
  margin:0 -2px; padding:10px 2px; }
.cat-chips { display:flex; gap:7px; flex-wrap:wrap; margin:10px 0 9px; }
.m-search { margin-bottom:11px; }
.pcard-toggle { width:100%; text-align:left; cursor:pointer; background:none; border:none; padding:0; }
.pcard-toggle .pcard-name { flex:1; }
.pcard-more { font-size:11px; color:var(--muted); letter-spacing:.05em; text-transform:uppercase;
  border:1px solid var(--line); border-radius:999px; padding:3px 9px; white-space:nowrap; }
.pcard-toggle:active .pcard-more { border-color:var(--grass); color:var(--grass); }

/* ---- Leaderboard podium: the showpiece ---- */
.podium { display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; align-items:end; margin:6px 0 16px; }
.pod { position:relative; display:flex; flex-direction:column; align-items:center; gap:3px; text-align:center;
  background:linear-gradient(180deg, var(--ink2), var(--ink1)); border:1px solid var(--line);
  border-radius:12px 12px 0 0; padding:12px 8px 0; cursor:pointer; overflow:hidden; }
.pod-you { border-color:rgba(92,201,140,.5); }
.pod-medal { font-size:22px; line-height:1; }
.pod-name { font-weight:700; font-size:13px; color:var(--chalk); max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.pod-bal { font-family:var(--disp); font-size:18px; color:var(--chalk); letter-spacing:.02em; }
.pod-pl { font-size:11.5px; font-weight:700; }
.pod-pl.up { color:var(--grass); } .pod-pl.down { color:var(--clay); }
.pod-flame { display:inline-flex; align-items:center; gap:2px; font-size:10.5px; font-weight:800; color:var(--amber);
  background:rgba(242,193,78,.12); border:1px solid rgba(242,193,78,.3); padding:1px 6px; border-radius:999px; }
.pod-plinth { width:100%; margin-top:8px; display:flex; align-items:flex-start; justify-content:center;
  font-family:var(--disp); font-weight:700; color:rgba(255,255,255,.16); }
.pod-rank { font-size:26px; line-height:1; padding-top:4px; }
/* heights: champion tallest */
.pod-1 { order:2; } .pod-2 { order:1; } .pod-3 { order:3; }
.pod-1 .pod-plinth { height:64px; background:linear-gradient(180deg, rgba(242,193,78,.22), rgba(242,193,78,.04)); }
.pod-2 .pod-plinth { height:46px; background:linear-gradient(180deg, rgba(200,208,214,.16), transparent); }
.pod-3 .pod-plinth { height:34px; background:linear-gradient(180deg, rgba(197,123,80,.16), transparent); }
.pod-1 { border-color:rgba(242,193,78,.45); box-shadow:0 0 22px rgba(242,193,78,.10); }
.pod-1 .pod-bal { color:var(--amber); }
.pod-hist { margin-top:-8px; }
@media (max-width:360px){ .pod-name { font-size:12px; } .pod-bal { font-size:16px; } }

/* ---- Results night: the staged settlement reveal ---- */
.rn-scrim { position:fixed; inset:0; z-index:80; background:rgba(6,10,8,.82); backdrop-filter:blur(6px);
  display:flex; align-items:center; justify-content:center; padding:20px; animation:rnfade .3s ease; }
@keyframes rnfade { from { opacity:0; } to { opacity:1; } }
.rn-sheet { width:100%; max-width:440px; max-height:88vh; overflow-y:auto; background:var(--ink1);
  border:1px solid var(--line); border-radius:18px; padding:20px 18px; box-shadow:0 24px 70px rgba(0,0,0,.6); }
.rn-head { text-align:center; margin-bottom:16px; }
.rn-eyebrow { display:block; font-size:11px; letter-spacing:.22em; text-transform:uppercase; color:var(--amber); }
.rn-match { display:block; font-family:var(--disp); font-size:22px; color:var(--chalk); margin-top:3px; }
.rn-tickets { display:flex; flex-direction:column; gap:2px; }
.rn-slot { min-height:2px; }
.rn-in { animation:rnflip .6s cubic-bezier(.2,.8,.25,1) both; transform-origin:top center; }
@keyframes rnflip {
  0% { opacity:0; transform:perspective(700px) rotateX(-82deg) translateY(-8px); }
  60% { opacity:1; transform:perspective(700px) rotateX(8deg); }
  100% { opacity:1; transform:perspective(700px) rotateX(0); } }
.rn-foot { text-align:center; margin-top:14px; animation:rnfade .5s ease; }
.rn-tally { display:flex; justify-content:space-between; align-items:baseline; padding:0 4px 8px;
  font-size:13px; color:var(--muted); }
.rn-delta.up { color:var(--grass); font-weight:800; } .rn-delta.down { color:var(--clay); font-weight:800; }
.rn-balance { font-family:var(--disp); font-size:40px; color:var(--chalk); letter-spacing:.02em; line-height:1; margin-bottom:14px; }
.rn-balance small { font-size:14px; color:var(--muted); margin-left:6px; }
.rn-foot .primary-btn { width:100%; }



.group-invite { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;
  background:rgba(92,201,140,.08); border:1px solid rgba(92,201,140,.3); border-radius:11px; padding:10px 13px; margin-bottom:10px; font-size:13px; color:var(--chalk); }
.gi-btns { display:inline-flex; gap:7px; }
.group-chips { display:flex; gap:7px; flex-wrap:wrap; margin-bottom:11px; }
.chip-new { color:var(--muted); border-style:dashed; }
.group-panel { border:1px solid var(--line); border-radius:11px; padding:11px 13px; margin-bottom:12px; background:var(--ink2);
  display:flex; flex-direction:column; gap:9px; }
.group-active { flex-direction:row; align-items:center; justify-content:space-between; flex-wrap:wrap; }

/* tabbar */
.tabbar { position:fixed; bottom:0; left:0; right:0; width:100%; max-width:none;
  display:grid; background:#0b1310f5; border-top:1px solid var(--line);
  backdrop-filter:blur(10px); z-index:30; }
.tab { display:flex; flex-direction:column; align-items:center; gap:2px; padding:8px 0 calc(8px + env(safe-area-inset-bottom));
  background:transparent; border:none; color:var(--muted); font-size:9.5px; font-weight:500;
  min-width:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.tab svg { width:19px; height:19px; }
@media (max-width:340px){ .tab { font-size:8.5px; } .tab svg { width:18px; height:18px; } }
.tab-on { color:var(--amber); }

/* slip fab */
.slip-fab { position:fixed; bottom:72px; left:50%; transform:translateX(-50%); z-index:35;
  display:flex; align-items:center; gap:9px; background:var(--amber); color:#1a1206; border:none;
  padding:11px 16px; border-radius:999px; font-weight:600; font-size:14px; box-shadow:0 6px 22px rgba(0,0,0,.45); }
.slip-fab-odds { font-family:var(--disp); font-weight:700; background:#1a1206; color:var(--amber);
  padding:2px 9px; border-radius:999px; font-variant-numeric:tabular-nums; }

/* slip + sheets */
.scrim { position:fixed; inset:0; background:rgba(4,8,6,.6); z-index:40; }
.slip { position:fixed; bottom:0; left:50%; transform:translateX(-50%); width:100%; max-width:480px; z-index:45;
  background:var(--ink2); border:1px solid var(--line); border-bottom:none;
  border-radius:20px 20px 0 0; padding:16px 16px calc(20px + env(safe-area-inset-bottom));
  display:flex; flex-direction:column; gap:11px; max-height:86vh; overflow-y:auto; }
.slip-head { display:flex; align-items:center; justify-content:space-between; }
.slip-title { display:inline-flex; align-items:center; gap:7px; font-family:var(--disp); font-weight:700; font-size:19px; letter-spacing:.04em; }
.slip-match { display:block; font-size:11px; color:var(--muted); margin-top:1px; }
.slip-mode { font-size:12px; color:var(--amber); background:rgba(242,193,78,.1); border:1px solid var(--line); padding:7px 10px; border-radius:8px; }
.slip-legs { display:flex; flex-direction:column; gap:7px; }
.leg { display:flex; align-items:center; gap:10px; background:var(--ink3); border:1px solid var(--line); border-radius:10px; padding:10px 11px; }
.leg-info { flex:1; display:flex; flex-direction:column; gap:2px; }
.leg-name { font-size:14px; font-weight:600; }
.leg-mk { font-size:11.5px; color:var(--muted); }
.leg-odds { font-family:var(--disp); font-weight:700; font-size:17px; font-variant-numeric:tabular-nums; }
.leg-x { width:26px; height:26px; display:grid; place-items:center; background:var(--ink2); border:1px solid var(--line); border-radius:7px; color:var(--muted); }
.warn { font-size:12px; color:var(--amber); background:rgba(242,193,78,.09); border:1px solid rgba(242,193,78,.25); border-radius:8px; padding:9px 11px; line-height:1.4; }

.stake-row { display:flex; align-items:center; justify-content:space-between; margin-top:2px; }
.stake-row > span { font-size:13px; color:var(--muted); }
.stake-input { display:flex; align-items:center; gap:6px; background:var(--ink3); border:1px solid var(--line); border-radius:10px; padding:8px 12px; }
.stake-input input { width:84px; background:transparent; border:none; color:var(--chalk); font-family:var(--disp); font-weight:700; font-size:20px; text-align:right; outline:none; font-variant-numeric:tabular-nums; }
.stake-input span { font-size:12px; color:var(--muted); }
.quick { display:flex; gap:7px; }
.quick button { flex:1; background:var(--ink3); border:1px solid var(--line); color:var(--chalk); padding:8px; border-radius:8px; font-size:13px; font-weight:500; }

.payout-row { display:flex; justify-content:space-between; align-items:flex-end; background:var(--ink3); border:1px solid var(--line); border-radius:11px; padding:12px 13px; }
.po-label { display:block; font-size:10px; letter-spacing:.1em; text-transform:uppercase; color:var(--muted); margin-bottom:3px; }
.po-odds { font-family:var(--disp); font-weight:700; font-size:20px; font-variant-numeric:tabular-nums; }
.po-right { text-align:right; }
.po-amt { font-family:var(--disp); font-weight:700; font-size:24px; color:var(--amber); font-variant-numeric:tabular-nums; }
.place-btn { background:var(--grass); color:#06170d; border:none; border-radius:12px; padding:15px; font-weight:700; font-size:16px; letter-spacing:.01em; }
.place-btn:disabled { opacity:.4; }

/* sliders */
.slider-row { display:flex; flex-direction:column; gap:7px; }
.slider-top { display:flex; justify-content:space-between; align-items:baseline; font-size:13px; font-weight:500; }
.slider-hint { font-size:11px; color:var(--muted); font-weight:400; }
.slider-row input[type=range] { width:100%; accent-color:var(--amber); }

.empty { text-align:center; padding:70px 30px; color:var(--muted); display:flex; flex-direction:column; align-items:center; gap:10px; }
.empty h3 { font-family:var(--disp); font-size:21px; color:var(--chalk); letter-spacing:.02em; }
.empty p { font-size:13px; line-height:1.5; max-width:260px; }

/* custom line builder */
.custom { margin-top:10px; border-top:1px dashed var(--line); padding-top:10px; }
.custom-toggle { display:inline-flex; align-items:center; gap:6px; background:transparent; border:none;
  color:var(--amber); font-size:12.5px; font-weight:500; padding:2px 0; }
.custom-body { display:flex; flex-direction:column; gap:9px; margin-top:9px; }
.custom-markets { display:flex; flex-wrap:wrap; gap:6px; }
.cm { background:var(--ink3); border:1px solid var(--line); color:var(--muted); padding:6px 11px;
  border-radius:999px; font-size:12px; font-weight:500; }
.cm-on { background:var(--grass); color:#06170d; border-color:var(--grass); }
.line-stepper { display:flex; align-items:center; gap:10px; background:var(--ink3); border:1px solid var(--line);
  border-radius:11px; padding:7px 10px; }
.line-stepper > button { width:38px; height:38px; border-radius:9px; background:var(--ink2); border:1px solid var(--line);
  color:var(--chalk); font-family:var(--disp); font-size:24px; line-height:1; }
.line-val { flex:1; text-align:center; display:flex; flex-direction:column; gap:1px; }
.line-val span { font-family:var(--disp); font-weight:700; font-size:26px; line-height:1; font-variant-numeric:tabular-nums; }
.line-val small { font-size:10px; letter-spacing:.1em; text-transform:uppercase; color:var(--muted); }
.custom-odds { display:grid; grid-template-columns:1fr 1fr; gap:7px; }

/* player crud */
.icon-btn { margin-left:auto; width:30px; height:30px; display:grid; place-items:center; background:var(--ink3);
  border:1px solid var(--line); border-radius:8px; color:var(--muted); }
.sq-games { margin-left:auto; }
.squad-card .sq-head .icon-btn { margin-left:8px; }
.danger-btn { display:inline-flex; align-items:center; justify-content:center; gap:7px; width:100%;
  background:transparent; border:1px solid rgba(226,104,63,.4); color:var(--clay); padding:13px;
  border-radius:11px; font-weight:600; font-size:14px; margin-top:8px; }
.danger-btn:disabled { opacity:.4; border-color:var(--line); color:var(--muted); }
.num-mini { width:80px; background:var(--ink3); border:1px solid var(--line); border-radius:8px; padding:8px 10px;
  color:var(--chalk); font-size:15px; text-align:right; outline:none; font-variant-numeric:tabular-nums; }
.num-mini:focus { border-color:var(--amber-deep); }

/* boot + sync */
.boot { min-height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; }
.boot-mark { font-family:var(--disp); font-weight:700; font-size:30px; letter-spacing:.16em; color:var(--amber); }
.boot-sub { font-size:12px; color:var(--muted); letter-spacing:.04em; }
.sync { font-size:9.5px; font-weight:600; letter-spacing:.1em; text-transform:uppercase; color:var(--muted);
  border:1px solid var(--line); border-radius:999px; padding:4px 8px; }
.sync-on { color:var(--grass); border-color:rgba(92,201,140,.3); }

/* moneyline */
.ml-card { border-color:rgba(242,193,78,.25); }
.ml-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:7px; }
.ml-btn { display:flex; flex-direction:column; align-items:center; gap:4px; background:var(--ink3); color:var(--chalk);
  border:1px solid var(--line); border-radius:10px; padding:11px 6px; }
.ml-label { font-size:12px; color:var(--muted); text-align:center; line-height:1.15; }
.ml-odds { font-family:var(--disp); font-weight:700; font-size:19px; font-variant-numeric:tabular-nums; }
.ml-on { background:var(--amber); border-color:var(--amber); }
.ml-on .ml-label { color:#5a4410; } .ml-on .ml-odds { color:#1a1206; }

/* two-team */
.team-head { font-family:var(--disp); font-weight:700; font-size:15px; letter-spacing:.12em; text-transform:uppercase;
  color:var(--grass); border-bottom:1px solid var(--line); padding:6px 2px 5px; margin-top:4px; }
.team-names { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
.assign-row { display:flex; align-items:center; gap:9px; background:var(--ink2); border:1px solid var(--line);
  border-radius:10px; padding:9px 11px; }
.assign-name { flex:1; font-size:14px; }
.assign-btns { display:flex; gap:5px; }
.ab { width:34px; height:34px; border-radius:8px; background:var(--ink3); border:1px solid var(--line);
  color:var(--muted); font-family:var(--disp); font-weight:700; font-size:15px; }
.ab-a { background:var(--grass); color:#06170d; border-color:var(--grass); }
.ab-b { background:var(--amber); color:#1a1206; border-color:var(--amber); }
.score-line { display:flex; align-items:center; gap:9px; justify-content:center; background:var(--ink2);
  border:1px solid var(--line); border-radius:11px; padding:11px; font-family:var(--disp); font-weight:700; font-size:18px; }
.score-dash { color:var(--muted); }
.score-tag { margin-left:6px; font-family:var(--body); font-weight:500; font-size:11px; color:var(--amber);
  background:rgba(242,193,78,.1); padding:3px 8px; border-radius:6px; }

/* board bar + add bettor */
.board-bar { display:flex; align-items:center; justify-content:space-between; }
.add-bettor { display:flex; gap:8px; }
.add-bettor .finput { flex:1; }

/* settings segmented */
.seg { display:grid; grid-template-columns:1fr 1fr 1fr; gap:6px; }
.seg-btn { display:flex; flex-direction:column; align-items:center; gap:2px; background:var(--ink3);
  border:1px solid var(--line); color:var(--chalk); padding:9px 4px; border-radius:9px; }
.seg-btn strong { font-size:13px; } .seg-btn small { font-size:9.5px; color:var(--muted); }
.seg-on { border-color:var(--amber); background:rgba(242,193,78,.1); }
.seg-on strong { color:var(--amber); }

/* bet slip as a floating corner panel (no scrim — rest of screen stays live) */
.slip-panel { position:fixed; right:10px; bottom:80px; z-index:45;
  width:min(360px, calc(100% - 20px)); max-height:72vh; overflow-y:auto;
  background:var(--ink2); border:1px solid var(--line); border-radius:16px;
  padding:14px; display:flex; flex-direction:column; gap:11px;
  box-shadow:0 16px 44px rgba(0,0,0,.6); }

/* saved player stats */
.stat-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:7px; }
.stat-chip { background:var(--ink3); border:1px solid var(--line); border-radius:9px; padding:8px 9px;
  display:flex; flex-direction:column; gap:1px; }
.stat-mk { font-size:9.5px; letter-spacing:.06em; text-transform:uppercase; color:var(--muted); }
.stat-tot { font-family:var(--disp); font-weight:700; font-size:22px; line-height:1; font-variant-numeric:tabular-nums; }
.stat-avg { font-size:10px; color:var(--muted); }

/* activity ticker */
.ticker { display:flex; align-items:center; gap:10px;
  background:#0b1310; border-bottom:1px solid var(--line); padding:7px 12px; overflow:hidden; }
.ticker-ico { flex-shrink:0; display:inline-flex; align-items:center; gap:4px; font-family:var(--disp);
  font-weight:700; font-size:11px; letter-spacing:.12em; color:var(--clay); }
.ticker-ico svg { animation:pulse 1.4s ease-in-out infinite; }
@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.3} }
.ticker-wrap { flex:1; overflow:hidden; }
.ticker-track { display:inline-flex; white-space:nowrap; animation:marquee 32s linear infinite; }
.ticker:hover .ticker-track { animation-play-state:paused; }
@keyframes marquee { from{transform:translateX(0)} to{transform:translateX(-50%)} }
.tick { font-size:12px; color:var(--muted); display:inline-flex; align-items:center; }
.tick-dot { font-style:normal; margin:0 14px; color:var(--line); }
.ti-win { color:var(--grass); font-weight:500; }
.ti-lost { color:var(--clay); }
.ti-void { color:var(--amber-deep); }

/* confetti */
.confetti { position:fixed; inset:0; pointer-events:none; z-index:60; overflow:hidden; }
/* gold coin shower */
.coins { position:fixed; inset:0; pointer-events:none; z-index:61; overflow:hidden; }
.coin { position:absolute; top:-40px; border-radius:50%; display:flex; align-items:center; justify-content:center;
  background:radial-gradient(circle at 35% 30%, #ffe9a8, #f2c14e 55%, #d99a2b 100%);
  box-shadow: inset 0 0 0 2px rgba(176,120,28,.85), inset 0 -3px 5px rgba(176,120,28,.4), 0 2px 5px rgba(0,0,0,.35);
  color:rgba(140,96,20,.8); font-size:10px; line-height:1;
  animation-name: coinfall; animation-timing-function: cubic-bezier(.4,.05,.6,1); animation-fill-mode: forwards; will-change: transform, opacity; }
@keyframes coinfall {
  0%   { transform: translateY(0) translateX(0) rotateZ(0) rotateY(0); opacity:0; }
  8%   { opacity:1; }
  90%  { opacity:1; }
  100% { transform: translateY(112vh) translateX(var(--drift)) rotateZ(var(--spin)) rotateY(720deg); opacity:.9; }
}
@media (prefers-reduced-motion: reduce) { .coins, .confetti { display:none; } }
.confetto { position:absolute; top:-14px; border-radius:2px; animation:drop linear forwards; }
@keyframes drop { to { transform:translateY(106vh) translateX(var(--dx)) rotate(var(--rot)); opacity:.15; } }

/* parlay-o-meter */
.pmeter { border:1px solid var(--line); border-radius:10px; padding:9px 11px; display:flex; flex-direction:column; gap:7px; }
.pmeter-top { display:flex; justify-content:space-between; align-items:center; font-size:12.5px; font-weight:600; }
.pmeter-top > span:first-child { display:inline-flex; align-items:center; gap:6px; }
.pmeter-top > span:last-child { font-size:11px; color:var(--muted); font-weight:500; }
.pmeter-bar { height:6px; border-radius:999px; background:var(--ink); overflow:hidden; }
.pmeter-bar > div { height:100%; border-radius:999px; transition:width .3s ease; }
.pmeter.p1 { border-color:rgba(242,193,78,.35); } .pmeter.p1 .pmeter-top { color:var(--amber); } .pmeter.p1 .pmeter-bar>div { background:var(--amber); }
.pmeter.p2 { border-color:rgba(217,154,43,.4); } .pmeter.p2 .pmeter-top { color:var(--amber-deep); } .pmeter.p2 .pmeter-bar>div { background:var(--amber-deep); }
.pmeter.p3 { border-color:rgba(226,104,63,.45); } .pmeter.p3 .pmeter-top { color:var(--clay); } .pmeter.p3 .pmeter-bar>div { background:var(--clay); }
.pmeter.p4 { border-color:rgba(226,104,63,.7); background:rgba(226,104,63,.08); } .pmeter.p4 .pmeter-top { color:#ff7a4d; } .pmeter.p4 .pmeter-bar>div { background:linear-gradient(90deg,var(--clay),#ff9a3d); }

/* hot/cold form badge */
.heat { display:inline-flex; align-items:center; gap:3px; font-size:10px; font-weight:700; letter-spacing:.04em;
  text-transform:uppercase; padding:3px 7px; border-radius:6px; }
.heat.hot { color:#ff8a4d; background:rgba(226,104,63,.14); }
.heat.cold { color:#7db8ff; background:rgba(125,184,255,.14); }
.pcard-head .heat, .sq-head .heat { margin-left:6px; }

/* desktop: nav rail + full-bleed content */
@media (min-width:880px) {
  .app { padding-left:236px; }
  .app-plain { padding-left:0; }
  .tabbar { display:none; }
  .rail { display:flex; flex-direction:column; gap:5px; position:fixed; left:0; top:0; bottom:0; width:236px;
    background:#0a120f; border-right:1px solid var(--line); padding:20px 16px; z-index:50; }
  .rail-brand { font-family:var(--disp); font-weight:700; letter-spacing:.14em; font-size:20px; color:var(--amber); padding:4px 12px 18px; }
  .rbtn { display:flex; align-items:center; gap:12px; padding:12px 14px; border-radius:10px; background:transparent;
    border:none; color:var(--muted); font-size:14.5px; font-weight:500; text-align:left; }
  .rbtn:hover { background:var(--ink2); color:var(--chalk); }
  .rbtn.on { background:var(--ink3); color:var(--amber); }
  .rail-foot { margin-top:auto; font-size:10px; letter-spacing:.1em; text-transform:uppercase; color:var(--muted); padding:10px 12px; }
  .hdr > *, .ticker { max-width:1180px; margin-left:auto; margin-right:auto; width:100%; }
  .view { max-width:1180px; margin:0 auto; }
  .main { padding-bottom:30px; }
  .slip-panel { right:28px; bottom:28px; width:380px; max-height:78vh; }
  .slip-fab { left:auto; right:28px; transform:none; }
}

/* sport switch */
.sportbar { display:flex; gap:6px; padding:10px 16px 0; }
.sportbtn { flex:1; background:var(--ink2); border:1px solid var(--line); color:var(--muted);
  padding:9px; border-radius:10px; font-family:var(--disp); font-weight:600; font-size:15px; letter-spacing:.04em; }
.sportbtn.on { background:var(--grass); color:#06170d; border-color:var(--grass); }
.ml-grid.ml-2 { grid-template-columns:1fr 1fr; }

/* daily bonus toast */
.toast { position:fixed; top:14px; left:50%; transform:translateX(-50%); z-index:70;
  display:inline-flex; align-items:center; gap:8px; background:var(--grass); color:#06170d;
  padding:11px 16px; border-radius:999px; font-weight:600; font-size:13.5px;
  box-shadow:0 8px 26px rgba(0,0,0,.5); animation:toastin .3s ease; max-width:calc(100% - 24px); }
@keyframes toastin { from{opacity:0; transform:translate(-50%,-10px);} to{opacity:1; transform:translate(-50%,0);} }
.toast-err { background:var(--clay); color:#1c0d07; }

/* clear-all */
.slip-head-btns { display:flex; align-items:center; gap:8px; }
.clear-btn { background:transparent; border:1px solid var(--line); color:var(--muted);
  font-size:12px; font-weight:500; padding:6px 10px; border-radius:8px; }
.clear-btn:hover { color:var(--clay); border-color:rgba(226,104,63,.4); }

/* either builder */
.either-card { border-color:rgba(125,184,255,.22); }
.either-body { display:flex; flex-direction:column; gap:10px; margin-top:10px; }
.either-picks { display:flex; flex-wrap:wrap; gap:6px; }
.epick { display:inline-flex; align-items:center; gap:6px; background:var(--ink3); border:1px solid var(--line);
  color:var(--chalk); padding:7px 11px; border-radius:999px; font-size:13px; }
.epick-on { background:#7db8ff; color:#06121f; border-color:#7db8ff; }
.epick-on .pos-tag { background:rgba(6,18,31,.18); color:#06121f; border-color:transparent; }
.either-add { display:flex; align-items:center; justify-content:space-between; gap:10px;
  background:var(--ink3); border:1px solid var(--line); border-radius:10px; padding:11px 13px;
  color:var(--chalk); font-size:13.5px; font-weight:500; text-align:left; }
.either-on { background:var(--amber); border-color:var(--amber); color:#1a1206; }
.either-odds { font-family:var(--disp); font-weight:700; font-size:18px; font-variant-numeric:tabular-nums; }

/* auth / login */
.whoami { display:inline-flex; align-items:center; gap:5px; background:var(--ink3); border:1px solid var(--line);
  color:var(--chalk); font-weight:600; font-size:13px; padding:7px 11px; border-radius:999px; max-width:140px; }
.whoami svg { color:var(--amber); flex-shrink:0; }
.auth { min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px; }
.auth-card { width:100%; max-width:380px; background:var(--ink2); border:1px solid var(--line);
  border-radius:18px; padding:26px 22px; box-shadow:0 18px 50px rgba(0,0,0,.5); }
.auth-brand { font-family:var(--disp); font-weight:700; letter-spacing:.16em; font-size:30px; color:var(--amber); text-align:center; }
.auth-tag { text-align:center; font-size:10.5px; letter-spacing:.14em; text-transform:uppercase; color:var(--muted); margin-top:4px; }
.auth-tabs { display:flex; gap:6px; margin:22px 0 16px; background:var(--ink); border:1px solid var(--line); border-radius:11px; padding:4px; }
.auth-tab { flex:1; background:transparent; border:none; color:var(--muted); font-weight:600; font-size:13.5px; padding:9px; border-radius:8px; }
.auth-tab.on { background:var(--ink3); color:var(--amber); }
.auth-body { display:flex; flex-direction:column; gap:10px; }
.auth-list { display:flex; flex-direction:column; gap:7px; }
.auth-user { display:flex; align-items:center; gap:11px; background:var(--ink3); border:1px solid var(--line);
  border-radius:11px; padding:11px 13px; color:var(--chalk); }
.auth-user:hover { border-color:var(--amber-deep); }
.auth-av { width:30px; height:30px; border-radius:999px; display:grid; place-items:center; flex-shrink:0;
  background:var(--amber); color:#1a1206; font-family:var(--disp); font-weight:700; font-size:15px; }
.auth-uname { font-weight:600; font-size:14px; flex:1; text-align:left; }
.auth-ubal { font-size:11.5px; color:var(--muted); font-variant-numeric:tabular-nums; }
.auth-user svg { color:var(--muted); }
.auth-pin { letter-spacing:.4em; }
.auth-btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; margin-top:4px;
  background:var(--amber); color:#1a1206; border:none; border-radius:11px; padding:13px; font-weight:600; font-size:14.5px; }
.auth-btn:disabled { opacity:.4; }
.auth-err { color:var(--clay); font-size:12.5px; margin:2px 0 0; }
.auth-link { display:inline-flex; align-items:center; gap:5px; align-self:flex-start; background:transparent; border:none; color:var(--muted); font-size:12.5px; padding:0; }
.auth-hi { font-size:15px; margin:6px 0; }

.lock-badge.soft { color:var(--muted); }
.settle-toggle { display:flex; align-items:center; justify-content:space-between; gap:10px;
  background:var(--ink2); border:1px solid var(--line); border-radius:10px; padding:9px 12px; font-size:12.5px; color:var(--muted); }
.confirm-bar { background:var(--ink2); border:1px solid rgba(242,193,78,.3); border-radius:12px; padding:13px; margin-top:6px; }
.confirm-bar p { margin:0 0 10px; font-size:13.5px; }
.confirm-btns { display:flex; gap:8px; }
.confirm-btns > button { flex:1; }
.warn-block { color:var(--clay); border-color:rgba(226,104,63,.4); background:rgba(226,104,63,.08); }
.warn-corr { display:flex; align-items:flex-start; gap:7px; color:var(--grass); border-color:rgba(92,201,140,.3); background:rgba(92,201,140,.08); }
.warn-corr svg { flex-shrink:0; margin-top:1px; }

/* super boost */
.boost-card { background:linear-gradient(135deg, rgba(242,193,78,.14), rgba(226,104,63,.10)), var(--ink2);
  border:1px solid rgba(242,193,78,.4); border-radius:14px; padding:14px; display:flex; flex-direction:column; gap:11px; }
.boost-done { opacity:.7; }
.boost-head { display:flex; align-items:center; justify-content:space-between; }
.boost-tag { display:inline-flex; align-items:center; gap:6px; font-family:var(--disp); font-weight:700;
  font-size:14px; letter-spacing:.08em; text-transform:uppercase; color:var(--amber); }
.boost-claimed { display:inline-flex; align-items:center; gap:4px; font-size:11px; color:var(--grass); }
.boost-bet { display:flex; align-items:center; justify-content:space-between; gap:12px;
  background:var(--ink); border:1px solid var(--line); border-radius:11px; padding:11px 13px; }
.boost-player { font-weight:700; font-size:16px; }
.boost-mk { font-size:12px; color:var(--muted); margin-top:2px; }
.boost-odds { display:flex; align-items:baseline; gap:9px; flex-shrink:0; }
.boost-was { font-size:13px; color:var(--muted); text-decoration:line-through; font-variant-numeric:tabular-nums; }
.boost-now { font-family:var(--disp); font-weight:700; font-size:24px; color:var(--amber); font-variant-numeric:tabular-nums; }
.boost-action { display:flex; gap:8px; }
.boost-action .stake-input { flex:0 0 auto; }
.boost-btn { flex:1; background:var(--amber); color:#1a1206; border:none; border-radius:10px; padding:12px; font-weight:700; font-size:14px; }
.boost-btn:disabled { opacity:.4; }
.boost-note { font-size:12px; color:var(--muted); margin:0; }

/* seasons */
.season-bar { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; }
.season-sub { display:block; font-size:11.5px; color:var(--muted); margin-top:2px; }
.wide-ghost { width:100%; justify-content:center; }
.hist-wrap { display:flex; flex-direction:column; gap:6px; }
.hist-season { display:flex; align-items:center; gap:10px; background:var(--ink2); border:1px solid var(--line);
  border-radius:10px; padding:9px 12px; font-size:13px; }
.hist-num { color:var(--muted); min-width:74px; }
.hist-champ { display:inline-flex; align-items:center; gap:5px; font-weight:600; flex:1; }
.hist-champ svg { color:var(--amber); }
.hist-bal { font-variant-numeric:tabular-nums; color:var(--muted); }

/* team & match markets */
.tm-rows { display:flex; flex-direction:column; gap:7px; }
.tm-row { display:flex; align-items:center; justify-content:space-between; gap:10px; }
.tm-label { font-size:13px; color:var(--chalk); }
.tm-btns { display:flex; gap:6px; }
.tm-btn { display:flex; flex-direction:column; align-items:center; gap:1px; background:var(--ink3); border:1px solid var(--line);
  border-radius:9px; padding:7px 12px; color:var(--muted); font-size:11px; min-width:64px; }
.tm-btn .tm-odds { font-family:var(--disp); font-weight:700; font-size:15px; color:var(--chalk); font-variant-numeric:tabular-nums; }
.tm-on { background:var(--amber); border-color:var(--amber); color:#1a1206; }
.tm-on .tm-odds { color:#1a1206; }
.cs-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:6px; }
.cs-btn { display:flex; flex-direction:column; align-items:center; gap:2px; background:var(--ink3); border:1px solid var(--line);
  border-radius:9px; padding:8px 4px; color:var(--chalk); }
.cs-score { font-family:var(--disp); font-weight:700; font-size:15px; }
.cs-odds { font-size:11px; color:var(--muted); font-variant-numeric:tabular-nums; }
.cs-on { background:var(--amber); border-color:var(--amber); color:#1a1206; }
.cs-on .cs-odds { color:#3a2a08; }

/* squad subtabs + team rosters */
.subtabs { display:flex; gap:6px; background:var(--ink); border:1px solid var(--line); border-radius:11px; padding:4px; }
.subtab { flex:1; background:transparent; border:none; color:var(--muted); font-weight:600; font-size:13.5px; padding:9px; border-radius:8px; }
.subtab.on { background:var(--ink3); color:var(--amber); }
.team-roster { display:flex; flex-wrap:wrap; gap:6px; margin-top:4px; }
.team-rec { display:flex; align-items:center; gap:7px; flex-wrap:wrap; font-size:12.5px; color:var(--muted); margin:6px 0 2px; }
.team-rec-wl { font-family:var(--disp); font-weight:700; font-size:14px; color:var(--chalk); letter-spacing:.02em; }
.team-rec-dot { opacity:.5; }
.team-rec-empty { font-style:italic; }
.roster-chip { display:inline-flex; align-items:center; gap:5px; background:var(--ink3); border:1px solid var(--line);
  border-radius:999px; padding:5px 10px; font-size:12.5px; }

/* typeable stat editor */
.stat-edit { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:9px 2px; border-bottom:1px solid var(--line); }
.stat-edit:last-of-type { border-bottom:none; }
.stat-edit-label { display:flex; flex-direction:column; gap:1px; }
.stat-edit-label span { font-size:14.5px; color:var(--chalk); }
.stat-edit-label small { font-size:11px; color:var(--muted); }
.stat-edit-ctrl { display:flex; align-items:center; gap:8px; }
.se-btn { width:38px; height:38px; border-radius:10px; border:1px solid var(--line); background:var(--ink3);
  color:var(--amber); font-size:22px; font-weight:700; line-height:1; display:flex; align-items:center; justify-content:center; flex:0 0 auto; }
.se-btn:active { background:var(--amber); color:#1a1206; }
.se-num { width:64px; height:38px; text-align:center; border-radius:10px; border:1px solid var(--line);
  background:var(--ink); color:var(--chalk); font-family:var(--disp); font-weight:700; font-size:19px; font-variant-numeric:tabular-nums; }
.se-num:focus { outline:2px solid var(--amber); border-color:var(--amber); }
/* bigger, type-friendly settlement fields */
.settle-field input { height:40px; font-size:17px; text-align:center; font-variant-numeric:tabular-nums; }

input[type=number]::-webkit-inner-spin-button { opacity:.3; }


/* ============ mobile refinement pass ============ */
/* never let anything push the page sideways */
* { -webkit-tap-highlight-color:transparent; }
img, svg, .ticket { max-width:100%; }

@media (max-width:560px){
  /* stat entry: three columns is too tight on a phone -> two */
  .settle-grid { grid-template-columns:1fr 1fr; gap:9px; }
  .lam-row { grid-template-columns:1fr 1fr 1fr; }         /* keep (read-only, small) */

  /* comfortable minimum tap targets (Apple/Google ~44px) */
  .chip, .sp-chip, .ghost-btn, .tail-btn, .cat-chips .chip { min-height:38px; }
  .tab { min-height:52px; }
  .odds-btn { min-height:52px; }             /* the thing people tap most */
  .rbtn { min-height:44px; }

  /* content breathing room + not hugging the notch edges */
  .view { padding-left:max(13px, env(safe-area-inset-left)); padding-right:max(13px, env(safe-area-inset-right)); }

  /* headers/figures shrink a touch so long names don't wrap awkwardly */
  .pcard-name { font-size:15px; }
  .rn-balance { font-size:34px; }
  .pod-name { max-width:100%; }

  /* the slip sheet should use full width on a phone */
  .slip { max-width:none; left:0; right:0; transform:none; border-radius:18px 18px 0 0; }
  .slip-fab { bottom:calc(70px + env(safe-area-inset-bottom)); }

  /* larger, easier chip rail in the stake picker */
  .sp-chip { padding:8px 13px; font-size:13px; }
  .sp-compact .sp-chip { padding:7px 11px; font-size:12px; }
}

/* honor reduced-motion: kill the flips/sweeps for people who ask for it */

/* ---- Stats tab ---- */
.stats-head h2 { margin:0 0 10px; }
.scope-chips { display:flex; gap:7px; flex-wrap:wrap; margin-bottom:6px; }
.super-grid { display:grid; grid-template-columns:1fr 1fr; gap:9px; margin:14px 0 16px; }
.super-card { background:var(--ink2); border:1px solid var(--line); border-radius:12px; padding:11px 12px;
  display:flex; flex-direction:column; gap:3px; }
.super-lbl { display:inline-flex; align-items:center; gap:5px; font-size:10.5px; letter-spacing:.08em;
  text-transform:uppercase; color:var(--muted); }
.super-lbl svg { color:var(--amber); }
.super-name { font-weight:700; color:var(--chalk); font-size:14px; }
.super-val { font-family:var(--disp); font-size:20px; color:var(--chalk); letter-spacing:.02em; }
.super-val.up { color:var(--grass); }
.stats-table { display:flex; flex-direction:column; gap:6px; }
.st-row { display:grid; grid-template-columns:1fr 42px 46px 52px 76px; align-items:center; gap:6px;
  font-size:13px; color:var(--chalk); }
.st-row > span:not(.st-name):not(.st-pl) { text-align:center; color:var(--muted); font-variant-numeric:tabular-nums; }
.st-head { font-size:10.5px; letter-spacing:.06em; text-transform:uppercase; color:var(--muted); padding:0 12px 2px; }
.st-head .st-pl, .st-head span { color:var(--muted); }
.st-card { background:var(--ink2); border:1px solid var(--line); border-radius:11px; overflow:hidden; }
.st-card > summary { list-style:none; cursor:pointer; padding:11px 12px; }
.st-card > summary::-webkit-details-marker { display:none; }
.st-name { font-weight:600; display:flex; align-items:center; gap:6px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.st-pl { text-align:right; font-weight:800; font-variant-numeric:tabular-nums; }
.st-pl.up { color:var(--grass); } .st-pl.down { color:var(--clay); }
.st-flame { display:inline-flex; align-items:center; gap:2px; font-size:10px; font-weight:800; color:var(--amber);
  background:rgba(242,193,78,.12); border:1px solid rgba(242,193,78,.3); padding:1px 5px; border-radius:999px; }
.st-detail { border-top:1px solid var(--line); padding:9px 12px; display:grid; grid-template-columns:1fr 1fr; gap:7px 14px; }
.st-detail div { display:flex; justify-content:space-between; gap:8px; font-size:12px; color:var(--muted); }
.st-detail strong { color:var(--chalk); font-weight:700; }
.scratch-panel { border-top:1px solid var(--line); padding:10px 12px; display:flex; flex-direction:column; gap:7px; }
.lineup-lbl { display:flex; align-items:center; gap:6px; margin:4px 0 0; font-size:10.5px; letter-spacing:.08em;
  text-transform:uppercase; color:var(--muted); }
.lineup-lbl svg { color:var(--amber); }
.add-pick { display:inline-flex; gap:4px; }
.gift-btn { align-self:flex-start; margin-bottom:9px; }
.gift-panel { border:1px solid rgba(242,193,78,.3); background:rgba(242,193,78,.06); border-radius:11px;
  padding:11px 12px; margin-bottom:10px; display:flex; flex-direction:column; gap:9px; }
.gift-panel .stakepick { align-items:flex-start; }
.gift-log { display:flex; flex-direction:column; gap:3px; margin-bottom:9px; }
.gift-line { font-size:11px; color:var(--muted); }
.past-wrap { margin-top:18px; }
.past-toggle { display:inline-flex; align-items:center; gap:7px; }
.past-list { display:flex; flex-direction:column; gap:8px; margin-top:11px; }
.past-card { background:var(--ink2); border:1px solid var(--line); border-radius:11px; overflow:hidden; }
.past-head { width:100%; display:flex; align-items:center; gap:8px; padding:11px 12px; text-align:left; background:none; border:none; }
.past-name { font-weight:600; color:var(--chalk); font-size:13.5px; flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.past-when { font-size:11px; color:var(--muted); white-space:nowrap; }
.past-body { border-top:1px solid var(--line); padding:11px 12px; display:flex; flex-direction:column; gap:9px; }
.past-score { display:flex; align-items:center; justify-content:center; gap:10px; font-size:14px; color:var(--muted); }
.past-score strong { font-family:var(--disp); font-size:26px; color:var(--chalk); }
.past-dash { color:var(--muted); }
.past-stats { display:flex; flex-direction:column; gap:6px; }
.past-stat-row { display:flex; justify-content:space-between; gap:12px; font-size:12.5px; }
.past-player { color:var(--chalk); font-weight:600; }
.past-entries { color:var(--muted); text-align:right; }
.unplay { border-top:1px solid var(--line); padding-top:9px; display:flex; flex-direction:column; gap:8px; align-items:flex-start; }
.past-bets { border-top:1px solid var(--line); padding-top:8px; margin:0; }
.st-row.pl-head { grid-template-columns:1fr 56px 52px 76px; }
.pl-pos { font-size:9.5px; font-weight:800; letter-spacing:.06em; color:var(--muted);
  background:var(--ink3); border-radius:5px; padding:1px 5px; margin-left:6px; }
@media (max-width:560px){
  .super-grid { grid-template-columns:1fr 1fr; }
  .st-row { grid-template-columns:1fr 36px 44px 46px 68px; font-size:12.5px; }
  .st-row.pl-head { grid-template-columns:1fr 50px 46px 68px; }
  .st-detail { grid-template-columns:1fr; }
}


/* ---- trophies ---- */
.trophy-wrap { margin-bottom:10px; }
.trophy-row { display:flex; gap:5px; flex-wrap:wrap; }
.trophy { font-size:15px; line-height:1; padding:4px 6px; border-radius:8px; background:rgba(242,193,78,.10);
  border:1px solid rgba(242,193,78,.28); }
.trophy-on { background:rgba(242,193,78,.24); border-color:var(--amber); }
.trophy-card { display:flex; align-items:flex-start; gap:9px; margin-top:7px; padding:9px 11px;
  background:var(--ink2); border:1px solid rgba(242,193,78,.3); border-radius:10px; position:relative; }
.trophy-card-icon { font-size:20px; line-height:1; }
.trophy-card-body { display:flex; flex-direction:column; gap:1px; }
.trophy-card-body strong { color:var(--amber); font-size:13px; }
.trophy-close { position:absolute; right:7px; top:5px; color:var(--muted); background:none; border:none; font-size:15px; }
.honours { display:flex; gap:12px; flex-wrap:wrap; font-size:12px; color:var(--muted); margin-top:8px; }
.honour strong { color:var(--chalk); }
.tr-season { margin-top:16px; }
.tr-season-head { font-family:var(--disp); font-size:17px; color:var(--amber); letter-spacing:.06em;
  border-bottom:1px solid var(--line); padding-bottom:5px; margin-bottom:10px; }
.tr-grid { display:grid; grid-template-columns:1fr 1fr; gap:9px; }
.tr-card { display:flex; gap:9px; align-items:flex-start; background:var(--ink2); border:1px solid var(--line);
  border-radius:11px; padding:10px 11px; }
.tr-mine { border-color:rgba(242,193,78,.45); background:rgba(242,193,78,.06); }
.tr-icon { font-size:20px; line-height:1; }
.tr-body { display:flex; flex-direction:column; gap:1px; min-width:0; }
.tr-award { font-size:10.5px; letter-spacing:.08em; text-transform:uppercase; color:var(--muted); }
.tr-winner { font-weight:700; color:var(--chalk); font-size:13.5px; }
.link-row { display:flex; align-items:center; gap:8px; margin:7px 0 2px; }
.link-select { flex:1; padding:6px 9px; font-size:13px; }
.mrow-when { display:flex; align-items:center; gap:6px; font-size:11.5px; color:var(--muted); margin:3px 0 2px; }
.mrow-when svg { color:var(--amber); }
.mrow-until { color:var(--grass); }
.tab-icon-wrap { position:relative; display:inline-flex; }
.tab-badge { position:absolute; top:-5px; right:-8px; min-width:15px; height:15px; padding:0 3px;
  border-radius:999px; background:var(--clay); color:#fff; font-size:9.5px; font-weight:800;
  display:flex; align-items:center; justify-content:center; line-height:1; }
.news-form { background:var(--ink2); border:1px solid var(--line); border-radius:12px; padding:12px;
  display:flex; flex-direction:column; gap:9px; margin-bottom:14px; }
.news-body { resize:vertical; font-family:var(--body); }
.news-attach { display:flex; gap:9px; flex-wrap:wrap; align-items:center; }
.news-attach select { flex:1; min-width:150px; }
.effect-row { display:flex; align-items:center; gap:6px; }
.effect-input { width:74px; text-align:right; }
.news-card { background:var(--ink2); border:1px solid var(--line); border-radius:12px; padding:12px; margin-bottom:10px; }
.news-old { opacity:.62; }
.news-top { display:flex; align-items:center; gap:8px; margin-bottom:5px; }
.news-new { font-size:9.5px; letter-spacing:.08em; text-transform:uppercase; font-weight:800; color:#fff;
  background:var(--clay); border-radius:999px; padding:2px 7px; }
.news-when { font-size:11px; color:var(--muted); margin-left:auto; }
.news-clear { color:var(--muted); background:none; border:none; }
.news-headline { font-family:var(--disp); font-size:19px; color:var(--chalk); letter-spacing:.02em; line-height:1.15; }
.news-body-text { font-size:13px; color:var(--muted); margin:6px 0 0; line-height:1.5; }
.news-effect { display:inline-flex; align-items:center; gap:5px; margin-top:9px; font-size:11.5px; font-weight:700;
  border-radius:999px; padding:4px 10px; }
.news-effect.down { color:var(--clay); background:rgba(226,104,63,.12); border:1px solid rgba(226,104,63,.32); }
.news-spent { display:block; margin-top:8px; }
.news-effect.up { color:var(--grass); background:rgba(92,201,140,.12); border:1px solid rgba(92,201,140,.32); }
.vote-clock { display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin:9px 0;
  background:rgba(92,201,140,.09); border:1px solid rgba(92,201,140,.3); border-radius:10px; padding:9px 12px; font-size:13px; color:var(--chalk); }
.vote-clock svg { color:var(--grass); }
.vote-clock-soon { background:rgba(226,104,63,.10); border-color:rgba(226,104,63,.35); }
.vote-clock-soon svg { color:var(--clay); }
.deadline-row { display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px; }
.deadline-row .finput { flex:1; min-width:170px; padding:7px 10px; }
.cer-top { text-align:center; margin-bottom:18px; }
.cer-title { display:block; font-family:var(--disp); font-size:30px; color:var(--amber); letter-spacing:.06em; margin-top:2px; }
.cer-act { margin-bottom:18px; }
.cer-act-head { display:flex; align-items:center; gap:8px; flex-wrap:wrap; border-bottom:1px solid var(--line); padding-bottom:6px; margin-bottom:10px; }
.cer-act-tag { font-size:9.5px; letter-spacing:.1em; text-transform:uppercase; font-weight:800; border-radius:999px; padding:2px 8px; }
.tag-stats { color:var(--chalk); background:rgba(243,239,226,.10); border:1px solid var(--line); }
.tag-voted { color:var(--grass); background:rgba(92,201,140,.12); border:1px solid rgba(92,201,140,.35); }
.tag-tots { color:var(--grass); background:rgba(92,201,140,.12); border:1px solid rgba(92,201,140,.35); }
.cer-act-title { font-family:var(--disp); font-size:19px; color:var(--chalk); letter-spacing:.04em; }
.cer-tots { display:grid; grid-template-columns:repeat(auto-fit,minmax(120px,1fr)); gap:9px; }
.cer-tots-slot { background:var(--ink2); border:1px solid rgba(92,201,140,.3); border-radius:11px; padding:10px;
  display:flex; flex-direction:column; gap:2px; }
.cer-summary { margin-bottom:10px; }
.mvp-block { border-top:1px solid var(--line); padding-top:9px; margin-top:9px; display:flex; flex-direction:column; gap:7px; }
.news-target { display:flex; align-items:center; gap:8px; }
.news-target select { flex:1; }
.reroll-btn { display:inline-flex; align-items:center; gap:4px; margin-left:auto; font-size:10.5px; font-weight:700;
  color:var(--muted); background:none; border:1px solid var(--line); border-radius:999px; padding:3px 9px; }
.reroll-btn:active { color:var(--amber); border-color:var(--amber); }
.motm-won { display:flex; align-items:center; gap:9px; background:rgba(242,193,78,.10);
  border:1px solid rgba(242,193,78,.35); border-radius:10px; padding:10px 12px; }
.motm-won svg { color:var(--amber); }
.motm-name { font-family:var(--disp); font-size:19px; color:var(--chalk); }
.mvp-count { margin-left:5px; font-size:10px; font-weight:800; color:var(--amber);
  background:rgba(242,193,78,.15); border-radius:999px; padding:1px 5px; }
.epick-used { opacity:.3; text-decoration:line-through; }
.toty-toggle { display:flex; align-items:flex-start; gap:9px; font-size:12.5px; color:var(--chalk);
  background:rgba(242,193,78,.08); border:1px solid rgba(242,193,78,.3); border-radius:10px; padding:10px 12px; margin:8px 0; cursor:pointer; }
.toty-toggle input { accent-color:var(--amber); width:16px; height:16px; margin-top:1px; flex-shrink:0; }
.toty-card { background:linear-gradient(180deg, rgba(242,193,78,.12), transparent); border-color:rgba(242,193,78,.45); }
.toty-card .tots-title { color:var(--amber); }
.tots-head { margin:20px 0 10px; }
.tots-head h3 { margin:0 0 3px; font-family:var(--disp); font-size:19px; color:var(--amber); letter-spacing:.05em; }
.tots-card { background:linear-gradient(180deg, rgba(92,201,140,.09), transparent);
  border:1px solid rgba(92,201,140,.3); border-radius:12px; padding:12px; margin-bottom:12px; }
.tots-title { font-size:10.5px; letter-spacing:.14em; text-transform:uppercase; color:var(--grass); margin-bottom:9px; }
.tots-lineup { display:grid; grid-template-columns:repeat(auto-fit, minmax(120px, 1fr)); gap:9px; }
.tots-slot { display:flex; flex-direction:column; gap:1px; background:var(--ink2); border:1px solid var(--line);
  border-radius:10px; padding:9px 10px; }
.tots-pos { font-size:10px; letter-spacing:.08em; text-transform:uppercase; color:var(--muted); }
.tots-name { font-family:var(--disp); font-size:17px; color:var(--chalk); }
.career-assists { text-align:center; color:var(--muted); font-variant-numeric:tabular-nums; }
.st-head .career-assists { color:var(--muted); }
.career-row { background:none; border:none; width:100%; text-align:left; padding:11px 12px; cursor:pointer; }
.career-row:active { opacity:.7; }
.career-season { border-top:1px solid var(--line); padding-top:9px; margin-top:9px; }
.career-season:first-child { border-top:none; padding-top:0; margin-top:0; }
.career-head { font-size:12px; color:var(--amber); font-weight:700; margin-bottom:6px; }
.career-total { border-top:2px solid rgba(242,193,78,.35); }
.career-total .career-head { color:var(--chalk); }
.name-season { background:none; border:none; color:var(--muted); margin-left:6px; vertical-align:-1px; }
.row-tap { width:100%; background:none; border:none; text-align:left; padding:5px 0; cursor:pointer; display:flex; justify-content:space-between; gap:12px; }
.row-tap:active { opacity:.6; }
.ps-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(96px,1fr)); gap:8px; margin-top:8px; }
.ps-stat { background:var(--ink1); border:1px solid var(--line); border-radius:9px; padding:8px 9px; display:flex; flex-direction:column; gap:1px; }
.ps-label { font-size:9.5px; letter-spacing:.06em; text-transform:uppercase; color:var(--muted); }
.ps-tot { font-family:var(--disp); font-size:20px; color:var(--chalk); }
.ps-avg { font-size:10.5px; color:var(--muted); }
.team-card-tappable { cursor:pointer; }
.team-squad { display:flex; flex-wrap:wrap; gap:6px; margin:10px 0 14px; }
.team-overall { display:grid; grid-template-columns:repeat(5,1fr); gap:7px; margin-bottom:16px; }
.to-line { background:var(--ink2); border:1px solid var(--line); border-radius:10px; padding:9px 6px; text-align:center;
  display:flex; flex-direction:column; gap:1px; }
.to-line strong { font-family:var(--disp); font-size:20px; color:var(--chalk); }
.to-line span { font-size:9.5px; letter-spacing:.06em; text-transform:uppercase; color:var(--muted); }
.team-block { background:var(--ink2); border:1px solid var(--line); border-radius:12px; padding:11px 12px; margin-bottom:10px; }
.team-results { display:flex; flex-direction:column; gap:5px; margin-top:9px; }
.team-result { display:grid; grid-template-columns:1fr auto auto; gap:10px; align-items:baseline; font-size:13px;
  border-left:3px solid var(--line); padding:4px 0 4px 9px; }
.tr-win { border-left-color:var(--grass); } .tr-loss { border-left-color:var(--clay); } .tr-draw { border-left-color:var(--muted); }
.tres-name { color:var(--chalk); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tres-score { font-family:var(--disp); font-size:15px; color:var(--chalk); }
.tres-when { font-size:11px; color:var(--muted); min-width:52px; text-align:right; }
.turnout { background:var(--ink2); border:1px solid var(--line); border-radius:9px; padding:8px 11px; margin:8px 0; }
@media (max-width:560px){ .team-overall { grid-template-columns:repeat(3,1fr); } }
.final-table { background:var(--ink2); border:1px solid var(--line); border-radius:12px; padding:11px 12px; margin:10px 0 14px; }
.final-title { font-size:10.5px; letter-spacing:.1em; text-transform:uppercase; color:var(--amber); margin-bottom:8px; }
.final-row { display:grid; grid-template-columns:22px 1fr auto auto; gap:9px; align-items:baseline; padding:4px 0; font-size:13px; }
.final-rank { color:var(--muted); font-family:var(--disp); }
.final-name { color:var(--chalk); font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.final-pts { font-family:var(--disp); color:var(--chalk); font-variant-numeric:tabular-nums; }
.final-pl { font-size:11.5px; font-weight:700; font-variant-numeric:tabular-nums; min-width:52px; text-align:right; }
.final-pl.up { color:var(--grass); } .final-pl.down { color:var(--clay); }
.opp-strength { margin:10px 0; display:flex; flex-direction:column; gap:7px; }
.vsec { border:1px solid var(--line); border-radius:12px; margin-bottom:9px; overflow:hidden; background:var(--ink2); }
.vsec-open { border-color:rgba(242,193,78,.35); }
.vsec-done { border-color:rgba(92,201,140,.35); }
.vsec-head { width:100%; display:flex; align-items:center; gap:9px; padding:13px 12px; text-align:left; background:none; border:none; }
.vsec-title { font-family:var(--disp); font-size:17px; color:var(--chalk); letter-spacing:.03em; white-space:nowrap; }
.vsec-note { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.vsec-count { display:inline-flex; align-items:center; gap:4px; font-size:11.5px; font-weight:800; color:var(--muted);
  border:1px solid var(--line); border-radius:999px; padding:3px 9px; white-space:nowrap; }
.vsec-count-done { color:var(--grass); border-color:rgba(92,201,140,.4); background:rgba(92,201,140,.10); }
.vsec-body { padding:0 12px 12px; }
.vsec-body .vote-card { background:var(--ink1); }
@media (max-width:560px){ .vsec-note { display:none; } }
.vote-card { background:var(--ink2); border:1px solid var(--line); border-radius:12px; padding:11px 12px; margin-bottom:10px; }
.vote-head { display:flex; flex-direction:column; gap:1px; margin-bottom:8px; }
.vote-award { font-family:var(--disp); font-size:17px; color:var(--amber); letter-spacing:.04em; }
.vote-close { margin-top:16px; display:flex; flex-direction:column; gap:9px; }
.tr-voted { margin-left:6px; font-size:9px; letter-spacing:.06em; color:var(--grass);
  border:1px solid rgba(92,201,140,.4); border-radius:999px; padding:1px 5px; }
/* awards ceremony */
.ceremony .cer-list { display:flex; flex-direction:column; gap:8px; }
.cer-row { display:flex; gap:11px; align-items:center; background:var(--ink2); border:1px solid var(--line);
  border-radius:11px; padding:11px 12px; }
.cer-hidden { opacity:0; }
.cer-in { animation:cerin .7s cubic-bezier(.2,.8,.25,1) both; }
@keyframes cerin { from { opacity:0; transform:translateY(14px) scale(.96); } to { opacity:1; transform:none; } }
.cer-icon { font-size:26px; line-height:1; }
.cer-body { display:flex; flex-direction:column; gap:1px; }
.cer-award { font-size:10.5px; letter-spacing:.1em; text-transform:uppercase; color:var(--amber); }
.cer-name { font-family:var(--disp); font-size:20px; color:var(--chalk); }
@media (max-width:560px){ .tr-grid { grid-template-columns:1fr; } }

@media (prefers-reduced-motion: reduce){
  .rn-in, .cer-in, .auth-brand::after, .floodsweep, .toast, .confetti, .coins { animation:none !important; }
}
`;

export default CSS;
