import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { IfcliteParserAdapter } from "../../../src/infrastructure/ifclite/parser/ifclite-parser.adapter";
import { IfclitePropertyReader } from "../../../src/infrastructure/ifclite/store/ifclite-property-reader";
import { IfcliteModelStore } from "../../../src/infrastructure/ifclite/store/model-store";
import { FilterByClassUseCase } from "../../../src/application/use-cases/properties";
import { DuplicateModelError, ModelNotFoundError } from "../../../src/domain/models";

const open = (path: string) => new File([readFileSync(path)], path.split("/").pop()!);

function setup() {
  const models = new IfcliteModelStore();
  return { models, parser: new IfcliteParserAdapter(models), reader: new IfclitePropertyReader(models) };
}

describe("IFClite parser adapter (fixtures reales)", () => {
  it("parsea FIX-01: esquema, unidades y conteo, sin georreferencia", async () => {
    const { parser } = setup();
    const h = await parser.parseModel("a", open("fixtures/minimal_cube.ifc"));
    expect(h).toMatchObject({ modelId: "a", schema: "IFC4", units: "m" });
    expect(h.elementCount).toBeGreaterThan(30);
    expect(h.coordinateReference).toBeUndefined();
  });

  it("extrae IfcMapConversion + EPSG como referencia verificada (column-major)", async () => {
    const { parser } = setup();
    const h = await parser.parseModel("g", open("tests/fixtures/props_georef.ifc"));
    expect(h.coordinateReference).toMatchObject({ crsId: "EPSG:25829", confidence: "verified", source: "ifc-map-conversion" });
    expect(h.coordinateReference!.localToMap!.slice(12, 15)).toEqual([537000, 4749000, 250]);
  });

  it("modelId duplicado se rechaza; dispose libera y es idempotente", async () => {
    const { parser, models } = setup();
    await parser.parseModel("a", open("fixtures/minimal_cube.ifc"));
    await expect(parser.parseModel("a", open("fixtures/minimal_cube.ifc"))).rejects.toBeInstanceOf(DuplicateModelError);
    await parser.disposeModel("a");
    await parser.disposeModel("a");
    expect(models.size).toBe(0);
  });

  it("carga/descarga repetida no acumula modelos", async () => {
    const { parser, models } = setup();
    for (let i = 0; i < 20; i++) {
      await parser.parseModel("x", open("fixtures/minimal_cube.ifc"));
      await parser.disposeModel("x");
    }
    expect(models.size).toBe(0);
  });
});

describe("IFClite property reader", () => {
  it("devuelve el árbol Project > Site > Building > Storey > elementos", async () => {
    const { parser, reader } = setup();
    await parser.parseModel("m", open("tests/fixtures/props_georef.ifc"));
    const tree = await reader.getSpatialTree("m");
    expect(tree).toMatchObject({ type: "IfcProject", name: "Spike Project" });
    const storey = tree.children[0].children[0].children[0];
    expect(storey.type).toBe("IfcBuildingStorey");
    expect(storey.children.map((c) => [c.ref.expressId, c.ifcClass])).toEqual([
      [50, "IfcWall"],
      [80, "IfcWall"],
      [81, "IfcDoor"],
    ]);
  });

  it("lee atributos, Psets y materiales de un muro", async () => {
    const { parser, reader } = setup();
    await parser.parseModel("m", open("tests/fixtures/props_georef.ifc"));
    const p = await reader.getElementProperties({ modelId: "m", expressId: 50 });
    expect(p).toMatchObject({ ifcClass: "IfcWall", name: "Wall-01" });
    expect(p.ref.globalId).toBe("4Wall00000000000000001");
    expect(p.propertySets).toEqual([
      {
        name: "Pset_WallCommon",
        properties: [
          { name: "FireRating", value: "EI60" },
          { name: "IsExternal", value: true },
        ],
      },
    ]);
    expect(p.materials).toEqual(["Concrete"]);
  });

  it("federación: mismo expressId en dos modelos no se mezcla", async () => {
    const { parser, reader } = setup();
    await parser.parseModel("A", open("fixtures/minimal_cube.ifc"));
    await parser.parseModel("B", open("fixtures/federated_twin.ifc"));
    const refs = await new FilterByClassUseCase(reader).execute(["A", "B"], ["IfcWall"]);
    expect(refs.map((r) => `${r.modelId}:${r.expressId}`).sort()).toEqual(["A:50", "B:50"]);
  });

  it("modelo inexistente -> ModelNotFoundError", async () => {
    const { reader } = setup();
    await expect(reader.getSpatialTree("nope")).rejects.toBeInstanceOf(ModelNotFoundError);
  });
});
