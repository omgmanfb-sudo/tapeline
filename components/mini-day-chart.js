// The small intraday line on each journal day card.

export function miniDay(ts) {
  return (s) => {
    const W = s.clientWidth,
      H = s.clientHeight;
    if (!W || !H) return;
    const o = ts
      .slice()
      .sort((a, b) => (a.exitTime || a.time || "").localeCompare(b.exitTime || b.time || ""));
    const pts = [0];
    let c = 0;
    o.forEach((t) => pts.push((c += t.pnl)));
    const lo = Math.min(0, ...pts),
      hi = Math.max(0, ...pts),
      rg = hi - lo || 1;
    const X = (i) => 6 + ((W - 12) * i) / Math.max(1, pts.length - 1),
      Y = (v) => 8 + (H - 16) * (1 - (v - lo) / rg);
    s.innerHTML = `<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--mute)" stroke-dasharray="3 3"/><path d="${pts.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + "," + Y(v).toFixed(1)).join("")}" fill="none" stroke="var(--${c >= 0 ? "up" : "dn"})" stroke-width="2.4" stroke-linejoin="round"/>${pts.map((v, i) => (i ? `<circle cx="${X(i)}" cy="${Y(v)}" r="3" fill="var(--${o[i - 1].pnl >= 0 ? "up" : "dn"})"/>` : "")).join("")}`;
  };
}
