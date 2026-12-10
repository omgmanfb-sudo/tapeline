// Show amounts of money and prices in the chosen currency.

import { state } from "../data/state.js";

const nf = () => {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: state.currency,
      maximumFractionDigits: 2,
    });
  } catch {
    return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
  }
};

export const money = (n, sign) => {
  n = +n || 0;
  const s = nf().format(Math.abs(n));
  return (n < 0 ? "−" : sign && n > 0 ? "+" : "") + s;
};

export const compact = (n) => {
  n = +n || 0;
  let s;
  try {
    s = new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: state.currency,
      notation: "compact",
      maximumFractionDigits: Math.abs(n) >= 1000 ? 1 : 0,
    }).format(Math.abs(n));
  } catch {
    s = Math.abs(n).toFixed(0);
  }
  return (n < 0 ? "−" : "+") + s;
};

export const px = (n) =>
  n == null || n === "" || isNaN(n)
    ? ""
    : (+n).toLocaleString(undefined, { maximumFractionDigits: 4 });

export const cls = (n) => (n > 0 ? "up" : n < 0 ? "dn" : "");
