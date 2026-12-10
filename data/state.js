// Everything the app remembers while it is running, in one place.
// Any file can read or change these, for example state.trades or state.route.
// Nothing here is saved by itself: the files in data/ do the saving.

import { ls } from "./local-storage.js";

export const state = {
  // used mostly by utils/money.js
  currency: ls.get("tl-cur", "USD"),
  // used mostly by data/connection.js
  trades: [],
  journal: ls.get("tl-journal", {}),
  suggestions: ls.get("tl-sugg", []),
  sb: null,
  uid: null,
  userEmail: "",
  chan: null,
  recovery: false,
  mode: "connecting",
  hideSamples: ls.get("tl-hide-samples", false),
  // used mostly by utils/filters.js
  moreF: false,
  // used mostly by router.js
  page: 100,
  calY: null,
  calM: null,
  selDay: "",
  detailId: null,
  jPage: 10,
  repTab: "overview",
  chartErr: "",
  // used mostly by components/trade-form.js
  editing: null,
  // used mostly by components/toast.js
  undoFn: null,
  // used mostly by data/ai-coach.js
  coachMsgs: [],
  coachBusy: false,
  coachDraft: "",
  // used mostly by data/api-tokens.js
  newToken: null,
  tokens: null,
};
