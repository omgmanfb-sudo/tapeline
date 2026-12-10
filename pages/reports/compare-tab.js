// Reports, Compare tab: pick two groups of trades and compare them.

import { cmpTable } from "../../components/compare-table.js";
import { render } from "../../router.js";
import { pd, ymd } from "../../utils/dates.js";
import { esc } from "../../utils/dom.js";
import { accounts, acctOf, all, match } from "../../utils/filters.js";
import { compact, money } from "../../utils/money.js";
import { nice } from "../../utils/stats.js";

const CMP = { a: "side:Long", b: "side:Short" };

function cmpOptions() {
  const o = [
    ["all", "All trades"],
    ["side:Long", "Long trades"],
    ["side:Short", "Short trades"],
  ];
  [...new Set(all().flatMap((t) => t.tags || []))]
    .sort()
    .forEach((g) => o.push(["tag:" + g, "Tag: " + g]));
  [...new Set(all().map((t) => t.symbol))]
    .sort()
    .forEach((x) => o.push(["sym:" + x, "Symbol: " + x]));
  accounts().forEach((x) => o.push(["acct:" + x, "Account: " + x]));
  [...new Set(all().map((t) => t.date.slice(0, 7)))]
    .sort()
    .reverse()
    .forEach((x) =>
      o.push([
        "mon:" + x,
        "Month: " + pd(x + "-01").toLocaleDateString(undefined, { month: "long", year: "numeric" }),
      ]),
    );
  return o;
}

function cmpFilter(k) {
  const [t, ...r] = k.split(":"),
    v = r.join(":");
  return t === "side"
    ? (x) => x.side === v
    : t === "tag"
      ? (x) => (x.tags || []).includes(v)
      : t === "sym"
        ? (x) => x.symbol === v
        : t === "acct"
          ? (x) => acctOf(x) === v
          : t === "mon"
            ? (x) => x.date.startsWith(v)
            : () => true;
}

/* Reports, "compare" tab. Returns the HTML and adds any charts to `later`. */
export function compareReport(list, days, S, later) {
  let body = "";
  const opts = cmpOptions(),
    sel = (id, v) =>
      `<select id="${id}" style="width:100%;min-height:44px;font-size:16px;border:1px solid var(--line);border-radius:10px;background:var(--bg);padding:0 12px">${opts.map(([k, l]) => `<option value="${esc(k)}"${k === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const lbl = (k) => (opts.find((o) => o[0] === k) || [k, k])[1];
  const A = list.filter(cmpFilter(CMP.a)),
    B = list.filter(cmpFilter(CMP.b));
  const now = new Date(),
    cm = ymd(now).slice(0, 7),
    lm = ymd(new Date(now.getFullYear(), now.getMonth() - 1, 1)).slice(0, 7),
    base = all().filter(match);
  body = `<div class="card"><h3>Pick two groups to compare</h3><div class="fpanel" style="padding:0"><div><label for="cA">Group A</label>${sel("cA", CMP.a)}</div><div><label for="cB">Group B</label>${sel("cB", CMP.b)}</div></div></div>
<div class="grid2">${cmpTable(
    "Side by side",
    A,
    B,
    lbl(CMP.a).replace(/^\w+: /, ""),
    lbl(CMP.b).replace(/^\w+: /, ""),
    [
      ["Average R", (S) => (S.avgR == null ? "–" : S.avgR.toFixed(2) + "R")],
      ["Max drawdown", (S) => money(S.dd)],
    ],
  )}
<div class="card"><h3>Equity curves</h3><p class="note" style="margin-top:0">Group A in black, group B in grey.</p><div class="fig sm"><svg data-chart="cmp"></svg></div></div>
${cmpTable(
  "This month against last month",
  base.filter((t) => t.date.startsWith(cm)),
  base.filter((t) => t.date.startsWith(lm)),
  pd(cm + "-01").toLocaleDateString(undefined, { month: "short" }),
  pd(lm + "-01").toLocaleDateString(undefined, { month: "short" }),
)}</div>`;
  later.push([
    "cmp",
    (s) => {
      const W = s.clientWidth,
        H = s.clientHeight;
      if (!W || !H) return;
      const cum = (l) => {
        let c = 0;
        return [0, ...l.map((t) => (c += t.pnl))];
      };
      const a = cum(A),
        b = cum(B),
        m = { l: 6, r: 10, t: 14, b: 10 };
      const tk = nice(Math.min(0, ...a, ...b), Math.max(0, ...a, ...b), 4),
        y0 = tk[0],
        y1 = tk[tk.length - 1];
      const Y = (v) => m.t + (H - m.t - m.b) * (1 - (v - y0) / (y1 - y0));
      const path = (p) =>
        p
          .map(
            (v, i) =>
              (i ? "L" : "M") +
              (m.l + ((W - m.l - m.r) * i) / Math.max(1, p.length - 1)).toFixed(1) +
              "," +
              Y(v).toFixed(1),
          )
          .join("");
      s.innerHTML =
        tk
          .map(
            (v) =>
              `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${m.l}" y="${Y(v) - 5}">${esc(compact(v).replace("+", ""))}</text>`,
          )
          .join("") +
        `<path d="${path(b)}" fill="none" stroke="var(--mute)" stroke-width="2"/><path d="${path(a)}" fill="none" stroke="var(--ink)" stroke-width="2.2"/>`;
    },
  ]);
  return body;
}

export function onCompareChange(t) {
  if (t.id === "cA") {
    CMP.a = t.value;
    render();
  }
  if (t.id === "cB") {
    CMP.b = t.value;
    render();
  }
}
