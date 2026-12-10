// Reports, Risk tab: results in R (multiples of your risk).

import { figs } from "../../components/page-parts.js";
import { esc } from "../../utils/dom.js";
import { cls } from "../../utils/money.js";
import { buckets, groupBy } from "../../utils/stats.js";
import { rOf } from "../../utils/trade-math.js";

/* Reports, "risk" tab. Returns the HTML and adds any charts to `later`. */
export function riskReport(list, days, S, later) {
  let body = "";
  const rb = buckets(list, rOf, [
    ["≤−2", -Infinity, -2],
    ["−2…−1", -2, -1],
    ["−1…0", -1, 0],
    ["0…1", 0, 1],
    ["1…2", 1, 2],
    ["2…3", 2, 3],
    ["≥3", 3, Infinity],
  ]);
  const withR = list.filter((t) => rOf(t) != null),
    rs = withR.map(rOf),
    rmx = Math.max(1, ...rb.map((b) => b.n));
  const tagR = groupBy(withR, (t) => t.tags || [])
    .map((g) => {
      const v = withR.filter((t) => (t.tags || []).includes(g.k)).map(rOf);
      return { k: g.k, n: g.n, r: v.reduce((a, b) => a + b, 0) / v.length };
    })
    .sort((a, b) => b.r - a.r);
  body = withR.length
    ? figs([
        ["Average R", (rs.reduce((a, b) => a + b, 0) / rs.length).toFixed(2) + "R", 1],
        ["Total R", rs.reduce((a, b) => a + b, 0).toFixed(1) + "R"],
        ["Best trade", Math.max(...rs).toFixed(2) + "R"],
        ["Worst trade", Math.min(...rs).toFixed(2) + "R"],
        ["Trades with a stop", Math.round((withR.length / list.length) * 100) + "%"],
        ["Losses beyond −1R", String(rs.filter((r) => r < -1.05).length)],
      ]) +
      `<div class="grid2" style="margin-top:0"><div class="card"><h3>How your R results spread out</h3><div class="hist">${rb.map((b, i) => `<div><span>${b.n || ""}</span><b style="height:${((b.n / rmx) * 85).toFixed(1)}%;background:var(--${i < 3 ? "dn" : "up"})"></b></div>`).join("")}</div><div class="hlab">${rb.map((b) => `<span>${esc(b.k)}</span>`).join("")}</div><p class="note" style="margin:8px 0 0">Losses beyond −1R mean a stop was moved or skipped.</p></div>
<div class="card"><h3>Average R by tag</h3>${tagR.length ? `<div class="rows">${tagR.map((r) => `<div class="rw"><span>${esc(r.k)}</span><span class="trk"><b style="${r.r >= 0 ? "left:50%" : "right:50%"};width:${Math.min(50, Math.abs(r.r) * 20).toFixed(1)}%;background:var(--${r.r >= 0 ? "up" : "dn"})"></b></span><span class="num ${cls(r.r)}">${r.r.toFixed(2)}R</span></div>`).join("")}</div>` : '<p class="note">No tagged trades with a stop.</p>'}</div></div>`
    : '<div class="card empty">Add a stop price to your trades to see results in R.</div>';
  return body;
}
