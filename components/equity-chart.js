// The cumulative profit and loss line chart.

import { fdate } from "../utils/dates.js";
import { esc } from "../utils/dom.js";
import { compact } from "../utils/money.js";
import { nice } from "../utils/stats.js";

export function eqChart(list) {
  return (s) => {
    const W = s.clientWidth,
      H = s.clientHeight;
    if (!W || !H) return;
    const pts = [0];
    let c = 0;
    list.forEach((t) => pts.push((c += t.pnl)));
    const m = { l: 6, r: W < 520 ? 14 : 20, t: 14, b: 26 };
    const tk = nice(Math.min(0, ...pts), Math.max(0, ...pts), 4),
      y0 = tk[0],
      y1 = tk[tk.length - 1];
    const X = (i) => m.l + ((W - m.l - m.r) * i) / Math.max(1, pts.length - 1),
      Y = (v) => m.t + (H - m.t - m.b) * (1 - (v - y0) / (y1 - y0));
    const line = pts
      .map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + "," + Y(v).toFixed(1))
      .join("");
    const area = line + `L${X(pts.length - 1).toFixed(1)},${Y(0)}L${X(0)},${Y(0)}Z`;
    let len = 0;
    for (let i = 1; i < pts.length; i++)
      len += Math.hypot(X(i) - X(i - 1), Y(pts[i]) - Y(pts[i - 1]));
    const grid = tk
      .map(
        (v) =>
          `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" ${v === 0 ? 'stroke-dasharray="4 4" style="stroke:var(--mute)"' : ""}/><text x="${m.l}" y="${Y(v) - 5}">${esc(compact(v).replace("+", ""))}</text>`,
      )
      .join("");
    const d0 = list[0],
      d1 = list[list.length - 1];
    const xl = list.length
      ? `<text x="${m.l}" y="${H - 6}">${esc(fdate(d0.date))}</text><text x="${W - m.r}" y="${H - 6}" text-anchor="end">${esc(fdate(d1.date))}</text>`
      : "";
    const ex = X(pts.length - 1),
      ey = Y(pts[pts.length - 1]);
    s.innerHTML = `<defs><clipPath id="cu"><rect x="0" y="0" width="${W}" height="${Y(0)}"/></clipPath><clipPath id="cd"><rect x="0" y="${Y(0)}" width="${W}" height="${H}"/></clipPath></defs>${grid}
  <path d="${area}" fill="var(--up)" opacity=".16" clip-path="url(#cu)"/><path d="${area}" fill="var(--dn)" opacity=".16" clip-path="url(#cd)"/>
  <path class="eq-line" d="${line}" fill="none" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round" style="--len:${len.toFixed(0)}"/>
  <circle cx="${ex}" cy="${ey}" r="4.5" fill="var(--ink)"/>${xl}`;
  };
}
