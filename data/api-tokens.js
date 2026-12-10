// Create, list and revoke the keys that let an AI app read your journal.

import { toast } from "../components/toast.js";
import { cloud } from "./connection.js";
import { state } from "./state.js";
import { render } from "../router.js";

export async function sha256(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export async function loadTokens() {
  if (!cloud()) {
    state.tokens = [];
    return;
  }
  const { data } = await state.sb
    .from("api_tokens")
    .select("id,label,token_hint,created_at,last_used_at,revoked")
    .order("created_at", { ascending: false });
  state.tokens = data || [];
  render();
}

export async function revokeToken(id) {
  const { error } = await state.sb.from("api_tokens").update({ revoked: true }).eq("id", id);
  if (error) toast(error.message);
  state.tokens = null;
  loadTokens();
}
