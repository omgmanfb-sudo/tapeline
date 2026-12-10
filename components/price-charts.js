// The price chart on a trade's page (candles or a line), with entry and exit marked.

import { fdate } from "../utils/dates.js";
import { esc } from "../utils/dom.js";
import { compact, px } from "../utils/money.js";
import { nice } from "../utils/stats.js";

export function candleChart(t, cc) {
  return (s) => {
    const W = s.clientWidth,
      H = s.clientHeight;
    if (!W || !H) return;
    const B = cc.bars,
      n = B.length,
      m = { l: 6, r: W < 520 ? 50 : 64, t: 14, b: 26 };
    const lo = Math.min(...B.map((b) => b.l), +t.entry, +t.exit),
      hi = Math.max(...B.map((b) => b.h), +t.entry, +t.exit),
      tk = nice(lo, hi, 4).filter((v) => v >= lo - (hi - lo) * 0.2 && v <= hi + (hi - lo) * 0.2),
      pad2 = (hi - lo) * 0.06 || 1,
      y0 = lo - pad2,
      y1 = hi + pad2;
    const bw = (W - m.l - m.r) / n,
      X = (i) => m.l + (i + 0.5) * bw,
      Y = (v) => m.t + (H - m.t - m.b) * (1 - (v - y0) / (y1 - y0));
    const idxOf = (d, tm) => {
      if (cc.kind === "intraday") {
        let j = 0;
        B.forEach((b, i) => {
          if (tm && b.k <= tm) j = i;
        });
        return j;
      }
      let j = B.findIndex((b) => b.k >= d);
      return j < 0 ? n - 1 : j;
    };
    const fills =
      t.fills && t.fills.length
        ? t.fills
        : [
            { d: t.date, t: t.time, s: t.side === "Short" ? "S" : "B", p: t.entry },
            {
              d: t.exitDate || t.date,
              t: t.exitTime,
              s: t.side === "Short" ? "B" : "S",
              p: t.exit,
            },
          ];
    const cnd = B.map((b, i) => {
      const up = b.c >= b.o,
        col = up ? "var(--up)" : "var(--dn)";
      return `<line x1="${X(i)}" x2="${X(i)}" y1="${Y(b.h)}" y2="${Y(b.l)}" stroke="${col}"/><rect x="${(X(i) - Math.max(1, bw * 0.32)).toFixed(1)}" width="${Math.max(1.5, bw * 0.64).toFixed(1)}" y="${Math.min(Y(b.o), Y(b.c)).toFixed(1)}" height="${Math.max(1, Math.abs(Y(b.o) - Y(b.c))).toFixed(1)}" fill="${col}"/>`;
    }).join("");
    const mk = fills
      .map((f) => {
        const x = X(idxOf(f.d, f.t)),
          y = Y(+f.p),
          buy = f.s === "B";
        return buy
          ? `<path d="M${x},${y + 4}l7,12h-14z" fill="var(--up)" stroke="var(--bg)" stroke-width="1.5"><title>Buy ${esc(px(f.q))} at ${esc(px(f.p))}</title></path>`
          : `<path d="M${x},${y - 4}l7,-12h-14z" fill="var(--dn)" stroke="var(--bg)" stroke-width="1.5"><title>Sell ${esc(px(f.q))} at ${esc(px(f.p))}</title></path>`;
      })
      .join("");
    const lines = [
      [t.entry, "Entry"],
      [t.exit, "Exit"],
    ]
      .map(
        ([v, l]) =>
          `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(+v)}" y2="${Y(+v)}" stroke="var(--ink)" stroke-dasharray="4 4" opacity=".55"/><text x="${W - m.r + 6}" y="${Y(+v) + 4}" style="fill:var(--ink)">${l}</text>`,
      )
      .join("");
    const lbl = (k) => (cc.kind === "intraday" ? k : fdate(k));
    s.innerHTML =
      tk
        .map(
          (v) =>
            `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${m.l}" y="${Y(v) - 5}">${esc(px(v))}</text>`,
        )
        .join("") +
      cnd +
      lines +
      mk +
      `<text x="${m.l}" y="${H - 6}">${esc(lbl(B[0].k))}</text><text x="${W - m.r}" y="${H - 6}" text-anchor="end">${esc(lbl(B[n - 1].k))}</text>`;
  };
}

export function runChart(t, cc) {
  return (s) => {
    const W = s.clientWidth,
      H = s.clientHeight;
    if (!W || !H) return;
    const dir = t.side === "Short" ? -1 : 1,
      mult = (+t.mult || 1) * +t.qty;
    const f5 = (x) => (x ? x.slice(0, 4) + (+x[4] < 5 ? "0" : "5") : "");
    const st = f5(t.time);
    const B = cc.bars.filter((b) => (!st || b.k >= st) && (!t.exitTime || b.k <= t.exitTime));
    if (B.length < 2) {
      s.innerHTML = `<text x="8" y="20">Not enough bars inside the trade to draw running P&amp;L.</text>`;
      return;
    }
    const v = B.map((b) => (b.c - t.entry) * dir * mult),
      m = { l: 6, r: 10, t: 14, b: 26 },
      tk = nice(Math.min(0, ...v), Math.max(0, ...v), 3),
      y0 = tk[0],
      y1 = tk[tk.length - 1];
    const X = (i) => m.l + ((W - m.l - m.r) * i) / (B.length - 1),
      Y = (x) => m.t + (H - m.t - m.b) * (1 - (x - y0) / (y1 - y0)),
      path = v.map((x, i) => (i ? "L" : "M") + X(i).toFixed(1) + "," + Y(x).toFixed(1)).join("");
    s.innerHTML =
      `<defs><clipPath id="ru"><rect x="0" y="0" width="${W}" height="${Y(0)}"/></clipPath><clipPath id="rd"><rect x="0" y="${Y(0)}" width="${W}" height="${H}"/></clipPath></defs>` +
      tk
        .map(
          (x) =>
            `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(x)}" y2="${Y(x)}" stroke="var(--line)"/><text x="${m.l}" y="${Y(x) - 5}">${esc(compact(x).replace("+", ""))}</text>`,
        )
        .join("") +
      `<path d="${path}L${X(B.length - 1)},${Y(0)}L${X(0)},${Y(0)}Z" fill="var(--up)" opacity=".18" clip-path="url(#ru)"/><path d="${path}L${X(B.length - 1)},${Y(0)}L${X(0)},${Y(0)}Z" fill="var(--dn)" opacity=".18" clip-path="url(#rd)"/><path d="${path}" fill="none" stroke="var(--ink)" stroke-width="2"/><text x="${m.l}" y="${H - 6}">${esc(B[0].k)}</text><text x="${W - m.r}" y="${H - 6}" text-anchor="end">${esc(B[B.length - 1].k)}</text>`;
  };
}
