// Reports, Detailed tab: results by day, hour, hold time, price, size and more.

import { cmpTable } from "../../components/compare-table.js";
import { bt } from "../../components/page-parts.js";
import { holdOf, pad, pd } from "../../utils/dates.js";
import { accounts, acctOf } from "../../utils/filters.js";
import { buckets, groupBy } from "../../utils/stats.js";

/* Reports, "detailed" tab. Returns the HTML and adds any charts to `later`. */
export function detailedReport(list, days, S, later) {
  let body = "";
  const wd = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const g = (fn, sort) => groupBy(list, fn).sort(sort || ((a, b) => (a.k < b.k ? -1 : 1)));
  const byWd = g(
    (t) => (pd(t.date).getDay() + 6) % 7,
    (a, b) => a.k - b.k,
  ).map((r) => ({ ...r, k: wd[r.k] }));
  const byHr = g(
    (t) => (t.time ? +t.time.slice(0, 2) : null),
    (a, b) => a.k - b.k,
  ).map((r) => ({ ...r, k: pad(r.k) + ":00" }));
  const byMo = g(
    (t) => pd(t.date).getMonth(),
    (a, b) => a.k - b.k,
  ).map((r) => ({
    ...r,
    k: new Date(2000, r.k, 1).toLocaleDateString(undefined, { month: "long" }),
  }));
  const hold = buckets(list, holdOf, [
    ["Under 5 min", 0, 5],
    ["5 to 15 min", 5, 15],
    ["15 to 30 min", 15, 30],
    ["30 to 60 min", 30, 60],
    ["1 to 2 hours", 60, 120],
    ["Over 2 hours", 120, 1440],
    ["Overnight or longer", 1440, Infinity],
  ]).filter((b) => b.n);
  const price = buckets(list, (t) => +t.entry, [
    ["Under 5", 0, 5],
    ["5 to 10", 5, 10],
    ["10 to 20", 10, 20],
    ["20 to 50", 20, 50],
    ["50 to 100", 50, 100],
    ["100 to 200", 100, 200],
    ["200 to 500", 200, 500],
    ["500 and up", 500, Infinity],
  ]).filter((b) => b.n);
  const size = buckets(list, (t) => +t.qty, [
    ["1 to 9", 0, 10],
    ["10 to 49", 10, 50],
    ["50 to 99", 50, 100],
    ["100 to 499", 100, 500],
    ["500 to 999", 500, 1000],
    ["1,000 and up", 1000, Infinity],
  ]).filter((b) => b.n);
  const syms = g(
    (t) => t.symbol,
    (a, b) => b.n - a.n,
  ).slice(0, 15);
  body = `<div class="grid2" style="margin-top:0">${cmpTable(
    "Long against short",
    list.filter((t) => t.side !== "Short"),
    list.filter((t) => t.side === "Short"),
    "Long",
    "Short",
  )}
<div class="card"><h3>By day of week</h3>${bt(byWd, "Day")}</div>
<div class="card"><h3>By hour of entry</h3>${bt(byHr, "Hour")}</div>
<div class="card"><h3>By time in trade</h3>${bt(hold, "Held")}</div>
<div class="card"><h3>By entry price</h3>${bt(price, "Price")}</div>
<div class="card"><h3>By position size</h3>${bt(size, "Quantity")}</div>
<div class="card"><h3>By month of year</h3>${bt(byMo, "Month")}</div>
<div class="card"><h3>By instrument</h3>${bt(
    g(
      (t) => t.type || "Stock",
      (a, b) => b.n - a.n,
    ),
    "Instrument",
  )}</div>
<div class="card"><h3>Most traded symbols</h3>${bt(syms, "Symbol")}</div>
${
  accounts().length > 1
    ? `<div class="card"><h3>By account</h3>${bt(
        g(acctOf, (a, b) => b.n - a.n),
        "Account",
      )}</div>`
    : ""
}</div>`;
  return body;
}
