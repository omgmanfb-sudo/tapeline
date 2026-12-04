// Tapeline MCP server: lets Claude or any MCP client read your journal and leave suggestions.
// Runs as a Supabase Edge Function. Deploy with JWT verification turned OFF (it checks its own keys).
// Auth: a personal key made in Tapeline's Settings, sent as "Authorization: Bearer tl_..." or "?key=tl_...".
import { createClient } from "npm:@supabase/supabase-js@2.119.0";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, mcp-protocol-version, mcp-session-id",
  "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function sha256(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

type Trade = Record<string, any>;
const pnlOf = (t: Trade) => t.pnlFixed ? (+t.pnl || 0) : ((+t.exit - +t.entry) * +t.qty * (+t.mult || 1) * (t.side === "Short" ? -1 : 1) - (+t.fees || 0));
const rOf = (t: Trade) => { const risk = Math.abs(+t.entry - +t.stop) * +t.qty * (+t.mult || 1); return t.stop && risk > 0 ? pnlOf(t) / risk : null; };

async function loadTrades(uid: string) {
  const out: Trade[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("trades").select("id,data").eq("user_id", uid).range(from, from + 999);
    if (error) throw error;
    out.push(...data.map((r: any) => ({ ...r.data, id: r.id, pnl: pnlOf(r.data) })));
    if (data.length < 1000) break;
  }
  return out.sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
}
function filter(list: Trade[], a: any) {
  return list.filter((t) =>
    (!a.from || t.date >= a.from) && (!a.to || t.date <= a.to) &&
    (!a.symbol || String(t.symbol).toUpperCase() === String(a.symbol).toUpperCase()) &&
    (!a.tag || (t.tags || []).includes(a.tag)) && (!a.side || t.side === a.side) &&
    (!a.account || (t.account || "Main") === a.account) &&
    (!a.result || (a.result === "win" ? t.pnl > 0 : t.pnl < 0)));
}
function stats(list: Trade[]) {
  const w = list.filter((t) => t.pnl > 0), l = list.filter((t) => t.pnl < 0);
  const gw = w.reduce((a, t) => a + t.pnl, 0), gl = l.reduce((a, t) => a + t.pnl, 0);
  let c = 0, peak = 0, dd = 0; list.forEach((t) => { c += t.pnl; peak = Math.max(peak, c); dd = Math.min(dd, c - peak); });
  const rs = list.map(rOf).filter((x): x is number => x != null);
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return { trades: list.length, net_pnl: r2(gw + gl), win_rate: list.length ? r2(w.length / list.length) : 0, winners: w.length, losers: l.length,
    profit_factor: gl ? r2(gw / -gl) : null, average_win: w.length ? r2(gw / w.length) : 0, average_loss: l.length ? r2(gl / l.length) : 0,
    expectancy: list.length ? r2((gw + gl) / list.length) : 0, max_drawdown: r2(dd), average_r: rs.length ? r2(rs.reduce((a, b) => a + b, 0) / rs.length) : null };
}
function groupStats(list: Trade[], key: (t: Trade) => string | string[]) {
  const m = new Map<string, Trade[]>();
  list.forEach((t) => [key(t)].flat().forEach((k) => { if (k) m.set(k, [...(m.get(k) || []), t]); }));
  return [...m].map(([k, ts]) => ({ key: k, ...stats(ts) })).sort((a, b) => b.net_pnl - a.net_pnl);
}
const compact = (t: Trade) => ({ id: t.id, date: t.date, time: t.time, exit_time: t.exitTime, account: t.account || "Main", symbol: t.symbol, type: t.type || "Stock",
  side: t.side, qty: t.qty, entry: t.entry, exit: t.exit, stop: t.stop || null, fees: t.fees, pnl: Math.round(t.pnl * 100) / 100, r: rOf(t), tags: t.tags || [], notes: t.notes || "" });

const range = { from: { type: "string", description: "Start date, YYYY-MM-DD" }, to: { type: "string", description: "End date, YYYY-MM-DD" } };
const TOOLS = [
  { name: "get_summary", description: "Overall statistics for the trader's journal, optionally for a date range: P&L, win rate, profit factor, expectancy, drawdown, average R, plus breakdowns by tag, symbol, weekday and side.", inputSchema: { type: "object", properties: { ...range, account: { type: "string" } } }, annotations: { readOnlyHint: true } },
  { name: "list_trades", description: "List trades, newest first, with filters. Returns id, date, times, symbol, side, quantity, prices, stop, fees, P&L, R multiple, tags and notes.", inputSchema: { type: "object", properties: { ...range, symbol: { type: "string" }, tag: { type: "string" }, side: { type: "string", enum: ["Long", "Short"] }, result: { type: "string", enum: ["win", "loss"] }, account: { type: "string" }, limit: { type: "integer", minimum: 1, maximum: 500, default: 100 } } }, annotations: { readOnlyHint: true } },
  { name: "get_trade", description: "Full details of one trade by id, including executions, highest and lowest price, screenshots count and notes.", inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] }, annotations: { readOnlyHint: true } },
  { name: "list_journal", description: "The trader's daily journal entries (free-text notes per day), newest first.", inputSchema: { type: "object", properties: { ...range, limit: { type: "integer", minimum: 1, maximum: 200, default: 30 } } }, annotations: { readOnlyHint: true } },
  { name: "list_suggestions", description: "Suggestions already left in the trader's inbox, so you don't repeat them.", inputSchema: { type: "object", properties: { status: { type: "string", enum: ["new", "read", "done", "dismissed"] } } }, annotations: { readOnlyHint: true } },
  { name: "add_suggestion", description: "Leave a suggestion in the trader's Tapeline inbox. Use for concrete, actionable coaching about their process. Optionally link a trade id or a day.", inputSchema: { type: "object", properties: { title: { type: "string", maxLength: 120 }, body: { type: "string", maxLength: 4000 }, trade_id: { type: "string" }, day: { type: "string", description: "YYYY-MM-DD" } }, required: ["title", "body"] }, annotations: { readOnlyHint: false, destructiveHint: false } },
];

