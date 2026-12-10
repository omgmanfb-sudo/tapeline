// Reports, Tags tab.

import { esc } from "../../utils/dom.js";
import { cls, money } from "../../utils/money.js";
import { groupBy, stats } from "../../utils/stats.js";

/* Reports, "tags" tab. Returns the HTML and adds any charts to `later`. */
export function tagsReport(list, days, S, later) {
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
