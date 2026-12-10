// The Import screen: bring in a CSV from your broker, export, currency and delete-all.

import { toast } from "../components/toast.js";
import { toCSV } from "../data/csv-export.js";
import { FIELDS, IMP, buildImport, guessMap, loadCSV } from "../data/csv-import.js";
import { ls } from "../data/local-storage.js";
import { state } from "../data/state.js";
import { bulkDel, bulkPut } from "../data/trades-store.js";
import { settingsHTML } from "./settings.js";
import { render, renderSoon } from "../router.js";
import { fdate, ymd } from "../utils/dates.js";
import { $, esc } from "../utils/dom.js";
import { accounts } from "../utils/filters.js";
import { cls, money, px } from "../utils/money.js";
import { TYPES } from "../utils/trade-math.js";

export function importView() {
  let body = "";
  if (IMP.rows) {
    const R = buildImport(),
      opts = IMP.head.map((h, i) => [i, h || `Column ${i + 1}`]);
    body = `<div class="card" style="margin-top:20px"><h2>Match your columns</h2><p class="note" style="margin-top:0">${esc(IMP.name)}: ${IMP.rows.length} rows. Columns marked * are needed.</p>
<div class="seg" role="group" aria-label="Row type"><button type="button" data-mode="fills" aria-pressed="${IMP.mode === "fills"}">Each row is a fill (buy or sell)</button><button type="button" data-mode="trades" aria-pressed="${IMP.mode === "trades"}">Each row is a finished trade</button></div>
<div class="map">${FIELDS[IMP.mode].map(([k, l, req]) => `<div><label for="m-${k}">${l}${req ? " *" : ""}</label><select id="m-${k}" data-map="${k}"><option value="">Not in file</option>${opts.map(([i, h]) => `<option value="${i}"${String(IMP.map[k]) === String(i) ? " selected" : ""}>${esc(h)}</option>`).join("")}</select></div>`).join("")}
<div><label for="i-type">Instrument</label><select id="i-type">${TYPES.map((x) => `<option${IMP.type === x ? " selected" : ""}>${x}</option>`).join("")}</select></div>
<div><label for="i-mult">Multiplier (100 for options)</label><input id="i-mult" type="number" step="any" min="0" value="${esc(IMP.mult)}" style="width:100%;min-height:44px;font-size:16px;border:1px solid var(--line);border-radius:10px;background:var(--bg);padding:0 12px"></div>
<div><label for="i-acct">Account</label><input id="i-acct" value="${esc(IMP.account)}" list="acctlist" style="width:100%;min-height:44px;font-size:16px;border:1px solid var(--line);border-radius:10px;background:var(--bg);padding:0 12px"><datalist id="acctlist">${accounts()
      .map((a) => `<option value="${esc(a)}">`)
      .join("")}</datalist></div>
<div><label for="i-tag">Add tag to all</label><input id="i-tag" value="${esc(IMP.tag)}" placeholder="e.g. Broker A" style="width:100%;min-height:44px;font-size:16px;border:1px solid var(--line);border-radius:10px;background:var(--bg);padding:0 12px"></div></div>
<p><b>${R.list.length} trade${R.list.length === 1 ? "" : "s"} ready</b>, net <b class="${cls(R.list.reduce((a, t) => a + t.pnl, 0))}">${esc(
      money(
        R.list.reduce((a, t) => a + t.pnl, 0),
        1,
      ),
    )}</b>.${R.dup ? ` ${R.dup} already in your journal, skipped.` : ""}${R.skipped ? ` ${R.skipped} rows couldn't be read.` : ""}${R.openLeft ? ` ${R.openLeft} position${R.openLeft > 1 ? "s are" : " is"} still open and not imported.` : ""}</p>
${
  R.list.length
    ? `<div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Symbol</th><th>Side</th><th class="num">Qty</th><th class="num">Entry</th><th class="num">Exit</th><th class="num">P&amp;L</th></tr></thead><tbody>${R.list
        .slice(0, 8)
        .map(
          (t) =>
            `<tr><td data-l="Date">${esc(fdate(t.date))} ${esc(t.time)}</td><td data-l="Symbol">${esc(t.symbol)}</td><td data-l="Side">${esc(t.side)}</td><td data-l="Qty" class="num">${esc(px(t.qty))}</td><td data-l="Entry" class="num">${esc(px(t.entry))}</td><td data-l="Exit" class="num">${esc(px(t.exit))}</td><td data-l="P&L" class="num ${cls(t.pnl)}">${esc(money(t.pnl, 1))}</td></tr>`,
        )
        .join(
          "",
        )}</tbody></table></div>${R.list.length > 8 ? `<p class="note">and ${R.list.length - 8} more.</p>` : ""}`
    : ""
}
<div class="acts"><button class="btn pri" data-act="do-import" type="button"${R.list.length ? "" : " disabled"}>Import ${R.list.length} trades</button><button class="btn" data-act="cancel-import" type="button">Start over</button></div><div id="iprog"></div></div>`;
  }
  return `<h1 style="margin-top:22px">Import and settings</h1>
<div class="grid2" style="align-items:start"><div><div class="drop" id="drop"><b>Drop a CSV file from your broker</b><span class="note">Most brokers export a trade or execution history as CSV. Fills are grouped into round-trip trades for you.</span><label class="btn pri" for="file">Choose file</label><input id="file" type="file" accept=".csv,.txt,text/csv" hidden></div>
<details style="margin-top:14px"><summary style="cursor:pointer;min-height:44px;display:flex;align-items:center">Or paste CSV text</summary><textarea id="paste" rows="6" placeholder="Date,Time,Symbol,Side,Qty,Price,Commission&#10;2026-12-01,09:42:10,AAPL,Buy,100,228.15,1.00&#10;2026-12-01,10:05:33,AAPL,Sell,100,230.40,1.00"></textarea><p><button class="btn" data-act="paste" type="button">Read pasted text</button></p></details></div>
<div class="card"><h3>Back up or move your data</h3><p class="note" style="margin-top:0">${state.trades.length} trades in your journal. ${state.mode === "cloud" ? "They sync to every device where you sign in." : "They are saved in this browser only. Sign in below to sync."}</p>
<div class="acts" style="margin-top:8px"><button class="btn" data-act="export" type="button"${state.trades.length ? "" : " disabled"}>Download CSV</button><button class="btn" data-act="copy" type="button"${state.trades.length ? "" : " disabled"}>Copy CSV</button></div>
<div class="fld" style="margin-top:16px"><label for="cur">Currency</label><select id="cur">${["USD", "EUR", "GBP", "CAD", "AUD", "JPY", "INR", "CHF", "SGD", "HKD"].map((c) => `<option${c === state.currency ? " selected" : ""}>${c}</option>`).join("")}</select></div>
<div class="acts"><button class="btn danger" data-act="wipe" type="button"${state.trades.length ? "" : " disabled"}>Delete all trades</button></div></div></div>${body}${settingsHTML()}`;
}

export function onImportInput(t) {
  if (t.id === "i-acct") {
    IMP.account = t.value;
    renderSoon(400);
  }
  if (t.id === "i-mult" || t.id === "i-tag") {
    IMP[t.id === "i-mult" ? "mult" : "tag"] = t.value;
    renderSoon(400);
  }
}

export function onImportChange(t) {
  if (t.dataset.map) {
    IMP.map[t.dataset.map] = t.value;
    render();
  }
  if (t.id === "i-type") {
    IMP.type = t.value;
    if (t.value === "Option" && +IMP.mult === 1) IMP.mult = 100;
    render();
  }
}

export function onCurrencyChange(t) {
  if (t.id === "cur") {
    state.currency = t.value;
    ls.set("tl-cur", state.currency);
    render();
  }
}

export async function onCsvFilePick(t) {
  if (t.id === "file" && t.files[0]) {
    loadCSV(await t.files[0].text(), t.files[0].name);
  }
}

export function importModeClick(e) {
  const md = e.target.closest("[data-mode]");
  if (md) {
    IMP.mode = md.dataset.mode;
    guessMap();
    render();
    return true;
  }
  return false;
}

export async function importActions(a, b) {
  if (a === "paste") {
    const v = $("#paste").value;
    if (v.trim()) loadCSV(v, "Pasted text");
  }
  if (a === "cancel-import") {
    IMP.rows = null;
    render();
  }
  if (a === "do-import") {
    const R = buildImport();
    b.disabled = true;
    const pr = $("#iprog");
    pr.innerHTML = '<div class="prog"><b></b></div><p class="note" id="iptxt"></p>';
    try {
      await bulkPut(R.list, (n) => {
        const bar = $("#iprog .prog b"),
          tx = $("#iptxt");
        if (bar) bar.style.width = (n / R.list.length) * 100 + "%";
        if (tx) tx.textContent = `Saved ${n} of ${R.list.length}`;
      });
      IMP.rows = null;
      const ids = R.list.map((t) => t.id);
      toast(`Imported ${R.list.length} trades`, () => bulkDel(ids));
      location.hash = "#trades";
    } catch (err) {
      toast(
        err && err.code === "quota_exceeded"
          ? "Storage is full, some trades were not imported."
          : "Import stopped partway. Run it again; saved trades are skipped.",
      );
      render();
    }
  }
}

let wipeArm = 0;

export async function yourDataActions(a, b) {
  if (a === "export") {
    const blob = new Blob([toCSV()], { type: "text/csv" }),
      u = URL.createObjectURL(blob),
      l = document.createElement("a");
    l.href = u;
    l.download = `tapeline-trades-${ymd(new Date())}.csv`;
    document.body.appendChild(l);
    l.click();
    l.remove();
    setTimeout(() => URL.revokeObjectURL(u), 2000);
  }
  if (a === "copy") {
    try {
      await navigator.clipboard.writeText(toCSV());
      toast("CSV copied");
    } catch {
      toast("Copy was blocked by the browser");
    }
  }
  if (a === "wipe") {
    if (Date.now() - wipeArm > 4000) {
      wipeArm = Date.now();
      b.textContent = `Tap again to delete ${state.trades.length} trades`;
      return;
    }
    const keep = state.trades.slice();
    b.disabled = true;
    await bulkDel(keep.map((t) => t.id));
    toast("All trades deleted", () => bulkPut(keep));
  }
}
