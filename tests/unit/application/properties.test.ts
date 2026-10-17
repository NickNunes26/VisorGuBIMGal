import { describe, expect, it } from "vitest";
import {
  FilterByClassUseCase,
  GetElementPropertiesUseCase,
  findSpatialNodes,
} from "../../../src/application/use-cases/properties";
import type { PropertyReaderPort } from "../../../src/application/ports";
import type { SpatialNode } from "../../../src/domain/models";

const node = (id: number, type: SpatialNode["type"], children: SpatialNode[] = []): SpatialNode => ({
  ref: { modelId: "m", expressId: id },
  ifcClass: type,
  type,
  children,
});

describe("properties", () => {
  it("findSpatialNodes devuelve las plantas en orden de documento", () => {
    const tree = node(1, "IfcProject", [
      node(2, "IfcSite", [node(3, "IfcBuilding", [node(4, "IfcBuildingStorey"), node(5, "IfcBuildingStorey")])]),
    ]);
    expect(findSpatialNodes(tree, "IfcBuildingStorey").map((n) => n.ref.expressId)).toEqual([4, 5]);
  });

  it("FilterByClass deduplica por (modelId, expressId) y no mezcla modelos", async () => {
    const reader: PropertyReaderPort = {
      getSpatialTree: async () => node(1, "IfcProject"),
      getElementProperties: async () => {
        throw new Error("unused");
      },
      listElements: async ({ modelId }) => [
        { modelId, expressId: 10 },
        { modelId, expressId: 10 },
      ],
    };
    const out = await new FilterByClassUseCase(reader).execute(["a", "b"], ["IfcWall"]);
    expect(out).toEqual([
      { modelId: "a", expressId: 10 },
      { modelId: "b", expressId: 10 },
    ]);
  });

  it("FilterByClass sin clases devuelve vacío sin consultar", async () => {
    const reader = { listElements: () => Promise.reject(new Error("no debe llamarse")) } as unknown as PropertyReaderPort;
    expect(await new FilterByClassUseCase(reader).execute(["a"], [])).toEqual([]);
  });

  it("GetElementProperties impone la identidad solicitada", async () => {
    const reader = {
      getElementProperties: async () => ({
        ref: { modelId: "otro", expressId: 99, globalId: "G" },
        ifcClass: "IfcWall",
        attributes: {},
        propertySets: [],
        materials: [],
      }),
    } as unknown as PropertyReaderPort;
    const res = await new GetElementPropertiesUseCase(reader).execute({ modelId: "a", expressId: 1 });
    expect(res.ref).toEqual({ modelId: "a", expressId: 1, globalId: "G" });
  });
});
