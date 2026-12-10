// The Dashboard screen: headline numbers and charts.

import { divBars } from "../components/bar-charts.js";
import { charts, mount } from "../components/chart-mount.js";
import { dayChart } from "../components/daily-chart.js";
import { eqChart } from "../components/equity-chart.js";
import { filtersHTML } from "../components/filter-bar.js";
import { sampleBar } from "../components/page-parts.js";
import { fdate, pad, pd } from "../utils/dates.js";
import { $, esc } from "../utils/dom.js";
import { F, RANGES, view } from "../utils/filters.js";
import { cls, money } from "../utils/money.js";
import { groupBy, stats } from "../utils/stats.js";

export function dashboard() {
  const list = view(),
    S = stats(list);
  if (!list.length)
    return (
      sampleBar() +
      filtersHTML() +
      `<div class="card empty"><h2>No trades yet</h2><p>Add a trade or import a CSV from your broker to see your stats.</p><p><button class="btn pri" data-act="add" type="button">+ Add trade</button> <a class="btn" href="#import">Import CSV</a></p></div>`
    );
  const rl = RANGES.find((r) => r[0] === F.range)[1].toLowerCase();
  const head =
    S.net >= 0
      ? `Up ${money(S.net)} over ${S.n} trade${S.n === 1 ? "" : "s"}`
      : `Down ${money(-S.net)} over ${S.n} trade${S.n === 1 ? "" : "s"}`;
  const days = groupBy(list, (t) => t.date).sort((a, b) => a.k.localeCompare(b.k));
  const dshow = days.slice(-60);
  const gd = days.filter((d) => d.net > 0).length;
  const tags = groupBy(list, (t) => t.tags || []).sort((a, b) => b.net - a.net);
  const syms = groupBy(list, (t) => t.symbol).sort((a, b) => b.net - a.net);
  const wd = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const byWd = groupBy(list, (t) => (pd(t.date).getDay() + 6) % 7).sort((a, b) => a.k - b.k);
  const byHr = groupBy(
    list.filter((t) => t.time),
    (t) => +t.time.slice(0, 2),
  ).sort((a, b) => a.k - b.k);
  const recent = list.slice(-6).reverse();
  charts.clear();
  const html =
    sampleBar() +
    `<div style="display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:12px;margin-top:22px"><h1>${esc(head)}</h1><span class="note">${esc(rl === "all time" ? "All time" : rl[0].toUpperCase() + rl.slice(1))}, ${S.wins} winners and ${S.losses} losers</span></div>` +
    filtersHTML() +
    `
<div class="hero"><div class="field">
<div><div style="font-size:14px;font-weight:600">Net P&amp;L</div><div class="fig-n">${esc(money(S.net, 1))}</div></div>
<div style="font-size:15px">${Math.round(S.wr * 100)}% win rate · ${esc(money(S.exp, 1))} per trade${S.avgR != null ? ` · ${S.avgR.toFixed(2)}R average` : ""}</div>
<div class="kv"><div><span>Profit factor</span><b>${S.pf === Infinity ? "∞" : S.pf.toFixed(2)}</b></div><div><span>Max drawdown</span><b>${esc(money(S.dd))}</b></div><div><span>Average win</span><b>${esc(money(S.aw))}</b></div><div><span>Average loss</span><b>${esc(money(S.al))}</b></div><div><span>Best trade</span><b>${esc(money(S.best, 1))}</b></div><div><span>Worst trade</span><b>${esc(money(S.worst, 1))}</b></div></div>
</div><div class="chartbox"><h3>Equity curve, trade by trade</h3><div class="fig"><svg data-chart="eq" role="img" aria-label="Cumulative P&L chart"></svg></div></div></div>
<div class="grid2"><div class="card"><h3>Daily P&amp;L</h3><p class="note" style="margin:0 0 8px">${gd} of ${days.length} trading days were green${days.length > 60 ? ", last 60 shown" : ""}.</p><div class="fig sm"><svg data-chart="day" role="img" aria-label="Daily P&L bars"></svg></div></div>
<div class="card recent"><h3>Recent trades</h3>${recent.map((t) => `<a data-open="${esc(t.id)}" tabindex="0"><span class="pill">${esc(t.side)}</span><span><b>${esc(t.symbol)}</b> <span class="note">${esc(fdate(t.date))}${t.time ? " " + esc(t.time) : ""}</span></span><span class="num ${cls(t.pnl)}"><b>${esc(money(t.pnl, 1))}</b></span></a>`).join("")}<p style="margin:10px 0 0"><a href="#trades" style="color:var(--ink)">All trades</a></p></div></div>
<div class="grid3"><div class="card"><h3>By tag</h3><div class="scroll"><table><thead><tr><th>Tag</th><th class="num">Trades</th><th class="num">Win %</th><th class="num">Net</th></tr></thead><tbody>${
      tags
        .slice(0, 10)
        .map(
          (g) =>
            `<tr><td>${esc(g.k)}</td><td class="num">${g.n}</td><td class="num">${Math.round((g.w / g.n) * 100)}%</td><td class="num ${cls(g.net)}">${esc(money(g.net, 1))}</td></tr>`,
        )
        .join("") || '<tr><td colspan="4" class="note">No tags yet.</td></tr>'
    }</tbody></table></div></div>
<div class="card"><h3>By weekday</h3>${divBars(byWd, (k) => wd[k])}<h3 style="margin-top:18px">By entry hour</h3>${divBars(byHr, (k) => pad(k) + ":00")}</div>
<div class="card"><h3>By symbol</h3>${divBars(syms.length > 10 ? [...syms.slice(0, 5), ...syms.slice(-5)] : syms)}</div></div>`;
  setTimeout(() => {
    const e = $("svg[data-chart=eq]"),
      d = $("svg[data-chart=day]");
    if (e) charts.set(e, eqChart(list));
    if (d) charts.set(d, dayChart(dshow));
    mount();
  });
  return html;
}
