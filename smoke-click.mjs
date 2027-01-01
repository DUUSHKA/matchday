// Browser-level smoke test: renders the app logged-in inside jsdom, taps props,
// opens the slip, ticks the promo box, places a bet, then sweeps every view
// clicking each button once. Catches runtime crashes (undefined vars, broken
// handlers) that compile/SSR checks can miss.
//   npm i -D jsdom esbuild   (once)
//   npm run smoke
import { execSync } from "child_process";
import fs from "fs";

// Phase 0 — ship gate + server-login flow on the PRISTINE sources. Catches
// leaked debug mutations (a hard-coded user once shipped and froze the app on
// the loading screen) and any break in login -> hydrate -> main app.
execSync("node ship-check.mjs", { stdio: "inherit" });
// Phase 0b — every match mode must actually create. A reducer typo once made
// "My team plays" silently do nothing when you hit Generate odds.
fs.writeFileSync(".create-inner.mjs", `
import { reducer, initState } from "./src/state.js";
const modes = ["unknownOpponent", "knownOpponent", "myTeam", "twoTeams", "practice"];
let s = initState();
const ids = Object.keys(s.players);
for (const mode of modes) {
  const input = { name: mode + " smoke", sport: "soccer", mode,
    lineupPlayerIds: ids.slice(0, 3),
    ...(mode === "twoTeams" ? { lineupBPlayerIds: ids.slice(3, 6), teamAName: "A", teamBName: "B" } : {}),
    ...(mode === "myTeam" ? { teamAName: "Us" } : {}),
    ...(mode === "knownOpponent" ? { opponent: { defense: 1, attack: 1 } } : {}),
    ...(mode === "practice" ? { durationMinutes: 60, ranked: true } : {}) };
  const before = Object.keys(s.matches).length;
  try { s = reducer(s, { type: "CREATE_MATCH", input }); }
  catch (e) { console.error("CREATE SMOKE FAIL: " + mode + " threw -> " + e.message); process.exit(1); }
  if (Object.keys(s.matches).length !== before + 1) {
    console.error("CREATE SMOKE FAIL: " + mode + " produced no match"); process.exit(1);
  }
}
console.log("CREATE SMOKE OK — all five match modes build");
process.exit(0);
`);
execSync("npx esbuild .create-inner.mjs --bundle --platform=node --format=esm --outfile=.create.mjs --log-level=error", { stdio: "inherit" });

fs.writeFileSync(".login-inner.jsx", `
import { JSDOM } from "jsdom";
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "http://localhost/", pretendToBeVisual: true });
global.window = dom.window; global.document = dom.window.document;
window.matchMedia = window.matchMedia || (() => ({ matches:false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }));
const ME = "u_srv1";
window.__MATCHDAY_BACKEND__ = { ENABLED: true, logout(){}, save: async () => ({}),
  login: async () => ({ id: ME }), register: async () => ({ id: ME }),
  load: async () => ({ config: { k:1, alpha:.5, w:.55, margin:0, standardMatchMinutes:60, lineMode:"harsh" },
    players: (() => {
      // a player who carries career stats but has played NO games this season —
      // exactly the shape that once white-screened the Squad tab
      const st = {};
      ["goals","headers","freeKicks","penalties","outsideBox","assists","shots","shotsOnTarget","tackles","interceptions","saves","yellowCards"]
        .forEach((m) => { st[m] = { totalEvents: 1.05, lambdaRecent: 0.5 }; });
      return { p_smoke: { id:"p_smoke", name:"Smoke Player", sport:"soccer", position:"CM", gamesPlayed:2.1, stats: st } };
    })(),
    matches:{}, teams:{}, bets:{}, groups:{},
    seasonPlayerStats: [], playerSeasons: [], trophies: [], voteRounds: [], myVotes: [],
    news: [], newsRead: [], transfers: [], ceremonySeen: [], voteEligible: [],
    users: { [ME]: { id: ME, name: "ServerUser", balance: 1000, isOrganizer: true, boostsClaimed: {} } },
    season: { number: 1, startedAt: Date.now() }, seasonHistory: [] }) };
const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { flushSync } = await import("react-dom");
const App = (await import("./src/MatchdayBets.jsx")).default;
const root = createRoot(document.getElementById("root"));
flushSync(() => root.render(React.createElement(App)));
if (document.querySelectorAll("input").length < 2) { console.error("LOGIN SMOKE FAIL: auth screen did not render (leaked auto-login?)"); process.exit(1); }
const nativeSet = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, "value").set;
const ins = [...document.querySelectorAll("input")];
const type = (el, v) => flushSync(() => { nativeSet.call(el, v); el.dispatchEvent(new dom.window.Event("input", { bubbles: true })); });
type(ins[0], "serveruser"); type(ins[1], "pass1234");
const btn = document.querySelector(".auth-card .primary-btn") || [...document.querySelectorAll("button")].pop();
flushSync(() => btn.dispatchEvent(new dom.window.Event("click", { bubbles: true })));
for (let i = 0; i < 30 && !document.querySelector(".rbtn"); i++) { await new Promise((r) => setTimeout(r, 100)); flushSync(() => {}); }
if (!document.querySelector(".rbtn")) { console.error("LOGIN SMOKE FAIL: stuck before main app (loader loop?)"); process.exit(1); }
// walk every tab while connected to a server — offline mode hides bugs that only
// appear when the server supplies (possibly empty) season data
const click2 = (el) => flushSync(() => el.dispatchEvent(new dom.window.Event("click", { bubbles: true })));
for (const t of ["Markets", "Bets", "Matches", "Squad", "Board", "Stats", "Trophies", "News"]) {
  const tab = [...document.querySelectorAll(".rbtn")].find((b) => b.textContent.includes(t));
  if (!tab) continue;
  try { click2(tab); } catch (e) { console.error("LOGIN SMOKE FAIL: " + t + " tab crashed -> " + e.message); process.exit(1); }
  if (!document.querySelector(".view")) { console.error("LOGIN SMOKE FAIL: " + t + " tab rendered nothing"); process.exit(1); }
  // sub-views too (Stats has Bettors/Players/Careers)
  [...document.querySelectorAll(".scope-chips .chip")].forEach((c) => {
    try { click2(c); } catch (e) { console.error("LOGIN SMOKE FAIL: " + t + " > " + c.textContent.trim() + " crashed -> " + e.message); process.exit(1); }
  });
}
console.log("LOGIN SMOKE OK — auth -> login -> hydrate -> every tab in server mode");
process.exit(0);
`);
{
  const icons = [...new Set(fs.readdirSync("src/ui").concat(["../App.jsx"]).flatMap((f) => {
    const src = fs.readFileSync(f === "../App.jsx" ? "src/App.jsx" : `src/ui/${f}`, "utf8");
    const m = src.match(/import \{([^}]*)\} from "lucide-react"/);
    return m ? m[1].split(",").map((x) => x.trim()).filter(Boolean) : [];
  }))];
  fs.writeFileSync(".lucide-stub-pre.mjs", 'import React from "react";\nconst I=(p)=>React.createElement("svg",{width:p.size||16,height:p.size||16});\n' + icons.map((n) => `export const ${n} = I;`).join("\n"));
}
execSync("npx esbuild .login-inner.jsx --bundle --loader:.jsx=jsx --platform=node --format=esm --alias:lucide-react=./.lucide-stub-pre.mjs --outfile=.login.mjs --log-level=error --external:jsdom", { stdio: "inherit" });

