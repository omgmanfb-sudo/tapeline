// The short message that pops up at the bottom of the screen (with an optional Undo).

import { state } from "../data/state.js";
import { $ } from "../utils/dom.js";

let toastT = 0;

export function toast(msg, undo) {
  $("#toastMsg").textContent = msg;
  state.undoFn = undo || null;
  $("#toastUndo").style.display = undo ? "" : "none";
  $("#toast").style.display = "flex";
  clearTimeout(toastT);
  toastT = setTimeout(() => {
    $("#toast").style.display = "none";
    state.undoFn = null;
  }, 6000);
}
