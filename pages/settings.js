// The Settings section (at the bottom of the Import screen): account, AI keys and sync database.

import { toast } from "../components/toast.js";
import { AI_MODELS } from "../data/ai-coach.js";
import { loadTokens, revokeToken, sha256 } from "../data/api-tokens.js";
import { CFG, cloud } from "../data/connection.js";
import { ls } from "../data/local-storage.js";
import { state } from "../data/state.js";
import { render } from "../router.js";
import { $, esc } from "../utils/dom.js";

export function settingsHTML() {
  const mcpUrl = CFG.url ? CFG.url + "/functions/v1/mcp" : "";
  if (cloud() && state.tokens === null) loadTokens();
  const inp =
    'style="width:100%;min-height:44px;font-size:16px;border:1px solid var(--line);border-radius:10px;background:var(--bg);padding:0 12px"';
  const acct = !CFG.url
    ? `<p class="note" style="margin-top:0">Sync isn't set up yet. Add your Supabase project details below (see the setup guide in the README), and Tapeline will keep your phone and computer in step.</p>`
    : state.recovery
      ? `<form id="pwForm"><p class="note" style="margin-top:0">Choose a new password.</p><div class="fld"><label for="newPw">New password</label><input id="newPw" type="password" minlength="8" required autocomplete="new-password" ${inp}></div><div class="acts"><button class="btn pri" type="submit">Save password</button></div></form>`
      : state.uid
        ? `<p style="margin-top:0">Signed in as <b>${esc(state.userEmail)}</b>. Your journal syncs to every device where you sign in.</p><div class="acts"><button class="btn" type="button" data-act="sign-out">Sign out</button></div>`
        : `<form id="authForm"><div class="fld"><label for="auEmail">Email</label><input id="auEmail" type="email" required autocomplete="email" ${inp}></div><div class="fld" style="margin-top:10px"><label for="auPw">Password</label><input id="auPw" type="password" minlength="8" required autocomplete="current-password" ${inp}></div><div class="acts"><button class="btn pri" type="submit" data-mode="in">Sign in</button><button class="btn" type="submit" data-mode="up">Create account</button><button class="btn" type="button" data-act="forgot">Forgot password</button></div></form>`;
  const tok = !cloud()
    ? '<p class="note">Sign in to sync first. AI access reads your synced journal.</p>'
    : `<p class="note" style="margin-top:0">Give Claude, or any AI app that supports MCP, its own key. It can read your trades, stats and journal and leave suggestions in your inbox. It can't change or delete trades. Revoke a key any time.</p>
<p><b>Server address</b><br><code>${esc(mcpUrl)}</code></p>
${state.newToken ? `<div class="sample" style="display:block"><p style="margin-top:0"><b>Copy this key now.</b> It won't be shown again.</p><p><code>${esc(state.newToken)}</code></p><p>For apps that only take a URL, such as a custom connector in Claude, use:<br><code>${esc(mcpUrl + "?key=" + state.newToken)}</code></p><div class="acts"><button class="btn" type="button" data-copy="${esc(state.newToken)}">Copy key</button><button class="btn" type="button" data-copy="${esc(mcpUrl + "?key=" + state.newToken)}">Copy URL with key</button><button class="btn" type="button" data-act="hide-token">Done</button></div></div>` : ""}
<form id="tokForm" class="acts"><input id="tokLabel" placeholder="Name, e.g. Claude" required ${inp.replace("width:100%", "flex:1 1 200px")}><button class="btn pri" type="submit">Create key</button></form>
${(state.tokens || []).length ? `<div class="scroll" style="margin-top:12px"><table><thead><tr><th>Name</th><th>Key ends</th><th>Last used</th><th></th></tr></thead><tbody>${state.tokens.map((t) => `<tr><td>${esc(t.label)}</td><td>…${esc(t.token_hint || "")}</td><td>${t.last_used_at ? esc(new Date(t.last_used_at).toLocaleString()) : "Never"}</td><td>${t.revoked ? '<span class="note">Revoked</span>' : `<button class="btn danger" type="button" data-revoke="${esc(t.id)}">Revoke</button>`}</td></tr>`).join("")}</tbody></table></div>` : ""}`;
  return `<h2 style="margin-top:28px">Settings</h2><div class="grid2" style="align-items:start;margin-top:0">
<div class="card"><h3>Account and sync</h3>${acct}</div>
<div class="card"><h3>AI access (MCP)</h3>${tok}</div>
<div class="card"><h3>AI coach</h3><p class="note" style="margin-top:0">Optional. Uses your own Anthropic API key, stored only in this browser. Get one at console.anthropic.com.</p><form id="aiForm"><div class="fld"><label for="aiKey">Anthropic API key</label><input id="aiKey" type="password" autocomplete="off" value="${esc(ls.get("tl-ai-key", ""))}" ${inp}></div><div class="fld" style="margin-top:10px"><label for="aiModel">Model</label><select id="aiModel" ${inp}>${AI_MODELS.map(([v, l]) => `<option value="${v}"${ls.get("tl-ai-model", "claude-opus-5-5") === v ? " selected" : ""}>${l}</option>`).join("")}</select></div><div class="acts"><button class="btn pri" type="submit">Save</button></div></form></div>
<div class="card"><h3>Price charts</h3><p class="note" style="margin-top:0">Optional. A free key from alphavantage.co gives daily charts on each trade. Intraday charts need their paid plan.</p><form id="avForm"><div class="fld"><label for="avKey">Alpha Vantage key</label><input id="avKey" type="password" autocomplete="off" value="${esc(ls.get("tl-av-key", ""))}" ${inp}></div><div class="acts"><button class="btn pri" type="submit">Save</button></div></form></div>
<div class="card"><h3>Sync database</h3><p class="note" style="margin-top:0">Your Supabase project. Usually filled in for you by the app's config file.</p><form id="sbForm"><div class="fld"><label for="sbUrl">Project URL</label><input id="sbUrl" value="${esc(CFG.url)}" placeholder="https://xxxx.supabase.co" ${inp}></div><div class="fld" style="margin-top:10px"><label for="sbKey">Public (anon) key</label><input id="sbKey" value="${esc(CFG.key)}" ${inp}></div><div class="acts"><button class="btn pri" type="submit">Save and reconnect</button></div></form></div></div>`;
}

