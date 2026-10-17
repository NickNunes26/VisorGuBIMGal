import { describe, expect, it } from "vitest";
import { VirtualizedSpatialTree, StatusBannerComponent } from "../../../src/ui/components";
import {
  ModelListPanelController,
  PropertyInspectorPanelController,
} from "../../../src/ui/panels";
import {
  LoadIfcUseCase,
  ModelRegistry,
  RemoveModelUseCase,
  ToggleVisibilityUseCase,
} from "../../../src/application/use-cases/federation";
import { GetElementPropertiesUseCase } from "../../../src/application/use-cases/properties";
import type { SpatialNode } from "../../../src/domain/models";
import type { BimRendererPort, IfcParserPort, PropertyReaderPort } from "../../../src/application/ports";

describe("Dev 10 — VirtualizedSpatialTree, ModelListPanel & PropertyInspectorPanel", () => {
  it("virtualizes large spatial trees and slices only visible rows for the viewport (NFR-07, NFR-09)", () => {
    const children: SpatialNode[] = Array.from({ length: 2000 }, (_, i) => ({
      ref: { modelId: "m1", expressId: 100 + i },
      ifcClass: i % 2 === 0 ? "IfcWall" : "IfcDoor",
      name: `Element-${i}`,
      type: "element",
      children: [],
    }));

    const root: SpatialNode = {
      ref: { modelId: "m1", expressId: 1 },
      ifcClass: "IfcProject",
      name: "Proyecto Hospital",
      type: "IfcProject",
      children,
    };

    const tree = new VirtualizedSpatialTree(25, 2);
    tree.setRoots([root]);

    const slice = tree.getViewportSlice(500, 100);
    expect(slice.totalRows).toBe(2001);
    expect(slice.totalHeightPx).toBe(2001 * 25);
    expect(slice.visibleRows.length).toBeLessThanOrEqual(8);
    expect(slice.startIndex).toBe(18);

    const html = tree.renderAccessibleHtml(0, 50);
    expect(html).toContain('role="tree"');
    expect(html).toContain('role="treeitem"');
    expect(html).toContain("Proyecto Hospital");

    // Filtrado por clase IFC
    tree.setClassFilter(["IfcDoor"]);
    const filteredSlice = tree.getViewportSlice(0, 200);
    expect(filteredSlice.totalRows).toBe(1001); // 1 root + 1000 doors
  });

  it("manages model list lifecycle, visibility, color, and resilient error alerts (TC-003, TC-005)", async () => {
    const registry = new ModelRegistry();
    const parser: IfcParserPort = {
      parseModel: async (id, file) => {
        if (file.name.includes("corrupt")) throw new Error("Header ISO-10303-21 ausente");
        return { modelId: id, schema: "IFC4", units: "m", elementCount: 42 };
      },
      disposeModel: async () => {},
    };
    const renderer: BimRendererPort = {
      init: async () => ({ backend: "webgpu" }),
      loadGeometry: async () => {},
      unloadGeometry: async () => {},
      setModelVisible: () => {},
      isolateElements: () => {},
      setCameraView: () => {},
      highlightElement: () => {},
    };

    let seq = 0;
    const banner = new StatusBannerComponent();
    const panel = new ModelListPanelController({
      registry,
      loadIfc: new LoadIfcUseCase({
        registry,
        parser,
        renderer,
        newModelId: () => `mod-${++seq}`,
      }),
      removeModel: new RemoveModelUseCase({ registry, parser, renderer }),
      toggleVisibility: new ToggleVisibilityUseCase({ registry, renderer }),
      statusBanner: banner,
    });

    const id1 = await panel.openModelFile(new File(["data"], "estructura.ifc"));
    expect(panel.getModels()).toHaveLength(1);
    expect(banner.list()).toHaveLength(0);

    panel.setModelColor(id1, "#ef4444");
    const toggled = panel.toggleModelVisibility(id1);
    expect(toggled.visible).toBe(false);
    expect(toggled.color).toBe("#ef4444");

    // Carga de un IFC inválido no rompe el modelo ya cargado (NFR-04, TC-005)
    await panel.openModelFile(new File(["bad"], "corrupt.ifc"));
    expect(panel.getModels()).toHaveLength(2);
    expect(banner.renderAccessibleHtml()).toContain('role="alert"');
    expect(banner.renderAccessibleHtml()).toContain("Header ISO-10303-21 ausente");

    await panel.removeModel(id1);
    expect(panel.getModels()).toHaveLength(1);
  });

  it("inspects element properties and renders accessible PropertySets table (TC-004)", async () => {
    const registry = new ModelRegistry();
    registry.add({
      id: "m-prop",
      fileName: "arquitectura.ifc",
      status: "ready",
      visible: true,
      units: "m",
    });

    const reader: PropertyReaderPort = {
      getSpatialTree: async () => {
        throw new Error("not used");
      },
      listElements: async () => [],
      getElementProperties: async (ref) => ({
        ref: { ...ref, globalId: "2O2Fr$t4X7Zf8NOew3FLOH" },
        ifcClass: "IfcWallStandardCase",
        name: "Muro Exterior 30cm",
        attributes: { Description: "Cerramiento fachada", Tag: "W-101" },
        propertySets: [
          {
            name: "Pset_WallCommon",
            properties: [
              { name: "IsExternal", value: true },
              { name: "ThermalTransmittance", value: 0.28, unit: "W/(m2·K)" },
            ],
          },
        ],
        materials: ["Hormigón Armado HA-25", "Aislamiento XPS"],
      }),
    };

    const inspector = new PropertyInspectorPanelController(
      new GetElementPropertiesUseCase(reader),
    );

    const props = await inspector.inspectElement({ modelId: "m-prop", expressId: 50 });
    expect(props?.ifcClass).toBe("IfcWallStandardCase");

    const html = inspector.renderAccessibleHtml();
    expect(html).toContain("2O2Fr$t4X7Zf8NOew3FLOH");
    expect(html).toContain("Pset_WallCommon");
    expect(html).toContain("Hormigón Armado HA-25");
  });
});
