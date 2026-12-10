// Save AI suggestions in your inbox and mark them as read or done.

import { toast } from "../components/toast.js";
import { cloud } from "./connection.js";
import { ls } from "./local-storage.js";
import { state } from "./state.js";
import { render } from "../router.js";
import { newId } from "../utils/trade-math.js";

export async function addSuggestion(s) {
  const row = {
    source: s.source || "AI",
    title: s.title,
    body: s.body,
    trade_id: s.trade_id || null,
    day: s.day || null,
    status: "new",
  };
  if (cloud()) {
    const { data, error } = await state.sb
      .from("suggestions")
      .insert({ ...row, user_id: state.uid })
      .select()
      .single();
    if (error) throw error;
    if (!state.suggestions.some((x) => x.id === data.id)) state.suggestions.unshift(data);
  } else {
    state.suggestions.unshift({ ...row, id: newId(), created_at: new Date().toISOString() });
    ls.set("tl-sugg", state.suggestions);
  }
  render();
}

export async function setSuggestion(id, status) {
  const s = state.suggestions.find((x) => x.id === id);
  if (!s) return;
  s.status = status;
  if (cloud()) {
    const { error } = await state.sb.from("suggestions").update({ status }).eq("id", id);
    if (error) toast("Could not update: " + error.message);
  } else ls.set("tl-sugg", state.suggestions);
  render();
}