fs.copyFileSync("src/App.jsx", ".App.bak");
try {
  let a = fs.readFileSync("src/App.jsx", "utf8");
  a = a.replace('const [currentUserId, setCurrentUserId] = useState(null);', 'const [currentUserId, setCurrentUserId] = useState("u1");');
  fs.writeFileSync("src/App.jsx", a);
  const icons = [...new Set(fs.readdirSync("src/ui").concat(["../App.jsx"]).flatMap((f) => {
    const src = fs.readFileSync(f === "../App.jsx" ? "src/App.jsx" : `src/ui/${f}`, "utf8");
    const m = src.match(/import \{([^}]*)\} from "lucide-react"/);
    return m ? m[1].split(",").map((x) => x.trim()).filter(Boolean) : [];
  }))];
  fs.writeFileSync(".lucide-stub.mjs", 'import React from "react";\nconst I=(p)=>React.createElement("svg",{width:p.size||16,height:p.size||16});\n' + icons.map((n) => `export const ${n} = I;`).join("\n"));
  fs.writeFileSync(".smoke-inner.jsx", `
import { JSDOM } from "jsdom";
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: "http://localhost/", pretendToBeVisual: true });
global.window = dom.window; global.document = dom.window.document;
window.matchMedia = window.matchMedia || (() => ({ matches:false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }));
const React = (await import("react")).default;
const { createRoot } = await import("react-dom/client");
const { flushSync } = await import("react-dom");
const App = (await import("./src/MatchdayBets.jsx")).default;
const root = createRoot(document.getElementById("root"));
flushSync(() => root.render(React.createElement(App)));
const click = (el) => flushSync(() => el.dispatchEvent(new dom.window.Event("click", { bubbles: true })));
const btns = [...document.querySelectorAll(".odds-btn")];
// Popular view shows ~3 headline buttons per player: 0/3/6 = three distinct players
const pick = (i) => btns[Math.min(i, btns.length - 1)];
click(pick(0)); click(pick(3)); click(pick(6));
const fab = document.querySelector(".slip-fab"); if (fab) click(fab);
const promo = document.querySelector(".promo-row input"); if (promo) click(promo);
const place = document.querySelector(".place-btn"); if (place) click(place);
const tabByText = (t) => [...document.querySelectorAll(".rbtn")].find((b) => b.textContent.includes(t));
for (const t of ["Bets", "Matches", "Squad", "Board", "Stats", "Trophies", "News", "Markets"]) {
  click(tabByText(t));
  [...document.querySelectorAll(".view button")].slice(0, 25).forEach((b) => {
    if (/Delete|Remove|Settle|Confirm|Reset|Leave/i.test(b.textContent || "")) return;
    try { click(b); } catch (e) { console.error("CRASH on '" + (b.textContent||"").slice(0,30) + "' in " + t + ": " + e.message); process.exit(1); }
  });
  const back = document.querySelector(".back"); if (back) click(back);
}
console.log("SMOKE OK — slip, promo, bet placement and all five views clicked clean");
process.exit(0);
`);
  execSync("npx esbuild .smoke-inner.jsx --bundle --loader:.jsx=jsx --platform=node --format=esm --alias:lucide-react=./.lucide-stub.mjs --outfile=.smoke.mjs --log-level=error --external:jsdom", { stdio: "inherit" });
  execSync("node .login.mjs", { stdio: "inherit", timeout: 90000 });
  execSync("node .create.mjs", { stdio: "inherit", timeout: 90000 });
  execSync("node .smoke.mjs", { stdio: "inherit", timeout: 90000 });
} finally {
  fs.copyFileSync(".App.bak", "src/App.jsx");
  [".App.bak", ".smoke-inner.jsx", ".smoke.mjs", ".lucide-stub.mjs", ".login-inner.jsx", ".login.mjs", ".lucide-stub-pre.mjs", ".create-inner.mjs", ".create.mjs"].forEach((f) => { try { fs.unlinkSync(f); } catch {} });
}
