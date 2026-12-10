// Draw charts into the page, and redraw them when the screen size changes.

export const charts = new Map();

const chartRO = new ResizeObserver((es) =>
  es.forEach((e) => {
    const f = charts.get(e.target);
    f && f(e.target);
  }),
);

export function mount() {
  chartRO.disconnect();
  document.querySelectorAll("svg[data-chart]").forEach((s) => {
    if (charts.has(s)) chartRO.observe(s);
  });
}
