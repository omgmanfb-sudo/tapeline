// Load everything from Supabase after you sign in, and listen for changes made on your other devices.

import { toast } from "../components/toast.js";
import { setSync, useLocal } from "./connection.js";
import { putJournal } from "./journal-store.js";
import { ls } from "./local-storage.js";
import { state } from "./state.js";
import { bulkPut } from "./trades-store.js";
import { render } from "../router.js";

async function selectAll(table, cols) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await state.sb
      .from(table)
      .select(cols)
      .range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

export async function startSync() {
  if (state.chan) {
    state.sb.removeChannel(state.chan);
    state.chan = null;
  }
  if (!state.uid) {
    useLocal("Signed out: saving on this device");
    return;
  }
  setSync("warn", "Syncing…");
  try {
    const [tr, jr, sg] = await Promise.all([
      selectAll("trades", "id,data"),
      selectAll("journal", "date,text"),
      state.sb.from("suggestions").select("*").order("created_at", { ascending: false }).limit(300),
    ]);
    if (sg.error) throw sg.error;
    state.trades = tr.map((r) => ({ ...r.data, id: r.id }));
    state.journal = {};
    jr.forEach((r) => {
      if (r.text) state.journal[r.date] = r.text;
    });
    state.suggestions = sg.data || [];
    state.mode = "cloud";
    setSync("cloud", "Synced");
    const have = new Set(state.trades.map((t) => t.id)),
      move = ls.get("tl-trades", []).filter((t) => !have.has(t.id));
    if (move.length) {
      await bulkPut(move);
      ls.set("tl-trades", []);
      toast(`Moved ${move.length} trades from this device into sync`);
    }
    const lj = ls.get("tl-journal", {});
    for (const d of Object.keys(lj)) if (lj[d] && !state.journal[d]) await putJournal(d, lj[d]);
    ls.set("tl-journal", {});
    const f = `user_id=eq.${state.uid}`;
    state.chan = state.sb
      .channel("tl-" + state.uid)
      .on("postgres_changes", { event: "*", schema: "public", table: "trades", filter: f }, (p) => {
        const id = (p.new && p.new.id) || (p.old && p.old.id);
        state.trades = state.trades.filter((t) => t.id !== id);
        if (p.eventType !== "DELETE") state.trades.push({ ...p.new.data, id });
        render();
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "journal", filter: f },
        (p) => {
          const ae = document.activeElement;
          const d = (p.new && p.new.date) || (p.old && p.old.date);
          if (ae && ae.classList && ae.classList.contains("jnote") && ae.dataset.date === d) return;
          if (p.eventType === "DELETE" || !p.new.text) delete state.journal[d];
          else state.journal[d] = p.new.text;
          render();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "suggestions", filter: f },
        (p) => {
          const id = (p.new && p.new.id) || (p.old && p.old.id);
          state.suggestions = state.suggestions.filter((x) => x.id !== id);
          if (p.eventType !== "DELETE") state.suggestions.unshift(p.new);
          state.suggestions.sort((a, b) =>
            String(b.created_at).localeCompare(String(a.created_at)),
          );
          render();
        },
      )
      .subscribe();
    render();
  } catch (e) {
    useLocal("Sync failed: saving on this device");
    toast("Could not reach your sync database: " + ((e && e.message) || "unknown error"));
  }
}
