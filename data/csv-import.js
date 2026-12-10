// Turn a broker's CSV file into Tapeline trades (matches buys and sells into round trips).

import { toast } from "../components/toast.js";
import { num, parseCSV, parseDT, sideOf } from "./csv-parse.js";
import { state } from "./state.js";
import { render } from "../router.js";
import { key, newId, pnlOf } from "../utils/trade-math.js";

export const IMP = {
  rows: null,
  head: [],
  mode: "fills",
  map: {},
  type: "Stock",
  mult: 1,
  tag: "",
  name: "",
  account: "Main",
};

export const FIELDS = {
  fills: [
    ["date", "Date or date/time", 1],
    ["time", "Time"],
    ["symbol", "Symbol", 1],
    ["side", "Side (buy/sell)"],
    ["qty", "Quantity", 1],
    ["price", "Price", 1],
    ["fees", "Fees / commission"],
  ],
  trades: [
    ["date", "Date", 1],
    ["time", "Entry time"],
    ["exitTime", "Exit time"],
    ["symbol", "Symbol", 1],
    ["side", "Side (long/short)"],
    ["qty", "Quantity", 1],
    ["entry", "Entry price", 1],
    ["exit", "Exit price", 1],
    ["fees", "Fees"],
    ["pnl", "P&L (if given)"],
    ["tags", "Tags / setup"],
    ["notes", "Notes"],
  ],
};

const GUESS = {
  date: /date|timestamp/i,
  time: /^time$|exec.*time|fill.*time|entry.*time|open.*time|time$/i,
  exitTime: /exit.*time|close.*time/i,
  symbol: /symbol|ticker|instrument|^sym|underlying|contract/i,
  side: /side|action|buy.?sell|b\/s|direction/i,
  qty: /qty|quantity|shares|size|contracts|volume/i,
  price: /price|fill/i,
  entry: /entry|open.*price|buy.*price|avg.*entry/i,
  exit: /exit|close.*price|sell.*price/i,
  fees: /fee|comm/i,
  pnl: /p&l|pnl|profit|realized|gain/i,
  tags: /tag|setup|strategy/i,
  notes: /note|comment|memo/i,
};

