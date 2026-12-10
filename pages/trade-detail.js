// The page for one trade: its numbers, notes, screenshots and price chart.

import { charts, mount } from "../components/chart-mount.js";
import { candleChart, runChart } from "../components/price-charts.js";
import { thumbsHTML } from "../components/screenshots-ui.js";
import { openTrade } from "../components/trade-form.js";
import { ls } from "../data/local-storage.js";
import { chartCache, loadChart } from "../data/price-history.js";
import { state } from "../data/state.js";
import { render } from "../router.js";
import { fdate, fmtHold, holdOf, pd } from "../utils/dates.js";
import { $, esc } from "../utils/dom.js";
import { acctOf, all, view } from "../utils/filters.js";
import { cls, money, px } from "../utils/money.js";
import { rOf } from "../utils/trade-math.js";

export function detailView() {
  const t = all().find((x) => x.id === state.detailId),
    lst = view(),
    i = lst.findIndex((x) => x.id === state.detailId);
  const prev = i > 0 ? lst[i - 1] : null,
    next = i >= 0 && i < lst.length - 1 ? lst[i + 1] : null;
  const dir = t.side === "Short" ? -1 : 1,
    mult = +t.mult || 1,
    gross = t.pnl + (+t.fees || 0),
    r = rOf(t),
    hd = holdOf(t),
    val = +t.entry * +t.qty * mult;
  const hasHL = t.high !== "" && t.high != null && t.low !== "" && t.low != null;
  const mfe = hasHL ? (dir > 0 ? t.high - t.entry : t.entry - t.low) : null,
    mae = hasHL ? (dir > 0 ? t.entry - t.low : t.high - t.entry) : null;
  const fills =
    t.fills && t.fills.length
      ? t.fills
      : [
          { d: t.date, t: t.time, s: dir > 0 ? "B" : "S", q: t.qty, p: t.entry },
          { d: t.exitDate || t.date, t: t.exitTime, s: dir > 0 ? "S" : "B", q: t.qty, p: t.exit },
        ];
  const cell = (l, v, c) =>
    `<div><span>${esc(l)}</span><b class="${c == null ? "" : cls(c)}">${esc(v)}</b></div>`;
  const ck = t.symbol + "|" + t.date,
    cc = chartCache[ck];
  const chartable = !t.sample && ["Stock", "ETF"].includes(t.type || "Stock");
  let chart;
  if (t.sample)
    chart =
      '<p class="note">Price charts appear on your own trades. Sample trades use made-up prices.</p>';
  else if (!chartable)
    chart = `<p class="note">Price charts are available for stocks and ETFs. The market data connector doesn't cover ${esc((t.type || "").toLowerCase())}s.</p>`;
  else if (!ls.get("tl-av-key", ""))
    chart =
      '<p class="note">Add a free Alpha Vantage key under Import and settings to see price charts.</p>';
  else if (cc)
    chart = `<p class="note" style="margin-top:0">${cc.kind === "intraday" ? "5-minute bars on the day of the trade" : "Daily bars around the trade (intraday bars need a paid Alpha Vantage plan)"}. Green and red markers show your buys and sells.</p><div class="fig"><svg data-chart="price" role="img" aria-label="Price chart with entry and exit"></svg></div>${cc.kind === "intraday" ? '<h3 style="margin-top:16px">Running P&amp;L while in the trade</h3><div class="fig sm"><svg data-chart="run"></svg></div>' : ""}`;
  else
    chart = `<p class="note" style="margin-top:0">${state.chartErr ? esc(state.chartErr) : "Loads market data for this symbol from Alpha Vantage."}</p><button class="btn" type="button" data-act="load-chart" id="lcBtn">Load price chart</button>`;
  setTimeout(() => {
    const p = $("svg[data-chart=price]"),
      rn = $("svg[data-chart=run]");
    charts.clear();
    if (p && cc) charts.set(p, candleChart(t, cc));
    if (rn && cc) charts.set(rn, runChart(t, cc));
    mount();
  });
  return `<div class="dhead"><button class="btn" type="button" data-act="back">‹ Back</button><div style="display:flex;gap:8px">${prev ? `<button class="btn" type="button" data-act="dprev" data-id="${esc(prev.id)}">‹ Previous</button>` : ""}${next ? `<button class="btn" type="button" data-act="dnext" data-id="${esc(next.id)}">Next ›</button>` : ""}<button class="btn pri" type="button" data-act="edit-trade">Edit</button></div></div>
<div class="phead"><div><h1>${esc(t.symbol)} <span class="pill" style="font-size:15px;vertical-align:middle">${esc(t.side)}</span></h1><p class="note" style="margin:6px 0 0">${esc(pd(t.date).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }))}${t.time ? " · " + esc(t.time) : ""}${t.exitTime ? " to " + esc(t.exitTime) : ""} · ${esc(t.type || "Stock")} · ${esc(acctOf(t))}${t.sample ? " · sample" : ""}</p></div><b class="fig-n ${cls(t.pnl)}">${esc(money(t.pnl, 1))}</b></div>
<div class="dgrid">${cell("Quantity", px(t.qty))}${cell("Entry price", px(t.entry))}${cell("Exit price", px(t.exit))}${cell("Gross P&L", money(gross, 1), gross)}${cell("Fees", money(t.fees || 0))}${cell("Net P&L", money(t.pnl, 1), t.pnl)}${cell("Return on position", val ? ((t.pnl / val) * 100).toFixed(2) + "%" : "–", t.pnl)}${cell("R multiple", r == null ? "–" : r.toFixed(2) + "R", r)}${cell("Stop", t.stop ? px(t.stop) : "–")}${cell("Time in trade", hd == null ? "–" : fmtHold(hd))}${cell("Position value", money(val))}${mfe != null ? cell("Best move for you", px(+mfe.toFixed(4))) : ""}${mae != null ? cell("Worst move against you", px(+mae.toFixed(4))) : ""}${mult !== 1 ? cell("Multiplier", px(mult)) : ""}</div>
<div class="grid2" style="margin-top:0;grid-template-columns:minmax(0,2fr) minmax(0,1fr)"><div class="card"><h3>Price chart</h3>${chart}</div>
<div class="card"><h3>Notes</h3>${t.notes ? `<p style="white-space:pre-wrap;margin-top:0">${esc(t.notes)}</p>` : '<p class="note" style="margin-top:0">No notes yet.</p>'}<h3>Tags</h3><p style="margin-top:0">${(t.tags || []).map((g) => `<span class="tag">${esc(g)}</span>`).join("") || '<span class="note">No tags.</span>'}</p><h3>Screenshots</h3>${thumbsHTML(t, true)}<h3 style="margin-top:16px">Journal for this day</h3>${state.journal[t.date] ? `<p style="white-space:pre-wrap;margin-top:0">${esc(state.journal[t.date])}</p>` : '<p class="note" style="margin-top:0">No entry. Write one on the Journal page.</p>'}</div></div>
<div class="card" style="margin-top:20px"><h3>Executions</h3><div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Time</th><th>Action</th><th class="num">Quantity</th><th class="num">Price</th></tr></thead><tbody>${fills.map((f) => `<tr><td data-l="Date">${esc(fdate(f.d))}</td><td data-l="Time">${esc(f.t || "")}</td><td data-l="Action">${f.s === "B" ? "Buy" : "Sell"}</td><td data-l="Quantity" class="num">${esc(px(f.q))}</td><td data-l="Price" class="num">${esc(px(f.p))}</td></tr>`).join("")}</tbody></table></div>${t.fills && t.fills.length ? "" : '<p class="note" style="margin:8px 0 0">Entered by hand, so the entry and exit are shown as single fills.</p>'}</div>`;
}

export function detailActions(a, b) {
  if (a === "back") {
    state.detailId = null;
    render();
  }
  if (a === "dprev" || a === "dnext") {
    state.detailId = b.dataset.id;
    state.chartErr = "";
    render();
    window.scrollTo(0, 0);
  }
  if (a === "edit-trade") {
    const t = all().find((x) => x.id === state.detailId);
    if (t) openTrade(t);
  }
  if (a === "load-chart") {
    const t = all().find((x) => x.id === state.detailId);
    if (t) loadChart(t);
  }
}
