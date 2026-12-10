// Small HTML pieces used on many screens: page title, sample banner, figures, tables, journal note box.

import { state } from "../data/state.js";
import { esc } from "../utils/dom.js";
import { showingSamples } from "../utils/filters.js";
import { cls, money } from "../utils/money.js";

export const head = (t, sub) =>
  `<div class="phead"><h1>${esc(t)}</h1><span class="note">${sub}</span></div>`;

export const noteBox = (d) =>
  `<div class="fld" style="margin-top:10px"><label for="note-${d}">Journal for this day</label><textarea class="jnote" id="note-${d}" data-date="${d}" style="min-height:110px" placeholder="Market conditions, your mood and focus, what went well, what to fix tomorrow">${esc(state.journal[d] || "")}</textarea><p class="note" id="ns-${d}" style="margin:4px 0 0">${state.journal[d] ? "Saved" : "Saves as you type"}</p></div>`;

export const sampleBar = () =>
  showingSamples()
    ? `<div class="sample"><span>You're looking at sample trades. Add or import your own and they disappear.</span><span><button type="button" data-act="hide-samples">Hide samples</button></span></div>`
    : "";

export const bt = (rows, label) => {
  const mx = Math.max(1, ...rows.map((r) => r.n));
  return rows.length
    ? `<div class="scroll"><table><thead><tr><th>${label}</th><th class="num">Trades</th><th style="width:26%"></th><th class="num">Win %</th><th class="num">Net</th></tr></thead><tbody>${rows.map((r) => `<tr><td style="white-space:nowrap">${esc(r.k)}</td><td class="num">${r.n}</td><td><span class="cbar" style="width:${((r.n / mx) * 100).toFixed(0)}%;background:var(--${r.net >= 0 ? "up" : "dn"})"></span></td><td class="num">${r.n ? Math.round((r.w / r.n) * 100) + "%" : "–"}</td><td class="num ${cls(r.net)}">${esc(money(r.net, 1))}</td></tr>`).join("")}</tbody></table></div>`
    : '<p class="note">No trades in this view.</p>';
};

export const figs = (items) =>
  `<div class="figs">${items.map(([l, v, c]) => `<div><span>${esc(l)}</span><b class="${c == null ? "" : cls(c)}">${esc(v)}</b></div>`).join("")}</div>`;
