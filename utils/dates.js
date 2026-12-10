// Date and time helpers: turn dates into text and back, and work out how long a trade was held.

export const pad = (n) => String(n).padStart(2, "0");

export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const pd = (s) => {
  const [y, m, d] = String(s).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

export const fdate = (s) => {
  const d = pd(s);
  return d.toLocaleDateString(
    undefined,
    d.getFullYear() === new Date().getFullYear()
      ? { month: "short", day: "numeric" }
      : { month: "short", day: "numeric", year: "numeric" },
  );
};

const toMin = (s) => {
  const m = String(s || "").match(/^(\d{1,2}):(\d{2})/);
  return m ? +m[1] * 60 + +m[2] : null;
};

export function holdOf(t) {
  const a = toMin(t.time),
    b = toMin(t.exitTime);
  if (a == null || b == null) return null;
  let d = b - a;
  if (t.exitDate && t.exitDate !== t.date)
    d += Math.round((pd(t.exitDate) - pd(t.date)) / 864e5) * 1440;
  return d >= 0 ? d : null;
}

export const fmtHold = (m) =>
  m < 60
    ? m + " min"
    : m < 1440
      ? (m / 60).toFixed(m < 600 ? 1 : 0).replace(/\.0$/, "") + " h"
      : Math.round(m / 1440) + " d";
