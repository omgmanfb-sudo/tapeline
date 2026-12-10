// The Trades screen: the list of all trades.

import { filtersHTML } from "../components/filter-bar.js";
import { sampleBar } from "../components/page-parts.js";
import { openTrade } from "../components/trade-form.js";
import { ls } from "../data/local-storage.js";
import { state } from "../data/state.js";
import { render } from "../router.js";
import { fdate } from "../utils/dates.js";
import { esc } from "../utils/dom.js";
import { accounts, acctOf, view } from "../utils/filters.js";
import { cls, money, px } from "../utils/money.js";
import { stats } from "../utils/stats.js";
import { rOf } from "../utils/trade-math.js";

export function tradesView() {
  const list = view().reverse(),
    S = stats(list),
    shown = list.slice(0, state.page),
    multi = accounts().length > 1;
  return (
    sampleBar() +
    `<div style="display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:12px;margin-top:22px"><h1>Trades</h1><span class="note">${S.n} trades · net <b class="${cls(S.net)}">${esc(money(S.net, 1))}</b></span></div>` +
    filtersHTML() +
    (list.length
      ? `<div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Symbol</th><th>Side</th><th class="num">Qty</th><th class="num">Entry</th><th class="num">Exit</th><th class="num">P&amp;L</th><th class="num">R</th><th>Tags</th></tr></thead><tbody>${shown
          .map((t) => {
            const r = rOf(t);
            return `<tr data-id="${esc(t.id)}" tabindex="0"><td data-l="Date" style="white-space:nowrap">${esc(fdate(t.date))}${t.time ? ` <span class="note">${esc(t.time)}</span>` : ""}</td><td data-l="Symbol"><b>${esc(t.symbol)}</b>${t.type && t.type !== "Stock" ? ` <span class="note">${esc(t.type)}</span>` : ""}${multi ? ` <span class="note">${esc(acctOf(t))}</span>` : ""}${(t.images || []).length ? ` <span class="note">· ${t.images.length} img</span>` : ""}</td><td data-l="Side">${esc(t.side)}</td><td data-l="Qty" class="num">${esc(px(t.qty))}</td><td data-l="Entry" class="num">${esc(px(t.entry))}</td><td data-l="Exit" class="num">${esc(px(t.exit))}</td><td data-l="P&L" class="num ${cls(t.pnl)}"><b>${esc(money(t.pnl, 1))}</b></td><td data-l="R" class="num">${r == null ? "" : esc(r.toFixed(2) + "R")}</td><td data-l="Tags">${(t.tags || []).map((g) => `<span class="tag">${esc(g)}</span>`).join("")}</td></tr>`;
          })
          .join(
            "",
          )}</tbody></table></div>${list.length > state.page ? `<p><button class="btn" data-act="more" type="button">Show ${Math.min(100, list.length - state.page)} more</button></p>` : ""}`
      : `<div class="card empty">No trades match these filters.</div>`)
  );
}

export function openTradeClick(e) {
  const o = e.target.closest("[data-open],tr[data-id]");
  if (o && !e.target.closest("#modal")) {
    state.detailId = o.dataset.open || o.dataset.id;
    render();
    window.scrollTo(0, 0);
    return true;
  }
  return false;
}

export function tradesListActions(a) {
  if (a === "add") openTrade();
  if (a === "hide-samples") {
    state.hideSamples = true;
    ls.set("tl-hide-samples", true);
    render();
  }
  if (a === "more") {
    state.page += 100;
    render();
  }
}
