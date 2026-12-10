// The add/edit trade pop-up form: open it, read it, show live P&L, save, duplicate and delete.

import { thumbsHTML } from "./screenshots-ui.js";
import { toast } from "./toast.js";
import { ls } from "../data/local-storage.js";
import { deleteImage, resolveImgs } from "../data/screenshots.js";
import { state } from "../data/state.js";
import { del, put } from "../data/trades-store.js";
import { fmtHold, holdOf, ymd } from "../utils/dates.js";
import { $, esc } from "../utils/dom.js";
import { accounts, acctOf, all } from "../utils/filters.js";
import { cls, money, px } from "../utils/money.js";
import { TYPES, newId, pnlOf, rOf } from "../utils/trade-math.js";

export function openTrade(t, presetDay) {
  const isNew = !t;
  const s = t && t.sample;
  state.editing = t
    ? { ...t }
    : {
        id: newId(),
        date: presetDay || ymd(new Date()),
        time: "",
        exitTime: "",
        account: ls.get("tl-acct", "Main"),
        symbol: "",
        type: "Stock",
        side: "Long",
        qty: "",
        entry: "",
        exit: "",
        stop: "",
        high: "",
        low: "",
        fees: "",
        mult: 1,
        tags: [],
        notes: "",
        images: [],
      };
  state.editing.images = [...(state.editing.images || [])];
  state.editing._rm = [];
  const e = state.editing,
    ro = s ? " disabled" : "";
  $("#sheet").innerHTML =
    `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h2 id="mTitle" style="margin:0">${isNew ? "New trade" : s ? "Sample trade" : "Edit trade"}</h2><button class="btn" data-act="close" type="button" aria-label="Close">Close</button></div>
<div class="live"><span class="note" id="lvMeta"></span><span class="fig-n" id="lvPnl"></span></div>
${s ? '<p class="sample" style="margin-top:0">This is a sample. Add your own trade to start your journal.</p>' : ""}
${e.pnlFixed ? '<p class="note">P&amp;L was calculated from your imported fills. Editing prices will recalculate it.</p>' : ""}
<form class="form" id="tf" autocomplete="off">
<div class="fld"><label for="f-date">Date</label><input id="f-date" type="date" required value="${esc(e.date)}"${ro}></div>
<div class="fld"><label for="f-time">Entry time</label><input id="f-time" type="time" value="${esc(e.time)}"${ro}></div>
<div class="fld"><label for="f-exitTime">Exit time</label><input id="f-exitTime" type="time" value="${esc(e.exitTime || "")}"${ro}></div>
<div class="fld"><label for="f-symbol">Symbol</label><input id="f-symbol" required value="${esc(e.symbol)}" placeholder="AAPL" style="text-transform:uppercase"${ro}></div>
<div class="fld"><label for="f-type">Instrument</label><select id="f-type"${ro}>${TYPES.map((x) => `<option${e.type === x ? " selected" : ""}>${x}</option>`).join("")}</select></div>
<div class="fld"><label for="f-side">Side</label><select id="f-side"${ro}><option${e.side === "Long" ? " selected" : ""}>Long</option><option${e.side === "Short" ? " selected" : ""}>Short</option></select></div>
<div class="fld"><label for="f-qty">Quantity</label><input id="f-qty" type="number" step="any" min="0" required inputmode="decimal" value="${esc(e.qty)}"${ro}></div>
<div class="fld"><label for="f-entry">Entry price</label><input id="f-entry" type="number" step="any" required inputmode="decimal" value="${esc(e.entry)}"${ro}></div>
<div class="fld"><label for="f-exit">Exit price</label><input id="f-exit" type="number" step="any" required inputmode="decimal" value="${esc(e.exit)}"${ro}></div>
<div class="fld"><label for="f-stop">Stop (for R)</label><input id="f-stop" type="number" step="any" inputmode="decimal" value="${esc(e.stop || "")}"${ro}></div>
<div class="fld"><label for="f-fees">Fees</label><input id="f-fees" type="number" step="any" min="0" inputmode="decimal" value="${esc(e.fees)}"${ro}></div>
<div class="fld"><label for="f-mult">Multiplier</label><input id="f-mult" type="number" step="any" min="0" inputmode="decimal" value="${esc(e.mult || 1)}"${ro}></div>
<div class="fld"><label for="f-high">Highest price in trade</label><input id="f-high" type="number" step="any" inputmode="decimal" value="${esc(e.high ?? "")}"${ro}></div>
<div class="fld"><label for="f-low">Lowest price in trade</label><input id="f-low" type="number" step="any" inputmode="decimal" value="${esc(e.low ?? "")}"${ro}></div>
<div class="fld"><label for="f-account">Account</label><input id="f-account" value="${esc(acctOf(e))}" list="acctlist2"${ro}><datalist id="acctlist2">${accounts()
      .map((a) => `<option value="${esc(a)}">`)
      .join("")}</datalist></div>
<div class="fld w6"><label for="f-tags">Tags, separated by commas</label><input id="f-tags" value="${esc((e.tags || []).join(", "))}" placeholder="Breakout, A+ setup, Chased" list="taglist"${ro}><datalist id="taglist">${[...new Set(all().flatMap((t) => t.tags || []))].map((g) => `<option value="${esc(g)}">`).join("")}</datalist></div>
<div class="fld w6"><label for="f-notes">Notes</label><textarea id="f-notes" placeholder="Why you took it, how you managed it, what you'd do differently"${ro}>${esc(e.notes || "")}</textarea></div>
<div class="fld w6"><label>Screenshots</label><div id="thumbs">${thumbsHTML(e, s)}</div></div>
</form>
<div class="acts">${s ? "" : `<button class="btn pri" data-act="save" type="button">Save trade</button>`}${!isNew && !s ? '<button class="btn" data-act="dup" type="button">Duplicate</button><span class="sp"></span><button class="btn danger" data-act="delete" type="button">Delete</button>' : ""}</div>`;
  $("#modal").classList.add("open");
  live();
  resolveImgs();
  setTimeout(() => {
    const f = $("#f-symbol");
    if (isNew && f && matchMedia("(min-width:761px)").matches) f.focus();
  }, 30);
}

