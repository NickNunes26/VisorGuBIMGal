import type { DrawingDocument, DrawingEntity } from "../../domain/drawings";

/** Nombre de capa válido en DXF: mayúsculas, sin <>/\":;?*|=` , máx. 31 caracteres. */
export function sanitizeLayerName(name: string): string {
  const clean = name.toUpperCase().replace(/[<>/\\":;?*|=`,\s]/g, "_").slice(0, 31);
  return clean || "0";
}

const num = (n: number) => (Number.isFinite(n) ? String(Math.round(n * 1e6) / 1e6) : "0");

/** Un par código/valor por cada dos líneas. */
class Out {
  lines: string[] = [];
  g(code: number, value: string | number) {
    this.lines.push(String(code), typeof value === "number" ? num(value) : value);
  }
}

function polyline(o: Out, layer: string, pts: [number, number][], closed: boolean) {
  o.g(0, "POLYLINE");
  o.g(8, layer);
  o.g(66, 1);
  o.g(70, closed ? 1 : 0);
  for (const [x, y] of pts) {
    o.g(0, "VERTEX");
    o.g(8, layer);
    o.g(10, x);
    o.g(20, y);
    o.g(30, 0);
  }
  o.g(0, "SEQEND");
  o.g(8, layer);
}

function entity(o: Out, layer: string, e: DrawingEntity) {
  switch (e.kind) {
    case "line":
      if (e.points.length === 2) {
        o.g(0, "LINE");
        o.g(8, layer);
        o.g(10, e.points[0][0]);
        o.g(20, e.points[0][1]);
        o.g(30, 0);
        o.g(11, e.points[1][0]);
        o.g(21, e.points[1][1]);
        o.g(31, 0);
      } else if (e.points.length > 2) polyline(o, layer, e.points, false);
      break;
    case "polyline":
      if (e.points.length >= 2) polyline(o, layer, e.points, e.closed);
      break;
    case "polygon":
      // R12 no tiene HATCH: los anillos se emiten como polilíneas cerradas.
      for (const ring of e.rings) if (ring.length >= 3) polyline(o, layer, ring, true);
      break;
    case "text":
      o.g(0, "TEXT");
      o.g(8, layer);
      o.g(10, e.position[0]);
      o.g(20, e.position[1]);
      o.g(30, 0);
      o.g(40, e.height);
      o.g(1, e.text.replace(/[\r\n]+/g, " "));
      break;
  }
}

/** Construye el texto DXF R12 (AC1009). Los metadatos del documento se omiten: R12 no los admite de forma interoperable. */
export function buildDxfText(doc: DrawingDocument): string {
  const o = new Out();
  const layers = doc.layers.map((l) => ({ name: sanitizeLayerName(l.name), src: l }));
  const names = [...new Set(["0", ...layers.map((l) => l.name)])];

  o.g(0, "SECTION");
  o.g(2, "HEADER");
  o.g(9, "$ACADVER");
  o.g(1, "AC1009");
  o.g(0, "ENDSEC");

  o.g(0, "SECTION");
  o.g(2, "TABLES");
  o.g(0, "TABLE");
  o.g(2, "LAYER");
  o.g(70, names.length);
  names.forEach((name, i) => {
    o.g(0, "LAYER");
    o.g(2, name);
    o.g(70, 0);
    o.g(62, (i % 7) + 1);
    o.g(6, "CONTINUOUS");
  });
  o.g(0, "ENDTAB");
  o.g(0, "ENDSEC");

  o.g(0, "SECTION");
  o.g(2, "ENTITIES");
  for (const { name, src } of layers) for (const e of src.entities) entity(o, name, e);
  o.g(0, "ENDSEC");
  o.g(0, "EOF");

  return o.lines.join("\r\n") + "\r\n";
}

/** Windows-1252 simplificado: Latin-1 directo; fuera de rango -> "?". Evita escribir UTF-8 con cabecera R12. */
export function encodeWindows1252(text: string): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(text.length));
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    out[i] = c === 0x20ac ? 0x80 : c < 256 ? c : 0x3f;
  }
  return out;
}
