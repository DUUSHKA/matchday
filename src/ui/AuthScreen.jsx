import React, { useState } from "react";
import { LogIn, UserPlus } from "lucide-react";
import { START_BALANCE } from "../../shared/engine.mjs";
import { fmtPts } from "../format.js";
import { getBackend } from "./bits.jsx";

export function AuthScreen({ state, dispatch, onLogin }) {
  const backend = getBackend();
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const users = Object.values(state.users);

  async function createAccount() {
    const n = name.trim();
    if (n.length < 2) return setErr("Username must be at least 2 characters.");
    if (pw.length < 4) return setErr("Password must be at least 4 characters.");
    if (pw !== pw2) return setErr("Passwords don't match.");
    if (backend.ENABLED) {
      try { const r = await backend.register(n, pw); onLogin(r.id); }
      catch (e) { setErr(e.message || "Could not create account."); }
      return;
    }
    if (users.some((u) => u.name.toLowerCase() === n.toLowerCase())) return setErr("That username is taken.");
    const id = `u_${Date.now()}`;
    dispatch({ type: "CREATE_ACCOUNT", user: { id, name: n, balance: START_BALANCE, password: pw } });
    onLogin(id);
  }
  async function login() {
    if (backend.ENABLED) {
      try { const r = await backend.login(name.trim(), pw); onLogin(r.id); }
      catch (e) { setErr(e.message || "Incorrect username or password."); }
      return;
    }
    const u = users.find((x) => x.name.toLowerCase() === name.trim().toLowerCase());
    if (!u || u.password !== pw) return setErr("Incorrect username or password.");
    onLogin(u.id);
  }

  return (
    <div className="auth">
      <div className="auth-card">
        <div className="auth-brand">MATCHDAY</div>
        <div className="auth-tag">fake-points sportsbook · no real money</div>
        <div className="auth-tag" style={{ marginTop: 4, color: backend.ENABLED ? "var(--grass)" : "var(--clay)" }}>
          {backend.ENABLED ? "● connected to server — accounts save" : "● in-memory demo — nothing saves"}
        </div>

        <div className="auth-tabs">
          <button className={`auth-tab ${mode === "login" ? "on" : ""}`} onClick={() => { setMode("login"); setErr(""); }}>Log in</button>
          <button className={`auth-tab ${mode === "create" ? "on" : ""}`} onClick={() => { setMode("create"); setErr(""); }}>Create account</button>
        </div>

        <div className="auth-body">
          <label className="fl">Username</label>
          <input className="finput" value={name} placeholder="your username" autoCapitalize="none"
            onChange={(e) => { setName(e.target.value); setErr(""); }} maxLength={20} />
          <label className="fl">Password</label>
          <input className="finput" type="password" value={pw} placeholder="••••••••"
            onChange={(e) => { setPw(e.target.value); setErr(""); }}
            onKeyDown={(e) => e.key === "Enter" && mode === "login" && login()} />
          {mode === "create" && (
            <>
              <label className="fl">Confirm password</label>
              <input className="finput" type="password" value={pw2} placeholder="••••••••"
                onChange={(e) => { setPw2(e.target.value); setErr(""); }} />
            </>
          )}
          {err && <p className="auth-err">{err}</p>}
          {mode === "login" ? (
            <button className="auth-btn" disabled={!name.trim() || !pw} onClick={login}><LogIn size={16} /> Log in</button>
          ) : (
            <button className="auth-btn" disabled={name.trim().length < 2 || pw.length < 4} onClick={createAccount}>
              <UserPlus size={16} /> Create & start with {fmtPts(START_BALANCE)} pts
            </button>
          )}
          <p className="fine">{mode === "login"
            ? "Log in to bet under your own name and keep your balance."
            : "Your account holds your points and bet history. Pick a password only you know."}</p>
        </div>
      </div>
    </div>
  );
}