// The forms in the Settings section: sign in, new password, AI keys, sync database.
export async function submitSettingsForm(f, e) {
  if (f.id === "authForm") {
    const email = $("#auEmail").value.trim(),
      password = $("#auPw").value,
      up = e.submitter && e.submitter.dataset.mode === "up";
    const r = up
      ? await state.sb.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: location.origin + location.pathname },
        })
      : await state.sb.auth.signInWithPassword({ email, password });
    if (r.error) throw r.error;
    if (up && !r.data.session)
      toast("Check your email to confirm your account, then sign in here.");
  }
  if (f.id === "pwForm") {
    const { error } = await state.sb.auth.updateUser({ password: $("#newPw").value });
    if (error) throw error;
    state.recovery = false;
    toast("Password saved");
    render();
  }
  if (f.id === "tokForm") {
    const raw = new Uint8Array(24);
    crypto.getRandomValues(raw);
    const token =
      "tl_" +
      btoa(String.fromCharCode(...raw))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
    const { error } = await state.sb.from("api_tokens").insert({
      user_id: state.uid,
      label: $("#tokLabel").value.trim() || "AI",
      token_hash: await sha256(token),
      token_hint: token.slice(-4),
    });
    if (error) throw error;
    state.newToken = token;
    state.tokens = null;
    render();
  }
  if (f.id === "aiForm") {
    ls.set("tl-ai-key", $("#aiKey").value.trim());
    ls.set("tl-ai-model", $("#aiModel").value);
    toast("Saved on this device");
    render();
  }
  if (f.id === "avForm") {
    ls.set("tl-av-key", $("#avKey").value.trim());
    toast("Saved on this device");
  }
  if (f.id === "sbForm") {
    ls.set("tl-sb-url", $("#sbUrl").value.trim());
    ls.set("tl-sb-key", $("#sbKey").value.trim());
    location.reload();
  }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied");
  } catch {
    toast("Copy was blocked. Select the text and copy it by hand.");
  }
}

export function settingsClick(e) {
  const rv = e.target.closest("[data-revoke]");
  if (rv) {
    revokeToken(rv.dataset.revoke);
    return true;
  }
  const cp = e.target.closest("[data-copy]");
  if (cp) {
    copyText(cp.dataset.copy);
    return true;
  }
  return false;
}

export async function settingsActions(a) {
  if (a === "sign-out") {
    await state.sb.auth.signOut();
    toast("Signed out");
  }
  if (a === "forgot") {
    const em = $("#auEmail").value.trim();
    if (!em) {
      toast("Type your email first");
      return;
    }
    const { error } = await state.sb.auth.resetPasswordForEmail(em, {
      redirectTo: location.origin + location.pathname,
    });
    toast(error ? error.message : "Check your email for a reset link");
  }
  if (a === "hide-token") {
    state.newToken = null;
    render();
  }
}
