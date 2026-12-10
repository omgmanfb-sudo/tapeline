// Basic trade maths: profit or loss, R multiple, and ids.

export const TYPES = ["Stock", "Option", "Future", "Forex", "Crypto", "ETF"];

export const newId = () => "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const pnlOf = (t) =>
  t.pnlFixed
    ? +t.pnl || 0
    : (+t.exit - +t.entry) * +t.qty * (+t.mult || 1) * (t.side === "Short" ? -1 : 1) -
      (+t.fees || 0);

export const rOf = (t) => {
  const risk = Math.abs(+t.entry - +t.stop) * +t.qty * (+t.mult || 1);
  return t.stop && risk > 0 ? t.pnl / risk : null;
};

export const key = (t) =>
  [t.date, t.time || "", t.symbol, +(+t.qty).toFixed(4), +(+t.entry).toFixed(4)].join("|");
