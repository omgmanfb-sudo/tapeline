// Load price history for a trade's chart from Alpha Vantage.

import { ls } from "./local-storage.js";
import { state } from "./state.js";
import { render } from "../router.js";
import { ymd } from "../utils/dates.js";
import { $ } from "../utils/dom.js";

export const chartCache = {};

export async function loadChart(t) {
  const btn = $("#lcBtn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Loading…";
  }
  state.chartErr = "";
  const call = async (tool, input) => {
    const q = new URLSearchParams({ function: tool, apikey: ls.get("tl-av-key", "") });
    Object.entries(input).forEach(([k, v]) => q.set(k, String(v)));
    const r = await fetch("https://www.alphavantage.co/query?" + q);
    if (!r.ok) throw { message: "Alpha Vantage answered " + r.status };
    const p = await r.json();
    if (p && (p.Information || p.Note || p["Error Message"]))
      throw { message: String(p.Information || p.Note || p["Error Message"]).slice(0, 200) };
    return p;
  };
  const series = (p) => {
    const k = p && typeof p === "object" ? Object.keys(p).find((x) => /Time Series/.test(x)) : null;
    return k ? p[k] : null;
  };
  const bar = (d, v) => ({
    k: d,
    o: +v["1. open"],
    h: +v["2. high"],
    l: +v["3. low"],
    c: +v["4. close"],
  });
  try {
    let out = null;
    try {
      const ser = series(
        await call("TIME_SERIES_INTRADAY", {
          symbol: t.symbol,
          interval: "5min",
          month: t.date.slice(0, 7),
          outputsize: "full",
          extended_hours: false,
        }),
      );
      if (ser) {
        const bars = Object.entries(ser)
          .filter(([d]) => d.startsWith(t.date))
          .map(([d, v]) => bar(d.slice(11, 16), v))
          .sort((a, b) => a.k.localeCompare(b.k));
        if (bars.length) out = { kind: "intraday", bars };
      }
    } catch (e) {}
    if (!out) {
      const old = t.date < ymd(new Date(Date.now() - 130 * 864e5));
      const p = await call("TIME_SERIES_DAILY", {
        symbol: t.symbol,
        outputsize: old ? "full" : "compact",
      });
      const ser = series(p);
      if (!ser)
        throw {
          code: "nodata",
          message:
            p && p.error && p.error.message
              ? String(p.error.message).slice(0, 160)
              : `No daily prices found for ${t.symbol}.`,
        };
      const bars = Object.entries(ser)
        .map(([d, v]) => bar(d, v))
        .sort((a, b) => a.k.localeCompare(b.k));
      let i = bars.findIndex((b) => b.k >= t.date);
      if (i < 0) i = bars.length - 1;
      out = { kind: "daily", bars: bars.slice(Math.max(0, i - 45), i + 16) };
    }
    chartCache[t.symbol + "|" + t.date] = out;
  } catch (e) {
    state.chartErr = (e && e.message) || "Could not load prices for this trade.";
  }
  if (state.detailId === t.id) render();
}
