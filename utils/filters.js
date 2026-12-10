// The filters (date range, side, tag and so on) and the list of trades that match them.

import { SAMPLES } from "../data/samples.js";
import { state } from "../data/state.js";
import { holdOf, ymd } from "./dates.js";

export const F = {
  range: "all",
  q: "",
  side: "",
  res: "",
  acct: "",
  from: "",
  to: "",
  tag: "",
  type: "",
  hmin: "",
  hmax: "",
};

export const advCount = () =>
  ["from", "to", "tag", "type", "hmin", "hmax"].filter((k) => F[k] !== "").length;

export const acctOf = (t) => t.account || "Main";

export const accounts = () => [...new Set(all().map(acctOf))].sort();

export const RANGES = [
  ["all", "All time"],
  ["7d", "Last 7 days"],
  ["30d", "Last 30 days"],
  ["90d", "Last 90 days"],
  ["month", "This month"],
  ["ytd", "This year"],
];

export const showingSamples = () => !state.trades.length && !state.hideSamples;

export const all = () =>
  (state.trades.length ? state.trades : state.hideSamples ? [] : SAMPLES)
    .slice()
    .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));

function since() {
  const n = new Date(),
    r = F.range;
  if (r === "all") return "";
  const d = new Date(n);
  if (r === "7d") d.setDate(n.getDate() - 6);
  if (r === "30d") d.setDate(n.getDate() - 29);
  if (r === "90d") d.setDate(n.getDate() - 89);
  if (r === "month") d.setDate(1);
  if (r === "ytd") {
    d.setMonth(0);
    d.setDate(1);
  }
  return ymd(d);
}

export function match(t) {
  const q = F.q.trim().toLowerCase();
  if (
    q &&
    !(
      t.symbol.toLowerCase().includes(q) ||
      (t.tags || []).some((g) => g.toLowerCase().includes(q)) ||
      (t.notes || "").toLowerCase().includes(q)
    )
  )
    return false;
  if (F.side && t.side !== F.side) return false;
  if (F.tag && !(t.tags || []).includes(F.tag)) return false;
  if (F.type && (t.type || "Stock") !== F.type) return false;
  if (F.hmin !== "" || F.hmax !== "") {
    const h = holdOf(t);
    if (h == null || (F.hmin !== "" && h < +F.hmin) || (F.hmax !== "" && h > +F.hmax)) return false;
  }
  if (F.acct && acctOf(t) !== F.acct) return false;
  if (F.res === "win" && !(t.pnl > 0)) return false;
  if (F.res === "loss" && !(t.pnl < 0)) return false;
  return true;
}

export const inDates = (d) => {
  const s = since();
  return (!s || d >= s) && (!F.from || d >= F.from) && (!F.to || d <= F.to);
};

export const view = () => all().filter((t) => inDates(t.date) && match(t));
