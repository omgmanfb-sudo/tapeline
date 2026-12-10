// The daily profit and loss bar chart.

import { fdate } from "../utils/dates.js";
import { esc } from "../utils/dom.js";
import { compact, money } from "../utils/money.js";
import { nice } from "../utils/stats.js";

export function dayChart(days) {
  return (s) => {
    const W = s.clientWidth,
      H = s.clientHeight;
    if (!W || !H) return;
    const vals = days.map((d) => d.net),
      m = { l: 6, r: 6, t: 14, b: 26 };
    const tk = nice(Math.min(0, ...vals), Math.max(0, ...vals), 3),
      y0 = tk[0],
      y1 = tk[tk.length - 1];
    const Y = (v) => m.t + (H - m.t - m.b) * (1 - (v - y0) / (y1 - y0)),
      bw = (W - m.l - m.r) / Math.max(1, days.length);
    const grid = tk
      .map(
        (v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/>`,
      )
      .join("");
    const bars = days
      .map(
        (d, i) =>
          `<rect x="${(m.l + i * bw + bw * 0.15).toFixed(1)}" width="${Math.max(1, bw * 0.7).toFixed(1)}" y="${Math.min(Y(0), Y(d.net)).toFixed(1)}" height="${Math.max(1, Math.abs(Y(d.net) - Y(0))).toFixed(1)}" rx="2" fill="${d.net >= 0 ? "var(--up)" : "var(--dn)"}"><title>${esc(fdate(d.k))}: ${esc(money(d.net, 1))}</title></rect>`,
      )
      .join("");
    const lab = tk
      .map((v) => `<text x="${m.l}" y="${Y(v) - 5}">${esc(compact(v).replace("+", ""))}</text>`)
      .join("");
    const xl = days.length
      ? `<text x="${m.l}" y="${H - 6}">${esc(fdate(days[0].k))}</text><text x="${W - m.r}" y="${H - 6}" text-anchor="end">${esc(fdate(days[days.length - 1].k))}</text>`
      : "";
    s.innerHTML =
      grid +
      `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--mute)"/>` +
      bars +
      lab +
      xl;
  };
}