export function buildImport() {
  const M = IMP.map,
    g = (r, k) => (M[k] != null && M[k] !== "" ? r[+M[k]] : undefined),
    mult = +IMP.mult || 1,
    extra = IMP.tag
      ? IMP.tag
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
  let skipped = 0,
    openLeft = 0;
  const out = [];
  if (IMP.mode === "fills") {
    const fills = [];
    IMP.rows.forEach((r, i) => {
      const dt = parseDT(g(r, "date"), g(r, "time")),
        sym = String(g(r, "symbol") || "")
          .trim()
          .toUpperCase(),
        qr = num(g(r, "qty")),
        price = num(g(r, "price"));
      const side = M.side !== "" && M.side != null ? sideOf(g(r, "side")) : qr < 0 ? "S" : "B";
      if (!dt.date || !sym || !qr || isNaN(price) || !side) {
        skipped++;
        return;
      }
      fills.push({
        i,
        date: dt.date,
        time: dt.time,
        sym,
        side,
        q: Math.abs(qr),
        price,
        fee: Math.abs(num(g(r, "fees")) || 0),
      });
    });
    fills.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time) || a.i - b.i);
    const open = {};
    fills.forEach((f) => {
      let rem = f.q;
      const dir = f.side === "B" ? 1 : -1;
      while (rem > 1e-9) {
        let p = open[f.sym];
        if (!p)
          p = open[f.sym] = {
            dir,
            pos: 0,
            inQ: 0,
            inV: 0,
            outQ: 0,
            outV: 0,
            fees: 0,
            date: f.date,
            time: f.time,
            xd: "",
            xt: "",
            fills: [],
          };
        if (dir === p.dir) {
          p.fills.push({ d: f.date, t: f.time, s: f.side, q: +rem.toFixed(6), p: f.price });
          p.pos += rem;
          p.inQ += rem;
          p.inV += rem * f.price;
          p.fees += (f.fee * rem) / f.q;
          rem = 0;
        } else {
          const c = Math.min(rem, p.pos);
          p.fills.push({ d: f.date, t: f.time, s: f.side, q: +c.toFixed(6), p: f.price });
          p.pos -= c;
          p.outQ += c;
          p.outV += c * f.price;
          p.fees += (f.fee * c) / f.q;
          rem -= c;
          p.xd = f.date;
          p.xt = f.time;
          if (p.pos < 1e-9) {
            const pnl = (p.dir > 0 ? p.outV - p.inV : p.inV - p.outV) * mult - p.fees;
            out.push({
              id: newId(),
              date: p.date,
              time: p.time,
              exitDate: p.xd,
              exitTime: p.xt,
              symbol: f.sym,
              type: IMP.type,
              side: p.dir > 0 ? "Long" : "Short",
              qty: +p.inQ.toFixed(6),
              entry: +(p.inV / p.inQ).toFixed(6),
              exit: +(p.outV / p.outQ).toFixed(6),
              fees: +p.fees.toFixed(2),
              mult,
              pnl: +pnl.toFixed(2),
              pnlFixed: true,
              tags: [...extra],
              notes: "",
              stop: "",
              fills: p.fills.slice(0, 200),
            });
            delete open[f.sym];
          }
        }
      }
    });
    openLeft = Object.keys(open).length;
  } else {
    IMP.rows.forEach((r) => {
      const dt = parseDT(g(r, "date"), g(r, "time")),
        sym = String(g(r, "symbol") || "")
          .trim()
          .toUpperCase(),
        qty = Math.abs(num(g(r, "qty"))),
        entry = num(g(r, "entry")),
        exit = num(g(r, "exit"));
      if (!dt.date || !sym || !qty || isNaN(entry) || isNaN(exit)) {
        skipped++;
        return;
      }
      const sv = String(g(r, "side") || "").toLowerCase(),
        side = /short|^s|sell/.test(sv) ? "Short" : "Long",
        pv = num(g(r, "pnl"));
      const t = {
        id: newId(),
        date: dt.date,
        time: dt.time,
        exitTime: parseDT("", g(r, "exitTime")).time,
        symbol: sym,
        type: IMP.type,
        side,
        qty,
        entry,
        exit,
        fees: Math.abs(num(g(r, "fees")) || 0),
        mult,
        tags: [
          ...String(g(r, "tags") || "")
            .split(/[,;|]/)
            .map((s) => s.trim())
            .filter(Boolean),
          ...extra,
        ],
        notes: String(g(r, "notes") || ""),
        stop: "",
      };
      if (!isNaN(pv)) {
        t.pnl = pv;
        t.pnlFixed = true;
      } else t.pnl = pnlOf(t);
      out.push(t);
    });
  }
  out.forEach((t) => (t.account = IMP.account.trim() || "Main"));
  const have = new Set(state.trades.map(key));
  const fresh = out.filter((t) => !have.has(key(t)));
  return { list: fresh, dup: out.length - fresh.length, skipped, openLeft };
}

export function loadCSV(text, name) {
  const p = parseCSV(text);
  if (!p.head.length) {
    toast("That file has no rows I can read.");
    return;
  }
  IMP.rows = p.rows;
  IMP.head = p.head;
  IMP.name = name;
  IMP.map = {};
  const hasPrice = p.head.some((h) => GUESS.price.test(h) && !/entry|exit/i.test(h)),
    hasEE = p.head.some((h) => GUESS.entry.test(h)) && p.head.some((h) => GUESS.exit.test(h));
  IMP.mode = hasEE && !hasPrice ? "trades" : "fills";
  guessMap();
  render();
}

export function guessMap() {
  IMP.map = {};
  const used = new Set();
  FIELDS[IMP.mode].forEach(([k]) => {
    const i = IMP.head.findIndex(
      (h, j) =>
        !used.has(j) &&
        GUESS[k].test(h) &&
        !(k === "time" && /date/i.test(h) && IMP.map.date === j),
    );
    if (i >= 0) {
      IMP.map[k] = i;
      used.add(i);
    }
  });
}
