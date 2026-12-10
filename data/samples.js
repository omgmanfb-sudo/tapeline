// Made-up sample trades, shown until you add your own.

import { pad, ymd } from "../utils/dates.js";
import { pnlOf } from "../utils/trade-math.js";

function makeSamples() {
  let s = 11;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const syms = [
    ["AAPL", 228],
    ["NVDA", 142],
    ["TSLA", 338],
    ["AMD", 139],
    ["MSFT", 431],
    ["META", 588],
    ["SPY", 604],
    ["MES", 6050],
  ];
  const setups = ["Breakout", "Pullback", "Gap and go", "Reversal", "VWAP reclaim"];
  const notes = [
    "Waited for the first 5-minute candle to close above the range. Clean entry.",
    "Took it early before confirmation. Worked, but sizing was too big.",
    "Stopped out on a fake breakout. Volume was light.",
    "Scaled out half at 2R, trailed the rest under the 9 EMA.",
    "Chased after missing the first move. Should have passed.",
    "",
  ];
  const out = [];
  const d = new Date();
  d.setDate(d.getDate() - 62);
  while (d < new Date()) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() === 0 || d.getDay() === 6 || d > new Date()) continue;
    const n = Math.floor(r() * 3.2);
    for (let i = 0; i < n; i++) {
      const [sym, base] = syms[Math.floor(r() * syms.length)];
      const fut = sym === "MES";
      const entry = +(base * (0.96 + r() * 0.08)).toFixed(fut ? 2 : 2);
      const side = r() < 0.72 ? "Long" : "Short";
      const pct = (r() - 0.36) * 0.028;
      const exit = +(side === "Long" ? entry * (1 + pct) : entry * (1 - pct)).toFixed(2);
      const qty = fut ? 1 + Math.floor(r() * 3) : Math.max(5, Math.round(9000 / entry / 5) * 5);
      const stop = +(side === "Long" ? entry * 0.99 : entry * 1.01).toFixed(2);
      const h = 9 + Math.floor(r() * 6),
        m = h === 9 ? 30 + Math.floor(r() * 30) : Math.floor(r() * 60);
      const hold = 5 + Math.floor(r() * 90);
      const em = h * 60 + m + hold;
      const tags = [setups[Math.floor(r() * setups.length)]];
      if (r() < 0.18) tags.push(r() < 0.5 ? "Chased" : "Early exit");
      const hi = +(Math.max(entry, exit) * (1 + r() * 0.009)).toFixed(2),
        lo = +(Math.min(entry, exit) * (1 - r() * 0.007)).toFixed(2);
      const t = {
        id: "sample" + out.length,
        account: r() < 0.2 ? "Practice" : "Main",
        high: hi,
        low: lo,
        date: ymd(d),
        time: `${pad(h)}:${pad(m)}`,
        exitTime: `${pad(Math.min(15, Math.floor(em / 60)))}:${pad(em % 60)}`,
        symbol: sym,
        type: fut ? "Future" : "Stock",
        side,
        qty,
        entry,
        exit,
        stop,
        fees: fut ? 2.5 : 1,
        mult: fut ? 5 : 1,
        tags,
        notes: r() < 0.35 ? notes[Math.floor(r() * notes.length)] : "",
        sample: true,
      };
      t.pnl = pnlOf(t);
      out.push(t);
    }
  }
  return out;
}

export const SAMPLES = makeSamples();
