// Statistics: win rate, profit factor, drawdown, grouping trades, and chart scale steps.

import { rOf } from "./trade-math.js";

export function stats(list) {
  const w = list.filter((t) => t.pnl > 0),
    l = list.filter((t) => t.pnl < 0);
  const gw = w.reduce((a, t) => a + t.pnl, 0),
    gl = l.reduce((a, t) => a + t.pnl, 0),
    net = gw + gl;
  let c = 0,
    peak = 0,
    dd = 0;
  list.forEach((t) => {
    c += t.pnl;
    peak = Math.max(peak, c);
    dd = Math.min(dd, c - peak);
  });
  const rs = list.map(rOf).filter((x) => x != null);
  return {
    n: list.length,
    net,
    gw,
    gl,
    wins: w.length,
    losses: l.length,
    wr: list.length ? w.length / list.length : 0,
    pf: gl ? gw / -gl : gw ? Infinity : 0,
    aw: w.length ? gw / w.length : 0,
    al: l.length ? gl / l.length : 0,
    exp: list.length ? net / list.length : 0,
    dd,
    avgR: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null,
    best: Math.max(0, ...list.map((t) => t.pnl)),
    worst: Math.min(0, ...list.map((t) => t.pnl)),
  };
}

export function groupBy(list, fn) {
  const m = new Map();
  list.forEach((t) => {
    [].concat(fn(t)).forEach((k) => {
      if (k == null || k === "") return;
      const g = m.get(k) || { k, n: 0, net: 0, w: 0 };
      g.n++;
      g.net += t.pnl;
      if (t.pnl > 0) g.w++;
      m.set(k, g);
    });
  });
  return [...m.values()];
}

export function nice(lo, hi, n) {
  if (hi === lo) {
    hi += 1;
    lo -= 1;
  }
  const raw = (hi - lo) / n,
    p = 10 ** Math.floor(Math.log10(raw)),
    f = raw / p,
    st = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
  const out = [];
  for (let v = Math.floor(lo / st) * st; v <= Math.ceil(hi / st) * st + st / 2; v += st)
    out.push(+v.toFixed(10));
  return out;
}

export function buckets(list, val, defs) {
  return defs.map(([k, lo, hi]) => {
    const ts = list.filter((t) => {
      const v = val(t);
      return v != null && v >= lo && v < hi;
    });
    return {
      k,
      n: ts.length,
      w: ts.filter((t) => t.pnl > 0).length,
      net: ts.reduce((x, t) => x + t.pnl, 0),
    };
  });
}
