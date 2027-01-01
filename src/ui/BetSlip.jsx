import React from "react";
import { X, Ticket, ChevronDown, Sliders, Zap } from "lucide-react";
import { parlayCorrelation, legsRedundant, parlayContradiction, PROMO_MULT, PROMO_MIN_LEGS } from "../../shared/engine.mjs";
import { fmtAmerican, fmtPts } from "../format.js";
import { ParlayMeter, SliderRow, Empty, StakePicker } from "./bits.jsx";

export function BetSlip({ open, slip, setSlip, me, onClose, onPlace, onRemove, onClear, matches, promoUsed }) {
  if (!open) return null;
  const items = slip.items;
  const isParlay = items.length > 1;
  const corrFactor = parlayCorrelation(items);
  const combinedOddsBase = items.reduce((a, s) => a * s.odds, 1) * corrFactor;
  const match = slip.matchId ? matches[slip.matchId] : null;

  // positively-correlated same-player legs are allowed, but the odds are shaved
  const correlated = isParlay && corrFactor < 0.999;
  // redundant legs (a combo + a market it contains, e.g. Goal or Assist + To Score)
  // are blocked — one would win the other for free
  const redundant = isParlay && items.some((a, i) => items.some((b, j) => i < j && legsRedundant(a, b)));
  // logically impossible combos (e.g. Under 2.5 + three scorers) are blocked
  const impossible = isParlay ? parlayContradiction(items) : null;
  // once-per-match promo boost for 3+ leg parlays
  const promoEligible = items.length >= PROMO_MIN_LEGS && !promoUsed;
  const promoOn = promoEligible && slip.promo;
  const combinedOdds = combinedOddsBase * (promoOn ? PROMO_MULT : 1);
  const payout = Number(slip.stake) * combinedOdds;

  const tooBroke = slip.stake > me.balance;
  const canPlace = items.length > 0 && slip.stake > 0 && !tooBroke && !redundant && !impossible;

  return (
    <div className="slip-panel">
      <div className="slip-head">
          <div>
            <span className="slip-title"><Ticket size={16} /> Bet slip</span>
            {match && <span className="slip-match">{match.name}</span>}
          </div>
          <div className="slip-head-btns">
            {items.length > 0 && <button className="clear-btn" onClick={onClear}>Clear all</button>}
            <button className="back" onClick={onClose}><ChevronDown size={20} /></button>
          </div>
        </div>

        {isParlay && (
          <div className="slip-mode">
            Parlay · {items.length} legs · all must hit
          </div>
        )}

        <ParlayMeter legs={items.length} />

        <div className="slip-legs">
          {items.map((s) => (
            <div className="leg" key={s.id}>
              <div className="leg-info">
                <span className="leg-name">{s.type === "moneyline" ? "Moneyline" : s.type === "either" ? "Either" : s.market === "team" ? "Match" : s.playerName}</span>
                <span className="leg-mk">{s.label}</span>
              </div>
              <span className="leg-odds">{fmtAmerican(s.odds)}</span>
              <button className="leg-x" onClick={() => onRemove(s.id)}><X size={14} /></button>
            </div>
          ))}
        </div>

        {impossible && (
          <div className="warn warn-block">{impossible} — these legs can't all win together. Remove one to place the bet.</div>
        )}
        {!impossible && redundant && (
          <div className="warn warn-block">These legs overlap — one already includes the other (like Goal or Assist with To Score). Remove one to place this bet. Straight goals + straight assists combine fine.</div>
        )}
        {!impossible && !redundant && correlated && (
          <div className="warn warn-corr">
            <Zap size={13} /> These legs are linked (same player), so the parlay is correlation-adjusted — the combined odds are trimmed a little, just like a real same-game parlay.
          </div>
        )}

        {items.length >= PROMO_MIN_LEGS && (promoUsed ? (
          <div className="promo-row promo-used">
            <span className="promo-star">★</span>
            <span>Parlay promo already used this game</span>
          </div>
        ) : (
          <button type="button" className={`promo-row ${promoOn ? "promo-on" : ""}`}
            onClick={() => setSlip((v) => ({ ...v, promo: !v.promo }))}>
            <span className={`promo-check ${promoOn ? "pc-on" : ""}`}>{promoOn ? "✓" : ""}</span>
            <span className="promo-star">★</span>
            <span>Use your parlay promo — boost this {items.length}-leg parlay by {Math.round((PROMO_MULT - 1) * 100)}% <small>(one per game)</small></span>
          </button>
        ))}
        {items.length > 0 && items.length < PROMO_MIN_LEGS && !promoUsed && (
          <p className="fine">Add {PROMO_MIN_LEGS - items.length} more leg{PROMO_MIN_LEGS - items.length > 1 ? "s" : ""} to unlock your {Math.round((PROMO_MULT - 1) * 100)}% parlay promo.</p>
        )}
        <div className="stake-row">
          <span>Stake</span>
          <StakePicker value={slip.stake} max={me.balance}
            onChange={(v) => setSlip((p) => ({ ...p, stake: v }))} />
        </div>

        <div className="payout-row">
          <div>
            <span className="po-label">Combined odds</span>
            <span className="po-odds">{fmtAmerican(combinedOdds)}</span>
          </div>
          <div className="po-right">
            <span className="po-label">To return</span>
            <span className="po-amt">{fmtPts(payout || 0)} pts</span>
          </div>
        </div>

        {tooBroke && <p className="warn">Stake is over your balance of {fmtPts(me.balance)} pts.</p>}

        <button className="place-btn" disabled={!canPlace} onClick={onPlace}>
          Place bet · {fmtPts(slip.stake || 0)} pts
        </button>
    </div>
  );
}

