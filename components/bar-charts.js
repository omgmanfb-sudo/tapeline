// Simple bar charts: up/down bars and vertical bars.

import { fdate } from "../utils/dates.js";
import { esc } from "../utils/dom.js";
import { cls, money } from "../utils/money.js";
import { nice } from "../utils/stats.js";

export const divBars = (rows, fmtK) => {
  const mx = Math.max(1, ...rows.map((r) => Math.abs(r.net)));
  return rows.length
    ? `<div class="rows">${rows.map((r) => `<div class="rw"><span>${esc(fmtK ? fmtK(r.k) : r.k)}</span><span class="trk"><b style="${r.net >= 0 ? "left:50%" : "right:50%"};width:${((Math.abs(r.net) / mx) * 50).toFixed(1)}%;background:var(--${r.net >= 0 ? "up" : "dn"})"></b></span><span class="num ${cls(r.net)}">${esc(money(r.net, 1))}</span></div>`).join("")}</div>`
    : '<p class="note">No trades in this view.</p>';
};

export function vbarChart(rows, val, fmt, colorFn) {
  return (s) => {
    const W = s.clientWidth,
      H = s.clientHeight;
    if (!W || !H) return;
    const vals = rows.map(val),
      m = { l: 6, r: 6, t: 14, b: 26 };
    const tk = nice(Math.min(0, ...vals), Math.max(0, ...vals), 3),
      y0 = tk[0],
      y1 = tk[tk.length - 1];
    const Y = (v) => m.t + (H - m.t - m.b) * (1 - (v - y0) / (y1 - y0)),
      bw = (W - m.l - m.r) / Math.max(1, rows.length);
    s.innerHTML =
      tk
        .map(
          (v) =>
            `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/>`,
        )
        .join("") +
      rows
        .map((r, i) => {
          const v = vals[i];
          return `<rect x="${(m.l + i * bw + bw * 0.15).toFixed(1)}" width="${Math.max(1, bw * 0.7).toFixed(1)}" y="${Math.min(Y(0), Y(v)).toFixed(1)}" height="${Math.max(1, Math.abs(Y(v) - Y(0))).toFixed(1)}" rx="2" fill="${colorFn(r, v)}"><title>${esc(fdate(r.k))}: ${esc(fmt(v))}</title></rect>`;
        })
        .join("") +
      tk.map((v) => `<text x="${m.l}" y="${Y(v) - 5}">${esc(fmt(v))}</text>`).join("") +
      (rows.length
        ? `<text x="${m.l}" y="${H - 6}">${esc(fdate(rows[0].k))}</text><text x="${W - m.r}" y="${H - 6}" text-anchor="end">${esc(fdate(rows[rows.length - 1].k))}</text>`
        : "");
  };
}
