// Everything the app remembers while it is running, in one place.
// Any file can read or change these, for example state.trades or state.route.
// Nothing here is saved by itself: the files in data/ do the saving.

import { ls } from "./local-storage.js";

export const state = {
  // used mostly by utils/money.js
  currency: ls.get("tl-cur", "USD"),
  // used mostly by app.js
  trades: [],
  hideSamples: ls.get("tl-hide-samples", false),
  // used mostly by utils/filters.js
  moreF: false,
};
