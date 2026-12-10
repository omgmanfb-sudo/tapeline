// The Reports screen: the tabs, and which tab to show.

import { charts, mount } from "../../components/chart-mount.js";
import { filtersHTML } from "../../components/filter-bar.js";
import { head, sampleBar } from "../../components/page-parts.js";
import { state } from "../../data/state.js";
import { compareReport } from "./compare-tab.js";
import { daysReport } from "./days-tab.js";
import { detailedReport } from "./detailed-tab.js";
import { exitsReport } from "./exits-tab.js";
import { overviewReport } from "./overview-tab.js";
import { riskReport } from "./risk-tab.js";
import { tagsReport } from "./tags-tab.js";
import { render } from "../../router.js";
import { F, view } from "../../utils/filters.js";
import { groupBy, stats } from "../../utils/stats.js";

const RTABS = [
  ["overview", "Overview"],
  ["detailed", "Detailed"],
  ["days", "Winning and losing days"],
  ["compare", "Compare"],
  ["tags", "Tags"],
  ["risk", "Risk"],
  ["exits", "Exits"],
];

export function reportsView() {
  const list = view();
  const top =
    sampleBar() +
    head("Reports", `${list.length} trades in this view`) +
    filtersHTML() +
    `<div class="tabs" role="tablist">${RTABS.map(([k, l]) => `<button type="button" role="tab" data-rtab="${k}" aria-selected="${state.repTab === k}">${l}</button>`).join("")}</div>`;
  if (!list.length) return top + '<div class="card empty">No trades match these filters.</div>';
  charts.clear();
  let body = "";
  const later = [];
  const days = groupBy(list, (t) => t.date).sort((a, b) => a.k.localeCompare(b.k));
  days.forEach((d) => {
    const ts = list.filter((t) => t.date === d.k);
    d.vol = ts.reduce((a, t) => a + (+t.qty || 0), 0);
    d.wr = d.n ? (d.w / d.n) * 100 : 0;
  });
  const S = stats(list);
  if (state.repTab === "overview") body = overviewReport(list, days, S, later);
  if (state.repTab === "detailed") body = detailedReport(list, days, S, later);
  if (state.repTab === "days") body = daysReport(list, days, S, later);
  if (state.repTab === "compare") body = compareReport(list, days, S, later);
  if (state.repTab === "tags") body = tagsReport(list, days, S, later);
  if (state.repTab === "risk") body = riskReport(list, days, S, later);
  if (state.repTab === "exits") body = exitsReport(list, days, S, later);
  setTimeout(() => {
    later.forEach(([k, f]) => {
      const el = document.querySelector(`svg[data-chart="${k}"]`);
      if (el) charts.set(el, f);
    });
    mount();
  });
  return top + body;
}

export function reportsClick(e) {
  const mo = e.target.closest("tr[data-month]");
  if (mo) {
    const m = mo.dataset.month;
    F.from = m + "-01";
    F.to = m + "-31";
    F.range = "all";
    state.moreF = true;
    render();
    return true;
  }
  const tg = e.target.closest("tr[data-tagrow]");
  if (tg) {
    F.tag = tg.dataset.tagrow;
    state.moreF = true;
    location.hash = "#trades";
    return true;
  }
  const rt = e.target.closest("[data-rtab]");
  if (rt) {
    state.repTab = rt.dataset.rtab;
    render();
    return true;
  }
  return false;
}
