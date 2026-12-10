// The filter bar shown on Dashboard, Trades and Reports, and what happens when you change it.

import { state } from "../data/state.js";
import { render, renderSoon } from "../router.js";
import { esc } from "../utils/dom.js";
import { F, RANGES, accounts, advCount, all } from "../utils/filters.js";
import { TYPES } from "../utils/trade-math.js";

export function filtersHTML() {
  return `<div class="filters">
<select id="fRange" aria-label="Date range">${RANGES.map(([v, l]) => `<option value="${v}"${F.range === v ? " selected" : ""}>${l}</option>`).join("")}</select>
<input id="fQ" type="search" placeholder="Search symbol, tag or note" value="${esc(F.q)}" aria-label="Search">
<select id="fSide" aria-label="Side"><option value="">Long and short</option><option${F.side === "Long" ? " selected" : ""}>Long</option><option${F.side === "Short" ? " selected" : ""}>Short</option></select>
${
  accounts().length > 1
    ? `<select id="fAcct" aria-label="Account"><option value="">All accounts</option>${accounts()
        .map((a) => `<option${F.acct === a ? " selected" : ""}>${esc(a)}</option>`)
        .join("")}</select>`
    : ""
}
<select id="fRes" aria-label="Result"><option value="">Wins and losses</option><option value="win"${F.res === "win" ? " selected" : ""}>Winners</option><option value="loss"${F.res === "loss" ? " selected" : ""}>Losers</option></select>
<button class="btn" type="button" data-act="more-f" aria-expanded="${state.moreF}">More filters${advCount() ? ` (${advCount()})` : ""}</button>
</div>${
    state.moreF
      ? `<div class="fpanel">
<div><label for="fFrom">From</label><input id="fFrom" type="date" value="${esc(F.from)}"></div>
<div><label for="fTo">To</label><input id="fTo" type="date" value="${esc(F.to)}"></div>
<div><label for="fTag">Tag</label><select id="fTag"><option value="">Any tag</option>${[
          ...new Set(all().flatMap((t) => t.tags || [])),
        ]
          .sort()
          .map((g) => `<option${F.tag === g ? " selected" : ""}>${esc(g)}</option>`)
          .join("")}</select></div>
<div><label for="fType">Instrument</label><select id="fType"><option value="">Any instrument</option>${TYPES.map((x) => `<option${F.type === x ? " selected" : ""}>${x}</option>`).join("")}</select></div>
<div><label for="fHmin">Held at least (min)</label><input id="fHmin" type="number" min="0" inputmode="numeric" value="${esc(F.hmin)}"></div>
<div><label for="fHmax">Held at most (min)</label><input id="fHmax" type="number" min="0" inputmode="numeric" value="${esc(F.hmax)}"></div>
<div style="align-self:end"><button class="btn" type="button" data-act="clear-f">Clear all filters</button></div></div>`
      : ""
  }`;
}

export function onFilterInput(t) {
  if (t.id === "fQ") {
    F.q = t.value;
    renderSoon(180);
  }
}

export function onHoldFilterInput(t) {
  if (["fHmin", "fHmax"].includes(t.id)) {
    F[t.id === "fHmin" ? "hmin" : "hmax"] = t.value;
    renderSoon(400);
  }
}

export function onFilterChange(t) {
  if (t.id === "fRange") {
    F.range = t.value;
    render();
  }
  if (t.id === "fSide") {
    F.side = t.value;
    render();
  }
  if (t.id === "fRes") {
    F.res = t.value;
    render();
  }
  if (t.id === "fAcct") {
    F.acct = t.value;
    render();
  }
  if (t.id === "fFrom") {
    F.from = t.value;
    render();
  }
  if (t.id === "fTo") {
    F.to = t.value;
    render();
  }
  if (t.id === "fTag") {
    F.tag = t.value;
    render();
  }
  if (t.id === "fType") {
    F.type = t.value;
    render();
  }
}

export function filterActions(a) {
  if (a === "more-f") {
    state.moreF = !state.moreF;
    render();
  }
  if (a === "clear-f") {
    Object.assign(F, {
      range: "all",
      q: "",
      side: "",
      res: "",
      acct: "",
      from: "",
      to: "",
      tag: "",
      type: "",
      hmin: "",
      hmax: "",
    });
    render();
  }
}
