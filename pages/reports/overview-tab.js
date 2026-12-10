// Reports, Overview tab.

import { vbarChart } from "../../components/bar-charts.js";
import { dayChart } from "../../components/daily-chart.js";
import { eqChart } from "../../components/equity-chart.js";
import { figs } from "../../components/page-parts.js";
import { pd } from "../../utils/dates.js";
import { esc } from "../../utils/dom.js";
import { cls, money, px } from "../../utils/money.js";
import { groupBy } from "../../utils/stats.js";

/* Reports, "overview" tab. Returns the HTML and adds any charts to `later`. */
export function overviewReport(list, days, S, later) {
  let body = "";
  const months = groupBy(list, (t) => t.date.slice(0, 7)).sort((a, b) => b.k.localeCompare(a.k));
  months.forEach(
    (m) =>
      (m.vol = list.filter((t) => t.date.startsWith(m.k)).reduce((a, t) => a + (+t.qty || 0), 0)),
  );
  body =
    figs([
      ["Net P&L", money(S.net, 1), S.net],
      ["Trades", String(S.n)],
      ["Win rate", Math.round(S.wr * 100) + "%"],
      ["Average day", money(S.net / days.length, 1), S.net],
      ["Average daily volume", px(Math.round(days.reduce((a, d) => a + d.vol, 0) / days.length))],
      ["Profit factor", S.pf === Infinity ? "∞" : S.pf.toFixed(2)],
    ]) +
    `<div class="grid2" style="margin-top:0"><div class="card"><h3>Cumulative P&amp;L</h3><div class="fig sm"><svg data-chart="r1"></svg></div></div><div class="card"><h3>Daily P&amp;L</h3><div class="fig sm"><svg data-chart="r2"></svg></div></div>
<div class="card"><h3>Daily volume</h3><div class="fig sm"><svg data-chart="r3"></svg></div></div><div class="card"><h3>Daily win rate</h3><div class="fig sm"><svg data-chart="r4"></svg></div></div></div>
<div class="card" style="margin-top:20px"><h3>By month</h3><p class="note" style="margin-top:0">Tap a month to look at just that month.</p><div class="scroll"><table class="stack"><thead><tr><th>Month</th><th class="num">Trades</th><th class="num">Win %</th><th class="num">Volume</th><th class="num">Net</th></tr></thead><tbody>${months.map((m) => `<tr data-month="${m.k}" tabindex="0"><td data-l="Month">${esc(pd(m.k + "-01").toLocaleDateString(undefined, { month: "long", year: "numeric" }))}</td><td data-l="Trades" class="num">${m.n}</td><td data-l="Win %" class="num">${Math.round((m.w / m.n) * 100)}%</td><td data-l="Volume" class="num">${esc(px(m.vol))}</td><td data-l="Net" class="num ${cls(m.net)}">${esc(money(m.net, 1))}</td></tr>`).join("")}</tbody></table></div></div>`;
  later.push(
    ["r1", eqChart(list)],
    ["r2", dayChart(days.slice(-90))],
    [
      "r3",
      vbarChart(
        days.slice(-90),
        (d) => d.vol,
        (v) => px(Math.round(v)),
        () => "var(--ink)",
      ),
    ],
    [
      "r4",
      vbarChart(
        days.slice(-90),
        (d) => d.wr,
        (v) => Math.round(v) + "%",
        (r, v) => (v >= 50 ? "var(--up)" : "var(--dn)"),
      ),
    ],
  );
  return body;
}
