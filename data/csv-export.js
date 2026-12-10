// Turn your trades into CSV text for download.

import { all } from "../utils/filters.js";

export function toCSV() {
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