async function callTool(name: string, a: any, uid: string, label: string) {
  if (name === "get_summary") {
    const list = filter(await loadTrades(uid), a);
    const wd = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    return { range: { from: a.from || list[0]?.date || null, to: a.to || list.at(-1)?.date || null }, overall: stats(list),
      by_tag: groupStats(list, (t) => t.tags || []), by_symbol: groupStats(list, (t) => t.symbol).slice(0, 20), by_side: groupStats(list, (t) => t.side),
      by_weekday: groupStats(list, (t) => wd[new Date(t.date + "T12:00:00").getDay()]), trading_days: new Set(list.map((t) => t.date)).size };
  }
  if (name === "list_trades") {
    const list = filter(await loadTrades(uid), a).reverse();
    return { total: list.length, trades: list.slice(0, Math.min(500, a.limit || 100)).map(compact) };
  }
  if (name === "get_trade") {
    const { data, error } = await db.from("trades").select("id,data").eq("user_id", uid).eq("id", String(a.id)).maybeSingle();
    if (error) throw error; if (!data) throw new Error("No trade with that id");
    const t = { ...data.data, id: data.id }; t.pnl = pnlOf(t);
    return { ...compact(t), high: t.high ?? null, low: t.low ?? null, multiplier: t.mult || 1, executions: t.fills || [], screenshots: (t.images || []).length };
  }
  if (name === "list_journal") {
    let q = db.from("journal").select("date,text").eq("user_id", uid).order("date", { ascending: false }).limit(Math.min(200, a.limit || 30));
    if (a.from) q = q.gte("date", a.from); if (a.to) q = q.lte("date", a.to);
    const { data, error } = await q; if (error) throw error; return { entries: data };
  }
  if (name === "list_suggestions") {
    let q = db.from("suggestions").select("id,created_at,source,title,body,trade_id,day,status").eq("user_id", uid).order("created_at", { ascending: false }).limit(100);
    if (a.status) q = q.eq("status", a.status);
    const { data, error } = await q; if (error) throw error; return { suggestions: data };
  }
  if (name === "add_suggestion") {
    const title = String(a.title || "").trim().slice(0, 120), body = String(a.body || "").trim().slice(0, 4000);
    if (!title || !body) throw new Error("title and body are required");
    const { data, error } = await db.from("suggestions").insert({ user_id: uid, source: label, title, body, trade_id: a.trade_id || null, day: a.day || null }).select("id").single();
    if (error) throw error; return { ok: true, id: data.id, note: "Saved to the trader's Tapeline inbox." };
  }
  throw new Error("Unknown tool: " + name);
}

async function handle(msg: any, uid: string, label: string) {
  const { id, method, params } = msg || {};
  if (id === undefined || id === null) return null; // notification
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id, result });
  const err = (code: number, message: string) => ({ jsonrpc: "2.0", id, error: { code, message } });
  try {
    if (method === "initialize") return ok({ protocolVersion: params?.protocolVersion || "2025-06-18", capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "tapeline", version: "1.0.0" },
      instructions: "Tapeline is the user's personal trade journal. Read their trades, stats and journal to coach them on process. You cannot change trades. Use add_suggestion to leave concrete advice in their inbox, and check list_suggestions first to avoid repeats." });
    if (method === "ping") return ok({});
    if (method === "tools/list") return ok({ tools: TOOLS });
    if (method === "tools/call") {
      try { const r = await callTool(params?.name, params?.arguments || {}, uid, label);
        return ok({ content: [{ type: "text", text: JSON.stringify(r, null, 2) }], structuredContent: r }); }
      catch (e) { return ok({ content: [{ type: "text", text: (e as Error).message || "Tool failed" }], isError: true }); }
    }
    return err(-32601, "Method not found: " + method);
  } catch (e) { return err(-32603, (e as Error).message || "Internal error"); }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return new Response("Tapeline MCP server: send JSON-RPC over POST.", { status: 405, headers: { ...CORS, Allow: "POST, OPTIONS" } });
  const url = new URL(req.url);
  const bearer = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const token = bearer.startsWith("tl_") ? bearer : (url.searchParams.get("key") || "");
  if (!token.startsWith("tl_")) return json({ error: "Missing Tapeline key. Create one in Tapeline > Settings > AI access." }, 401);
  const { data: tok } = await db.from("api_tokens").select("id,user_id,label,revoked").eq("token_hash", await sha256(token)).maybeSingle();
  if (!tok || tok.revoked) return json({ error: "This Tapeline key is not valid or was revoked." }, 401);
  db.from("api_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", tok.id).then(() => {});
  let body: any;
  try { body = await req.json(); } catch { return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400); }
  const label = tok.label || "AI";
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map((m) => handle(m, tok.user_id, label)))).filter(Boolean);
    return out.length ? json(out) : new Response(null, { status: 202, headers: CORS });
  }
  const res = await handle(body, tok.user_id, label);
  return res ? json(res) : new Response(null, { status: 202, headers: CORS });
});
