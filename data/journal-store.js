// Save the daily journal notes.

import { cloud } from "./connection.js";
import { ls } from "./local-storage.js";
import { state } from "./state.js";

export async function putJournal(date, text) {
  if (cloud()) {
    const r = text.trim()
      ? await state.sb
          .from("journal")
          .upsert(
            { user_id: state.uid, date, text, updated_at: new Date().toISOString() },
            { onConflict: "user_id,date" },
          )
      : await state.sb.from("journal").delete().eq("date", date);
    if (r.error) throw r.error;
  }
  if (text.trim()) state.journal[date] = text;
  else delete state.journal[date];
  if (!cloud()) ls.set("tl-journal", state.journal);
}
