// Tapeline starts here. This file connects clicks, typing and forms to the right screen,
// then shows the first screen and connects to sync.

import {
  filterActions,
  onFilterChange,
  onFilterInput,
  onHoldFilterInput,
} from "./components/filter-bar.js";
import { lightboxClick, onScreenshotPick } from "./components/screenshots-ui.js";
import { toast } from "./components/toast.js";
import { closeModal, live, openTrade, tradeFormActions } from "./components/trade-form.js";
import { connect } from "./data/connection.js";
import { state } from "./data/state.js";
import { calendarActions, calendarDayClick } from "./pages/calendar.js";
import { coachActions, coachClick, onCoachInput, submitCoachForm } from "./pages/coach.js";
import {
  importActions,
  importModeClick,
  onCsvFilePick,
  onCurrencyChange,
  onImportChange,
  onImportInput,
  yourDataActions,
} from "./pages/import.js";
import { journalActions, onJournalNoteInput } from "./pages/journal.js";
import { onCompareChange } from "./pages/reports/compare-tab.js";
import { reportsClick } from "./pages/reports/reports.js";
import { settingsActions, settingsClick, submitSettingsForm } from "./pages/settings.js";
import { detailActions } from "./pages/trade-detail.js";
import { openTradeClick, tradesListActions } from "./pages/trades.js";
import { onRoute } from "./router.js";
import { $ } from "./utils/dom.js";

// Every form in the app is sent through here.
async function handleForms(e) {
  const f = e.target;
  if (!f.id) return;
  e.preventDefault();
  try {
    submitCoachForm(f);
    await submitSettingsForm(f, e);
  } catch (err) {
    toast((err && err.message) || "Something went wrong");
  }
}

function onInput(e) {
  const t = e.target;
  onCoachInput(t);
  onFilterInput(t);
  onJournalNoteInput(t);
  onHoldFilterInput(t);
  onImportInput(t);
}

async function onChange(e) {
  const t = e.target;
  onFilterChange(t);
  onCompareChange(t);
  onImportChange(t);
  onCurrencyChange(t);
  onScreenshotPick(t);
  await onCsvFilePick(t);
}

function onClick(e) {
  if (lightboxClick(e)) return;
  if (openTradeClick(e)) return;
  if (reportsClick(e)) return;
  if (calendarDayClick(e)) return;
  if (importModeClick(e)) return;
  if (coachClick(e)) return;
  if (settingsClick(e)) return;
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const a = b.dataset.act;
  // Each group only acts on its own button names, so at most one of these does anything.
  coachActions(a, b);
  settingsActions(a);
  tradesListActions(a);
  filterActions(a);
  detailActions(a, b);
  journalActions(a);
  calendarActions(a);
  tradeFormActions(a, b);
  importActions(a, b);
  yourDataActions(a, b);
}

function onKeydown(e) {
  if (e.key === "Escape" && $("#lb").classList.contains("open")) {
    $("#lb").classList.remove("open");
    return;
  }
  if (e.key === "Escape" && $("#modal").classList.contains("open")) closeModal();
  if (e.key === "Enter" && e.target.matches("[data-id],[data-open]")) e.target.click();
}

function startApp() {
  window.addEventListener("hashchange", onRoute);
  document.addEventListener("submit", handleForms);
  $("#addTop").addEventListener("click", () => openTrade());
  $("#addBot").addEventListener("click", (e) => {
    e.preventDefault();
    openTrade();
  });
  $("#toastUndo").addEventListener("click", () => {
    state.undoFn && state.undoFn();
    $("#toast").style.display = "none";
  });
  $("#modal").addEventListener("click", (e) => {
    if (e.target.id === "modal") closeModal();
  });
  $("#modal").addEventListener("input", live);
  document.addEventListener("keydown", onKeydown);
  document.addEventListener("input", onInput);
  document.addEventListener("change", onChange);
  document.addEventListener("click", onClick);
  onRoute();
  setTimeout(connect, 0);
}

startApp();
