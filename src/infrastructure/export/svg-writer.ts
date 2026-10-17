import type { DrawingDocument, DrawingEntity } from "../../domain/drawings";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const LAYER_STYLE: Record<string, { stroke: string; width: number; dash?: string }> = {
  "IFC-CUT": { stroke: "#000000", width: 1.5 },
  "IFC-PROJECTION": { stroke: "#444444", width: 0.5 },
  "IFC-HIDDEN": { stroke: "#888888", width: 0.35, dash: "4 2" },
  "IFC-HATCH": { stroke: "#999999", width: 0.25 },
  ANNOTATIONS: { stroke: "#0055aa", width: 0.5 },
};

function* points(e: DrawingEntity): Generator<[number, number]> {
  if (e.kind === "text") yield e.position;
  else if (e.kind === "polygon") for (const r of e.rings) yield* r;
  else yield* e.points;
}

const n = (v: number) => String(Math.round(v * 1e4) / 1e4);
// El eje Y de dibujo apunta arriba; en SVG apunta abajo.
const pt = ([x, y]: [number, number]) => `${n(x)},${n(-y)}`;

function shape(e: DrawingEntity): string {
  switch (e.kind) {
    case "line":
    case "polyline": {
      if (e.points.length < 2) return "";
      const closed = e.kind === "polyline" && e.closed;
      return `<${closed ? "polygon" : "polyline"} points="${e.points.map(pt).join(" ")}" fill="none"/>`;
    }
    case "polygon": {
      const d = e.rings.map((r) => `M${r.map(pt).join(" L")} Z`).join(" ");
      return `<path d="${d}" fill="#cccccc" fill-opacity="0.4" fill-rule="evenodd"/>`;
    }
    case "text":
      return `<text x="${n(e.position[0])}" y="${n(-e.position[1])}" font-size="${n(e.height)}" stroke="none" fill="#000">${esc(e.text)}</text>`;
  }
}

export function buildSvg(doc: DrawingDocument): string {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const layer of doc.layers)
    for (const e of layer.entities)
      for (const [x, y] of points(e)) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
  if (!Number.isFinite(minX)) [minX, minY, maxX, maxY] = [0, 0, 1, 1];
  const pad = Math.max(maxX - minX, maxY - minY) * 0.02 || 0.5;
  const vb = [minX - pad, -(maxY + pad), maxX - minX + 2 * pad, maxY - minY + 2 * pad].map(n).join(" ");

  const meta = Object.entries({ ...doc.metadata, units: doc.units, kind: doc.kind, ...(doc.crsId ? { crs: doc.crsId } : {}) })
    .map(([k, v]) => `data-${k.replace(/[^a-z0-9-]/gi, "-").toLowerCase()}="${esc(v)}"`)
    .join(" ");

  const groups = doc.layers
    .map((l) => {
      const s = LAYER_STYLE[l.name] ?? { stroke: "#222222", width: 0.5 };
      const body = l.entities.map(shape).filter(Boolean).join("\n    ");
      return `  <g id="${esc(l.name)}" stroke="${s.stroke}" stroke-width="${s.width}" vector-effect="non-scaling-stroke"${s.dash ? ` stroke-dasharray="${s.dash}"` : ""}>\n    ${body}\n  </g>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" ${meta}>\n${groups}\n</svg>\n`;
}
