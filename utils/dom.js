// Tiny helpers: find something on the page, and make text safe to put in HTML.

/* Tapeline: trade journal. Plain JavaScript, no build step. */
export const $ = (s) => document.querySelector(s);

export const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
