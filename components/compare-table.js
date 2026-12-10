// A table that compares two groups of trades side by side.

import { esc } from "../utils/dom.js";
import { cls, money } from "../utils/money.js";
import { stats } from "../utils/stats.js";

const MROWS = [
  ["Trades", (S) => String(S.n)],
  ["Net P&L", (S) => money(S.net, 1), (S) => S.net],
  ["Win rate", (S) => (S.n ? Math.round(S.wr * 100) + "%" : "–")],
  ["Average trade", (S) => (S.n ? money(S.exp, 1) : "–"), (S) => S.exp],
  ["Profit factor", (S) => (S.n ? (S.pf === Infinity ? "∞" : S.pf.toFixed(2)) : "–")],
  ["Average win", (S) => (S.wins ? money(S.aw) : "–")],
  ["Average loss", (S) => (S.losses ? money(S.al) : "–")],
];

export function cmpTable(title, a, b, la, lb, extra) {
  const A = stats(a),
    B = stats(b);
  const rows = (extra || []).concat(MROWS);
  return `<div class="card"><h3>${esc(title)}</h3><div class="scroll"><table><thead><tr><th></th><th class="num">${esc(la)}</th><th class="num">${esc(lb)}</th></tr></thead><tbody>${rows.map(([l, f, c]) => `<tr><td>${esc(l)}</td><td class="num ${c ? cls(c(A)) : ""}">${esc(f(A, a))}</td><td class="num ${c ? cls(c(B)) : ""}">${esc(f(B, b))}</td></tr>`).join("")}</tbody></table></div></div>`;
}
