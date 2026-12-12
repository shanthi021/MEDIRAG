import { esc } from "./components.js";
import { t } from "./i18n.js";

const LEVEL_X = { L1: 95, L2: 285, L3: 495, L4: 720 };

const NODE_COLORS = {
  category: { fill: "#F5F3FF", stroke: "#6D28D9", text: "#4C1D95" },
  subcategory: { fill: "#F3E8FF", stroke: "#7C3AED", text: "#4C1D95" },
  candidate: { fill: "#EDE9FE", stroke: "#6D28D9", text: "#1F2937" },
  positive: { fill: "#DCFCE7", stroke: "#16A34A", text: "#14532D" },
  denied: { fill: "#FEF3C7", stroke: "#D97706", text: "#78350F" },
  uncertain: { fill: "#F3F4F6", stroke: "#6B7280", text: "#374151" },
  conflict: { fill: "#FEE2E2", stroke: "#DC2626", text: "#7F1D1D" },
  missing: { fill: "#FAF9FF", stroke: "#D8D0EE", text: "#6B7280" }
};

const EDGE_COLORS = {
  IS_A: "#9CA3AF",
  HAS_MANIFESTATION: "#6D28D9",
  ASSOCIATED_WITH: "#7C3AED",
  DIFFERENTIATED_BY: "#D97706"
};

/**
 * Render an interactive 4-level SVG Knowledge Graph strictly in the selected language.
 */
export function renderKnowledgeGraph(container, graph, lang = "en") {
  if (!container) return;
  const nodes = graph?.nodes || [];
  const edges = graph?.edges || [];

  if (!nodes.length) {
    container.innerHTML = `<p class="empty">${esc(t("kgNoPaths", lang))}</p>`;
    return;
  }

  const levelTitles = {
    L1: t("kgLevelL1", lang),
    L2: t("kgLevelL2", lang),
    L3: t("kgLevelL3", lang),
    L4: t("kgLevelL4", lang)
  };

  const byLevel = { L1: [], L2: [], L3: [], L4: [] };
  for (const n of nodes) {
    if (byLevel[n.level]) byLevel[n.level].push(n);
  }

  const maxRows = Math.max(1, ...Object.values(byLevel).map(arr => arr.length));
  const rowGap = 58;
  const topPad = 56;
  const height = Math.max(260, topPad + maxRows * rowGap + 24);
  const width = 860;

  const coords = new Map();
  for (const level of ["L1", "L2", "L3", "L4"]) {
    const list = byLevel[level];
    const span = list.length * rowGap;
    const startY = topPad + Math.max(0, (maxRows * rowGap - span) / 2) + 20;
    list.forEach((n, idx) => {
      coords.set(n.id, { x: LEVEL_X[level], y: startY + idx * rowGap, node: n });
    });
  }

  const edgeSvg = edges
    .map(e => {
      const a = coords.get(e.source);
      const b = coords.get(e.target);
      if (!a || !b) return "";
      const color = EDGE_COLORS[e.relation] || "#94A3B8";
      const dashed = e.relation === "DIFFERENTIATED_BY" || e.relation === "ASSOCIATED_WITH" ? 'stroke-dasharray="5,4"' : "";
      const mx = (a.x + b.x) / 2;
      return `<g class="kg-edge">
        <path d="M ${a.x} ${a.y} C ${mx} ${a.y}, ${mx} ${b.y}, ${b.x} ${b.y}" fill="none" stroke="${color}" stroke-width="1.6" stroke-opacity="0.7" ${dashed}/>
        <title>${esc(a.node.label)} —[${esc(e.relation)}]→ ${esc(b.node.label)}</title>
      </g>`;
    })
    .join("");

  const headerSvg = ["L1", "L2", "L3", "L4"]
    .map(
      lvl =>
        `<text x="${LEVEL_X[lvl]}" y="24" text-anchor="middle" font-size="11" font-weight="700" fill="#475569">${esc(levelTitles[lvl])}</text>`
    )
    .join("");

  const nodeSvg = [...coords.values()]
    .map(({ x, y, node }) => {
      const style = NODE_COLORS[node.status] || NODE_COLORS.missing;
      const text = node.label;
      const short = text.length > 21 ? text.slice(0, 19) + "…" : text;
      const boxW = node.level === "L4" ? 164 : 148;
      const boxH = 36;
      return `<g class="kg-node" data-node-id="${esc(node.id)}" tabindex="0" role="button" aria-label="${esc(node.level + " " + text)}">
        <rect x="${x - boxW / 2}" y="${y - boxH / 2}" width="${boxW}" height="${boxH}" rx="9" fill="${style.fill}" stroke="${style.stroke}" stroke-width="1.7"/>
        <text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11.5" font-weight="600" fill="${style.text}">${esc(short)}</text>
      </g>`;
    })
    .join("");

  container.innerHTML = `
    <div class="kg-legend">
      <span class="kg-chip"><i style="background:#16A34A"></i>${esc(t("kgPositive", lang))}</span>
      <span class="kg-chip"><i style="background:#D97706"></i>${esc(t("kgDenied", lang))}</span>
      <span class="kg-chip"><i style="background:#DC2626"></i>${esc(t("kgConflict", lang))}</span>
      <span class="kg-chip"><i style="background:#9CA3AF"></i>${esc(t("kgMissing", lang))}</span>
      <span class="kg-chip"><i style="background:#6D28D9"></i>${esc(t("kgCandidate", lang))}</span>
      <span class="kg-chip"><i style="background:#7C3AED"></i>${esc(t("kgSubcat", lang))}</span>
    </div>
    <div class="kg-scroll">
      <svg class="kg-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(t("knowledgeGraph", lang))}">
        ${headerSvg}
        ${edgeSvg}
        ${nodeSvg}
      </svg>
    </div>
    <div class="kg-inspector hint" id="kgInspector">${esc(t("kgInspectPrompt", lang))}</div>
  `;

  const inspector = container.querySelector("#kgInspector");
  container.querySelectorAll(".kg-node").forEach(el => {
    const inspect = () => {
      const id = el.dataset.nodeId;
      const node = nodes.find(n => n.id === id);
      if (!node || !inspector) return;
      const connected = edges
        .filter(e => e.source === id || e.target === id)
        .map(e => {
          const otherId = e.source === id ? e.target : e.source;
          const other = nodes.find(n => n.id === otherId);
          return `${e.relation} → ${other?.label || otherId}`;
        });
      inspector.innerHTML = `<strong>${esc(node.level)} · ${esc(node.label)}</strong> · ${esc(t("kgStatusLabel", lang))} <span class="pill ${esc(
        node.status
      )}">${esc(node.status)}</span>${
        connected.length ? `<div class="muted" style="margin-top:4px">${esc(t("kgLinksLabel", lang))} ${esc(connected.slice(0, 6).join(" | "))}</div>` : ""
      }`;
    };
    el.addEventListener("click", inspect);
    el.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        inspect();
      }
    });
  });
}
