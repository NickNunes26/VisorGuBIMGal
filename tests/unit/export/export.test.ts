import { describe, expect, it } from "vitest";
import DxfParser from "dxf-parser";
import {
  DrawingExporter,
  buildDxfText,
  buildSvg,
  encodeWindows1252,
  exportFileName,
  sanitizeLayerName,
} from "../../../src/infrastructure/export";
import type { DrawingDocument } from "../../../src/domain/drawings";

const doc: DrawingDocument = {
  id: "d1",
  sourceModels: ["m1"],
  kind: "section",
  units: "m",
  metadata: { title: "A&B <test>" },
  layers: [
    { name: "IFC-CUT", entities: [{ kind: "polyline", points: [[0, 0], [4, 0], [4, 3]], closed: true }] },
    { name: "IFC-PROJECTION", entities: [{ kind: "line", points: [[0, 0], [4, 3]] }] },
    { name: "IFC-HATCH", entities: [{ kind: "polygon", rings: [[[0, 0], [4, 0], [4, 3]]] }] },
    { name: "ANNOTATIONS", entities: [{ kind: "text", position: [1, 1], text: "Cañón ñ", height: 0.25 }] },
  ],
};

describe("DXF", () => {
  const text = buildDxfText(doc);

  it("tiene secciones HEADER/TABLES/ENTITIES y EOF", () => {
    const lines = text.split("\r\n");
    expect(lines.slice(0, 4)).toEqual(["0", "SECTION", "2", "HEADER"]);
    for (const s of ["TABLES", "ENTITIES"]) expect(text).toContain(`2\r\n${s}`);
    expect(lines.filter(Boolean).slice(-2)).toEqual(["0", "EOF"]);
  });

  it("es legible por dxf-parser con las capas y entidades esperadas", () => {
    const parsed = new DxfParser().parseSync(text)!;
    expect(Object.keys(parsed.tables.layer.layers)).toEqual(
      expect.arrayContaining(["IFC-CUT", "IFC-PROJECTION", "IFC-HATCH", "ANNOTATIONS"]),
    );
    const types = parsed.entities.map((e) => e.type);
    expect(types).toEqual(expect.arrayContaining(["LINE", "POLYLINE", "TEXT"]));
    const cut = parsed.entities.find((e) => e.layer === "IFC-CUT") as unknown as { shape?: boolean; vertices: unknown[] };
    expect(cut.vertices).toHaveLength(3);
    expect(cut.shape).toBe(true);
  });

  it("sanea nombres de capa", () => {
    expect(sanitizeLayerName("muros/ext: 1")).toBe("MUROS_EXT__1");
    expect(sanitizeLayerName("")).toBe("0");
  });

  it("codifica en Windows-1252 (ñ = 0xF1), no UTF-8", async () => {
    const bytes = encodeWindows1252("ñ€漢");
    expect([...bytes]).toEqual([0xf1, 0x80, 0x3f]);
    const blob = new DrawingExporter().exportToDxf(doc);
    expect(blob.type).toBe("application/dxf");
    expect(blob.size).toBe(text.length); // un byte por carácter
  });
});

describe("SVG", () => {
  const svg = buildSvg(doc);

  it("es XML bien formado con un grupo por capa y Y invertida", () => {
    expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    for (const l of doc.layers) expect(svg).toContain(`<g id="${l.name}"`);
    expect(svg).toContain("4,-3"); // y=3 -> -3
  });

  it("escapa metadatos y texto", () => {
    expect(svg).toContain("A&amp;B &lt;test&gt;");
    expect(svg).not.toContain("<test>");
  });

  it("documento vacío no produce NaN", () => {
    expect(buildSvg({ ...doc, layers: [] })).not.toContain("NaN");
  });
});

describe("exportFileName", () => {
  it("parametriza modelo, tipo y fecha", () => {
    expect(exportFileName("Torre Norte.ifc", "section", "dxf", new Date("2026-10-17T10:00:00Z"))).toBe(
      "Torre_Norte_seccion_2026-10-17.dxf",
    );
  });
});
