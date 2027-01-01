// decimal → American moneyline (+150, -200, EVEN at 2.00)
export const fmtAmerican = (d) => {
  if (!isFinite(d) || d <= 1) return "—";
  if (Math.abs(d - 2) < 1e-9) return "EVEN";
  const a = d >= 2 ? Math.round((d - 1) * 100) : -Math.round(100 / (d - 1));
  return a > 0 ? `+${a}` : `${a}`;
};
export const fmtPts = (n) => Math.round(n).toLocaleString();
export function lockCountdown(lockAt, now) {
  const ms = lockAt - (now || Date.now());
  if (ms <= 0) return "Locking…";
  const min = Math.floor(ms / 60000), h = Math.floor(min / 60);
  if (h >= 1) return `Locks in ${h}h ${min % 60}m`;
  if (min >= 1) return `Locks in ${min}m`;
  return "Locks in <1m";
}
