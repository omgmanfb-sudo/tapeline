// Connect to Supabase (the sync database) or fall back to saving on this device.

import { ls } from "./local-storage.js";
import { state } from "./state.js";
import { startSync } from "./sync.js";
import { render } from "../router.js";
import { $ } from "../utils/dom.js";

export const CFG = {
  url: (ls.get("tl-sb-url", "") || (window.TAPELINE_CONFIG || {}).supabaseUrl || "").replace(
    /\/+$/,
    "",
  ),
  key: ls.get("tl-sb-key", "") || (window.TAPELINE_CONFIG || {}).supabaseAnonKey || "",
};

export function setSync(m, txt) {
  state.mode = m;
  const el = $("#sync");
  el.className = "sync " + (m === "cloud" ? "ok" : m === "local" ? "" : "warn");
  el.querySelector("span").textContent = txt;
}

export function useLocal(msg) {
  if (state.chan && state.sb) {
    state.sb.removeChannel(state.chan);
    state.chan = null;
  }
  state.trades = ls.get("tl-trades", []);
  state.journal = ls.get("tl-journal", {});
  state.suggestions = ls.get("tl-sugg", []);
  setSync("local", msg || "Saved on this device");
  render();
}

export const cloud = () => state.mode === "cloud" && state.sb && state.uid;

export async function connect() {
  if (!CFG.url || !CFG.key) {
    useLocal();
    return;
  }
  try {
    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.119.0");
    state.sb = createClient(CFG.url, CFG.key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
    state.sb.auth.onAuthStateChange((ev, s) => {
      if (ev === "PASSWORD_RECOVERY") {
        state.recovery = true;
        location.hash = "#import";
      }
      const id = s && s.user ? s.user.id : null;
      state.userEmail = s && s.user ? s.user.email : "";
      if (id !== state.uid) {
        state.uid = id;
        startSync();
      } else render();
    });
    const { data } = await state.sb.auth.getSession();
    const s = data && data.session;
    state.uid = s ? s.user.id : null;
    state.userEmail = s ? s.user.email : "";
    startSync();
  } catch (e) {
    useLocal("Sync unavailable: saving on this device");
  }
}