function readForm() {
  const v = (id) => $("#f-" + id).value;
  const e = {
    ...state.editing,
    date: v("date"),
    time: v("time"),
    exitTime: v("exitTime"),
    symbol: v("symbol").trim().toUpperCase(),
    type: v("type"),
    side: v("side"),
    qty: +v("qty"),
    entry: +v("entry"),
    exit: +v("exit"),
    stop: v("stop") === "" ? "" : +v("stop"),
    fees: +v("fees") || 0,
    mult: +v("mult") || 1,
    tags: v("tags")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    notes: v("notes"),
    account: v("account").trim() || "Main",
    high: v("high") === "" ? "" : +v("high"),
    low: v("low") === "" ? "" : +v("low"),
  };
  if (
    state.editing.pnlFixed &&
    (e.entry !== +state.editing.entry ||
      e.exit !== +state.editing.exit ||
      e.qty !== +state.editing.qty ||
      e.side !== state.editing.side ||
      e.mult !== +(state.editing.mult || 1) ||
      e.fees !== +state.editing.fees)
  )
    delete e.pnlFixed;
  return e;
}

export function live() {
  if (!$("#f-date")) return;
  const e = readForm(),
    ok = e.qty && $("#f-entry").value !== "" && $("#f-exit").value !== "";
  const p = ok ? pnlOf(e) : 0;
  e.pnl = p;
  const r = ok ? rOf(e) : null;
  const el = $("#lvPnl");
  el.textContent = ok ? money(p, 1) : "–";
  el.className = "fig-n " + cls(p);
  const hd = holdOf(e);
  $("#lvMeta").textContent = ok
    ? `${e.side} ${px(e.qty)} ${e.symbol || ""}${r != null ? ` · ${r.toFixed(2)}R` : ""}${hd != null ? ` · held ${fmtHold(hd)}` : ""}${e.fees ? ` · after ${money(e.fees)} fees` : ""}`
    : "Fill in quantity, entry and exit to see P&L";
}

export function closeModal() {
  $("#modal").classList.remove("open");
  state.editing = null;
}

let delArm = 0;

export async function tradeFormActions(a, b) {
  if (a === "close") closeModal();
  if (a === "rm-img" && state.editing) {
    const id = b.dataset.img;
    state.editing.images = state.editing.images.filter((x) => x !== id);
    state.editing._rm.push(id);
    $("#thumbs").innerHTML = thumbsHTML(state.editing, false);
    resolveImgs();
  }
  if (a === "save" || a === "dup") {
    const f = $("#tf");
    if (!f.reportValidity()) return;
    const t = readForm();
    if (a === "dup") {
      t.id = newId();
      delete t.pnlFixed;
    }
    const rm = t._rm || [];
    delete t._rm;
    if (a === "dup") t.images = [];
    else ls.set("tl-acct", t.account);
    b.disabled = true;
    try {
      await put(t);
      if (a !== "dup")
        for (const id of rm) {
          try {
            await deleteImage(id);
          } catch {}
        }
      closeModal();
      toast(a === "dup" ? "Trade duplicated" : "Trade saved");
    } catch (err) {
      b.disabled = false;
      toast(
        err && err.code === "quota_exceeded"
          ? "Your journal storage is full. Delete some trades to add more."
          : "Could not save. Try again.",
      );
    }
  }
  if (a === "delete") {
    if (Date.now() - delArm > 4000) {
      delArm = Date.now();
      b.textContent = "Tap again to delete";
      return;
    }
    const t = { ...state.editing };
    closeModal();
    if (state.detailId === t.id) state.detailId = null;
    await del(t.id);
    toast(`Deleted ${t.symbol} trade`, () => put(t));
  }
}
