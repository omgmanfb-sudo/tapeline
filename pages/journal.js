// The Journal screen: one card per trading day with your notes.

import { charts, mount } from "../components/chart-mount.js";
import { filtersHTML } from "../components/filter-bar.js";
import { miniDay } from "../components/mini-day-chart.js";
import { head, noteBox, sampleBar } from "../components/page-parts.js";
import { putJournal } from "../data/journal-store.js";
import { state } from "../data/state.js";
import { render } from "../router.js";
import { pd, ymd } from "../utils/dates.js";
import { esc } from "../utils/dom.js";
import { inDates, view } from "../utils/filters.js";
import { cls, money, px } from "../utils/money.js";
import { groupBy, stats } from "../utils/stats.js";

export function journalView() {
  const list = view(),
    today = ymd(new Date());
  const days = groupBy(list, (t) => t.date);
  Object.keys(state.journal).forEach((d) => {
    if (state.journal[d] && inDates(d) && !days.some((x) => x.k === d))
      days.push({ k: d, n: 0, net: 0, w: 0 });
  });
  if (inDates(today) && !days.some((x) => x.k === today))
    days.push({ k: today, n: 0, net: 0, w: 0 });
  days.sort((a, b) => b.k.localeCompare(a.k));
  const shown = days.slice(0, state.jPage);
  charts.clear();
  const html =
    sampleBar() +
    head(
      "Journal",
      `${days.filter((d) => d.n).length} trading days · ${Object.keys(state.journal).filter((d) => state.journal[d]).length} written entries`,
    ) +
    filtersHTML() +
    shown
      .map((g) => {
        const ts = list
            .filter((t) => t.date === g.k)
            .sort((a, b) => (a.time || "").localeCompare(b.time || "")),
          T = stats(ts),
          vol = ts.reduce((a, t) => a + (+t.qty || 0), 0);
        return `<article class="card jday"><div class="jhead"><div><h2>${esc(pd(g.k).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }))}</h2><p class="note" style="margin:4px 0 0">${g.n ? `${g.n} trade${g.n > 1 ? "s" : ""} · ${Math.round(T.wr * 100)}% winners · ${esc(px(vol))} shares or contracts${T.gl ? ` · profit factor ${T.pf === Infinity ? "∞" : T.pf.toFixed(2)}` : ""}` : g.k === today ? "No trades yet today" : "No trades"}</p></div>${g.n ? `<b class="fig-n ${cls(g.net)}" style="font-size:34px">${esc(money(g.net, 1))}</b>` : ""}</div>
${g.n ? `<div class="jbody"><div class="fig" style="min-height:130px"><svg data-chart="mini" data-date="${g.k}" role="img" aria-label="P&L through the day"></svg></div><div class="scroll"><table><thead><tr><th>Time</th><th>Symbol</th><th>Side</th><th class="num">Qty</th><th class="num">P&amp;L</th></tr></thead><tbody>${ts.map((t) => `<tr data-id="${esc(t.id)}" tabindex="0"><td>${esc(t.time || "")}</td><td><b>${esc(t.symbol)}</b>${(t.tags || []).length ? ` <span class="note">${esc(t.tags.join(", "))}</span>` : ""}</td><td>${esc(t.side)}</td><td class="num">${esc(px(t.qty))}</td><td class="num ${cls(t.pnl)}"><b>${esc(money(t.pnl, 1))}</b></td></tr>`).join("")}</tbody></table></div></div>` : ""}
${noteBox(g.k)}</article>`;
      })
      .join("") +
    (days.length > state.jPage
      ? `<p><button class="btn" data-act="jmore" type="button">Show older days</button></p>`
      : "");
  setTimeout(() => {
    document
      .querySelectorAll("svg[data-chart=mini]")
      .forEach((el) => charts.set(el, miniDay(list.filter((t) => t.date === el.dataset.date))));
    mount();
  });
  return html;
}

let nT = 0;

export function onJournalNoteInput(t) {
  if (t.classList.contains("jnote")) {
    const day = t.dataset.date,
      v = t.value,
      st = () => document.getElementById("ns-" + day);
    state.journal[day] = v;
    if (st()) st().textContent = "Saving…";
    clearTimeout(nT);
    nT = setTimeout(async () => {
      try {
        await putJournal(day, v);
        if (st()) st().textContent = "Saved";
      } catch {
        if (st()) st().textContent = "Could not save. Keep typing to retry.";
      }
    }, 700);
  }
}

export function journalActions(a) {
  if (a === "jmore") {
    state.jPage += 10;
    render();
  }
}
