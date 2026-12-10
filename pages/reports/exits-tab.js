// Reports, Exits tab: how much of each move you kept.

import { figs } from "../../components/page-parts.js";
import { fdate } from "../../utils/dates.js";
import { esc } from "../../utils/dom.js";
import { cls, money } from "../../utils/money.js";

/* Reports, "exits" tab. Returns the HTML and adds any charts to `later`. */
export function exitsReport(list, days, S, later) {
  let body = "";
  const hl = list.filter(
    (t) => t.high !== "" && t.high != null && t.low !== "" && t.low != null && +t.high >= +t.low,
  );
  if (!hl.length)
    body =
      '<div class="card empty">Fill in the highest and lowest price on your trades to see how much of each move you kept.</div>';
  else {
    const rows = hl.map((t) => {
      const dir = t.side === "Short" ? -1 : 1,
        mult = (+t.mult || 1) * +t.qty,
        mfe = dir > 0 ? t.high - t.entry : t.entry - t.low,
        mae = dir > 0 ? t.entry - t.low : t.high - t.entry,
        mv = (t.exit - t.entry) * dir,
        risk = Math.abs(t.entry - t.stop);
      return {
        t,
        cap: mfe > 0 ? Math.max(-1, Math.min(1, mv / mfe)) : null,
        pot: Math.max(0, mfe) * mult - (+t.fees || 0),
        mfeR: t.stop && risk > 0 ? mfe / risk : null,
        maeR: t.stop && risk > 0 ? mae / risk : null,
      };
    });
    const avg = (a) => {
      a = a.filter((x) => x != null);
      return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
    };
    const pot = rows.reduce((a, r) => a + r.pot, 0),
      act = hl.reduce((a, t) => a + t.pnl, 0),
      cap = avg(rows.map((r) => r.cap)),
      mf = avg(rows.map((r) => r.mfeR)),
      ma = avg(rows.map((r) => r.maeR));
    body =
      figs([
        ["Share of move kept", cap == null ? "–" : Math.round(cap * 100) + "%"],
        ["Best-exit P&L", money(pot, 1)],
        ["Your P&L", money(act, 1), act],
        ["Left on the table", money(Math.max(0, pot - act))],
        ["Average MFE", mf == null ? "–" : mf.toFixed(2) + "R"],
        ["Average MAE", ma == null ? "–" : ma.toFixed(2) + "R"],
      ]) +
      `<p class="note">MFE is how far price moved in your favour after entry, and MAE how far it went against you, both in units of your risk. Based on ${hl.length} trades with a high and low filled in.</p>
<div class="card"><h3>Trades that gave back the most</h3><div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Symbol</th><th class="num">Kept</th><th class="num">Best exit</th><th class="num">P&amp;L</th></tr></thead><tbody>${rows
        .filter((r) => r.cap != null)
        .sort((a, b) => a.cap - b.cap)
        .slice(0, 12)
        .map(
          (r) =>
            `<tr data-id="${esc(r.t.id)}" tabindex="0"><td data-l="Date">${esc(fdate(r.t.date))}</td><td data-l="Symbol"><b>${esc(r.t.symbol)}</b> <span class="note">${esc(r.t.side)}</span></td><td data-l="Kept" class="num">${Math.round(r.cap * 100)}%</td><td data-l="Best exit" class="num">${esc(money(r.pot, 1))}</td><td data-l="P&L" class="num ${cls(r.t.pnl)}">${esc(money(r.t.pnl, 1))}</td></tr>`,
        )
        .join("")}</tbody></table></div></div>`;
  }
  return body;
}
