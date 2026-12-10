// Read CSV text into rows, and understand numbers, dates and buy/sell words in it.

import { pad } from "../utils/dates.js";

export function parseCSV(text) {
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

export const num = (v) => {
  if (v == null) return NaN;
  let s = String(v).trim();
  const neg = /^\(.*\)$/.test(s) || /^-/.test(s.replace(/[^\d.\-()]/g, ""));
  s = s.replace(/[^\d.]/g, "");
  return s ? (neg ? -1 : 1) * parseFloat(s) : NaN;
};

export function parseDT(dv, tv) {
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

export const sideOf = (v) => {
  v = String(v || "")
    .trim()
    .toLowerCase();
  if (/^(b|buy|bot|bought|long|bto|btc|buy to)/.test(v)) return "B";
  if (/^(s|sell|sld|sold|short|ss|sto|stc|sell to)/.test(v)) return "S";
  return null;
};
