/* Tapeline: trade journal. Plain JavaScript, no build step. */
const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const pd = (s) => {
  const [y, m, d] = String(s).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
const ls = {
  get(k, d) {
    try {
      const v = localStorage.getItem(k);
      return v == null ? d : JSON.parse(v);
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  },
};
const TYPES = ["Stock", "Option", "Future", "Forex", "Crypto", "ETF"];
let currency = ls.get("tl-cur", "USD");
const nf = () => {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    });
  } catch {
    return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
  }
};
const money = (n, sign) => {
  n = +n || 0;
  const s = nf().format(Math.abs(n));
  return (n < 0 ? "−" : sign && n > 0 ? "+" : "") + s;
};
const compact = (n) => {
  n = +n || 0;
  let s;
  try {
    s = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: Math.abs(n) >= 1000 ? 1 : 0,
    }).format(Math.abs(n));
  } catch {
    s = Math.abs(n).toFixed(0);
  }
  return (n < 0 ? "−" : "+") + s;
};
const px = (n) =>
  n == null || n === "" || isNaN(n)
    ? ""
    : (+n).toLocaleString(undefined, { maximumFractionDigits: 4 });
const cls = (n) => (n > 0 ? "up" : n < 0 ? "dn" : "");
const fdate = (s) => {
  const d = pd(s);
  return d.toLocaleDateString(
    undefined,
    d.getFullYear() === new Date().getFullYear()
      ? { month: "short", day: "numeric" }
      : { month: "short", day: "numeric", year: "numeric" },
  );
};
const newId = () => "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pnlOf = (t) =>
  t.pnlFixed
    ? +t.pnl || 0
    : (+t.exit - +t.entry) * +t.qty * (+t.mult || 1) * (t.side === "Short" ? -1 : 1) -
      (+t.fees || 0);
const rOf = (t) => {
  const risk = Math.abs(+t.entry - +t.stop) * +t.qty * (+t.mult || 1);
  return t.stop && risk > 0 ? t.pnl / risk : null;
};
const toMin = (s) => {
  const m = String(s || "").match(/^(\d{1,2}):(\d{2})/);
  return m ? +m[1] * 60 + +m[2] : null;
};
function holdOf(t) {
  const a = toMin(t.time),
    b = toMin(t.exitTime);
  if (a == null || b == null) return null;
  let d = b - a;
  if (t.exitDate && t.exitDate !== t.date)
    d += Math.round((pd(t.exitDate) - pd(t.date)) / 864e5) * 1440;
  return d >= 0 ? d : null;
}
const fmtHold = (m) =>
  m < 60
    ? m + " min"
    : m < 1440
      ? (m / 60).toFixed(m < 600 ? 1 : 0).replace(/\.0$/, "") + " h"
      : Math.round(m / 1440) + " d";
const key = (t) =>
  [t.date, t.time || "", t.symbol, +(+t.qty).toFixed(4), +(+t.entry).toFixed(4)].join("|");

/* ---------- sample trades (shown until you add your own) ---------- */
function makeSamples() {
  let s = 11;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const syms = [
    ["AAPL", 228],
    ["NVDA", 142],
    ["TSLA", 338],
    ["AMD", 139],
    ["MSFT", 431],
    ["META", 588],
    ["SPY", 604],
    ["MES", 6050],
  ];
  const setups = ["Breakout", "Pullback", "Gap and go", "Reversal", "VWAP reclaim"];
  const notes = [
    "Waited for the first 5-minute candle to close above the range. Clean entry.",
    "Took it early before confirmation. Worked, but sizing was too big.",
    "Stopped out on a fake breakout. Volume was light.",
    "Scaled out half at 2R, trailed the rest under the 9 EMA.",
    "Chased after missing the first move. Should have passed.",
    "",
  ];
  const out = [];
  const d = new Date();
  d.setDate(d.getDate() - 62);
  while (d < new Date()) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() === 0 || d.getDay() === 6 || d > new Date()) continue;
    const n = Math.floor(r() * 3.2);
    for (let i = 0; i < n; i++) {
      const [sym, base] = syms[Math.floor(r() * syms.length)];
      const fut = sym === "MES";
      const entry = +(base * (0.96 + r() * 0.08)).toFixed(fut ? 2 : 2);
      const side = r() < 0.72 ? "Long" : "Short";
      const pct = (r() - 0.36) * 0.028;
      const exit = +(side === "Long" ? entry * (1 + pct) : entry * (1 - pct)).toFixed(2);
      const qty = fut ? 1 + Math.floor(r() * 3) : Math.max(5, Math.round(9000 / entry / 5) * 5);
      const stop = +(side === "Long" ? entry * 0.99 : entry * 1.01).toFixed(2);
      const h = 9 + Math.floor(r() * 6),
        m = h === 9 ? 30 + Math.floor(r() * 30) : Math.floor(r() * 60);
      const hold = 5 + Math.floor(r() * 90);
      const em = h * 60 + m + hold;
      const tags = [setups[Math.floor(r() * setups.length)]];
      if (r() < 0.18) tags.push(r() < 0.5 ? "Chased" : "Early exit");
      const hi = +(Math.max(entry, exit) * (1 + r() * 0.009)).toFixed(2),
        lo = +(Math.min(entry, exit) * (1 - r() * 0.007)).toFixed(2);
      const t = {
        id: "sample" + out.length,
        account: r() < 0.2 ? "Practice" : "Main",
        high: hi,
        low: lo,
        date: ymd(d),
        time: `${pad(h)}:${pad(m)}`,
        exitTime: `${pad(Math.min(15, Math.floor(em / 60)))}:${pad(em % 60)}`,
        symbol: sym,
        type: fut ? "Future" : "Stock",
        side,
        qty,
        entry,
        exit,
        stop,
        fees: fut ? 2.5 : 1,
        mult: fut ? 5 : 1,
        tags,
        notes: r() < 0.35 ? notes[Math.floor(r() * notes.length)] : "",
        sample: true,
      };
      t.pnl = pnlOf(t);
      out.push(t);
    }
  }
  return out;
}
const SAMPLES = makeSamples();

/* ---------- storage: Supabase sync when signed in, else this device ---------- */
const CFG = {
  url: (ls.get("tl-sb-url", "") || (window.TAPELINE_CONFIG || {}).supabaseUrl || "").replace(
    /\/+$/,
    "",
  ),
  key: ls.get("tl-sb-key", "") || (window.TAPELINE_CONFIG || {}).supabaseAnonKey || "",
};
let trades = [];
let journal = ls.get("tl-journal", {});
let suggestions = ls.get("tl-sugg", []);
let sb = null,
  uid = null,
  userEmail = "",
  chan = null,
  recovery = false;
const chartCache = {};
let mode = "connecting";
let hideSamples = ls.get("tl-hide-samples", false);
const imgURL = {};
function setSync(m, txt) {
  mode = m;
  const el = $("#sync");
  el.className = "sync " + (m === "cloud" ? "ok" : m === "local" ? "" : "warn");
  el.querySelector("span").textContent = txt;
}
function useLocal(msg) {
  if (chan && sb) {
    sb.removeChannel(chan);
    chan = null;
  }
  trades = ls.get("tl-trades", []);
  journal = ls.get("tl-journal", {});
  suggestions = ls.get("tl-sugg", []);
  setSync("local", msg || "Saved on this device");
  render();
}
const cloud = () => mode === "cloud" && sb && uid;
async function connect() {
  if (!CFG.url || !CFG.key) {
    useLocal();
    return;
  }
  try {
    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.119.0");
    sb = createClient(CFG.url, CFG.key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
    sb.auth.onAuthStateChange((ev, s) => {
      if (ev === "PASSWORD_RECOVERY") {
        recovery = true;
        location.hash = "#import";
      }
      const id = s && s.user ? s.user.id : null;
      userEmail = s && s.user ? s.user.email : "";
      if (id !== uid) {
        uid = id;
        startSync();
      } else render();
    });
    const { data } = await sb.auth.getSession();
    const s = data && data.session;
    uid = s ? s.user.id : null;
    userEmail = s ? s.user.email : "";
    startSync();
  } catch (e) {
    useLocal("Sync unavailable: saving on this device");
  }
}
async function selectAll(table, cols) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb
      .from(table)
      .select(cols)
      .range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}
