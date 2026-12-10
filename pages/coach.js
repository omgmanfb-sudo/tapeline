// The Coach screen: AI suggestions inbox and chat with the AI coach.

import { head } from "../components/page-parts.js";
import { toast } from "../components/toast.js";
import { askCoach } from "../data/ai-coach.js";
import { ls } from "../data/local-storage.js";
import { state } from "../data/state.js";
import { addSuggestion, setSuggestion } from "../data/suggestions-store.js";
import { render } from "../router.js";
import { $, esc } from "../utils/dom.js";
import { all } from "../utils/filters.js";

export function coachView() {
  const open = state.suggestions.filter((s) => s.status === "new" || s.status === "read"),
    done = state.suggestions.filter((s) => s.status === "done" || s.status === "dismissed");
  const hasKey = !!ls.get("tl-ai-key", "");
  const sCard = (s) =>
    `<article class="card" style="margin-top:12px"><div class="jhead"><div><h3 style="margin:0">${esc(s.title)}</h3><p class="note" style="margin:4px 0 0">From ${esc(s.source || "AI")} · ${esc(new Date(s.created_at).toLocaleString())}${s.status === "new" ? ' · <b style="color:var(--ink)">New</b>' : ""}</p></div></div><p style="white-space:pre-wrap">${esc(s.body)}</p><div class="acts" style="margin-top:6px">${s.trade_id && all().some((t) => t.id === s.trade_id) ? `<button class="btn" type="button" data-open="${esc(s.trade_id)}">Open trade</button>` : ""}${s.status !== "done" ? `<button class="btn" type="button" data-sug="${esc(s.id)}" data-st="done">Mark done</button>` : ""}${s.status !== "dismissed" ? `<button class="btn" type="button" data-sug="${esc(s.id)}" data-st="dismissed">Dismiss</button>` : `<button class="btn" type="button" data-sug="${esc(s.id)}" data-st="new">Restore</button>`}</div></article>`;
  const chat = state.coachMsgs
    .map(
      (m, i) =>
        `<div class="msg ${m.role}${m.error ? " err" : ""}"${m.pending ? ' id="coachLive"' : ""}>${esc(m.content || (m.pending ? "Thinking…" : ""))}</div>${m.role === "assistant" && !m.pending && !m.error && m.content ? `<p style="margin:0 0 12px"><button class="btn" type="button" data-act="save-coach" data-i="${i}">Save to inbox</button></p>` : ""}`,
    )
    .join("");
  return (
    head("AI coach", `${open.length} open suggestion${open.length === 1 ? "" : "s"}`) +
    `
<div class="grid2" style="align-items:start"><section><h2 style="margin-top:6px">Ask about your trading</h2>
${hasKey ? "" : '<p class="sample" style="margin-top:0">Add your Anthropic API key under Settings to chat here. Your key stays on this device. Or connect Claude to Tapeline (see Settings, AI access) and ask from Claude itself.</p>'}
<div class="chat">${chat || '<p class="note">Try one of these, or ask your own question.</p>'}</div>
<div class="acts" style="margin:8px 0">${["Review my last two weeks", "What is my biggest leak?", "Which setups should I trade more, and which less?", "Am I following my stops?"].map((q) => `<button class="btn" type="button" data-q="${esc(q)}"${state.coachBusy || !hasKey ? " disabled" : ""}>${esc(q)}</button>`).join("")}</div>
<form id="coachForm"><textarea id="coachIn" rows="3" placeholder="Ask the coach…" style="font-family:inherit;font-size:16px">${esc(state.coachDraft)}</textarea><div class="acts"><button class="btn pri" type="submit"${state.coachBusy || !hasKey ? " disabled" : ""}>Send</button>${state.coachMsgs.length ? '<button class="btn" type="button" data-act="coach-reset">New conversation</button>' : ""}</div></form>
<p class="note">The coach sees a summary of your stats, your last 80 trades and your last 20 journal entries. It costs a little on your API account each time.</p></section>
<section><h2 style="margin-top:6px">Suggestions inbox</h2><p class="note" style="margin-top:0">Advice that Claude or another connected AI leaves for you, and answers you save from the coach.</p>${open.map(sCard).join("") || '<div class="card empty">Nothing here yet.</div>'}${done.length ? `<details style="margin-top:14px"><summary style="cursor:pointer;min-height:44px;display:flex;align-items:center">Done and dismissed (${done.length})</summary>${done.map(sCard).join("")}</details>` : ""}</section></div>`
  );
}

// The coach page's question box.
export function submitCoachForm(f) {
  if (f.id === "coachForm") {
    const q = $("#coachIn").value.trim();
    if (q && !state.coachBusy) {
      state.coachDraft = "";
      askCoach(q);
    }
  }
}

export function onCoachInput(t) {
  if (t.id === "coachIn") state.coachDraft = t.value;
}

export function coachClick(e) {
  const qq = e.target.closest("[data-q]");
  if (qq && !state.coachBusy) {
    askCoach(qq.dataset.q);
    return true;
  }
  const sg = e.target.closest("[data-sug]");
  if (sg) {
    setSuggestion(sg.dataset.sug, sg.dataset.st);
    return true;
  }
  return false;
}

export async function coachActions(a, b) {
  if (a === "save-coach") {
    const m = state.coachMsgs[+b.dataset.i],
      q = state.coachMsgs[+b.dataset.i - 1];
    try {
      await addSuggestion({
        source: "In-app coach",
        title: ((q && q.content) || "Coach answer").slice(0, 110),
        body: m.content,
      });
      toast("Saved to your inbox");
    } catch (err) {
      toast("Could not save: " + err.message);
    }
  }
  if (a === "coach-reset") {
    state.coachMsgs = [];
    render();
  }
}
