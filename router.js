// Decide which screen to show from the address (#trades, #reports...) and draw it.

import { openTrade } from "./components/trade-form.js";
import { loadCSV } from "./data/csv-import.js";
import { resolveImgs } from "./data/screenshots.js";
import { state } from "./data/state.js";
import { calendarView } from "./pages/calendar.js";
import { coachView } from "./pages/coach.js";
import { dashboard } from "./pages/dashboard.js";
import { importView } from "./pages/import.js";
import { journalView } from "./pages/journal.js";
import { reportsView } from "./pages/reports/reports.js";
import { detailView } from "./pages/trade-detail.js";
import { tradesView } from "./pages/trades.js";
import { $ } from "./utils/dom.js";
import { all } from "./utils/filters.js";

let route = "dashboard";

export function render() {
  const app = $("#app");
  const focusId = document.activeElement && document.activeElement.id,
    pos = focusId && document.activeElement.selectionStart;
  app.innerHTML =
    state.detailId && all().some((x) => x.id === state.detailId)
      ? detailView()
      : route === "journal"
        ? journalView()
        : route === "coach"
          ? coachView()
          : route === "reports"
            ? reportsView()
            : route === "trades"
              ? tradesView()
              : route === "calendar"
                ? calendarView()
                : route === "import"
                  ? importView()
                  : dashboard();
  document.querySelectorAll("nav a").forEach((a) => {
    if (a.getAttribute("href") === "#" + route) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  const nb = state.suggestions.filter((s) => s.status === "new").length;
  document.querySelectorAll(".sbadge").forEach((x) => {
    x.textContent = nb ? String(nb) : "";
    x.hidden = !nb;
  });
  resolveImgs();
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el && app.contains(el)) {
      el.focus();
      try {
        if (pos != null) el.setSelectionRange(pos, pos);
      } catch {}
    }
  }
  const drop = $("#drop");
  if (drop) {
    ["dragover", "dragenter"].forEach((ev) =>
      drop.addEventListener(ev, (e) => {
        e.preventDefault();
        drop.classList.add("on");
      }),
    );
    drop.addEventListener("dragleave", () => drop.classList.remove("on"));
    drop.addEventListener("drop", async (e) => {
      e.preventDefault();
      drop.classList.remove("on");
      const f = e.dataTransfer.files[0];
      if (f) loadCSV(await f.text(), f.name);
    });
  }
}

export function onRoute() {
  const h = location.hash.slice(1);
  if (h === "add") {
    openTrade();
    history.replaceState(null, "", "#" + route);
    return;
  }
  route = ["trades", "calendar", "import", "dashboard", "reports", "journal", "coach"].includes(h)
    ? h
    : "dashboard";
  state.page = 100;
  state.jPage = 10;
  state.detailId = null;
  render();
  window.scrollTo(0, 0);
}

let qT = 0;

// Redraw the screen after a short pause, so typing stays smooth.
export function renderSoon(ms) {
  clearTimeout(qT);
  qT = setTimeout(render, ms);
}
