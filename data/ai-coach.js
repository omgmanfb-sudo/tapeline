// Ask the AI coach a question using your own Anthropic key.

import { toast } from "../components/toast.js";
import { ls } from "./local-storage.js";
import { state } from "./state.js";
import { render } from "../router.js";
import { holdOf } from "../utils/dates.js";
import { all, showingSamples } from "../utils/filters.js";
import { groupBy, stats } from "../utils/stats.js";
import { rOf } from "../utils/trade-math.js";

export const AI_MODELS = [
  ["claude-opus-5-5", "Claude Opus 5.5 (default)"],
  ["claude-sonnet-5-5", "Claude Sonnet 5.5"],
  ["claude-haiku-5-5", "Claude Haiku 5.5"],
];

function journalContext() {
  const list = all(),
    S = stats(list),
    days = groupBy(list, (t) => t.date).sort((a, b) => a.k.localeCompare(b.k));
  const tags = groupBy(list, (t) => t.tags || [])
    .sort((a, b) => b.net - a.net)
    .map(
      (g) =>
        `${g.k}: ${g.n} trades, ${Math.round((g.w / g.n) * 100)}% wins, net ${g.net.toFixed(2)}`,
    );
  const recent = list.slice(-80).map((t) => {
    const r = rOf(t),
      h = holdOf(t);
    return `${t.date} ${t.time || ""} ${t.symbol} ${t.side} qty ${t.qty} entry ${t.entry} exit ${t.exit}${t.stop ? ` stop ${t.stop}` : ""} pnl ${(+t.pnl).toFixed(2)}${r != null ? ` (${r.toFixed(2)}R)` : ""}${h != null ? ` held ${h}m` : ""}${(t.tags || []).length ? ` tags [${t.tags.join(", ")}]` : ""}${t.notes ? ` note: ${t.notes.replace(/\s+/g, " ").slice(0, 200)}` : ""} id ${t.id}`;
  });
  const jr = Object.keys(state.journal)
    .sort()
    .slice(-20)
    .map((d) => `${d}: ${state.journal[d].replace(/\s+/g, " ").slice(0, 500)}`);
  return `Currency: ${state.currency}. ${showingSamples() ? "NOTE: these are sample trades, not the trader's real ones.\n" : ""}Overall: ${S.n} trades over ${days.length} days, net ${S.net.toFixed(2)}, win rate ${Math.round(S.wr * 100)}%, profit factor ${S.pf === Infinity ? "inf" : S.pf.toFixed(2)}, avg win ${S.aw.toFixed(2)}, avg loss ${S.al.toFixed(2)}, max drawdown ${S.dd.toFixed(2)}${S.avgR != null ? `, avg R ${S.avgR.toFixed(2)}` : ""}.
Tags:\n${tags.join("\n") || "none"}
Most recent trades (oldest first):\n${recent.join("\n") || "none"}
Journal entries:\n${jr.join("\n") || "none"}`;
}

const COACH_SYSTEM = `You are a trading-journal coach inside the Tapeline app. You review the trader's own logged trades and journal and help them improve their process: risk management, setup selection, discipline, timing and review habits. Be specific: point to dates, symbols, tags and numbers from the data. Keep answers short and practical, using a few bullet points where useful. Do not recommend specific securities to buy or sell or predict prices; focus on the trader's behaviour and statistics. If the data is too thin to say something, say so.`;

export async function askCoach(q) {
  const key = ls.get("tl-ai-key", "");
  if (!key) {
    toast("Add your Anthropic API key in Settings first");
    return;
  }
  state.coachMsgs.push({ role: "user", content: q });
  state.coachMsgs.push({ role: "assistant", content: "", pending: true });
  state.coachBusy = true;
  render();
  const out = state.coachMsgs[state.coachMsgs.length - 1];
  try {
    const { default: Anthropic } = await import("https://esm.sh/@anthropic-ai/sdk@1.10.0");
    const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
    const msgs = state.coachMsgs
      .filter((m) => !m.pending)
      .map((m) => ({ role: m.role, content: m.content }));
    msgs[0] = {
      role: "user",
      content: `Here is my trading journal data:\n\n${journalContext()}\n\n${msgs[0].content}`,
    };
    const stream = client.beta.messages.stream({
      model: ls.get("tl-ai-model", "claude-opus-5-5"),
      max_tokens: 16000,
      thinking: { type: "adaptive" },
      output_config: { effort: "medium" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: COACH_SYSTEM,
      messages: msgs,
    });
    stream.on("text", (d) => {
      out.content += d;
      const el = document.getElementById("coachLive");
      if (el) el.textContent = out.content;
    });
    const fin = await stream.finalMessage();
    if (fin.stop_reason === "refusal")
      out.content =
        out.content || "The model declined to answer this one. Try rephrasing the question.";
    if (fin.stop_reason === "max_tokens")
      out.content += "\n\n(The answer was cut off at the length limit.)";
  } catch (e) {
    const st = e && e.status;
    out.content =
      st === 401
        ? "Your API key was rejected. Check it in Settings."
        : st === 429
          ? "Rate limited by the API. Wait a moment and try again."
          : st === 400
            ? "The request was refused: " +
              ((e.error && e.error.error && e.error.error.message) || e.message)
            : "Could not reach the AI: " + ((e && e.message) || "unknown error");
    out.error = true;
  }
  delete out.pending;
  state.coachBusy = false;
  render();
}
