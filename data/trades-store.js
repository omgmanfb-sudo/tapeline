// Save and delete trades (in Supabase when signed in, otherwise on this device).

import { cloud } from "./connection.js";
import { ls } from "./local-storage.js";
import { state } from "./state.js";
import { render } from "../router.js";
import { pnlOf } from "../utils/trade-math.js";

function localUpsert(c) {
  const i = state.trades.findIndex((x) => x.id === c.id);
  if (i >= 0) state.trades[i] = c;
  else state.trades.push(c);
}

const clean = (t) => {
  const c = { ...t };
  delete c.sample;
  delete c._rm;
  c.pnl = pnlOf(c);
  c.updated = Date.now();
  return c;
};

export async function put(t) {
  const c = clean(t);
  if (cloud()) {
    const { error } = await state.sb
      .from("trades")
      .upsert(
        { user_id: state.uid, id: c.id, data: c, updated_at: new Date().toISOString() },
        { onConflict: "user_id,id" },
      );
    if (error) throw error;
    localUpsert(c);
    render();
  } else {
    localUpsert(c);
    ls.set("tl-trades", state.trades);
    render();
  }
}

export async function del(id) {
  if (cloud()) {
    const { error } = await state.sb.from("trades").delete().eq("id", id);
    if (error) throw error;
  }
  state.trades = state.trades.filter((t) => t.id !== id);
  if (!cloud()) ls.set("tl-trades", state.trades);
  render();
}

export async function bulkPut(list, onp) {
  const cs = list.map(clean);
  if (cloud()) {
    for (let i = 0; i < cs.length; i += 200) {
      const { error } = await state.sb.from("trades").upsert(
        cs
          .slice(i, i + 200)
          .map((c) => ({
            user_id: state.uid,
            id: c.id,
            data: c,
            updated_at: new Date().toISOString(),
          })),
        { onConflict: "user_id,id" },
      );
      if (error) throw error;
      onp && onp(Math.min(i + 200, cs.length));
    }
    cs.forEach(localUpsert);
    render();
    return;
  }
  cs.forEach(localUpsert);
  ls.set("tl-trades", state.trades);
  onp && onp(cs.length);
  render();
}

export async function bulkDel(ids, onp) {
  if (cloud()) {
    for (let i = 0; i < ids.length; i += 200) {
      const { error } = await state.sb
        .from("trades")
        .delete()
        .in("id", ids.slice(i, i + 200));
      if (error) throw error;
      onp && onp(Math.min(i + 200, ids.length));
    }
  }
  const s = new Set(ids);
  state.trades = state.trades.filter((t) => !s.has(t.id));
  if (!cloud()) ls.set("tl-trades", state.trades);
  render();
}
