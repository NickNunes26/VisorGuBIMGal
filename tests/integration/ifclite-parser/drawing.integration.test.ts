import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import DxfParser from "dxf-parser";
import { IfcliteParserAdapter } from "../../../src/infrastructure/ifclite/parser/ifclite-parser.adapter";
import { IfcliteModelStore } from "../../../src/infrastructure/ifclite/store/model-store";
import {
  IfcliteDrawingGenerator,
  StoreMeshProvider,
  UnsupportedSectionPlaneError,
  toAxisSection,
} from "../../../src/infrastructure/ifclite/drawing-2d";
import { DrawingExporter } from "../../../src/infrastructure/export";

async function setup() {
  const models = new IfcliteModelStore();
  const parser = new IfcliteParserAdapter(models);
  await parser.parseModel("A", new File([readFileSync("fixtures/minimal_cube.ifc")], "a.ifc"));
  await parser.parseModel("B", new File([readFileSync("fixtures/federated_twin.ifc")], "b.ifc"));
  return { models, gen: new IfcliteDrawingGenerator(new StoreMeshProvider(models)) };
}

describe("toAxisSection", () => {
  it("convierte planos axiales y respeta el signo", () => {
    expect(toAxisSection({ a: 0, b: 0, c: 1, d: -1.2 })).toEqual({ axis: "y", position: 1.2, flipped: false });
    expect(toAxisSection({ a: -1, b: 0, c: 0, d: 2 })).toEqual({ axis: "x", position: 2, flipped: true });
    // y_IFC = 0.15  ->  z_mundo = -0.15
    expect(toAxisSection({ a: 0, b: 1, c: 0, d: -0.15 })).toEqual({ axis: "z", position: -0.15, flipped: true });
  });
  it("rechaza planos oblicuos o no finitos", () => {
    expect(() => toAxisSection({ a: 1, b: 1, c: 0, d: 0 })).toThrow(UnsupportedSectionPlaneError);
    expect(() => toAxisSection({ a: 0, b: 0, c: 0, d: 0 })).toThrow(UnsupportedSectionPlaneError);
    expect(() => toAxisSection({ a: NaN, b: 0, c: 1, d: 0 })).toThrow(UnsupportedSectionPlaneError);
  });
});

describe("IfcliteDrawingGenerator (SPK-T03/T04 reales)", () => {
  it("planta a Z=1.20 produce corte con el muro 5.0 x 0.3 m", async () => {
    const { gen } = await setup();
    const doc = await gen.generateSection(["A"], { a: 0, b: 0, c: 1, d: -1.2 });
    expect(doc).toMatchObject({ kind: "plan", units: "m", sourceModels: ["A"] });
    const names = doc.layers.map((l) => l.name);
    expect(names).toEqual(expect.arrayContaining(["IFC-CUT", "IFC-HATCH"]));

    const hatch = doc.layers.find((l) => l.name === "IFC-HATCH")!.entities[0];
    expect(hatch.kind).toBe("polygon");
    const xs = (hatch as { rings: [number, number][][] }).rings[0].map((p) => p[0]);
    const ys = (hatch as { rings: [number, number][][] }).rings[0].map((p) => p[1]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(5, 3);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(0.3, 3);
  });

  it("corte por encima del muro (Z=10) no genera polígonos de corte", async () => {
    const { gen } = await setup();
    const doc = await gen.generateSection(["A"], { a: 0, b: 0, c: 1, d: -10 });
    expect(doc.layers.find((l) => l.name === "IFC-HATCH")).toBeUndefined();
  });

  it("federado A+B: acumula entidades de ambos modelos", async () => {
    const { gen } = await setup();
    const one = await gen.generateSection(["A"], { a: 0, b: 0, c: 1, d: -1.2 });
    const both = await gen.generateSection(["A", "B"], { a: 0, b: 0, c: 1, d: -1.2 });
    const count = (d: typeof one) => d.layers.find((l) => l.name === "IFC-HATCH")!.entities.length;
    expect(count(both)).toBe(count(one) * 2);
    expect(both.metadata.models).toBe("A,B");
  });

  it("el resultado se exporta a DXF/SVG válidos de extremo a extremo", async () => {
    const { gen } = await setup();
    const doc = await gen.generateSection(["A"], { a: 0, b: 0, c: 1, d: -1.2 });
    const exporter = new DrawingExporter();
    const dxf = await exporter.exportToDxf(doc).text();
    const parsed = new DxfParser().parseSync(dxf)!;
    expect(parsed.entities.length).toBeGreaterThan(0);
    expect(exporter.exportToSvg(doc)).toContain('<g id="IFC-CUT"');
  });

  it("rechaza plano oblicuo y lista de modelos vacía", async () => {
    const { gen } = await setup();
    await expect(gen.generateSection(["A"], { a: 1, b: 1, c: 0, d: 0 })).rejects.toBeInstanceOf(UnsupportedSectionPlaneError);
    await expect(gen.generateSection([], { a: 0, b: 0, c: 1, d: 0 })).rejects.toThrow();
  });
});