async function startSync() {
  if (chan) {
    sb.removeChannel(chan);
    chan = null;
  }
  if (!uid) {
    useLocal("Signed out: saving on this device");
    return;
  }
  setSync("warn", "Syncing…");
  try {
    const [tr, jr, sg] = await Promise.all([
      selectAll("trades", "id,data"),
      selectAll("journal", "date,text"),
      sb.from("suggestions").select("*").order("created_at", { ascending: false }).limit(300),
    ]);
    if (sg.error) throw sg.error;
    trades = tr.map((r) => ({ ...r.data, id: r.id }));
    journal = {};
    jr.forEach((r) => {
      if (r.text) journal[r.date] = r.text;
    });
    suggestions = sg.data || [];
    mode = "cloud";
    setSync("cloud", "Synced");
    const have = new Set(trades.map((t) => t.id)),
      move = ls.get("tl-trades", []).filter((t) => !have.has(t.id));
    if (move.length) {
      await bulkPut(move);
      ls.set("tl-trades", []);
      toast(`Moved ${move.length} trades from this device into sync`);
    }
    const lj = ls.get("tl-journal", {});
    for (const d of Object.keys(lj)) if (lj[d] && !journal[d]) await putJournal(d, lj[d]);
    ls.set("tl-journal", {});
    const f = `user_id=eq.${uid}`;
    chan = sb
      .channel("tl-" + uid)
      .on("postgres_changes", { event: "*", schema: "public", table: "trades", filter: f }, (p) => {
        const id = (p.new && p.new.id) || (p.old && p.old.id);
        trades = trades.filter((t) => t.id !== id);
        if (p.eventType !== "DELETE") trades.push({ ...p.new.data, id });
        render();
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "journal", filter: f },
        (p) => {
          const ae = document.activeElement;
          const d = (p.new && p.new.date) || (p.old && p.old.date);
          if (ae && ae.classList && ae.classList.contains("jnote") && ae.dataset.date === d) return;
          if (p.eventType === "DELETE" || !p.new.text) delete journal[d];
          else journal[d] = p.new.text;
          render();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "suggestions", filter: f },
        (p) => {
          const id = (p.new && p.new.id) || (p.old && p.old.id);
          suggestions = suggestions.filter((x) => x.id !== id);
          if (p.eventType !== "DELETE") suggestions.unshift(p.new);
          suggestions.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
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
function localUpsert(c) {
  const i = trades.findIndex((x) => x.id === c.id);
  if (i >= 0) trades[i] = c;
  else trades.push(c);
}
const clean = (t) => {
  const c = { ...t };
  delete c.sample;
  delete c._rm;
  c.pnl = pnlOf(c);
  c.updated = Date.now();
  return c;
};
async function put(t) {
  const c = clean(t);
  if (cloud()) {
    const { error } = await sb
      .from("trades")
      .upsert(
        { user_id: uid, id: c.id, data: c, updated_at: new Date().toISOString() },
        { onConflict: "user_id,id" },
      );
    if (error) throw error;
    localUpsert(c);
    render();
  } else {
    localUpsert(c);
    ls.set("tl-trades", trades);
    render();
  }
}
async function del(id) {
  if (cloud()) {
    const { error } = await sb.from("trades").delete().eq("id", id);
    if (error) throw error;
  }
  trades = trades.filter((t) => t.id !== id);
  if (!cloud()) ls.set("tl-trades", trades);
  render();
}
async function bulkPut(list, onp) {
  const cs = list.map(clean);
  if (cloud()) {
    for (let i = 0; i < cs.length; i += 200) {
      const { error } = await sb.from("trades").upsert(
        cs
          .slice(i, i + 200)
          .map((c) => ({ user_id: uid, id: c.id, data: c, updated_at: new Date().toISOString() })),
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
  ls.set("tl-trades", trades);
  onp && onp(cs.length);
  render();
}
async function bulkDel(ids, onp) {
  if (cloud()) {
    for (let i = 0; i < ids.length; i += 200) {
      const { error } = await sb
        .from("trades")
        .delete()
        .in("id", ids.slice(i, i + 200));
      if (error) throw error;
      onp && onp(Math.min(i + 200, ids.length));
    }
  }
  const s = new Set(ids);
  trades = trades.filter((t) => !s.has(t.id));
  if (!cloud()) ls.set("tl-trades", trades);
  render();
}
async function putJournal(date, text) {
  if (cloud()) {
    const r = text.trim()
      ? await sb
          .from("journal")
          .upsert(
            { user_id: uid, date, text, updated_at: new Date().toISOString() },
            { onConflict: "user_id,date" },
          )
      : await sb.from("journal").delete().eq("date", date);
    if (r.error) throw r.error;
  }
  if (text.trim()) journal[date] = text;
  else delete journal[date];
  if (!cloud()) ls.set("tl-journal", journal);
}
async function addSuggestion(s) {
  const row = {
    source: s.source || "AI",
    title: s.title,
    body: s.body,
    trade_id: s.trade_id || null,
    day: s.day || null,
    status: "new",
  };
  if (cloud()) {
    const { data, error } = await sb
      .from("suggestions")
      .insert({ ...row, user_id: uid })
      .select()
      .single();
    if (error) throw error;
    if (!suggestions.some((x) => x.id === data.id)) suggestions.unshift(data);
  } else {
    suggestions.unshift({ ...row, id: newId(), created_at: new Date().toISOString() });
    ls.set("tl-sugg", suggestions);
  }
  render();
}
async function setSuggestion(id, status) {
  const s = suggestions.find((x) => x.id === id);
  if (!s) return;
  s.status = status;
  if (cloud()) {
    const { error } = await sb.from("suggestions").update({ status }).eq("id", id);
    if (error) toast("Could not update: " + error.message);
  } else ls.set("tl-sugg", suggestions);
  render();
}
/* screenshots live in a private storage bucket; pages show short-lived signed links */
const canUpload = () => !!cloud();
async function uploadImage(file) {
  const ext =
      (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png",
    path = `${uid}/${crypto.randomUUID ? crypto.randomUUID() : newId()}.${ext}`;
  const { error } = await sb.storage
    .from("screenshots")
    .upload(path, file, { contentType: file.type || "image/png", upsert: false });
  if (error) throw error;
  return path;
}
async function deleteImage(path) {
  if (cloud()) await sb.storage.from("screenshots").remove([path]);
}
async function resolveImgs() {
  if (!sb || !uid) return;
  const els = [...document.querySelectorAll("img[data-img]")].filter((i) => !i.getAttribute("src"));
  const need = [...new Set(els.map((i) => i.dataset.img).filter((p) => !imgURL[p]))];
  if (need.length) {
    const { data } = await sb.storage.from("screenshots").createSignedUrls(need, 3600);
    (data || []).forEach((d) => {
      if (d.signedUrl) imgURL[d.path] = d.signedUrl;
    });
  }
  els.forEach((i) => {
    const u = imgURL[i.dataset.img];
    if (u) i.src = u;
  });
}

/* ---------- filters & stats ---------- */
const F = {
  range: "all",
  q: "",
  side: "",
  res: "",
  acct: "",
  from: "",
  to: "",
  tag: "",
  type: "",
  hmin: "",
  hmax: "",
};
let moreF = false;
const advCount = () =>
  ["from", "to", "tag", "type", "hmin", "hmax"].filter((k) => F[k] !== "").length;
const acctOf = (t) => t.account || "Main";
const accounts = () => [...new Set(all().map(acctOf))].sort();
const RANGES = [
  ["all", "All time"],
  ["7d", "Last 7 days"],
  ["30d", "Last 30 days"],
  ["90d", "Last 90 days"],
  ["month", "This month"],
  ["ytd", "This year"],
];
const showingSamples = () => !trades.length && !hideSamples;
const all = () =>
  (trades.length ? trades : hideSamples ? [] : SAMPLES)
    .slice()
    .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
function since() {
  const n = new Date(),
    r = F.range;
  if (r === "all") return "";
  const d = new Date(n);
  if (r === "7d") d.setDate(n.getDate() - 6);
  if (r === "30d") d.setDate(n.getDate() - 29);
  if (r === "90d") d.setDate(n.getDate() - 89);
  if (r === "month") d.setDate(1);
  if (r === "ytd") {
    d.setMonth(0);
    d.setDate(1);
  }
  return ymd(d);
}
function match(t) {
  const q = F.q.trim().toLowerCase();
  if (
    q &&
    !(
      t.symbol.toLowerCase().includes(q) ||
      (t.tags || []).some((g) => g.toLowerCase().includes(q)) ||
      (t.notes || "").toLowerCase().includes(q)
    )
  )
    return false;
  if (F.side && t.side !== F.side) return false;
  if (F.tag && !(t.tags || []).includes(F.tag)) return false;
  if (F.type && (t.type || "Stock") !== F.type) return false;
  if (F.hmin !== "" || F.hmax !== "") {
    const h = holdOf(t);
    if (h == null || (F.hmin !== "" && h < +F.hmin) || (F.hmax !== "" && h > +F.hmax)) return false;
  }
  if (F.acct && acctOf(t) !== F.acct) return false;
  if (F.res === "win" && !(t.pnl > 0)) return false;
  if (F.res === "loss" && !(t.pnl < 0)) return false;
  return true;
}
const inDates = (d) => {
  const s = since();
  return (!s || d >= s) && (!F.from || d >= F.from) && (!F.to || d <= F.to);
};
const view = () => all().filter((t) => inDates(t.date) && match(t));
function stats(list) {
  const w = list.filter((t) => t.pnl > 0),
    l = list.filter((t) => t.pnl < 0);
  const gw = w.reduce((a, t) => a + t.pnl, 0),
    gl = l.reduce((a, t) => a + t.pnl, 0),
    net = gw + gl;
  let c = 0,
    peak = 0,
    dd = 0;
  list.forEach((t) => {
    c += t.pnl;
    peak = Math.max(peak, c);
    dd = Math.min(dd, c - peak);
  });
  const rs = list.map(rOf).filter((x) => x != null);
  return {
    n: list.length,
    net,
    gw,
    gl,
    wins: w.length,
    losses: l.length,
    wr: list.length ? w.length / list.length : 0,
    pf: gl ? gw / -gl : gw ? Infinity : 0,
    aw: w.length ? gw / w.length : 0,
    al: l.length ? gl / l.length : 0,
    exp: list.length ? net / list.length : 0,
    dd,
    avgR: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : null,
    best: Math.max(0, ...list.map((t) => t.pnl)),
    worst: Math.min(0, ...list.map((t) => t.pnl)),
  };
}
function groupBy(list, fn) {
  const m = new Map();
  list.forEach((t) => {
    [].concat(fn(t)).forEach((k) => {
      if (k == null || k === "") return;
      const g = m.get(k) || { k, n: 0, net: 0, w: 0 };
      g.n++;
      g.net += t.pnl;
      if (t.pnl > 0) g.w++;
      m.set(k, g);
    });
  });
  return [...m.values()];
}
function nice(lo, hi, n) {
  if (hi === lo) {
    hi += 1;
    lo -= 1;
  }
  const raw = (hi - lo) / n,
    p = 10 ** Math.floor(Math.log10(raw)),
    f = raw / p,
    st = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
  const out = [];
  for (let v = Math.floor(lo / st) * st; v <= Math.ceil(hi / st) * st + st / 2; v += st)
    out.push(+v.toFixed(10));
  return out;
}

/* ---------- charts ---------- */
const charts = new Map();
const chartRO = new ResizeObserver((es) =>
  es.forEach((e) => {
    const f = charts.get(e.target);
    f && f(e.target);
  }),
);
function mount() {
  chartRO.disconnect();
  document.querySelectorAll("svg[data-chart]").forEach((s) => {
    if (charts.has(s)) chartRO.observe(s);
  });
}
function eqChart(list) {
  return (s) => {
    const W = s.clientWidth,
      H = s.clientHeight;
    if (!W || !H) return;
    const pts = [0];
    let c = 0;
    list.forEach((t) => pts.push((c += t.pnl)));
    const m = { l: 6, r: W < 520 ? 14 : 20, t: 14, b: 26 };
    const tk = nice(Math.min(0, ...pts), Math.max(0, ...pts), 4),
      y0 = tk[0],
      y1 = tk[tk.length - 1];
    const X = (i) => m.l + ((W - m.l - m.r) * i) / Math.max(1, pts.length - 1),
      Y = (v) => m.t + (H - m.t - m.b) * (1 - (v - y0) / (y1 - y0));
    const line = pts
      .map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + "," + Y(v).toFixed(1))
      .join("");
    const area = line + `L${X(pts.length - 1).toFixed(1)},${Y(0)}L${X(0)},${Y(0)}Z`;
    let len = 0;
    for (let i = 1; i < pts.length; i++)
      len += Math.hypot(X(i) - X(i - 1), Y(pts[i]) - Y(pts[i - 1]));
    const grid = tk
      .map(
        (v) =>
          `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" ${v === 0 ? 'stroke-dasharray="4 4" style="stroke:var(--mute)"' : ""}/><text x="${m.l}" y="${Y(v) - 5}">${esc(compact(v).replace("+", ""))}</text>`,
      )
      .join("");
    const d0 = list[0],
      d1 = list[list.length - 1];
    const xl = list.length
      ? `<text x="${m.l}" y="${H - 6}">${esc(fdate(d0.date))}</text><text x="${W - m.r}" y="${H - 6}" text-anchor="end">${esc(fdate(d1.date))}</text>`
      : "";
    const ex = X(pts.length - 1),
      ey = Y(pts[pts.length - 1]);
    s.innerHTML = `<defs><clipPath id="cu"><rect x="0" y="0" width="${W}" height="${Y(0)}"/></clipPath><clipPath id="cd"><rect x="0" y="${Y(0)}" width="${W}" height="${H}"/></clipPath></defs>${grid}
  <path d="${area}" fill="var(--up)" opacity=".16" clip-path="url(#cu)"/><path d="${area}" fill="var(--dn)" opacity=".16" clip-path="url(#cd)"/>
  <path class="eq-line" d="${line}" fill="none" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round" style="--len:${len.toFixed(0)}"/>
  <circle cx="${ex}" cy="${ey}" r="4.5" fill="var(--ink)"/>${xl}`;
  };
}
function dayChart(days) {
  return (s) => {
    const W = s.clientWidth,
      H = s.clientHeight;
    if (!W || !H) return;
    const vals = days.map((d) => d.net),
      m = { l: 6, r: 6, t: 14, b: 26 };
    const tk = nice(Math.min(0, ...vals), Math.max(0, ...vals), 3),
      y0 = tk[0],
      y1 = tk[tk.length - 1];
    const Y = (v) => m.t + (H - m.t - m.b) * (1 - (v - y0) / (y1 - y0)),
      bw = (W - m.l - m.r) / Math.max(1, days.length);
    const grid = tk
      .map(
        (v) => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/>`,
      )
      .join("");
    const bars = days
      .map(
        (d, i) =>
          `<rect x="${(m.l + i * bw + bw * 0.15).toFixed(1)}" width="${Math.max(1, bw * 0.7).toFixed(1)}" y="${Math.min(Y(0), Y(d.net)).toFixed(1)}" height="${Math.max(1, Math.abs(Y(d.net) - Y(0))).toFixed(1)}" rx="2" fill="${d.net >= 0 ? "var(--up)" : "var(--dn)"}"><title>${esc(fdate(d.k))}: ${esc(money(d.net, 1))}</title></rect>`,
      )
      .join("");
    const lab = tk
      .map((v) => `<text x="${m.l}" y="${Y(v) - 5}">${esc(compact(v).replace("+", ""))}</text>`)
      .join("");
    const xl = days.length
      ? `<text x="${m.l}" y="${H - 6}">${esc(fdate(days[0].k))}</text><text x="${W - m.r}" y="${H - 6}" text-anchor="end">${esc(fdate(days[days.length - 1].k))}</text>`
      : "";
    s.innerHTML =
      grid +
      `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--mute)"/>` +
      bars +
      lab +
      xl;
  };
}
const divBars = (rows, fmtK) => {
  const mx = Math.max(1, ...rows.map((r) => Math.abs(r.net)));
  return rows.length
    ? `<div class="rows">${rows.map((r) => `<div class="rw"><span>${esc(fmtK ? fmtK(r.k) : r.k)}</span><span class="trk"><b style="${r.net >= 0 ? "left:50%" : "right:50%"};width:${((Math.abs(r.net) / mx) * 50).toFixed(1)}%;background:var(--${r.net >= 0 ? "up" : "dn"})"></b></span><span class="num ${cls(r.net)}">${esc(money(r.net, 1))}</span></div>`).join("")}</div>`
    : '<p class="note">No trades in this view.</p>';
};

/* ---------- views ---------- */
let route = "dashboard",
  page = 100,
  calY = null,
  calM = null,
  selDay = "",
  detailId = null,
  jPage = 10,
  repTab = "overview",
  chartErr = "";
const CMP = { a: "side:Long", b: "side:Short" };
const head = (t, sub) =>
  `<div class="phead"><h1>${esc(t)}</h1><span class="note">${sub}</span></div>`;
const noteBox = (d) =>
  `<div class="fld" style="margin-top:10px"><label for="note-${d}">Journal for this day</label><textarea class="jnote" id="note-${d}" data-date="${d}" style="min-height:110px" placeholder="Market conditions, your mood and focus, what went well, what to fix tomorrow">${esc(journal[d] || "")}</textarea><p class="note" id="ns-${d}" style="margin:4px 0 0">${journal[d] ? "Saved" : "Saves as you type"}</p></div>`;
function filtersHTML() {
  return `<div class="filters">
<select id="fRange" aria-label="Date range">${RANGES.map(([v, l]) => `<option value="${v}"${F.range === v ? " selected" : ""}>${l}</option>`).join("")}</select>
<input id="fQ" type="search" placeholder="Search symbol, tag or note" value="${esc(F.q)}" aria-label="Search">
<select id="fSide" aria-label="Side"><option value="">Long and short</option><option${F.side === "Long" ? " selected" : ""}>Long</option><option${F.side === "Short" ? " selected" : ""}>Short</option></select>
${
  accounts().length > 1
    ? `<select id="fAcct" aria-label="Account"><option value="">All accounts</option>${accounts()
        .map((a) => `<option${F.acct === a ? " selected" : ""}>${esc(a)}</option>`)
        .join("")}</select>`
    : ""
}
<select id="fRes" aria-label="Result"><option value="">Wins and losses</option><option value="win"${F.res === "win" ? " selected" : ""}>Winners</option><option value="loss"${F.res === "loss" ? " selected" : ""}>Losers</option></select>
<button class="btn" type="button" data-act="more-f" aria-expanded="${moreF}">More filters${advCount() ? ` (${advCount()})` : ""}</button>
</div>${
    moreF
      ? `<div class="fpanel">
<div><label for="fFrom">From</label><input id="fFrom" type="date" value="${esc(F.from)}"></div>
<div><label for="fTo">To</label><input id="fTo" type="date" value="${esc(F.to)}"></div>
<div><label for="fTag">Tag</label><select id="fTag"><option value="">Any tag</option>${[
          ...new Set(all().flatMap((t) => t.tags || [])),
        ]
          .sort()
          .map((g) => `<option${F.tag === g ? " selected" : ""}>${esc(g)}</option>`)
          .join("")}</select></div>
<div><label for="fType">Instrument</label><select id="fType"><option value="">Any instrument</option>${TYPES.map((x) => `<option${F.type === x ? " selected" : ""}>${x}</option>`).join("")}</select></div>
<div><label for="fHmin">Held at least (min)</label><input id="fHmin" type="number" min="0" inputmode="numeric" value="${esc(F.hmin)}"></div>
<div><label for="fHmax">Held at most (min)</label><input id="fHmax" type="number" min="0" inputmode="numeric" value="${esc(F.hmax)}"></div>
<div style="align-self:end"><button class="btn" type="button" data-act="clear-f">Clear all filters</button></div></div>`
      : ""
  }`;
}
const sampleBar = () =>
  showingSamples()
    ? `<div class="sample"><span>You're looking at sample trades. Add or import your own and they disappear.</span><span><button type="button" data-act="hide-samples">Hide samples</button></span></div>`
    : "";
function dashboard() {
  const list = view(),
    S = stats(list);
  if (!list.length)
    return (
      sampleBar() +
      filtersHTML() +
      `<div class="card empty"><h2>No trades yet</h2><p>Add a trade or import a CSV from your broker to see your stats.</p><p><button class="btn pri" data-act="add" type="button">+ Add trade</button> <a class="btn" href="#import">Import CSV</a></p></div>`
    );
  const rl = RANGES.find((r) => r[0] === F.range)[1].toLowerCase();
  const head =
    S.net >= 0
      ? `Up ${money(S.net)} over ${S.n} trade${S.n === 1 ? "" : "s"}`
      : `Down ${money(-S.net)} over ${S.n} trade${S.n === 1 ? "" : "s"}`;
  const days = groupBy(list, (t) => t.date).sort((a, b) => a.k.localeCompare(b.k));
  const dshow = days.slice(-60);
  const gd = days.filter((d) => d.net > 0).length;
  const tags = groupBy(list, (t) => t.tags || []).sort((a, b) => b.net - a.net);
  const syms = groupBy(list, (t) => t.symbol).sort((a, b) => b.net - a.net);
  const wd = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const byWd = groupBy(list, (t) => (pd(t.date).getDay() + 6) % 7).sort((a, b) => a.k - b.k);
  const byHr = groupBy(
    list.filter((t) => t.time),
    (t) => +t.time.slice(0, 2),
  ).sort((a, b) => a.k - b.k);
  const recent = list.slice(-6).reverse();
  charts.clear();
  const html =
    sampleBar() +
    `<div style="display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:12px;margin-top:22px"><h1>${esc(head)}</h1><span class="note">${esc(rl === "all time" ? "All time" : rl[0].toUpperCase() + rl.slice(1))}, ${S.wins} winners and ${S.losses} losers</span></div>` +
    filtersHTML() +
    `
<div class="hero"><div class="field">
<div><div style="font-size:14px;font-weight:600">Net P&amp;L</div><div class="fig-n">${esc(money(S.net, 1))}</div></div>
<div style="font-size:15px">${Math.round(S.wr * 100)}% win rate · ${esc(money(S.exp, 1))} per trade${S.avgR != null ? ` · ${S.avgR.toFixed(2)}R average` : ""}</div>
<div class="kv"><div><span>Profit factor</span><b>${S.pf === Infinity ? "∞" : S.pf.toFixed(2)}</b></div><div><span>Max drawdown</span><b>${esc(money(S.dd))}</b></div><div><span>Average win</span><b>${esc(money(S.aw))}</b></div><div><span>Average loss</span><b>${esc(money(S.al))}</b></div><div><span>Best trade</span><b>${esc(money(S.best, 1))}</b></div><div><span>Worst trade</span><b>${esc(money(S.worst, 1))}</b></div></div>
</div><div class="chartbox"><h3>Equity curve, trade by trade</h3><div class="fig"><svg data-chart="eq" role="img" aria-label="Cumulative P&L chart"></svg></div></div></div>
<div class="grid2"><div class="card"><h3>Daily P&amp;L</h3><p class="note" style="margin:0 0 8px">${gd} of ${days.length} trading days were green${days.length > 60 ? ", last 60 shown" : ""}.</p><div class="fig sm"><svg data-chart="day" role="img" aria-label="Daily P&L bars"></svg></div></div>
<div class="card recent"><h3>Recent trades</h3>${recent.map((t) => `<a data-open="${esc(t.id)}" tabindex="0"><span class="pill">${esc(t.side)}</span><span><b>${esc(t.symbol)}</b> <span class="note">${esc(fdate(t.date))}${t.time ? " " + esc(t.time) : ""}</span></span><span class="num ${cls(t.pnl)}"><b>${esc(money(t.pnl, 1))}</b></span></a>`).join("")}<p style="margin:10px 0 0"><a href="#trades" style="color:var(--ink)">All trades</a></p></div></div>
<div class="grid3"><div class="card"><h3>By tag</h3><div class="scroll"><table><thead><tr><th>Tag</th><th class="num">Trades</th><th class="num">Win %</th><th class="num">Net</th></tr></thead><tbody>${
      tags
        .slice(0, 10)
        .map(
          (g) =>
            `<tr><td>${esc(g.k)}</td><td class="num">${g.n}</td><td class="num">${Math.round((g.w / g.n) * 100)}%</td><td class="num ${cls(g.net)}">${esc(money(g.net, 1))}</td></tr>`,
        )
        .join("") || '<tr><td colspan="4" class="note">No tags yet.</td></tr>'
    }</tbody></table></div></div>
<div class="card"><h3>By weekday</h3>${divBars(byWd, (k) => wd[k])}<h3 style="margin-top:18px">By entry hour</h3>${divBars(byHr, (k) => pad(k) + ":00")}</div>
<div class="card"><h3>By symbol</h3>${divBars(syms.length > 10 ? [...syms.slice(0, 5), ...syms.slice(-5)] : syms)}</div></div>`;
  setTimeout(() => {
    const e = $("svg[data-chart=eq]"),
      d = $("svg[data-chart=day]");
    if (e) charts.set(e, eqChart(list));
    if (d) charts.set(d, dayChart(dshow));
    mount();
  });
  return html;
}
function tradesView() {
  const list = view().reverse(),
    S = stats(list),
    shown = list.slice(0, page),
    multi = accounts().length > 1;
  return (
    sampleBar() +
    `<div style="display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:12px;margin-top:22px"><h1>Trades</h1><span class="note">${S.n} trades · net <b class="${cls(S.net)}">${esc(money(S.net, 1))}</b></span></div>` +
    filtersHTML() +
    (list.length
      ? `<div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Symbol</th><th>Side</th><th class="num">Qty</th><th class="num">Entry</th><th class="num">Exit</th><th class="num">P&amp;L</th><th class="num">R</th><th>Tags</th></tr></thead><tbody>${shown
          .map((t) => {
            const r = rOf(t);
            return `<tr data-id="${esc(t.id)}" tabindex="0"><td data-l="Date" style="white-space:nowrap">${esc(fdate(t.date))}${t.time ? ` <span class="note">${esc(t.time)}</span>` : ""}</td><td data-l="Symbol"><b>${esc(t.symbol)}</b>${t.type && t.type !== "Stock" ? ` <span class="note">${esc(t.type)}</span>` : ""}${multi ? ` <span class="note">${esc(acctOf(t))}</span>` : ""}${(t.images || []).length ? ` <span class="note">· ${t.images.length} img</span>` : ""}</td><td data-l="Side">${esc(t.side)}</td><td data-l="Qty" class="num">${esc(px(t.qty))}</td><td data-l="Entry" class="num">${esc(px(t.entry))}</td><td data-l="Exit" class="num">${esc(px(t.exit))}</td><td data-l="P&L" class="num ${cls(t.pnl)}"><b>${esc(money(t.pnl, 1))}</b></td><td data-l="R" class="num">${r == null ? "" : esc(r.toFixed(2) + "R")}</td><td data-l="Tags">${(t.tags || []).map((g) => `<span class="tag">${esc(g)}</span>`).join("")}</td></tr>`;
          })
          .join(
            "",
          )}</tbody></table></div>${list.length > page ? `<p><button class="btn" data-act="more" type="button">Show ${Math.min(100, list.length - page)} more</button></p>` : ""}`
      : `<div class="card empty">No trades match these filters.</div>`)
  );
}
function calendarView() {
  const list = all().filter(match);
  if (calY == null) {
    const last = list[list.length - 1];
    const d = last ? pd(last.date) : new Date();
    calY = d.getFullYear();
    calM = d.getMonth();
  }
  const days = new Map(groupBy(list, (t) => t.date).map((g) => [g.k, g]));
  const first = new Date(calY, calM, 1),
    start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  const mk = `${calY}-${pad(calM + 1)}`;
  const inMonth = [...days.values()].filter((g) => g.k.startsWith(mk));
  const mNet = inMonth.reduce((a, g) => a + g.net, 0),
    mx = Math.max(1, ...inMonth.map((g) => Math.abs(g.net)));
  let cells = "";
  const d = new Date(start);
  for (let w = 0; w < 6; w++) {
    let wNet = 0,
      wN = 0;
    for (let i = 0; i < 7; i++) {
      const k = ymd(d),
        g = days.get(k),
        out = d.getMonth() !== calM;
      if (g && !out) {
        wNet += g.net;
        wN += g.n;
      }
      const bg =
        g && !out
          ? `background:color-mix(in srgb,var(--${g.net >= 0 ? "up" : "dn"}) ${Math.round(10 + (Math.abs(g.net) / mx) * 30)}%,var(--bg))`
          : "";
      cells += `<button type="button" class="day${out ? " out" : ""}${selDay === k ? " sel" : ""}" data-day="${k}" style="${bg}" aria-label="${esc(fdate(k))}${g ? ", " + esc(money(g.net, 1)) : ""}${journal[k] ? ", has journal entry" : ""}">${journal[k] && !out ? '<span class="jn"></span>' : ""}<span class="d">${d.getDate()}</span>${g ? `<b class="${cls(g.net)}">${esc(compact(g.net))}</b><small>${g.n} trade${g.n > 1 ? "s" : ""}</small>` : ""}</button>`;
      d.setDate(d.getDate() + 1);
    }
    cells += `<div class="wk"><span class="note">Week</span><b class="num ${cls(wNet)}" style="text-align:left;font-family:'Space Grotesk'">${wN ? esc(compact(wNet)) : "–"}</b></div>`;
    if (d.getMonth() !== calM && w >= 3) break;
  }
  const sel = selDay ? list.filter((t) => t.date === selDay) : [];
  const mname = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const greenDays = inMonth.filter((g) => g.net > 0).length;
  return (
    sampleBar() +
    `<div class="calhead"><div><h1>${esc(mname)}</h1><p class="note" style="margin:6px 0 0">Net <b class="${cls(mNet)}">${esc(money(mNet, 1))}</b> · ${greenDays} green of ${inMonth.length} trading days</p></div><div style="display:flex;gap:8px"><button class="btn" data-act="prev" type="button" aria-label="Previous month">‹ Prev</button><button class="btn" data-act="today" type="button">Today</button><button class="btn" data-act="next" type="button" aria-label="Next month">Next ›</button></div></div>
<div class="cal">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((x) => `<div class="h">${x}</div>`).join("")}<div class="h hw">Week</div>${cells}</div>
${
  selDay
    ? `<div class="card" style="margin-top:20px"><h2>${esc(pd(selDay).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }))}</h2>${sel.length ? `<div class="recent">${sel.map((t) => `<a data-open="${esc(t.id)}" tabindex="0"><span class="pill">${esc(t.side)}</span><span><b>${esc(t.symbol)}</b> <span class="note">${esc(t.time || "")} ${(t.tags || []).map(esc).join(", ")}</span></span><span class="num ${cls(t.pnl)}"><b>${esc(money(t.pnl, 1))}</b></span></a>`).join("")}</div>` : '<p class="note">No trades this day.</p>'}<p><button class="btn" data-act="add-day" type="button">+ Add trade on this day</button></p>
${noteBox(selDay)}</div>`
    : '<p class="note">Tap a day to see its trades and write your journal entry. A dot marks days with an entry.</p>'
}`
  );
}

/* ---------- reports ---------- */
const MROWS = [
  ["Trades", (S) => String(S.n)],
  ["Net P&L", (S) => money(S.net, 1), (S) => S.net],
  ["Win rate", (S) => (S.n ? Math.round(S.wr * 100) + "%" : "–")],
  ["Average trade", (S) => (S.n ? money(S.exp, 1) : "–"), (S) => S.exp],
  ["Profit factor", (S) => (S.n ? (S.pf === Infinity ? "∞" : S.pf.toFixed(2)) : "–")],
  ["Average win", (S) => (S.wins ? money(S.aw) : "–")],
  ["Average loss", (S) => (S.losses ? money(S.al) : "–")],
];
function cmpTable(title, a, b, la, lb, extra) {
  const A = stats(a),
    B = stats(b);
  const rows = (extra || []).concat(MROWS);
  return `<div class="card"><h3>${esc(title)}</h3><div class="scroll"><table><thead><tr><th></th><th class="num">${esc(la)}</th><th class="num">${esc(lb)}</th></tr></thead><tbody>${rows.map(([l, f, c]) => `<tr><td>${esc(l)}</td><td class="num ${c ? cls(c(A)) : ""}">${esc(f(A, a))}</td><td class="num ${c ? cls(c(B)) : ""}">${esc(f(B, b))}</td></tr>`).join("")}</tbody></table></div></div>`;
}
function buckets(list, val, defs) {
  return defs.map(([k, lo, hi]) => {
    const ts = list.filter((t) => {
      const v = val(t);
      return v != null && v >= lo && v < hi;
    });
    return {
      k,
      n: ts.length,
      w: ts.filter((t) => t.pnl > 0).length,
      net: ts.reduce((x, t) => x + t.pnl, 0),
    };
  });
}
function vbarChart(rows, val, fmt, colorFn) {
  return (s) => {
    const W = s.clientWidth,
      H = s.clientHeight;
    if (!W || !H) return;
    const vals = rows.map(val),
      m = { l: 6, r: 6, t: 14, b: 26 };
    const tk = nice(Math.min(0, ...vals), Math.max(0, ...vals), 3),
      y0 = tk[0],
      y1 = tk[tk.length - 1];
    const Y = (v) => m.t + (H - m.t - m.b) * (1 - (v - y0) / (y1 - y0)),
      bw = (W - m.l - m.r) / Math.max(1, rows.length);
    s.innerHTML =
      tk
        .map(
          (v) =>
            `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/>`,
        )
        .join("") +
      rows
        .map((r, i) => {
          const v = vals[i];
          return `<rect x="${(m.l + i * bw + bw * 0.15).toFixed(1)}" width="${Math.max(1, bw * 0.7).toFixed(1)}" y="${Math.min(Y(0), Y(v)).toFixed(1)}" height="${Math.max(1, Math.abs(Y(v) - Y(0))).toFixed(1)}" rx="2" fill="${colorFn(r, v)}"><title>${esc(fdate(r.k))}: ${esc(fmt(v))}</title></rect>`;
        })
        .join("") +
      tk.map((v) => `<text x="${m.l}" y="${Y(v) - 5}">${esc(fmt(v))}</text>`).join("") +
      (rows.length
        ? `<text x="${m.l}" y="${H - 6}">${esc(fdate(rows[0].k))}</text><text x="${W - m.r}" y="${H - 6}" text-anchor="end">${esc(fdate(rows[rows.length - 1].k))}</text>`
        : "");
  };
}
const bt = (rows, label) => {
  const mx = Math.max(1, ...rows.map((r) => r.n));
  return rows.length
    ? `<div class="scroll"><table><thead><tr><th>${label}</th><th class="num">Trades</th><th style="width:26%"></th><th class="num">Win %</th><th class="num">Net</th></tr></thead><tbody>${rows.map((r) => `<tr><td style="white-space:nowrap">${esc(r.k)}</td><td class="num">${r.n}</td><td><span class="cbar" style="width:${((r.n / mx) * 100).toFixed(0)}%;background:var(--${r.net >= 0 ? "up" : "dn"})"></span></td><td class="num">${r.n ? Math.round((r.w / r.n) * 100) + "%" : "–"}</td><td class="num ${cls(r.net)}">${esc(money(r.net, 1))}</td></tr>`).join("")}</tbody></table></div>`
    : '<p class="note">No trades in this view.</p>';
};
const figs = (items) =>
  `<div class="figs">${items.map(([l, v, c]) => `<div><span>${esc(l)}</span><b class="${c == null ? "" : cls(c)}">${esc(v)}</b></div>`).join("")}</div>`;
const RTABS = [
  ["overview", "Overview"],
  ["detailed", "Detailed"],
  ["days", "Winning and losing days"],
  ["compare", "Compare"],
  ["tags", "Tags"],
  ["risk", "Risk"],
  ["exits", "Exits"],
];
function cmpOptions() {
  const o = [
    ["all", "All trades"],
    ["side:Long", "Long trades"],
    ["side:Short", "Short trades"],
  ];
  [...new Set(all().flatMap((t) => t.tags || []))]
    .sort()
    .forEach((g) => o.push(["tag:" + g, "Tag: " + g]));
  [...new Set(all().map((t) => t.symbol))]
    .sort()
    .forEach((x) => o.push(["sym:" + x, "Symbol: " + x]));
  accounts().forEach((x) => o.push(["acct:" + x, "Account: " + x]));
  [...new Set(all().map((t) => t.date.slice(0, 7)))]
    .sort()
    .reverse()
    .forEach((x) =>
      o.push([
        "mon:" + x,
        "Month: " + pd(x + "-01").toLocaleDateString(undefined, { month: "long", year: "numeric" }),
      ]),
    );
  return o;
}
function cmpFilter(k) {
  const [t, ...r] = k.split(":"),
    v = r.join(":");
  return t === "side"
    ? (x) => x.side === v
    : t === "tag"
      ? (x) => (x.tags || []).includes(v)
      : t === "sym"
        ? (x) => x.symbol === v
        : t === "acct"
          ? (x) => acctOf(x) === v
          : t === "mon"
            ? (x) => x.date.startsWith(v)
            : () => true;
}
function reportsView() {
  const list = view();
  const top =
    sampleBar() +
    head("Reports", `${list.length} trades in this view`) +
    filtersHTML() +
    `<div class="tabs" role="tablist">${RTABS.map(([k, l]) => `<button type="button" role="tab" data-rtab="${k}" aria-selected="${repTab === k}">${l}</button>`).join("")}</div>`;
  if (!list.length) return top + '<div class="card empty">No trades match these filters.</div>';
  charts.clear();
  let body = "";
  const later = [];
  const days = groupBy(list, (t) => t.date).sort((a, b) => a.k.localeCompare(b.k));
  days.forEach((d) => {
    const ts = list.filter((t) => t.date === d.k);
    d.vol = ts.reduce((a, t) => a + (+t.qty || 0), 0);
    d.wr = d.n ? (d.w / d.n) * 100 : 0;
  });
  const S = stats(list);
  if (repTab === "overview") body = overviewReport(list, days, S, later);
  if (repTab === "detailed") body = detailedReport(list, days, S, later);
  if (repTab === "days") body = daysReport(list, days, S, later);
  if (repTab === "compare") body = compareReport(list, days, S, later);
  if (repTab === "tags") body = tagsReport(list, days, S, later);
  if (repTab === "risk") body = riskReport(list, days, S, later);
  if (repTab === "exits") body = exitsReport(list, days, S, later);
  setTimeout(() => {
    later.forEach(([k, f]) => {
      const el = document.querySelector(`svg[data-chart="${k}"]`);
      if (el) charts.set(el, f);
    });
    mount();
  });
  return top + body;
}

/* Reports, "overview" tab. Returns the HTML and adds any charts to `later`. */
function overviewReport(list, days, S, later) {
  let body = "";
  const months = groupBy(list, (t) => t.date.slice(0, 7)).sort((a, b) => b.k.localeCompare(a.k));
  months.forEach(
    (m) =>
      (m.vol = list.filter((t) => t.date.startsWith(m.k)).reduce((a, t) => a + (+t.qty || 0), 0)),
  );
  body =
    figs([
      ["Net P&L", money(S.net, 1), S.net],
      ["Trades", String(S.n)],
      ["Win rate", Math.round(S.wr * 100) + "%"],
      ["Average day", money(S.net / days.length, 1), S.net],
      ["Average daily volume", px(Math.round(days.reduce((a, d) => a + d.vol, 0) / days.length))],
      ["Profit factor", S.pf === Infinity ? "∞" : S.pf.toFixed(2)],
    ]) +
    `<div class="grid2" style="margin-top:0"><div class="card"><h3>Cumulative P&amp;L</h3><div class="fig sm"><svg data-chart="r1"></svg></div></div><div class="card"><h3>Daily P&amp;L</h3><div class="fig sm"><svg data-chart="r2"></svg></div></div>
<div class="card"><h3>Daily volume</h3><div class="fig sm"><svg data-chart="r3"></svg></div></div><div class="card"><h3>Daily win rate</h3><div class="fig sm"><svg data-chart="r4"></svg></div></div></div>
<div class="card" style="margin-top:20px"><h3>By month</h3><p class="note" style="margin-top:0">Tap a month to look at just that month.</p><div class="scroll"><table class="stack"><thead><tr><th>Month</th><th class="num">Trades</th><th class="num">Win %</th><th class="num">Volume</th><th class="num">Net</th></tr></thead><tbody>${months.map((m) => `<tr data-month="${m.k}" tabindex="0"><td data-l="Month">${esc(pd(m.k + "-01").toLocaleDateString(undefined, { month: "long", year: "numeric" }))}</td><td data-l="Trades" class="num">${m.n}</td><td data-l="Win %" class="num">${Math.round((m.w / m.n) * 100)}%</td><td data-l="Volume" class="num">${esc(px(m.vol))}</td><td data-l="Net" class="num ${cls(m.net)}">${esc(money(m.net, 1))}</td></tr>`).join("")}</tbody></table></div></div>`;
  later.push(
    ["r1", eqChart(list)],
    ["r2", dayChart(days.slice(-90))],
    [
      "r3",
      vbarChart(
        days.slice(-90),
        (d) => d.vol,
        (v) => px(Math.round(v)),
        () => "var(--ink)",
      ),
    ],
    [
      "r4",
      vbarChart(
        days.slice(-90),
        (d) => d.wr,
        (v) => Math.round(v) + "%",
        (r, v) => (v >= 50 ? "var(--up)" : "var(--dn)"),
      ),
    ],
  );
  return body;
}

/* Reports, "detailed" tab. Returns the HTML and adds any charts to `later`. */
function detailedReport(list, days, S, later) {
  let body = "";
  const wd = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const g = (fn, sort) => groupBy(list, fn).sort(sort || ((a, b) => (a.k < b.k ? -1 : 1)));
  const byWd = g(
    (t) => (pd(t.date).getDay() + 6) % 7,
    (a, b) => a.k - b.k,
  ).map((r) => ({ ...r, k: wd[r.k] }));
  const byHr = g(
    (t) => (t.time ? +t.time.slice(0, 2) : null),
    (a, b) => a.k - b.k,
  ).map((r) => ({ ...r, k: pad(r.k) + ":00" }));
  const byMo = g(
    (t) => pd(t.date).getMonth(),
    (a, b) => a.k - b.k,
  ).map((r) => ({
    ...r,
    k: new Date(2000, r.k, 1).toLocaleDateString(undefined, { month: "long" }),
  }));
  const hold = buckets(list, holdOf, [
    ["Under 5 min", 0, 5],
    ["5 to 15 min", 5, 15],
    ["15 to 30 min", 15, 30],
    ["30 to 60 min", 30, 60],
    ["1 to 2 hours", 60, 120],
    ["Over 2 hours", 120, 1440],
    ["Overnight or longer", 1440, Infinity],
  ]).filter((b) => b.n);
  const price = buckets(list, (t) => +t.entry, [
    ["Under 5", 0, 5],
    ["5 to 10", 5, 10],
    ["10 to 20", 10, 20],
    ["20 to 50", 20, 50],
    ["50 to 100", 50, 100],
    ["100 to 200", 100, 200],
    ["200 to 500", 200, 500],
    ["500 and up", 500, Infinity],
  ]).filter((b) => b.n);
  const size = buckets(list, (t) => +t.qty, [
    ["1 to 9", 0, 10],
    ["10 to 49", 10, 50],
    ["50 to 99", 50, 100],
    ["100 to 499", 100, 500],
    ["500 to 999", 500, 1000],
    ["1,000 and up", 1000, Infinity],
  ]).filter((b) => b.n);
  const syms = g(
    (t) => t.symbol,
    (a, b) => b.n - a.n,
  ).slice(0, 15);
  body = `<div class="grid2" style="margin-top:0">${cmpTable(
    "Long against short",
    list.filter((t) => t.side !== "Short"),
    list.filter((t) => t.side === "Short"),
    "Long",
    "Short",
  )}
<div class="card"><h3>By day of week</h3>${bt(byWd, "Day")}</div>
<div class="card"><h3>By hour of entry</h3>${bt(byHr, "Hour")}</div>
<div class="card"><h3>By time in trade</h3>${bt(hold, "Held")}</div>
<div class="card"><h3>By entry price</h3>${bt(price, "Price")}</div>
<div class="card"><h3>By position size</h3>${bt(size, "Quantity")}</div>
<div class="card"><h3>By month of year</h3>${bt(byMo, "Month")}</div>
<div class="card"><h3>By instrument</h3>${bt(
    g(
      (t) => t.type || "Stock",
      (a, b) => b.n - a.n,
    ),
    "Instrument",
  )}</div>
<div class="card"><h3>Most traded symbols</h3>${bt(syms, "Symbol")}</div>
${
  accounts().length > 1
    ? `<div class="card"><h3>By account</h3>${bt(
        g(acctOf, (a, b) => b.n - a.n),
        "Account",
      )}</div>`
    : ""
}</div>`;
  return body;
}

/* Reports, "days" tab. Returns the HTML and adds any charts to `later`. */
function daysReport(list, days, S, later) {
  let body = "";
  const dayNet = {};
  days.forEach((d) => (dayNet[d.k] = d.net));
  const gd = days.filter((d) => d.net > 0),
    rd = days.filter((d) => d.net < 0);
  let sg = 0,
    sr = 0,
    cg = 0,
    cr = 0;
  days.forEach((d) => {
    if (d.net > 0) {
      cg++;
      cr = 0;
    } else if (d.net < 0) {
      cr++;
      cg = 0;
    } else {
      cg = 0;
      cr = 0;
    }
    sg = Math.max(sg, cg);
    sr = Math.max(sr, cr);
  });
  const best = days.reduce((a, d) => (d.net > a.net ? d : a), days[0]),
    worst = days.reduce((a, d) => (d.net < a.net ? d : a), days[0]);
  body =
    figs([
      ["Green days", String(gd.length)],
      ["Red days", String(rd.length)],
      [
        "Average green day",
        gd.length ? money(gd.reduce((a, d) => a + d.net, 0) / gd.length, 1) : "–",
        1,
      ],
      [
        "Average red day",
        rd.length ? money(rd.reduce((a, d) => a + d.net, 0) / rd.length, 1) : "–",
        -1,
      ],
      ["Best day", money(best.net, 1) + " · " + fdate(best.k), best.net],
      ["Worst day", money(worst.net, 1) + " · " + fdate(worst.k), worst.net],
      ["Longest green streak", sg + " days"],
      ["Longest red streak", sr + " days"],
    ]) +
    `<div class="grid2" style="margin-top:0">${cmpTable(
      "Trades on green days against red days",
      list.filter((t) => dayNet[t.date] > 0),
      list.filter((t) => dayNet[t.date] < 0),
      "Green days",
      "Red days",
      [
        ["Days", (S, l) => String(new Set(l.map((t) => t.date)).size)],
        [
          "Trades per day",
          (S, l) => {
            const n = new Set(l.map((t) => t.date)).size;
            return n ? (l.length / n).toFixed(1) : "–";
          },
        ],
      ],
    )}
<div class="card"><h3>Daily P&amp;L</h3><div class="fig sm"><svg data-chart="r2"></svg></div></div></div>`;
  later.push(["r2", dayChart(days.slice(-90))]);
  return body;
}

/* Reports, "compare" tab. Returns the HTML and adds any charts to `later`. */
function compareReport(list, days, S, later) {
  let body = "";
  const opts = cmpOptions(),
    sel = (id, v) =>
      `<select id="${id}" style="width:100%;min-height:44px;font-size:16px;border:1px solid var(--line);border-radius:10px;background:var(--bg);padding:0 12px">${opts.map(([k, l]) => `<option value="${esc(k)}"${k === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const lbl = (k) => (opts.find((o) => o[0] === k) || [k, k])[1];
  const A = list.filter(cmpFilter(CMP.a)),
    B = list.filter(cmpFilter(CMP.b));
  const now = new Date(),
    cm = ymd(now).slice(0, 7),
    lm = ymd(new Date(now.getFullYear(), now.getMonth() - 1, 1)).slice(0, 7),
    base = all().filter(match);
  body = `<div class="card"><h3>Pick two groups to compare</h3><div class="fpanel" style="padding:0"><div><label for="cA">Group A</label>${sel("cA", CMP.a)}</div><div><label for="cB">Group B</label>${sel("cB", CMP.b)}</div></div></div>
<div class="grid2">${cmpTable(
    "Side by side",
    A,
    B,
    lbl(CMP.a).replace(/^\w+: /, ""),
    lbl(CMP.b).replace(/^\w+: /, ""),
    [
      ["Average R", (S) => (S.avgR == null ? "–" : S.avgR.toFixed(2) + "R")],
      ["Max drawdown", (S) => money(S.dd)],
    ],
  )}
<div class="card"><h3>Equity curves</h3><p class="note" style="margin-top:0">Group A in black, group B in grey.</p><div class="fig sm"><svg data-chart="cmp"></svg></div></div>
${cmpTable(
  "This month against last month",
  base.filter((t) => t.date.startsWith(cm)),
  base.filter((t) => t.date.startsWith(lm)),
  pd(cm + "-01").toLocaleDateString(undefined, { month: "short" }),
  pd(lm + "-01").toLocaleDateString(undefined, { month: "short" }),
)}</div>`;
  later.push([
    "cmp",
    (s) => {
      const W = s.clientWidth,
        H = s.clientHeight;
      if (!W || !H) return;
      const cum = (l) => {
        let c = 0;
        return [0, ...l.map((t) => (c += t.pnl))];
      };
      const a = cum(A),
        b = cum(B),
        m = { l: 6, r: 10, t: 14, b: 10 };
      const tk = nice(Math.min(0, ...a, ...b), Math.max(0, ...a, ...b), 4),
        y0 = tk[0],
        y1 = tk[tk.length - 1];
      const Y = (v) => m.t + (H - m.t - m.b) * (1 - (v - y0) / (y1 - y0));
      const path = (p) =>
        p
          .map(
            (v, i) =>
              (i ? "L" : "M") +
              (m.l + ((W - m.l - m.r) * i) / Math.max(1, p.length - 1)).toFixed(1) +
              "," +
              Y(v).toFixed(1),
          )
          .join("");
      s.innerHTML =
        tk
          .map(
            (v) =>
              `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${m.l}" y="${Y(v) - 5}">${esc(compact(v).replace("+", ""))}</text>`,
          )
          .join("") +
        `<path d="${path(b)}" fill="none" stroke="var(--mute)" stroke-width="2"/><path d="${path(a)}" fill="none" stroke="var(--ink)" stroke-width="2.2"/>`;
    },
  ]);
  return body;
}

/* Reports, "tags" tab. Returns the HTML and adds any charts to `later`. */
function tagsReport(list, days, S, later) {
  let body = "";
  const tags = groupBy(list, (t) => t.tags || []).sort((a, b) => b.net - a.net);
  const untagged = list.filter((t) => !(t.tags || []).length).length;
  body = `<div class="card"><h3>Every tag</h3><p class="note" style="margin-top:0">Tap a tag to see its trades.${untagged ? ` ${untagged} trade${untagged > 1 ? "s have" : " has"} no tags.` : ""}</p><div class="scroll"><table class="stack"><thead><tr><th>Tag</th><th class="num">Trades</th><th class="num">Win %</th><th class="num">Average</th><th class="num">Profit factor</th><th class="num">Average R</th><th class="num">Net</th></tr></thead><tbody>${
    tags
      .map((g) => {
        const ts = list.filter((t) => (t.tags || []).includes(g.k)),
          T = stats(ts);
        return `<tr data-tagrow="${esc(g.k)}" tabindex="0"><td data-l="Tag"><span class="tag">${esc(g.k)}</span></td><td data-l="Trades" class="num">${g.n}</td><td data-l="Win %" class="num">${Math.round(T.wr * 100)}%</td><td data-l="Average" class="num ${cls(T.exp)}">${esc(money(T.exp, 1))}</td><td data-l="Profit factor" class="num">${T.pf === Infinity ? "∞" : T.pf.toFixed(2)}</td><td data-l="Average R" class="num">${T.avgR == null ? "–" : T.avgR.toFixed(2) + "R"}</td><td data-l="Net" class="num ${cls(T.net)}">${esc(money(T.net, 1))}</td></tr>`;
      })
      .join("") ||
    '<tr><td colspan="7" class="note">No tags yet. Add tags to your trades to compare setups and mistakes.</td></tr>'
  }</tbody></table></div></div>`;
  return body;
}

/* Reports, "risk" tab. Returns the HTML and adds any charts to `later`. */
function riskReport(list, days, S, later) {
  let body = "";
  const rb = buckets(list, rOf, [
    ["≤−2", -Infinity, -2],
    ["−2…−1", -2, -1],
    ["−1…0", -1, 0],
    ["0…1", 0, 1],
    ["1…2", 1, 2],
    ["2…3", 2, 3],
    ["≥3", 3, Infinity],
  ]);
  const withR = list.filter((t) => rOf(t) != null),
    rs = withR.map(rOf),
    rmx = Math.max(1, ...rb.map((b) => b.n));
  const tagR = groupBy(withR, (t) => t.tags || [])
    .map((g) => {
      const v = withR.filter((t) => (t.tags || []).includes(g.k)).map(rOf);
      return { k: g.k, n: g.n, r: v.reduce((a, b) => a + b, 0) / v.length };
    })
    .sort((a, b) => b.r - a.r);
  body = withR.length
    ? figs([
        ["Average R", (rs.reduce((a, b) => a + b, 0) / rs.length).toFixed(2) + "R", 1],
        ["Total R", rs.reduce((a, b) => a + b, 0).toFixed(1) + "R"],
        ["Best trade", Math.max(...rs).toFixed(2) + "R"],
        ["Worst trade", Math.min(...rs).toFixed(2) + "R"],
        ["Trades with a stop", Math.round((withR.length / list.length) * 100) + "%"],
        ["Losses beyond −1R", String(rs.filter((r) => r < -1.05).length)],
      ]) +
      `<div class="grid2" style="margin-top:0"><div class="card"><h3>How your R results spread out</h3><div class="hist">${rb.map((b, i) => `<div><span>${b.n || ""}</span><b style="height:${((b.n / rmx) * 85).toFixed(1)}%;background:var(--${i < 3 ? "dn" : "up"})"></b></div>`).join("")}</div><div class="hlab">${rb.map((b) => `<span>${esc(b.k)}</span>`).join("")}</div><p class="note" style="margin:8px 0 0">Losses beyond −1R mean a stop was moved or skipped.</p></div>
<div class="card"><h3>Average R by tag</h3>${tagR.length ? `<div class="rows">${tagR.map((r) => `<div class="rw"><span>${esc(r.k)}</span><span class="trk"><b style="${r.r >= 0 ? "left:50%" : "right:50%"};width:${Math.min(50, Math.abs(r.r) * 20).toFixed(1)}%;background:var(--${r.r >= 0 ? "up" : "dn"})"></b></span><span class="num ${cls(r.r)}">${r.r.toFixed(2)}R</span></div>`).join("")}</div>` : '<p class="note">No tagged trades with a stop.</p>'}</div></div>`
    : '<div class="card empty">Add a stop price to your trades to see results in R.</div>';
  return body;
}

/* Reports, "exits" tab. Returns the HTML and adds any charts to `later`. */
function exitsReport(list, days, S, later) {
  let body = "";
  const hl = list.filter(
    (t) => t.high !== "" && t.high != null && t.low !== "" && t.low != null && +t.high >= +t.low,
  );
  if (!hl.length)
    body =
      '<div class="card empty">Fill in the highest and lowest price on your trades to see how much of each move you kept.</div>';
  else {
    const rows = hl.map((t) => {
      const dir = t.side === "Short" ? -1 : 1,
        mult = (+t.mult || 1) * +t.qty,
        mfe = dir > 0 ? t.high - t.entry : t.entry - t.low,
        mae = dir > 0 ? t.entry - t.low : t.high - t.entry,
        mv = (t.exit - t.entry) * dir,
        risk = Math.abs(t.entry - t.stop);
      return {
        t,
        cap: mfe > 0 ? Math.max(-1, Math.min(1, mv / mfe)) : null,
        pot: Math.max(0, mfe) * mult - (+t.fees || 0),
        mfeR: t.stop && risk > 0 ? mfe / risk : null,
        maeR: t.stop && risk > 0 ? mae / risk : null,
      };
    });
    const avg = (a) => {
      a = a.filter((x) => x != null);
      return a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
    };
    const pot = rows.reduce((a, r) => a + r.pot, 0),
      act = hl.reduce((a, t) => a + t.pnl, 0),
      cap = avg(rows.map((r) => r.cap)),
      mf = avg(rows.map((r) => r.mfeR)),
      ma = avg(rows.map((r) => r.maeR));
    body =
      figs([
        ["Share of move kept", cap == null ? "–" : Math.round(cap * 100) + "%"],
        ["Best-exit P&L", money(pot, 1)],
        ["Your P&L", money(act, 1), act],
        ["Left on the table", money(Math.max(0, pot - act))],
        ["Average MFE", mf == null ? "–" : mf.toFixed(2) + "R"],
        ["Average MAE", ma == null ? "–" : ma.toFixed(2) + "R"],
      ]) +
      `<p class="note">MFE is how far price moved in your favour after entry, and MAE how far it went against you, both in units of your risk. Based on ${hl.length} trades with a high and low filled in.</p>
<div class="card"><h3>Trades that gave back the most</h3><div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Symbol</th><th class="num">Kept</th><th class="num">Best exit</th><th class="num">P&amp;L</th></tr></thead><tbody>${rows
        .filter((r) => r.cap != null)
        .sort((a, b) => a.cap - b.cap)
        .slice(0, 12)
        .map(
          (r) =>
            `<tr data-id="${esc(r.t.id)}" tabindex="0"><td data-l="Date">${esc(fdate(r.t.date))}</td><td data-l="Symbol"><b>${esc(r.t.symbol)}</b> <span class="note">${esc(r.t.side)}</span></td><td data-l="Kept" class="num">${Math.round(r.cap * 100)}%</td><td data-l="Best exit" class="num">${esc(money(r.pot, 1))}</td><td data-l="P&L" class="num ${cls(r.t.pnl)}">${esc(money(r.t.pnl, 1))}</td></tr>`,
        )
        .join("")}</tbody></table></div></div>`;
  }
  return body;
}

/* ---------- journal (one card per day) ---------- */
function miniDay(ts) {
  return (s) => {
    const W = s.clientWidth,
      H = s.clientHeight;
    if (!W || !H) return;
    const o = ts
      .slice()
      .sort((a, b) => (a.exitTime || a.time || "").localeCompare(b.exitTime || b.time || ""));
    const pts = [0];
    let c = 0;
    o.forEach((t) => pts.push((c += t.pnl)));
    const lo = Math.min(0, ...pts),
      hi = Math.max(0, ...pts),
      rg = hi - lo || 1;
    const X = (i) => 6 + ((W - 12) * i) / Math.max(1, pts.length - 1),
      Y = (v) => 8 + (H - 16) * (1 - (v - lo) / rg);
    s.innerHTML = `<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--mute)" stroke-dasharray="3 3"/><path d="${pts.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + "," + Y(v).toFixed(1)).join("")}" fill="none" stroke="var(--${c >= 0 ? "up" : "dn"})" stroke-width="2.4" stroke-linejoin="round"/>${pts.map((v, i) => (i ? `<circle cx="${X(i)}" cy="${Y(v)}" r="3" fill="var(--${o[i - 1].pnl >= 0 ? "up" : "dn"})"/>` : "")).join("")}`;
  };
}
function journalView() {
  const list = view(),
    today = ymd(new Date());
  const days = groupBy(list, (t) => t.date);
  Object.keys(journal).forEach((d) => {
    if (journal[d] && inDates(d) && !days.some((x) => x.k === d))
      days.push({ k: d, n: 0, net: 0, w: 0 });
  });
  if (inDates(today) && !days.some((x) => x.k === today))
    days.push({ k: today, n: 0, net: 0, w: 0 });
  days.sort((a, b) => b.k.localeCompare(a.k));
  const shown = days.slice(0, jPage);
  charts.clear();
  const html =
    sampleBar() +
    head(
      "Journal",
      `${days.filter((d) => d.n).length} trading days · ${Object.keys(journal).filter((d) => journal[d]).length} written entries`,
    ) +
    filtersHTML() +
    shown
      .map((g) => {
        const ts = list
            .filter((t) => t.date === g.k)
            .sort((a, b) => (a.time || "").localeCompare(b.time || "")),
          T = stats(ts),
          vol = ts.reduce((a, t) => a + (+t.qty || 0), 0);
        return `<article class="card jday"><div class="jhead"><div><h2>${esc(pd(g.k).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }))}</h2><p class="note" style="margin:4px 0 0">${g.n ? `${g.n} trade${g.n > 1 ? "s" : ""} · ${Math.round(T.wr * 100)}% winners · ${esc(px(vol))} shares or contracts${T.gl ? ` · profit factor ${T.pf === Infinity ? "∞" : T.pf.toFixed(2)}` : ""}` : g.k === today ? "No trades yet today" : "No trades"}</p></div>${g.n ? `<b class="fig-n ${cls(g.net)}" style="font-size:34px">${esc(money(g.net, 1))}</b>` : ""}</div>
${g.n ? `<div class="jbody"><div class="fig" style="min-height:130px"><svg data-chart="mini" data-date="${g.k}" role="img" aria-label="P&L through the day"></svg></div><div class="scroll"><table><thead><tr><th>Time</th><th>Symbol</th><th>Side</th><th class="num">Qty</th><th class="num">P&amp;L</th></tr></thead><tbody>${ts.map((t) => `<tr data-id="${esc(t.id)}" tabindex="0"><td>${esc(t.time || "")}</td><td><b>${esc(t.symbol)}</b>${(t.tags || []).length ? ` <span class="note">${esc(t.tags.join(", "))}</span>` : ""}</td><td>${esc(t.side)}</td><td class="num">${esc(px(t.qty))}</td><td class="num ${cls(t.pnl)}"><b>${esc(money(t.pnl, 1))}</b></td></tr>`).join("")}</tbody></table></div></div>` : ""}
${noteBox(g.k)}</article>`;
      })
      .join("") +
    (days.length > jPage
      ? `<p><button class="btn" data-act="jmore" type="button">Show older days</button></p>`
      : "");
  setTimeout(() => {
    document
      .querySelectorAll("svg[data-chart=mini]")
      .forEach((el) => charts.set(el, miniDay(list.filter((t) => t.date === el.dataset.date))));
    mount();
  });
  return html;
}

/* ---------- trade detail ---------- */
function detailView() {
  const t = all().find((x) => x.id === detailId),
    lst = view(),
    i = lst.findIndex((x) => x.id === detailId);
  const prev = i > 0 ? lst[i - 1] : null,
    next = i >= 0 && i < lst.length - 1 ? lst[i + 1] : null;
  const dir = t.side === "Short" ? -1 : 1,
    mult = +t.mult || 1,
    gross = t.pnl + (+t.fees || 0),
    r = rOf(t),
    hd = holdOf(t),
    val = +t.entry * +t.qty * mult;
  const hasHL = t.high !== "" && t.high != null && t.low !== "" && t.low != null;
  const mfe = hasHL ? (dir > 0 ? t.high - t.entry : t.entry - t.low) : null,
    mae = hasHL ? (dir > 0 ? t.entry - t.low : t.high - t.entry) : null;
  const fills =
    t.fills && t.fills.length
      ? t.fills
      : [
          { d: t.date, t: t.time, s: dir > 0 ? "B" : "S", q: t.qty, p: t.entry },
          { d: t.exitDate || t.date, t: t.exitTime, s: dir > 0 ? "S" : "B", q: t.qty, p: t.exit },
        ];
  const cell = (l, v, c) =>
    `<div><span>${esc(l)}</span><b class="${c == null ? "" : cls(c)}">${esc(v)}</b></div>`;
  const ck = t.symbol + "|" + t.date,
    cc = chartCache[ck];
  const chartable = !t.sample && ["Stock", "ETF"].includes(t.type || "Stock");
  let chart;
  if (t.sample)
    chart =
      '<p class="note">Price charts appear on your own trades. Sample trades use made-up prices.</p>';
  else if (!chartable)
    chart = `<p class="note">Price charts are available for stocks and ETFs. The market data connector doesn't cover ${esc((t.type || "").toLowerCase())}s.</p>`;
  else if (!ls.get("tl-av-key", ""))
    chart =
      '<p class="note">Add a free Alpha Vantage key under Import and settings to see price charts.</p>';
  else if (cc)
    chart = `<p class="note" style="margin-top:0">${cc.kind === "intraday" ? "5-minute bars on the day of the trade" : "Daily bars around the trade (intraday bars need a paid Alpha Vantage plan)"}. Green and red markers show your buys and sells.</p><div class="fig"><svg data-chart="price" role="img" aria-label="Price chart with entry and exit"></svg></div>${cc.kind === "intraday" ? '<h3 style="margin-top:16px">Running P&amp;L while in the trade</h3><div class="fig sm"><svg data-chart="run"></svg></div>' : ""}`;
  else
    chart = `<p class="note" style="margin-top:0">${chartErr ? esc(chartErr) : "Loads market data for this symbol from Alpha Vantage."}</p><button class="btn" type="button" data-act="load-chart" id="lcBtn">Load price chart</button>`;
  setTimeout(() => {
    const p = $("svg[data-chart=price]"),
      rn = $("svg[data-chart=run]");
    charts.clear();
    if (p && cc) charts.set(p, candleChart(t, cc));
    if (rn && cc) charts.set(rn, runChart(t, cc));
    mount();
  });
  return `<div class="dhead"><button class="btn" type="button" data-act="back">‹ Back</button><div style="display:flex;gap:8px">${prev ? `<button class="btn" type="button" data-act="dprev" data-id="${esc(prev.id)}">‹ Previous</button>` : ""}${next ? `<button class="btn" type="button" data-act="dnext" data-id="${esc(next.id)}">Next ›</button>` : ""}<button class="btn pri" type="button" data-act="edit-trade">Edit</button></div></div>
<div class="phead"><div><h1>${esc(t.symbol)} <span class="pill" style="font-size:15px;vertical-align:middle">${esc(t.side)}</span></h1><p class="note" style="margin:6px 0 0">${esc(pd(t.date).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }))}${t.time ? " · " + esc(t.time) : ""}${t.exitTime ? " to " + esc(t.exitTime) : ""} · ${esc(t.type || "Stock")} · ${esc(acctOf(t))}${t.sample ? " · sample" : ""}</p></div><b class="fig-n ${cls(t.pnl)}">${esc(money(t.pnl, 1))}</b></div>
<div class="dgrid">${cell("Quantity", px(t.qty))}${cell("Entry price", px(t.entry))}${cell("Exit price", px(t.exit))}${cell("Gross P&L", money(gross, 1), gross)}${cell("Fees", money(t.fees || 0))}${cell("Net P&L", money(t.pnl, 1), t.pnl)}${cell("Return on position", val ? ((t.pnl / val) * 100).toFixed(2) + "%" : "–", t.pnl)}${cell("R multiple", r == null ? "–" : r.toFixed(2) + "R", r)}${cell("Stop", t.stop ? px(t.stop) : "–")}${cell("Time in trade", hd == null ? "–" : fmtHold(hd))}${cell("Position value", money(val))}${mfe != null ? cell("Best move for you", px(+mfe.toFixed(4))) : ""}${mae != null ? cell("Worst move against you", px(+mae.toFixed(4))) : ""}${mult !== 1 ? cell("Multiplier", px(mult)) : ""}</div>
<div class="grid2" style="margin-top:0;grid-template-columns:minmax(0,2fr) minmax(0,1fr)"><div class="card"><h3>Price chart</h3>${chart}</div>
<div class="card"><h3>Notes</h3>${t.notes ? `<p style="white-space:pre-wrap;margin-top:0">${esc(t.notes)}</p>` : '<p class="note" style="margin-top:0">No notes yet.</p>'}<h3>Tags</h3><p style="margin-top:0">${(t.tags || []).map((g) => `<span class="tag">${esc(g)}</span>`).join("") || '<span class="note">No tags.</span>'}</p><h3>Screenshots</h3>${thumbsHTML(t, true)}<h3 style="margin-top:16px">Journal for this day</h3>${journal[t.date] ? `<p style="white-space:pre-wrap;margin-top:0">${esc(journal[t.date])}</p>` : '<p class="note" style="margin-top:0">No entry. Write one on the Journal page.</p>'}</div></div>
<div class="card" style="margin-top:20px"><h3>Executions</h3><div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Time</th><th>Action</th><th class="num">Quantity</th><th class="num">Price</th></tr></thead><tbody>${fills.map((f) => `<tr><td data-l="Date">${esc(fdate(f.d))}</td><td data-l="Time">${esc(f.t || "")}</td><td data-l="Action">${f.s === "B" ? "Buy" : "Sell"}</td><td data-l="Quantity" class="num">${esc(px(f.q))}</td><td data-l="Price" class="num">${esc(px(f.p))}</td></tr>`).join("")}</tbody></table></div>${t.fills && t.fills.length ? "" : '<p class="note" style="margin:8px 0 0">Entered by hand, so the entry and exit are shown as single fills.</p>'}</div>`;
}
async function loadChart(t) {
  const btn = $("#lcBtn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Loading…";
  }
  chartErr = "";
  const call = async (tool, input) => {
    const q = new URLSearchParams({ function: tool, apikey: ls.get("tl-av-key", "") });
    Object.entries(input).forEach(([k, v]) => q.set(k, String(v)));
    const r = await fetch("https://www.alphavantage.co/query?" + q);
    if (!r.ok) throw { message: "Alpha Vantage answered " + r.status };
    const p = await r.json();
    if (p && (p.Information || p.Note || p["Error Message"]))
      throw { message: String(p.Information || p.Note || p["Error Message"]).slice(0, 200) };
    return p;
  };
  const series = (p) => {
    const k = p && typeof p === "object" ? Object.keys(p).find((x) => /Time Series/.test(x)) : null;
    return k ? p[k] : null;
  };
  const bar = (d, v) => ({
    k: d,
    o: +v["1. open"],
    h: +v["2. high"],
    l: +v["3. low"],
    c: +v["4. close"],
  });
  try {
    let out = null;
    try {
      const ser = series(
        await call("TIME_SERIES_INTRADAY", {
          symbol: t.symbol,
          interval: "5min",
          month: t.date.slice(0, 7),
          outputsize: "full",
          extended_hours: false,
        }),
      );
      if (ser) {
        const bars = Object.entries(ser)
          .filter(([d]) => d.startsWith(t.date))
          .map(([d, v]) => bar(d.slice(11, 16), v))
          .sort((a, b) => a.k.localeCompare(b.k));
        if (bars.length) out = { kind: "intraday", bars };
      }
    } catch (e) {}
    if (!out) {
      const old = t.date < ymd(new Date(Date.now() - 130 * 864e5));
      const p = await call("TIME_SERIES_DAILY", {
        symbol: t.symbol,
        outputsize: old ? "full" : "compact",
      });
      const ser = series(p);
      if (!ser)
        throw {
          code: "nodata",
          message:
            p && p.error && p.error.message
              ? String(p.error.message).slice(0, 160)
              : `No daily prices found for ${t.symbol}.`,
        };
      const bars = Object.entries(ser)
        .map(([d, v]) => bar(d, v))
        .sort((a, b) => a.k.localeCompare(b.k));
      let i = bars.findIndex((b) => b.k >= t.date);
      if (i < 0) i = bars.length - 1;
      out = { kind: "daily", bars: bars.slice(Math.max(0, i - 45), i + 16) };
    }
    chartCache[t.symbol + "|" + t.date] = out;
  } catch (e) {
    chartErr = (e && e.message) || "Could not load prices for this trade.";
  }
  if (detailId === t.id) render();
}
function candleChart(t, cc) {
  return (s) => {
    const W = s.clientWidth,
      H = s.clientHeight;
    if (!W || !H) return;
    const B = cc.bars,
      n = B.length,
      m = { l: 6, r: W < 520 ? 50 : 64, t: 14, b: 26 };
    const lo = Math.min(...B.map((b) => b.l), +t.entry, +t.exit),
      hi = Math.max(...B.map((b) => b.h), +t.entry, +t.exit),
      tk = nice(lo, hi, 4).filter((v) => v >= lo - (hi - lo) * 0.2 && v <= hi + (hi - lo) * 0.2),
      pad2 = (hi - lo) * 0.06 || 1,
      y0 = lo - pad2,
      y1 = hi + pad2;
    const bw = (W - m.l - m.r) / n,
      X = (i) => m.l + (i + 0.5) * bw,
      Y = (v) => m.t + (H - m.t - m.b) * (1 - (v - y0) / (y1 - y0));
    const idxOf = (d, tm) => {
      if (cc.kind === "intraday") {
        let j = 0;
        B.forEach((b, i) => {
          if (tm && b.k <= tm) j = i;
        });
        return j;
      }
      let j = B.findIndex((b) => b.k >= d);
      return j < 0 ? n - 1 : j;
    };
    const fills =
      t.fills && t.fills.length
        ? t.fills
        : [
            { d: t.date, t: t.time, s: t.side === "Short" ? "S" : "B", p: t.entry },
            {
              d: t.exitDate || t.date,
              t: t.exitTime,
              s: t.side === "Short" ? "B" : "S",
              p: t.exit,
            },
          ];
    const cnd = B.map((b, i) => {
      const up = b.c >= b.o,
        col = up ? "var(--up)" : "var(--dn)";
      return `<line x1="${X(i)}" x2="${X(i)}" y1="${Y(b.h)}" y2="${Y(b.l)}" stroke="${col}"/><rect x="${(X(i) - Math.max(1, bw * 0.32)).toFixed(1)}" width="${Math.max(1.5, bw * 0.64).toFixed(1)}" y="${Math.min(Y(b.o), Y(b.c)).toFixed(1)}" height="${Math.max(1, Math.abs(Y(b.o) - Y(b.c))).toFixed(1)}" fill="${col}"/>`;
    }).join("");
    const mk = fills
      .map((f) => {
        const x = X(idxOf(f.d, f.t)),
          y = Y(+f.p),
          buy = f.s === "B";
        return buy
          ? `<path d="M${x},${y + 4}l7,12h-14z" fill="var(--up)" stroke="var(--bg)" stroke-width="1.5"><title>Buy ${esc(px(f.q))} at ${esc(px(f.p))}</title></path>`
          : `<path d="M${x},${y - 4}l7,-12h-14z" fill="var(--dn)" stroke="var(--bg)" stroke-width="1.5"><title>Sell ${esc(px(f.q))} at ${esc(px(f.p))}</title></path>`;
      })
      .join("");
    const lines = [
      [t.entry, "Entry"],
      [t.exit, "Exit"],
    ]
      .map(
        ([v, l]) =>
          `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(+v)}" y2="${Y(+v)}" stroke="var(--ink)" stroke-dasharray="4 4" opacity=".55"/><text x="${W - m.r + 6}" y="${Y(+v) + 4}" style="fill:var(--ink)">${l}</text>`,
      )
      .join("");
    const lbl = (k) => (cc.kind === "intraday" ? k : fdate(k));
    s.innerHTML =
      tk
        .map(
          (v) =>
            `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${m.l}" y="${Y(v) - 5}">${esc(px(v))}</text>`,
        )
        .join("") +
      cnd +
      lines +
      mk +
      `<text x="${m.l}" y="${H - 6}">${esc(lbl(B[0].k))}</text><text x="${W - m.r}" y="${H - 6}" text-anchor="end">${esc(lbl(B[n - 1].k))}</text>`;
  };
}
function runChart(t, cc) {
  return (s) => {
    const W = s.clientWidth,
      H = s.clientHeight;
    if (!W || !H) return;
    const dir = t.side === "Short" ? -1 : 1,
      mult = (+t.mult || 1) * +t.qty;
    const f5 = (x) => (x ? x.slice(0, 4) + (+x[4] < 5 ? "0" : "5") : "");
    const st = f5(t.time);
    const B = cc.bars.filter((b) => (!st || b.k >= st) && (!t.exitTime || b.k <= t.exitTime));
    if (B.length < 2) {
      s.innerHTML = `<text x="8" y="20">Not enough bars inside the trade to draw running P&amp;L.</text>`;
      return;
    }
    const v = B.map((b) => (b.c - t.entry) * dir * mult),
      m = { l: 6, r: 10, t: 14, b: 26 },
      tk = nice(Math.min(0, ...v), Math.max(0, ...v), 3),
      y0 = tk[0],
      y1 = tk[tk.length - 1];
    const X = (i) => m.l + ((W - m.l - m.r) * i) / (B.length - 1),
      Y = (x) => m.t + (H - m.t - m.b) * (1 - (x - y0) / (y1 - y0)),
      path = v.map((x, i) => (i ? "L" : "M") + X(i).toFixed(1) + "," + Y(x).toFixed(1)).join("");
    s.innerHTML =
      `<defs><clipPath id="ru"><rect x="0" y="0" width="${W}" height="${Y(0)}"/></clipPath><clipPath id="rd"><rect x="0" y="${Y(0)}" width="${W}" height="${H}"/></clipPath></defs>` +
      tk
        .map(
          (x) =>
            `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(x)}" y2="${Y(x)}" stroke="var(--line)"/><text x="${m.l}" y="${Y(x) - 5}">${esc(compact(x).replace("+", ""))}</text>`,
        )
        .join("") +
      `<path d="${path}L${X(B.length - 1)},${Y(0)}L${X(0)},${Y(0)}Z" fill="var(--up)" opacity=".18" clip-path="url(#ru)"/><path d="${path}L${X(B.length - 1)},${Y(0)}L${X(0)},${Y(0)}Z" fill="var(--dn)" opacity=".18" clip-path="url(#rd)"/><path d="${path}" fill="none" stroke="var(--ink)" stroke-width="2"/><text x="${m.l}" y="${H - 6}">${esc(B[0].k)}</text><text x="${W - m.r}" y="${H - 6}" text-anchor="end">${esc(B[B.length - 1].k)}</text>`;
  };
}

/* ---------- CSV import ---------- */
const IMP = {
  rows: null,
  head: [],
  mode: "fills",
  map: {},
  type: "Stock",
  mult: 1,
  tag: "",
  name: "",
  account: "Main",
};
const FIELDS = {
  fills: [
    ["date", "Date or date/time", 1],
    ["time", "Time"],
    ["symbol", "Symbol", 1],
    ["side", "Side (buy/sell)"],
    ["qty", "Quantity", 1],
    ["price", "Price", 1],
    ["fees", "Fees / commission"],
  ],
  trades: [
    ["date", "Date", 1],
    ["time", "Entry time"],
    ["exitTime", "Exit time"],
    ["symbol", "Symbol", 1],
    ["side", "Side (long/short)"],
    ["qty", "Quantity", 1],
    ["entry", "Entry price", 1],
    ["exit", "Exit price", 1],
    ["fees", "Fees"],
    ["pnl", "P&L (if given)"],
    ["tags", "Tags / setup"],
    ["notes", "Notes"],
  ],
};
const GUESS = {
  date: /date|timestamp/i,
  time: /^time$|exec.*time|fill.*time|entry.*time|open.*time|time$/i,
  exitTime: /exit.*time|close.*time/i,
  symbol: /symbol|ticker|instrument|^sym|underlying|contract/i,
  side: /side|action|buy.?sell|b\/s|direction/i,
  qty: /qty|quantity|shares|size|contracts|volume/i,
  price: /price|fill/i,
  entry: /entry|open.*price|buy.*price|avg.*entry/i,
  exit: /exit|close.*price|sell.*price/i,
  fees: /fee|comm/i,
  pnl: /p&l|pnl|profit|realized|gain/i,
  tags: /tag|setup|strategy/i,
  notes: /note|comment|memo/i,
};
function parseCSV(text) {
  const first = text.split(/\r?\n/).find((l) => l.trim()) || "";
  const dl = [",", ";", "\t"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = [];
  let row = [],
    f = "",
    q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          f += '"';
          i++;
        } else q = false;
      } else f += c;
    } else if (c === '"') q = true;
    else if (c === dl) {
      row.push(f);
      f = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(f);
      f = "";
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else f += c;
  }
  row.push(f);
  if (row.some((x) => x.trim())) rows.push(row);
  let h = rows.findIndex(
    (r, i) =>
      r.filter((x) => x.trim()).length >= 3 && rows[i + 1] && rows[i + 1].length === r.length,
  );
  if (h < 0) h = 0;
  return {
    head: (rows[h] || []).map((x) => x.trim()),
    rows: rows.slice(h + 1).filter((r) => r.length >= 2),
  };
}
const num = (v) => {
  if (v == null) return NaN;
  let s = String(v).trim();
  const neg = /^\(.*\)$/.test(s) || /^-/.test(s.replace(/[^\d.\-()]/g, ""));
  s = s.replace(/[^\d.]/g, "");
  return s ? (neg ? -1 : 1) * parseFloat(s) : NaN;
};
function parseDT(dv, tv) {
  let s = String(dv || "").trim(),
    date = "",
    time = "";
  let m = s.match(/(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);
  if (m) date = `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  else if ((m = s.match(/(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/))) {
    let y = +m[3];
    if (y < 100) y += 2000;
    date = `${y}-${pad(m[1])}-${pad(m[2])}`;
  }
  const ts = (tv ? String(tv) : s.replace(m ? m[0] : "", "")).match(
    /(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*(am|pm)?/i,
  );
  if (ts) {
    let h = +ts[1];
    if (ts[3]) {
      const pm = /pm/i.test(ts[3]);
      if (pm && h < 12) h += 12;
      if (!pm && h === 12) h = 0;
    }
    time = `${pad(h)}:${ts[2]}`;
  }
  return { date, time };
}
const sideOf = (v) => {
  v = String(v || "")
    .trim()
    .toLowerCase();
  if (/^(b|buy|bot|bought|long|bto|btc|buy to)/.test(v)) return "B";
  if (/^(s|sell|sld|sold|short|ss|sto|stc|sell to)/.test(v)) return "S";
  return null;
};
function buildImport() {
  const M = IMP.map,
    g = (r, k) => (M[k] != null && M[k] !== "" ? r[+M[k]] : undefined),
    mult = +IMP.mult || 1,
    extra = IMP.tag
      ? IMP.tag
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
  let skipped = 0,
    openLeft = 0;
  const out = [];
  if (IMP.mode === "fills") {
    const fills = [];
    IMP.rows.forEach((r, i) => {
      const dt = parseDT(g(r, "date"), g(r, "time")),
        sym = String(g(r, "symbol") || "")
          .trim()
          .toUpperCase(),
        qr = num(g(r, "qty")),
        price = num(g(r, "price"));
      const side = M.side !== "" && M.side != null ? sideOf(g(r, "side")) : qr < 0 ? "S" : "B";
      if (!dt.date || !sym || !qr || isNaN(price) || !side) {
        skipped++;
        return;
      }
      fills.push({
        i,
        date: dt.date,
        time: dt.time,
        sym,
        side,
        q: Math.abs(qr),
        price,
        fee: Math.abs(num(g(r, "fees")) || 0),
      });
    });
    fills.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time) || a.i - b.i);
    const open = {};
    fills.forEach((f) => {
      let rem = f.q;
      const dir = f.side === "B" ? 1 : -1;
      while (rem > 1e-9) {
        let p = open[f.sym];
        if (!p)
          p = open[f.sym] = {
            dir,
            pos: 0,
            inQ: 0,
            inV: 0,
            outQ: 0,
            outV: 0,
            fees: 0,
            date: f.date,
            time: f.time,
            xd: "",
            xt: "",
            fills: [],
          };
        if (dir === p.dir) {
          p.fills.push({ d: f.date, t: f.time, s: f.side, q: +rem.toFixed(6), p: f.price });
          p.pos += rem;
          p.inQ += rem;
          p.inV += rem * f.price;
          p.fees += (f.fee * rem) / f.q;
          rem = 0;
        } else {
          const c = Math.min(rem, p.pos);
          p.fills.push({ d: f.date, t: f.time, s: f.side, q: +c.toFixed(6), p: f.price });
          p.pos -= c;
          p.outQ += c;
          p.outV += c * f.price;
          p.fees += (f.fee * c) / f.q;
          rem -= c;
          p.xd = f.date;
          p.xt = f.time;
          if (p.pos < 1e-9) {
            const pnl = (p.dir > 0 ? p.outV - p.inV : p.inV - p.outV) * mult - p.fees;
            out.push({
              id: newId(),
              date: p.date,
              time: p.time,
              exitDate: p.xd,
              exitTime: p.xt,
              symbol: f.sym,
              type: IMP.type,
              side: p.dir > 0 ? "Long" : "Short",
              qty: +p.inQ.toFixed(6),
              entry: +(p.inV / p.inQ).toFixed(6),
              exit: +(p.outV / p.outQ).toFixed(6),
              fees: +p.fees.toFixed(2),
              mult,
              pnl: +pnl.toFixed(2),
              pnlFixed: true,
              tags: [...extra],
              notes: "",
              stop: "",
              fills: p.fills.slice(0, 200),
            });
            delete open[f.sym];
          }
        }
      }
    });
    openLeft = Object.keys(open).length;
  } else {
    IMP.rows.forEach((r) => {
      const dt = parseDT(g(r, "date"), g(r, "time")),
        sym = String(g(r, "symbol") || "")
          .trim()
          .toUpperCase(),
        qty = Math.abs(num(g(r, "qty"))),
        entry = num(g(r, "entry")),
        exit = num(g(r, "exit"));
      if (!dt.date || !sym || !qty || isNaN(entry) || isNaN(exit)) {
        skipped++;
        return;
      }
      const sv = String(g(r, "side") || "").toLowerCase(),
        side = /short|^s|sell/.test(sv) ? "Short" : "Long",
        pv = num(g(r, "pnl"));
      const t = {
        id: newId(),
        date: dt.date,
        time: dt.time,
        exitTime: parseDT("", g(r, "exitTime")).time,
        symbol: sym,
        type: IMP.type,
        side,
        qty,
        entry,
        exit,
        fees: Math.abs(num(g(r, "fees")) || 0),
        mult,
        tags: [
          ...String(g(r, "tags") || "")
            .split(/[,;|]/)
            .map((s) => s.trim())
            .filter(Boolean),
          ...extra,
        ],
        notes: String(g(r, "notes") || ""),
        stop: "",
      };
      if (!isNaN(pv)) {
        t.pnl = pv;
        t.pnlFixed = true;
      } else t.pnl = pnlOf(t);
      out.push(t);
    });
  }
  out.forEach((t) => (t.account = IMP.account.trim() || "Main"));
  const have = new Set(trades.map(key));
  const fresh = out.filter((t) => !have.has(key(t)));
  return { list: fresh, dup: out.length - fresh.length, skipped, openLeft };
}
function importView() {
  let body = "";
  if (IMP.rows) {
    const R = buildImport(),
      opts = IMP.head.map((h, i) => [i, h || `Column ${i + 1}`]);
    body = `<div class="card" style="margin-top:20px"><h2>Match your columns</h2><p class="note" style="margin-top:0">${esc(IMP.name)}: ${IMP.rows.length} rows. Columns marked * are needed.</p>
<div class="seg" role="group" aria-label="Row type"><button type="button" data-mode="fills" aria-pressed="${IMP.mode === "fills"}">Each row is a fill (buy or sell)</button><button type="button" data-mode="trades" aria-pressed="${IMP.mode === "trades"}">Each row is a finished trade</button></div>
<div class="map">${FIELDS[IMP.mode].map(([k, l, req]) => `<div><label for="m-${k}">${l}${req ? " *" : ""}</label><select id="m-${k}" data-map="${k}"><option value="">Not in file</option>${opts.map(([i, h]) => `<option value="${i}"${String(IMP.map[k]) === String(i) ? " selected" : ""}>${esc(h)}</option>`).join("")}</select></div>`).join("")}
<div><label for="i-type">Instrument</label><select id="i-type">${TYPES.map((x) => `<option${IMP.type === x ? " selected" : ""}>${x}</option>`).join("")}</select></div>
<div><label for="i-mult">Multiplier (100 for options)</label><input id="i-mult" type="number" step="any" min="0" value="${esc(IMP.mult)}" style="width:100%;min-height:44px;font-size:16px;border:1px solid var(--line);border-radius:10px;background:var(--bg);padding:0 12px"></div>
<div><label for="i-acct">Account</label><input id="i-acct" value="${esc(IMP.account)}" list="acctlist" style="width:100%;min-height:44px;font-size:16px;border:1px solid var(--line);border-radius:10px;background:var(--bg);padding:0 12px"><datalist id="acctlist">${accounts()
      .map((a) => `<option value="${esc(a)}">`)
      .join("")}</datalist></div>
<div><label for="i-tag">Add tag to all</label><input id="i-tag" value="${esc(IMP.tag)}" placeholder="e.g. Broker A" style="width:100%;min-height:44px;font-size:16px;border:1px solid var(--line);border-radius:10px;background:var(--bg);padding:0 12px"></div></div>
<p><b>${R.list.length} trade${R.list.length === 1 ? "" : "s"} ready</b>, net <b class="${cls(R.list.reduce((a, t) => a + t.pnl, 0))}">${esc(
      money(
        R.list.reduce((a, t) => a + t.pnl, 0),
        1,
      ),
    )}</b>.${R.dup ? ` ${R.dup} already in your journal, skipped.` : ""}${R.skipped ? ` ${R.skipped} rows couldn't be read.` : ""}${R.openLeft ? ` ${R.openLeft} position${R.openLeft > 1 ? "s are" : " is"} still open and not imported.` : ""}</p>
${
  R.list.length
    ? `<div class="scroll"><table class="stack"><thead><tr><th>Date</th><th>Symbol</th><th>Side</th><th class="num">Qty</th><th class="num">Entry</th><th class="num">Exit</th><th class="num">P&amp;L</th></tr></thead><tbody>${R.list
        .slice(0, 8)
        .map(
          (t) =>
            `<tr><td data-l="Date">${esc(fdate(t.date))} ${esc(t.time)}</td><td data-l="Symbol">${esc(t.symbol)}</td><td data-l="Side">${esc(t.side)}</td><td data-l="Qty" class="num">${esc(px(t.qty))}</td><td data-l="Entry" class="num">${esc(px(t.entry))}</td><td data-l="Exit" class="num">${esc(px(t.exit))}</td><td data-l="P&L" class="num ${cls(t.pnl)}">${esc(money(t.pnl, 1))}</td></tr>`,
        )
        .join(
          "",
        )}</tbody></table></div>${R.list.length > 8 ? `<p class="note">and ${R.list.length - 8} more.</p>` : ""}`
    : ""
}
<div class="acts"><button class="btn pri" data-act="do-import" type="button"${R.list.length ? "" : " disabled"}>Import ${R.list.length} trades</button><button class="btn" data-act="cancel-import" type="button">Start over</button></div><div id="iprog"></div></div>`;
  }
  return `<h1 style="margin-top:22px">Import and settings</h1>
<div class="grid2" style="align-items:start"><div><div class="drop" id="drop"><b>Drop a CSV file from your broker</b><span class="note">Most brokers export a trade or execution history as CSV. Fills are grouped into round-trip trades for you.</span><label class="btn pri" for="file">Choose file</label><input id="file" type="file" accept=".csv,.txt,text/csv" hidden></div>
<details style="margin-top:14px"><summary style="cursor:pointer;min-height:44px;display:flex;align-items:center">Or paste CSV text</summary><textarea id="paste" rows="6" placeholder="Date,Time,Symbol,Side,Qty,Price,Commission&#10;2026-12-01,09:42:10,AAPL,Buy,100,228.15,1.00&#10;2026-12-01,10:05:33,AAPL,Sell,100,230.40,1.00"></textarea><p><button class="btn" data-act="paste" type="button">Read pasted text</button></p></details></div>
<div class="card"><h3>Back up or move your data</h3><p class="note" style="margin-top:0">${trades.length} trades in your journal. ${mode === "cloud" ? "They sync to every device where you sign in." : "They are saved in this browser only. Sign in below to sync."}</p>
<div class="acts" style="margin-top:8px"><button class="btn" data-act="export" type="button"${trades.length ? "" : " disabled"}>Download CSV</button><button class="btn" data-act="copy" type="button"${trades.length ? "" : " disabled"}>Copy CSV</button></div>
<div class="fld" style="margin-top:16px"><label for="cur">Currency</label><select id="cur">${["USD", "EUR", "GBP", "CAD", "AUD", "JPY", "INR", "CHF", "SGD", "HKD"].map((c) => `<option${c === currency ? " selected" : ""}>${c}</option>`).join("")}</select></div>
<div class="acts"><button class="btn danger" data-act="wipe" type="button"${trades.length ? "" : " disabled"}>Delete all trades</button></div></div></div>${body}${settingsHTML()}`;
}
function loadCSV(text, name) {
  const p = parseCSV(text);
  if (!p.head.length) {
    toast("That file has no rows I can read.");
    return;
  }
  IMP.rows = p.rows;
  IMP.head = p.head;
  IMP.name = name;
  IMP.map = {};
  const hasPrice = p.head.some((h) => GUESS.price.test(h) && !/entry|exit/i.test(h)),
    hasEE = p.head.some((h) => GUESS.entry.test(h)) && p.head.some((h) => GUESS.exit.test(h));
  IMP.mode = hasEE && !hasPrice ? "trades" : "fills";
  guessMap();
  render();
}
function guessMap() {
  IMP.map = {};
  const used = new Set();
  FIELDS[IMP.mode].forEach(([k]) => {
    const i = IMP.head.findIndex(
      (h, j) =>
        !used.has(j) &&
        GUESS[k].test(h) &&
        !(k === "time" && /date/i.test(h) && IMP.map.date === j),
    );
    if (i >= 0) {
      IMP.map[k] = i;
      used.add(i);
    }
  });
}
function toCSV() {
  const cols = [
    "date",
    "time",
    "exitTime",
    "account",
    "symbol",
    "type",
    "side",
    "qty",
    "entry",
    "exit",
    "stop",
    "high",
    "low",
    "fees",
    "mult",
    "pnl",
    "tags",
    "notes",
  ];
  const q = (v) => {
    v = Array.isArray(v) ? v.join("; ") : String(v ?? "");
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  };
  return [cols.join(","), ...all().map((t) => cols.map((c) => q(t[c])).join(","))].join("\n");
}

/* ---------- trade form ---------- */
let editing = null;
function openTrade(t, presetDay) {
  const isNew = !t;
  const s = t && t.sample;
  editing = t
    ? { ...t }
    : {
        id: newId(),
        date: presetDay || ymd(new Date()),
        time: "",
        exitTime: "",
        account: ls.get("tl-acct", "Main"),
        symbol: "",
        type: "Stock",
        side: "Long",
        qty: "",
        entry: "",
        exit: "",
        stop: "",
        high: "",
        low: "",
        fees: "",
        mult: 1,
        tags: [],
        notes: "",
        images: [],
      };
  editing.images = [...(editing.images || [])];
  editing._rm = [];
  const e = editing,
    ro = s ? " disabled" : "";
  $("#sheet").innerHTML =
    `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><h2 id="mTitle" style="margin:0">${isNew ? "New trade" : s ? "Sample trade" : "Edit trade"}</h2><button class="btn" data-act="close" type="button" aria-label="Close">Close</button></div>
<div class="live"><span class="note" id="lvMeta"></span><span class="fig-n" id="lvPnl"></span></div>
${s ? '<p class="sample" style="margin-top:0">This is a sample. Add your own trade to start your journal.</p>' : ""}
${e.pnlFixed ? '<p class="note">P&amp;L was calculated from your imported fills. Editing prices will recalculate it.</p>' : ""}
<form class="form" id="tf" autocomplete="off">
<div class="fld"><label for="f-date">Date</label><input id="f-date" type="date" required value="${esc(e.date)}"${ro}></div>
<div class="fld"><label for="f-time">Entry time</label><input id="f-time" type="time" value="${esc(e.time)}"${ro}></div>
<div class="fld"><label for="f-exitTime">Exit time</label><input id="f-exitTime" type="time" value="${esc(e.exitTime || "")}"${ro}></div>
<div class="fld"><label for="f-symbol">Symbol</label><input id="f-symbol" required value="${esc(e.symbol)}" placeholder="AAPL" style="text-transform:uppercase"${ro}></div>
<div class="fld"><label for="f-type">Instrument</label><select id="f-type"${ro}>${TYPES.map((x) => `<option${e.type === x ? " selected" : ""}>${x}</option>`).join("")}</select></div>
<div class="fld"><label for="f-side">Side</label><select id="f-side"${ro}><option${e.side === "Long" ? " selected" : ""}>Long</option><option${e.side === "Short" ? " selected" : ""}>Short</option></select></div>
<div class="fld"><label for="f-qty">Quantity</label><input id="f-qty" type="number" step="any" min="0" required inputmode="decimal" value="${esc(e.qty)}"${ro}></div>
<div class="fld"><label for="f-entry">Entry price</label><input id="f-entry" type="number" step="any" required inputmode="decimal" value="${esc(e.entry)}"${ro}></div>
<div class="fld"><label for="f-exit">Exit price</label><input id="f-exit" type="number" step="any" required inputmode="decimal" value="${esc(e.exit)}"${ro}></div>
<div class="fld"><label for="f-stop">Stop (for R)</label><input id="f-stop" type="number" step="any" inputmode="decimal" value="${esc(e.stop || "")}"${ro}></div>
<div class="fld"><label for="f-fees">Fees</label><input id="f-fees" type="number" step="any" min="0" inputmode="decimal" value="${esc(e.fees)}"${ro}></div>
<div class="fld"><label for="f-mult">Multiplier</label><input id="f-mult" type="number" step="any" min="0" inputmode="decimal" value="${esc(e.mult || 1)}"${ro}></div>
<div class="fld"><label for="f-high">Highest price in trade</label><input id="f-high" type="number" step="any" inputmode="decimal" value="${esc(e.high ?? "")}"${ro}></div>
<div class="fld"><label for="f-low">Lowest price in trade</label><input id="f-low" type="number" step="any" inputmode="decimal" value="${esc(e.low ?? "")}"${ro}></div>
<div class="fld"><label for="f-account">Account</label><input id="f-account" value="${esc(acctOf(e))}" list="acctlist2"${ro}><datalist id="acctlist2">${accounts()
      .map((a) => `<option value="${esc(a)}">`)
      .join("")}</datalist></div>
<div class="fld w6"><label for="f-tags">Tags, separated by commas</label><input id="f-tags" value="${esc((e.tags || []).join(", "))}" placeholder="Breakout, A+ setup, Chased" list="taglist"${ro}><datalist id="taglist">${[...new Set(all().flatMap((t) => t.tags || []))].map((g) => `<option value="${esc(g)}">`).join("")}</datalist></div>
<div class="fld w6"><label for="f-notes">Notes</label><textarea id="f-notes" placeholder="Why you took it, how you managed it, what you'd do differently"${ro}>${esc(e.notes || "")}</textarea></div>
<div class="fld w6"><label>Screenshots</label><div id="thumbs">${thumbsHTML(e, s)}</div></div>
</form>
<div class="acts">${s ? "" : `<button class="btn pri" data-act="save" type="button">Save trade</button>`}${!isNew && !s ? '<button class="btn" data-act="dup" type="button">Duplicate</button><span class="sp"></span><button class="btn danger" data-act="delete" type="button">Delete</button>' : ""}</div>`;
  $("#modal").classList.add("open");
  live();
  resolveImgs();
  setTimeout(() => {
    const f = $("#f-symbol");
    if (isNew && f && matchMedia("(min-width:761px)").matches) f.focus();
  }, 30);
}
function thumbsHTML(e, ro) {
  const imgs = (e.images || [])
    .map(
      (id) =>
        `<span class="th"><img data-img="${esc(id)}" alt="Trade screenshot" data-lb="${esc(id)}">${ro ? "" : `<button type="button" data-act="rm-img" data-img="${esc(id)}" aria-label="Remove screenshot">×</button>`}</span>`,
    )
    .join("");
  const add = ro
    ? ""
    : canUpload()
      ? `<label class="btn" for="f-img">+ Add screenshot</label><input id="f-img" type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple hidden>`
      : '<p class="note" style="margin:0">Sign in to sync (Import and settings) to add screenshots.</p>';
  return (
    (imgs ? `<div class="thumbs">${imgs}</div>` : "") +
    add +
    (ro && !imgs ? '<p class="note" style="margin:0">None.</p>' : "")
  );
}
async function addImages(files) {
  for (const f of files) {
    if (f.size > 20 * 1024 * 1024) {
      toast("That image is over 20 MB");
      continue;
    }
    const st = $("#thumbs");
    if (st) st.insertAdjacentHTML("beforeend", '<p class="note" id="upl">Uploading…</p>');
    try {
      const path = await uploadImage(f);
      if (editing) {
        editing.images.push(path);
      }
    } catch (err) {
      toast(
        err && err.code === "quota_or_state"
          ? "Screenshot storage is full"
          : err && err.code === "unsupported_type"
            ? "Use a PNG, JPEG, GIF or WebP image"
            : "Upload failed. Try again.",
      );
    }
    if (editing && $("#thumbs")) {
      $("#thumbs").innerHTML = thumbsHTML(editing, false);
      resolveImgs();
    }
  }
}
function readForm() {
  const v = (id) => $("#f-" + id).value;
  const e = {
    ...editing,
    date: v("date"),
    time: v("time"),
    exitTime: v("exitTime"),
    symbol: v("symbol").trim().toUpperCase(),
    type: v("type"),
    side: v("side"),
    qty: +v("qty"),
    entry: +v("entry"),
    exit: +v("exit"),
    stop: v("stop") === "" ? "" : +v("stop"),
    fees: +v("fees") || 0,
    mult: +v("mult") || 1,
    tags: v("tags")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    notes: v("notes"),
    account: v("account").trim() || "Main",
    high: v("high") === "" ? "" : +v("high"),
    low: v("low") === "" ? "" : +v("low"),
  };
  if (
    editing.pnlFixed &&
    (e.entry !== +editing.entry ||
      e.exit !== +editing.exit ||
      e.qty !== +editing.qty ||
      e.side !== editing.side ||
      e.mult !== +(editing.mult || 1) ||
      e.fees !== +editing.fees)
  )
    delete e.pnlFixed;
  return e;
}
function live() {
  if (!$("#f-date")) return;
  const e = readForm(),
    ok = e.qty && $("#f-entry").value !== "" && $("#f-exit").value !== "";
  const p = ok ? pnlOf(e) : 0;
  e.pnl = p;
  const r = ok ? rOf(e) : null;
  const el = $("#lvPnl");
  el.textContent = ok ? money(p, 1) : "–";
  el.className = "fig-n " + cls(p);
  const hd = holdOf(e);
  $("#lvMeta").textContent = ok
    ? `${e.side} ${px(e.qty)} ${e.symbol || ""}${r != null ? ` · ${r.toFixed(2)}R` : ""}${hd != null ? ` · held ${fmtHold(hd)}` : ""}${e.fees ? ` · after ${money(e.fees)} fees` : ""}`
    : "Fill in quantity, entry and exit to see P&L";
}
function closeModal() {
  $("#modal").classList.remove("open");
  editing = null;
}
let undoFn = null,
  toastT = 0;
function toast(msg, undo) {
  $("#toastMsg").textContent = msg;
  undoFn = undo || null;
  $("#toastUndo").style.display = undo ? "" : "none";
  $("#toast").style.display = "flex";
  clearTimeout(toastT);
  toastT = setTimeout(() => {
    $("#toast").style.display = "none";
    undoFn = null;
  }, 6000);
}

/* ---------- AI coach: inbox from connected AIs + in-app chat with your own key ---------- */
let coachMsgs = [],
  coachBusy = false,
  coachDraft = "",
  newToken = null,
  tokens = null;
const AI_MODELS = [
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
  const jr = Object.keys(journal)
    .sort()
    .slice(-20)
    .map((d) => `${d}: ${journal[d].replace(/\s+/g, " ").slice(0, 500)}`);
  return `Currency: ${currency}. ${showingSamples() ? "NOTE: these are sample trades, not the trader's real ones.\n" : ""}Overall: ${S.n} trades over ${days.length} days, net ${S.net.toFixed(2)}, win rate ${Math.round(S.wr * 100)}%, profit factor ${S.pf === Infinity ? "inf" : S.pf.toFixed(2)}, avg win ${S.aw.toFixed(2)}, avg loss ${S.al.toFixed(2)}, max drawdown ${S.dd.toFixed(2)}${S.avgR != null ? `, avg R ${S.avgR.toFixed(2)}` : ""}.
Tags:\n${tags.join("\n") || "none"}
Most recent trades (oldest first):\n${recent.join("\n") || "none"}
Journal entries:\n${jr.join("\n") || "none"}`;
}
const COACH_SYSTEM = `You are a trading-journal coach inside the Tapeline app. You review the trader's own logged trades and journal and help them improve their process: risk management, setup selection, discipline, timing and review habits. Be specific: point to dates, symbols, tags and numbers from the data. Keep answers short and practical, using a few bullet points where useful. Do not recommend specific securities to buy or sell or predict prices; focus on the trader's behaviour and statistics. If the data is too thin to say something, say so.`;
async function askCoach(q) {
  const key = ls.get("tl-ai-key", "");
  if (!key) {
    toast("Add your Anthropic API key in Settings first");
    return;
  }
  coachMsgs.push({ role: "user", content: q });
  coachMsgs.push({ role: "assistant", content: "", pending: true });
  coachBusy = true;
  render();
  const out = coachMsgs[coachMsgs.length - 1];
  try {
    const { default: Anthropic } = await import("https://esm.sh/@anthropic-ai/sdk@1.10.0");
    const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
    const msgs = coachMsgs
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
  coachBusy = false;
  render();
}
function coachView() {
  const open = suggestions.filter((s) => s.status === "new" || s.status === "read"),
    done = suggestions.filter((s) => s.status === "done" || s.status === "dismissed");
  const hasKey = !!ls.get("tl-ai-key", "");
  const sCard = (s) =>
    `<article class="card" style="margin-top:12px"><div class="jhead"><div><h3 style="margin:0">${esc(s.title)}</h3><p class="note" style="margin:4px 0 0">From ${esc(s.source || "AI")} · ${esc(new Date(s.created_at).toLocaleString())}${s.status === "new" ? ' · <b style="color:var(--ink)">New</b>' : ""}</p></div></div><p style="white-space:pre-wrap">${esc(s.body)}</p><div class="acts" style="margin-top:6px">${s.trade_id && all().some((t) => t.id === s.trade_id) ? `<button class="btn" type="button" data-open="${esc(s.trade_id)}">Open trade</button>` : ""}${s.status !== "done" ? `<button class="btn" type="button" data-sug="${esc(s.id)}" data-st="done">Mark done</button>` : ""}${s.status !== "dismissed" ? `<button class="btn" type="button" data-sug="${esc(s.id)}" data-st="dismissed">Dismiss</button>` : `<button class="btn" type="button" data-sug="${esc(s.id)}" data-st="new">Restore</button>`}</div></article>`;
  const chat = coachMsgs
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
<div class="acts" style="margin:8px 0">${["Review my last two weeks", "What is my biggest leak?", "Which setups should I trade more, and which less?", "Am I following my stops?"].map((q) => `<button class="btn" type="button" data-q="${esc(q)}"${coachBusy || !hasKey ? " disabled" : ""}>${esc(q)}</button>`).join("")}</div>
<form id="coachForm"><textarea id="coachIn" rows="3" placeholder="Ask the coach…" style="font-family:inherit;font-size:16px">${esc(coachDraft)}</textarea><div class="acts"><button class="btn pri" type="submit"${coachBusy || !hasKey ? " disabled" : ""}>Send</button>${coachMsgs.length ? '<button class="btn" type="button" data-act="coach-reset">New conversation</button>' : ""}</div></form>
<p class="note">The coach sees a summary of your stats, your last 80 trades and your last 20 journal entries. It costs a little on your API account each time.</p></section>
<section><h2 style="margin-top:6px">Suggestions inbox</h2><p class="note" style="margin-top:0">Advice that Claude or another connected AI leaves for you, and answers you save from the coach.</p>${open.map(sCard).join("") || '<div class="card empty">Nothing here yet.</div>'}${done.length ? `<details style="margin-top:14px"><summary style="cursor:pointer;min-height:44px;display:flex;align-items:center">Done and dismissed (${done.length})</summary>${done.map(sCard).join("")}</details>` : ""}</section></div>`
  );
}

/* ---------- settings ---------- */
async function sha256(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function loadTokens() {
  if (!cloud()) {
    tokens = [];
    return;
  }
  const { data } = await sb
    .from("api_tokens")
    .select("id,label,token_hint,created_at,last_used_at,revoked")
    .order("created_at", { ascending: false });
  tokens = data || [];
  render();
}
function settingsHTML() {
  const mcpUrl = CFG.url ? CFG.url + "/functions/v1/mcp" : "";
  if (cloud() && tokens === null) loadTokens();
  const inp =
    'style="width:100%;min-height:44px;font-size:16px;border:1px solid var(--line);border-radius:10px;background:var(--bg);padding:0 12px"';
  const acct = !CFG.url
    ? `<p class="note" style="margin-top:0">Sync isn't set up yet. Add your Supabase project details below (see the setup guide in the README), and Tapeline will keep your phone and computer in step.</p>`
    : recovery
      ? `<form id="pwForm"><p class="note" style="margin-top:0">Choose a new password.</p><div class="fld"><label for="newPw">New password</label><input id="newPw" type="password" minlength="8" required autocomplete="new-password" ${inp}></div><div class="acts"><button class="btn pri" type="submit">Save password</button></div></form>`
      : uid
        ? `<p style="margin-top:0">Signed in as <b>${esc(userEmail)}</b>. Your journal syncs to every device where you sign in.</p><div class="acts"><button class="btn" type="button" data-act="sign-out">Sign out</button></div>`
        : `<form id="authForm"><div class="fld"><label for="auEmail">Email</label><input id="auEmail" type="email" required autocomplete="email" ${inp}></div><div class="fld" style="margin-top:10px"><label for="auPw">Password</label><input id="auPw" type="password" minlength="8" required autocomplete="current-password" ${inp}></div><div class="acts"><button class="btn pri" type="submit" data-mode="in">Sign in</button><button class="btn" type="submit" data-mode="up">Create account</button><button class="btn" type="button" data-act="forgot">Forgot password</button></div></form>`;
  const tok = !cloud()
    ? '<p class="note">Sign in to sync first. AI access reads your synced journal.</p>'
    : `<p class="note" style="margin-top:0">Give Claude, or any AI app that supports MCP, its own key. It can read your trades, stats and journal and leave suggestions in your inbox. It can't change or delete trades. Revoke a key any time.</p>
<p><b>Server address</b><br><code>${esc(mcpUrl)}</code></p>
${newToken ? `<div class="sample" style="display:block"><p style="margin-top:0"><b>Copy this key now.</b> It won't be shown again.</p><p><code>${esc(newToken)}</code></p><p>For apps that only take a URL, such as a custom connector in Claude, use:<br><code>${esc(mcpUrl + "?key=" + newToken)}</code></p><div class="acts"><button class="btn" type="button" data-copy="${esc(newToken)}">Copy key</button><button class="btn" type="button" data-copy="${esc(mcpUrl + "?key=" + newToken)}">Copy URL with key</button><button class="btn" type="button" data-act="hide-token">Done</button></div></div>` : ""}
<form id="tokForm" class="acts"><input id="tokLabel" placeholder="Name, e.g. Claude" required ${inp.replace("width:100%", "flex:1 1 200px")}><button class="btn pri" type="submit">Create key</button></form>
${(tokens || []).length ? `<div class="scroll" style="margin-top:12px"><table><thead><tr><th>Name</th><th>Key ends</th><th>Last used</th><th></th></tr></thead><tbody>${tokens.map((t) => `<tr><td>${esc(t.label)}</td><td>…${esc(t.token_hint || "")}</td><td>${t.last_used_at ? esc(new Date(t.last_used_at).toLocaleString()) : "Never"}</td><td>${t.revoked ? '<span class="note">Revoked</span>' : `<button class="btn danger" type="button" data-revoke="${esc(t.id)}">Revoke</button>`}</td></tr>`).join("")}</tbody></table></div>` : ""}`;
  return `<h2 style="margin-top:28px">Settings</h2><div class="grid2" style="align-items:start;margin-top:0">
<div class="card"><h3>Account and sync</h3>${acct}</div>
<div class="card"><h3>AI access (MCP)</h3>${tok}</div>
<div class="card"><h3>AI coach</h3><p class="note" style="margin-top:0">Optional. Uses your own Anthropic API key, stored only in this browser. Get one at console.anthropic.com.</p><form id="aiForm"><div class="fld"><label for="aiKey">Anthropic API key</label><input id="aiKey" type="password" autocomplete="off" value="${esc(ls.get("tl-ai-key", ""))}" ${inp}></div><div class="fld" style="margin-top:10px"><label for="aiModel">Model</label><select id="aiModel" ${inp}>${AI_MODELS.map(([v, l]) => `<option value="${v}"${ls.get("tl-ai-model", "claude-opus-5-5") === v ? " selected" : ""}>${l}</option>`).join("")}</select></div><div class="acts"><button class="btn pri" type="submit">Save</button></div></form></div>
<div class="card"><h3>Price charts</h3><p class="note" style="margin-top:0">Optional. A free key from alphavantage.co gives daily charts on each trade. Intraday charts need their paid plan.</p><form id="avForm"><div class="fld"><label for="avKey">Alpha Vantage key</label><input id="avKey" type="password" autocomplete="off" value="${esc(ls.get("tl-av-key", ""))}" ${inp}></div><div class="acts"><button class="btn pri" type="submit">Save</button></div></form></div>
<div class="card"><h3>Sync database</h3><p class="note" style="margin-top:0">Your Supabase project. Usually filled in for you by the app's config file.</p><form id="sbForm"><div class="fld"><label for="sbUrl">Project URL</label><input id="sbUrl" value="${esc(CFG.url)}" placeholder="https://xxxx.supabase.co" ${inp}></div><div class="fld" style="margin-top:10px"><label for="sbKey">Public (anon) key</label><input id="sbKey" value="${esc(CFG.key)}" ${inp}></div><div class="acts"><button class="btn pri" type="submit">Save and reconnect</button></div></form></div></div>`;
}
// The coach page's question box.
function submitCoachForm(f) {
  if (f.id === "coachForm") {
    const q = $("#coachIn").value.trim();
    if (q && !coachBusy) {
      coachDraft = "";
      askCoach(q);
    }
  }
}
// The forms in the Settings section: sign in, new password, AI keys, sync database.
async function submitSettingsForm(f, e) {
  if (f.id === "authForm") {
    const email = $("#auEmail").value.trim(),
      password = $("#auPw").value,
      up = e.submitter && e.submitter.dataset.mode === "up";
    const r = up
      ? await sb.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: location.origin + location.pathname },
        })
      : await sb.auth.signInWithPassword({ email, password });
    if (r.error) throw r.error;
    if (up && !r.data.session)
      toast("Check your email to confirm your account, then sign in here.");
  }
  if (f.id === "pwForm") {
    const { error } = await sb.auth.updateUser({ password: $("#newPw").value });
    if (error) throw error;
    recovery = false;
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
    const { error } = await sb.from("api_tokens").insert({
      user_id: uid,
      label: $("#tokLabel").value.trim() || "AI",
      token_hash: await sha256(token),
      token_hint: token.slice(-4),
    });
    if (error) throw error;
    newToken = token;
    tokens = null;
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
// Every form in the app is sent through here.
async function handleForms(e) {
  const f = e.target;
  if (!f.id) return;
  e.preventDefault();
  try {
    submitCoachForm(f);
    await submitSettingsForm(f, e);
  } catch (err) {
    toast((err && err.message) || "Something went wrong");
  }
}

/* ---------- render & events ---------- */
function render() {
  const app = $("#app");
  const focusId = document.activeElement && document.activeElement.id,
    pos = focusId && document.activeElement.selectionStart;
  app.innerHTML =
    detailId && all().some((x) => x.id === detailId)
      ? detailView()
      : route === "journal"
        ? journalView()
        : route === "coach"
          ? coachView()
          : route === "reports"
            ? reportsView()
            : route === "trades"
              ? tradesView()
              : route === "calendar"
                ? calendarView()
                : route === "import"
                  ? importView()
                  : dashboard();
  document.querySelectorAll("nav a").forEach((a) => {
    if (a.getAttribute("href") === "#" + route) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  const nb = suggestions.filter((s) => s.status === "new").length;
  document.querySelectorAll(".sbadge").forEach((x) => {
    x.textContent = nb ? String(nb) : "";
    x.hidden = !nb;
  });
  resolveImgs();
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el && app.contains(el)) {
      el.focus();
      try {
        if (pos != null) el.setSelectionRange(pos, pos);
      } catch {}
    }
  }
  const drop = $("#drop");
  if (drop) {
    ["dragover", "dragenter"].forEach((ev) =>
      drop.addEventListener(ev, (e) => {
        e.preventDefault();
        drop.classList.add("on");
      }),
    );
    drop.addEventListener("dragleave", () => drop.classList.remove("on"));
    drop.addEventListener("drop", async (e) => {
      e.preventDefault();
      drop.classList.remove("on");
      const f = e.dataTransfer.files[0];
      if (f) loadCSV(await f.text(), f.name);
    });
  }
}
function onRoute() {
  const h = location.hash.slice(1);
  if (h === "add") {
    openTrade();
    history.replaceState(null, "", "#" + route);
    return;
  }
  route = ["trades", "calendar", "import", "dashboard", "reports", "journal", "coach"].includes(h)
    ? h
    : "dashboard";
  page = 100;
  jPage = 10;
  detailId = null;
  render();
  window.scrollTo(0, 0);
}
/* ---------- events: typing ---------- */
let qT = 0,
  nT = 0;
// Redraw the screen after a short pause, so typing stays smooth.
function renderSoon(ms) {
  clearTimeout(qT);
  qT = setTimeout(render, ms);
}
function onCoachInput(t) {
  if (t.id === "coachIn") coachDraft = t.value;
}
function onFilterInput(t) {
  if (t.id === "fQ") {
    F.q = t.value;
    renderSoon(180);
  }
}
function onJournalNoteInput(t) {
  if (t.classList.contains("jnote")) {
    const day = t.dataset.date,
      v = t.value,
      st = () => document.getElementById("ns-" + day);
    journal[day] = v;
    if (st()) st().textContent = "Saving…";
    clearTimeout(nT);
    nT = setTimeout(async () => {
      try {
        await putJournal(day, v);
        if (st()) st().textContent = "Saved";
      } catch {
        if (st()) st().textContent = "Could not save. Keep typing to retry.";
      }
    }, 700);
  }
}
function onHoldFilterInput(t) {
  if (["fHmin", "fHmax"].includes(t.id)) {
    F[t.id === "fHmin" ? "hmin" : "hmax"] = t.value;
    renderSoon(400);
  }
}
function onImportInput(t) {
  if (t.id === "i-acct") {
    IMP.account = t.value;
    renderSoon(400);
  }
  if (t.id === "i-mult" || t.id === "i-tag") {
    IMP[t.id === "i-mult" ? "mult" : "tag"] = t.value;
    renderSoon(400);
  }
}
function onInput(e) {
  const t = e.target;
  onCoachInput(t);
  onFilterInput(t);
  onJournalNoteInput(t);
  onHoldFilterInput(t);
  onImportInput(t);
}

/* ---------- events: dropdowns and file pickers ---------- */
function onFilterChange(t) {
  if (t.id === "fRange") {
    F.range = t.value;
    render();
  }
  if (t.id === "fSide") {
    F.side = t.value;
    render();
  }
  if (t.id === "fRes") {
    F.res = t.value;
    render();
  }
  if (t.id === "fAcct") {
    F.acct = t.value;
    render();
  }
  if (t.id === "fFrom") {
    F.from = t.value;
    render();
  }
  if (t.id === "fTo") {
    F.to = t.value;
    render();
  }
  if (t.id === "fTag") {
    F.tag = t.value;
    render();
  }
  if (t.id === "fType") {
    F.type = t.value;
    render();
  }
}
function onCompareChange(t) {
  if (t.id === "cA") {
    CMP.a = t.value;
    render();
  }
  if (t.id === "cB") {
    CMP.b = t.value;
    render();
  }
}
function onImportChange(t) {
  if (t.dataset.map) {
    IMP.map[t.dataset.map] = t.value;
    render();
  }
  if (t.id === "i-type") {
    IMP.type = t.value;
    if (t.value === "Option" && +IMP.mult === 1) IMP.mult = 100;
    render();
  }
}
function onCurrencyChange(t) {
  if (t.id === "cur") {
    currency = t.value;
    ls.set("tl-cur", currency);
    render();
  }
}
function onScreenshotPick(t) {
  if (t.id === "f-img" && t.files.length) {
    addImages([...t.files]);
  }
}
async function onCsvFilePick(t) {
  if (t.id === "file" && t.files[0]) {
    loadCSV(await t.files[0].text(), t.files[0].name);
  }
}
async function onChange(e) {
  const t = e.target;
  onFilterChange(t);
  onCompareChange(t);
  onImportChange(t);
  onCurrencyChange(t);
  onScreenshotPick(t);
  await onCsvFilePick(t);
}

/* ---------- events: clicks on special items (each returns true when it handled the click) ---------- */
function lightboxClick(e) {
  const lbi = e.target.closest("[data-lb]");
  if (lbi) {
    $("#lbImg").src = imgURL[lbi.dataset.lb] || "";
    $("#lb").classList.add("open");
    return true;
  }
  if (e.target.closest("#lb")) {
    $("#lb").classList.remove("open");
    return true;
  }
  return false;
}
function openTradeClick(e) {
  const o = e.target.closest("[data-open],tr[data-id]");
  if (o && !e.target.closest("#modal")) {
    detailId = o.dataset.open || o.dataset.id;
    render();
    window.scrollTo(0, 0);
    return true;
  }
  return false;
}
function reportsClick(e) {
  const mo = e.target.closest("tr[data-month]");
  if (mo) {
    const m = mo.dataset.month;
    F.from = m + "-01";
    F.to = m + "-31";
    F.range = "all";
    moreF = true;
    render();
    return true;
  }
  const tg = e.target.closest("tr[data-tagrow]");
  if (tg) {
    F.tag = tg.dataset.tagrow;
    moreF = true;
    location.hash = "#trades";
    return true;
  }
  const rt = e.target.closest("[data-rtab]");
  if (rt) {
    repTab = rt.dataset.rtab;
    render();
    return true;
  }
  return false;
}
function calendarDayClick(e) {
  const dd = e.target.closest("[data-day]");
  if (dd) {
    selDay = selDay === dd.dataset.day ? "" : dd.dataset.day;
    render();
    return true;
  }
  return false;
}
function importModeClick(e) {
  const md = e.target.closest("[data-mode]");
  if (md) {
    IMP.mode = md.dataset.mode;
    guessMap();
    render();
    return true;
  }
  return false;
}
function coachClick(e) {
  const qq = e.target.closest("[data-q]");
  if (qq && !coachBusy) {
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
async function revokeToken(id) {
  const { error } = await sb.from("api_tokens").update({ revoked: true }).eq("id", id);
  if (error) toast(error.message);
  tokens = null;
  loadTokens();
}
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied");
  } catch {
    toast("Copy was blocked. Select the text and copy it by hand.");
  }
}
function settingsClick(e) {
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

/* ---------- events: buttons with data-act="..." ---------- */
async function coachActions(a, b) {
  if (a === "save-coach") {
    const m = coachMsgs[+b.dataset.i],
      q = coachMsgs[+b.dataset.i - 1];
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
    coachMsgs = [];
    render();
  }
}
async function settingsActions(a) {
  if (a === "sign-out") {
    await sb.auth.signOut();
    toast("Signed out");
  }
  if (a === "forgot") {
    const em = $("#auEmail").value.trim();
    if (!em) {
      toast("Type your email first");
      return;
    }
    const { error } = await sb.auth.resetPasswordForEmail(em, {
      redirectTo: location.origin + location.pathname,
    });
    toast(error ? error.message : "Check your email for a reset link");
  }
  if (a === "hide-token") {
    newToken = null;
    render();
  }
}
function filterActions(a) {
  if (a === "more-f") {
    moreF = !moreF;
    render();
  }
  if (a === "clear-f") {
    Object.assign(F, {
      range: "all",
      q: "",
      side: "",
      res: "",
      acct: "",
      from: "",
      to: "",
      tag: "",
      type: "",
      hmin: "",
      hmax: "",
    });
    render();
  }
}
function detailActions(a, b) {
  if (a === "back") {
    detailId = null;
    render();
  }
  if (a === "dprev" || a === "dnext") {
    detailId = b.dataset.id;
    chartErr = "";
    render();
    window.scrollTo(0, 0);
  }
  if (a === "edit-trade") {
    const t = all().find((x) => x.id === detailId);
    if (t) openTrade(t);
  }
  if (a === "load-chart") {
    const t = all().find((x) => x.id === detailId);
    if (t) loadChart(t);
  }
}
function journalActions(a) {
  if (a === "jmore") {
    jPage += 10;
    render();
  }
}
function calendarActions(a) {
  if (a === "add-day") openTrade(null, selDay);
  if (a === "prev" || a === "next") {
    calM += a === "prev" ? -1 : 1;
    if (calM < 0) {
      calM = 11;
      calY--;
    }
    if (calM > 11) {
      calM = 0;
      calY++;
    }
    selDay = "";
    render();
  }
  if (a === "today") {
    const d = new Date();
    calY = d.getFullYear();
    calM = d.getMonth();
    selDay = ymd(d);
    render();
  }
}
function tradesListActions(a) {
  if (a === "add") openTrade();
  if (a === "hide-samples") {
    hideSamples = true;
    ls.set("tl-hide-samples", true);
    render();
  }
  if (a === "more") {
    page += 100;
    render();
  }
}
let delArm = 0;
async function tradeFormActions(a, b) {
  if (a === "close") closeModal();
  if (a === "rm-img" && editing) {
    const id = b.dataset.img;
    editing.images = editing.images.filter((x) => x !== id);
    editing._rm.push(id);
    $("#thumbs").innerHTML = thumbsHTML(editing, false);
    resolveImgs();
  }
  if (a === "save" || a === "dup") {
    const f = $("#tf");
    if (!f.reportValidity()) return;
    const t = readForm();
    if (a === "dup") {
      t.id = newId();
      delete t.pnlFixed;
    }
    const rm = t._rm || [];
    delete t._rm;
    if (a === "dup") t.images = [];
    else ls.set("tl-acct", t.account);
    b.disabled = true;
    try {
      await put(t);
      if (a !== "dup")
        for (const id of rm) {
          try {
            await deleteImage(id);
          } catch {}
        }
      closeModal();
      toast(a === "dup" ? "Trade duplicated" : "Trade saved");
    } catch (err) {
      b.disabled = false;
      toast(
        err && err.code === "quota_exceeded"
          ? "Your journal storage is full. Delete some trades to add more."
          : "Could not save. Try again.",
      );
    }
  }
  if (a === "delete") {
    if (Date.now() - delArm > 4000) {
      delArm = Date.now();
      b.textContent = "Tap again to delete";
      return;
    }
    const t = { ...editing };
    closeModal();
    if (detailId === t.id) detailId = null;
    await del(t.id);
    toast(`Deleted ${t.symbol} trade`, () => put(t));
  }
}
async function importActions(a, b) {
  if (a === "paste") {
    const v = $("#paste").value;
    if (v.trim()) loadCSV(v, "Pasted text");
  }
  if (a === "cancel-import") {
    IMP.rows = null;
    render();
  }
  if (a === "do-import") {
    const R = buildImport();
    b.disabled = true;
    const pr = $("#iprog");
    pr.innerHTML = '<div class="prog"><b></b></div><p class="note" id="iptxt"></p>';
    try {
      await bulkPut(R.list, (n) => {
        const bar = $("#iprog .prog b"),
          tx = $("#iptxt");
        if (bar) bar.style.width = (n / R.list.length) * 100 + "%";
        if (tx) tx.textContent = `Saved ${n} of ${R.list.length}`;
      });
      IMP.rows = null;
      const ids = R.list.map((t) => t.id);
      toast(`Imported ${R.list.length} trades`, () => bulkDel(ids));
      location.hash = "#trades";
    } catch (err) {
      toast(
        err && err.code === "quota_exceeded"
          ? "Storage is full, some trades were not imported."
          : "Import stopped partway. Run it again; saved trades are skipped.",
      );
      render();
    }
  }
}
let wipeArm = 0;
async function yourDataActions(a, b) {
  if (a === "export") {
    const blob = new Blob([toCSV()], { type: "text/csv" }),
      u = URL.createObjectURL(blob),
      l = document.createElement("a");
    l.href = u;
    l.download = `tapeline-trades-${ymd(new Date())}.csv`;
    document.body.appendChild(l);
    l.click();
    l.remove();
    setTimeout(() => URL.revokeObjectURL(u), 2000);
  }
  if (a === "copy") {
    try {
      await navigator.clipboard.writeText(toCSV());
      toast("CSV copied");
    } catch {
      toast("Copy was blocked by the browser");
    }
  }
  if (a === "wipe") {
    if (Date.now() - wipeArm > 4000) {
      wipeArm = Date.now();
      b.textContent = `Tap again to delete ${trades.length} trades`;
      return;
    }
    const keep = trades.slice();
    b.disabled = true;
    await bulkDel(keep.map((t) => t.id));
    toast("All trades deleted", () => bulkPut(keep));
  }
}
function onClick(e) {
  if (lightboxClick(e)) return;
  if (openTradeClick(e)) return;
  if (reportsClick(e)) return;
  if (calendarDayClick(e)) return;
  if (importModeClick(e)) return;
  if (coachClick(e)) return;
  if (settingsClick(e)) return;
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const a = b.dataset.act;
  // Each group only acts on its own button names, so at most one of these does anything.
  coachActions(a, b);
  settingsActions(a);
  tradesListActions(a);
  filterActions(a);
  detailActions(a, b);
  journalActions(a);
  calendarActions(a);
  tradeFormActions(a, b);
  importActions(a, b);
  yourDataActions(a, b);
}

/* ---------- events: keyboard ---------- */
function onKeydown(e) {
  if (e.key === "Escape" && $("#lb").classList.contains("open")) {
    $("#lb").classList.remove("open");
    return;
  }
  if (e.key === "Escape" && $("#modal").classList.contains("open")) closeModal();
  if (e.key === "Enter" && e.target.matches("[data-id],[data-open]")) e.target.click();
}

/* ---------- start the app ---------- */
function startApp() {
  window.addEventListener("hashchange", onRoute);
  document.addEventListener("submit", handleForms);
  $("#addTop").addEventListener("click", () => openTrade());
  $("#addBot").addEventListener("click", (e) => {
    e.preventDefault();
    openTrade();
  });
  $("#toastUndo").addEventListener("click", () => {
    undoFn && undoFn();
    $("#toast").style.display = "none";
  });
  $("#modal").addEventListener("click", (e) => {
    if (e.target.id === "modal") closeModal();
  });
  $("#modal").addEventListener("input", live);
  document.addEventListener("keydown", onKeydown);
  document.addEventListener("input", onInput);
  document.addEventListener("change", onChange);
  document.addEventListener("click", onClick);
  onRoute();
  setTimeout(connect, 0);
}
startApp();
