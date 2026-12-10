// Reports, Winning and losing days tab.

import { cmpTable } from "../../components/compare-table.js";
import { dayChart } from "../../components/daily-chart.js";
import { figs } from "../../components/page-parts.js";
import { fdate } from "../../utils/dates.js";
import { money } from "../../utils/money.js";

/* Reports, "days" tab. Returns the HTML and adds any charts to `later`. */
export function daysReport(list, days, S, later) {
  let body = "";
  const dayNet = {};
  days.forEach((d) => (dayNet[d.k] = d.net));
  const gd = days.filter((d) => d.net > 0),
    rd = days.filter((d) => d.net < 0);
  let sg = 0,
    sr = 0,
    cg = 0,
    cr = 0;
  days.forEach((d) => {
    if (d.net > 0) {
      cg++;
      cr = 0;
    } else if (d.net < 0) {
      cr++;
      cg = 0;
    } else {
      cg = 0;
      cr = 0;
    }
    sg = Math.max(sg, cg);
    sr = Math.max(sr, cr);
  });
  const best = days.reduce((a, d) => (d.net > a.net ? d : a), days[0]),
    worst = days.reduce((a, d) => (d.net < a.net ? d : a), days[0]);
  body =
    figs([
      ["Green days", String(gd.length)],
      ["Red days", String(rd.length)],
      [
        "Average green day",
        gd.length ? money(gd.reduce((a, d) => a + d.net, 0) / gd.length, 1) : "–",
        1,
      ],
      [
        "Average red day",
        rd.length ? money(rd.reduce((a, d) => a + d.net, 0) / rd.length, 1) : "–",
        -1,
      ],
      ["Best day", money(best.net, 1) + " · " + fdate(best.k), best.net],
      ["Worst day", money(worst.net, 1) + " · " + fdate(worst.k), worst.net],
      ["Longest green streak", sg + " days"],
      ["Longest red streak", sr + " days"],
    ]) +
    `<div class="grid2" style="margin-top:0">${cmpTable(
      "Trades on green days against red days",
      list.filter((t) => dayNet[t.date] > 0),
      list.filter((t) => dayNet[t.date] < 0),
      "Green days",
      "Red days",
      [
        ["Days", (S, l) => String(new Set(l.map((t) => t.date)).size)],
        [
          "Trades per day",
          (S, l) => {
            const n = new Set(l.map((t) => t.date)).size;
            return n ? (l.length / n).toFixed(1) : "–";
          },
        ],
      ],
    )}
<div class="card"><h3>Daily P&amp;L</h3><div class="fig sm"><svg data-chart="r2"></svg></div></div></div>`;
  later.push(["r2", dayChart(days.slice(-90))]);
  return body;
}
