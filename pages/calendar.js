// The Calendar screen: one square per day, coloured by profit or loss.

import { noteBox, sampleBar } from "../components/page-parts.js";
import { openTrade } from "../components/trade-form.js";
import { state } from "../data/state.js";
import { render } from "../router.js";
import { fdate, pad, pd, ymd } from "../utils/dates.js";
import { esc } from "../utils/dom.js";
import { all, match } from "../utils/filters.js";
import { cls, compact, money } from "../utils/money.js";
import { groupBy } from "../utils/stats.js";

export function calendarView() {
  const list = all().filter(match);
  if (state.calY == null) {
    const last = list[list.length - 1];
    const d = last ? pd(last.date) : new Date();
    state.calY = d.getFullYear();
    state.calM = d.getMonth();
  }
  const days = new Map(groupBy(list, (t) => t.date).map((g) => [g.k, g]));
  const first = new Date(state.calY, state.calM, 1),
    start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  const mk = `${state.calY}-${pad(state.calM + 1)}`;
  const inMonth = [...days.values()].filter((g) => g.k.startsWith(mk));
  const mNet = inMonth.reduce((a, g) => a + g.net, 0),
    mx = Math.max(1, ...inMonth.map((g) => Math.abs(g.net)));
  let cells = "";
  const d = new Date(start);
  for (let w = 0; w < 6; w++) {
    let wNet = 0,
      wN = 0;
    for (let i = 0; i < 7; i++) {
      const k = ymd(d),
        g = days.get(k),
        out = d.getMonth() !== state.calM;
      if (g && !out) {
        wNet += g.net;
        wN += g.n;
      }
      const bg =
        g && !out
          ? `background:color-mix(in srgb,var(--${g.net >= 0 ? "up" : "dn"}) ${Math.round(10 + (Math.abs(g.net) / mx) * 30)}%,var(--bg))`
          : "";
      cells += `<button type="button" class="day${out ? " out" : ""}${state.selDay === k ? " sel" : ""}" data-day="${k}" style="${bg}" aria-label="${esc(fdate(k))}${g ? ", " + esc(money(g.net, 1)) : ""}${state.journal[k] ? ", has journal entry" : ""}">${state.journal[k] && !out ? '<span class="jn"></span>' : ""}<span class="d">${d.getDate()}</span>${g ? `<b class="${cls(g.net)}">${esc(compact(g.net))}</b><small>${g.n} trade${g.n > 1 ? "s" : ""}</small>` : ""}</button>`;
      d.setDate(d.getDate() + 1);
    }
    cells += `<div class="wk"><span class="note">Week</span><b class="num ${cls(wNet)}" style="text-align:left;font-family:'Space Grotesk'">${wN ? esc(compact(wNet)) : "–"}</b></div>`;
    if (d.getMonth() !== state.calM && w >= 3) break;
  }
  const sel = state.selDay ? list.filter((t) => t.date === state.selDay) : [];
  const mname = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const greenDays = inMonth.filter((g) => g.net > 0).length;
  return (
    sampleBar() +
    `<div class="calhead"><div><h1>${esc(mname)}</h1><p class="note" style="margin:6px 0 0">Net <b class="${cls(mNet)}">${esc(money(mNet, 1))}</b> · ${greenDays} green of ${inMonth.length} trading days</p></div><div style="display:flex;gap:8px"><button class="btn" data-act="prev" type="button" aria-label="Previous month">‹ Prev</button><button class="btn" data-act="today" type="button">Today</button><button class="btn" data-act="next" type="button" aria-label="Next month">Next ›</button></div></div>
<div class="cal">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => `<div class="h">${x}</div>`).join("")}<div class="h hw">Week</div>${cells}</div>
${
  state.selDay
    ? `<div class="card" style="margin-top:20px"><h2>${esc(pd(state.selDay).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }))}</h2>${sel.length ? `<div class="recent">${sel.map((t) => `<a data-open="${esc(t.id)}" tabindex="0"><span class="pill">${esc(t.side)}</span><span><b>${esc(t.symbol)}</b> <span class="note">${esc(t.time || "")} ${(t.tags || []).map(esc).join(", ")}</span></span><span class="num ${cls(t.pnl)}"><b>${esc(money(t.pnl, 1))}</b></span></a>`).join("")}</div>` : '<p class="note">No trades this day.</p>'}<p><button class="btn" data-act="add-day" type="button">+ Add trade on this day</button></p>
${noteBox(state.selDay)}</div>`
    : '<p class="note">Tap a day to see its trades and write your journal entry. A dot marks days with an entry.</p>'
}`
  );
}

export function calendarDayClick(e) {
  const dd = e.target.closest("[data-day]");
  if (dd) {
    state.selDay = state.selDay === dd.dataset.day ? "" : dd.dataset.day;
    render();
    return true;
  }
  return false;
}

export function calendarActions(a) {
  if (a === "add-day") openTrade(null, state.selDay);
  if (a === "prev" || a === "next") {
    state.calM += a === "prev" ? -1 : 1;
    if (state.calM < 0) {
      state.calM = 11;
      state.calY--;
    }
    if (state.calM > 11) {
      state.calM = 0;
      state.calY++;
    }
    state.selDay = "";
    render();
  }
  if (a === "today") {
    const d = new Date();
    state.calY = d.getFullYear();
    state.calM = d.getMonth();
    state.selDay = ymd(d);
    render();
  }
}