/* ---------------------------------- SETTINGS ------------------------------ */

export function SettingsSheet({ config, dispatch, onClose }) {
  const set = (patch) => dispatch({ type: "UPDATE_CONFIG", patch });
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="slip">
        <div className="slip-head">
          <span className="slip-title"><Sliders size={16} /> Odds engine</span>
          <button className="back" onClick={onClose}><ChevronDown size={20} /></button>
        </div>
        <p className="hint">Tune the feel of the odds. Changes apply to matches created from now on.</p>

        <label className="fl">Line difficulty</label>
        <div className="seg">
          {[["even", "Even", "≈50% Overs"], ["standard", "Standard", "≈42% Overs"], ["harsh", "Harsh", "≈33% Overs"]].map(([k, t, sub]) => (
            <button key={k} className={`seg-btn ${config.lineMode === k ? "seg-on" : ""}`} onClick={() => set({ lineMode: k })}>
              <strong>{t}</strong><small>{sub}</small>
            </button>
          ))}
        </div>
        <p className="hint">Sets where the main over/under number sits. Harsher pushes the line up, so Overs pay longer and are tougher to hit. Separate from margin below.</p>

        <SliderRow label="k — talent stubbornness" hint={`${config.k} · lower = stats matter sooner`}
          value={config.k} min={0.5} max={6} step={0.5} onChange={(v) => set({ k: v })} />
        <SliderRow label="α — form reactivity" hint={`${config.alpha.toFixed(2)} · higher = streaks bite faster`}
          value={config.alpha} min={0.1} max={0.9} step={0.05} onChange={(v) => set({ alpha: v })} />
        <SliderRow label="w — form weight" hint={`${config.w.toFixed(2)} · weight of recent form vs talent`}
          value={config.w} min={0} max={0.8} step={0.05} onChange={(v) => set({ w: v })} />
        <SliderRow label="Margin (vig)" hint={`${(config.margin * 100).toFixed(0)}% · keep 0 for pure skill`}
          value={config.margin} min={0} max={0.2} step={0.01} onChange={(v) => set({ margin: v })} />
        <SliderRow label="Standard match minutes" hint={`${config.standardMatchMinutes} min = one game`}
          value={config.standardMatchMinutes} min={20} max={90} step={5} onChange={(v) => set({ standardMatchMinutes: v })} />
      </div>
    </>
  );
}

