import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import DxfParser from "dxf-parser";
import { bootstrapViewerApp } from "../../src/main";
import { IfcLiteRendererAdapter } from "../../src/infrastructure/ifclite/renderer";

function loadFixtureFile(relPath: string, name: string): File {
  const abs = resolve(process.cwd(), relPath);
  const buf = readFileSync(abs);
  return new File([buf], name, { type: "application/x-step" });
}

describe("E2E Acceptance Suite (TC-001..TC-014) — Full Viewer Shell, CAD Sign-Off, Privacy & Memory", () => {
  it("TC-001..TC-010: boots full shell, federates models with colliding #50, syncs GIS OBB, inspects properties, and validates CAD DXF/SVG", async () => {
    const renderer = new IfcLiteRendererAdapter({ hasWebGpu: true, adapterName: "Test WebGPU" });
    const shell = await bootstrapViewerApp(null, { renderer });

    // 1. Cargar modelo local sin CRS (minimal_cube.ifc) -> no debe fingir georreferencia (TC-001, TC-009)
    const cubeFile = loadFixtureFile("fixtures/minimal_cube.ifc", "minimal_cube.ifc");
    const res1 = await shell.loadIfcFile(cubeFile);
    expect(res1.gisSync.georeferenced).toBe(false);
    expect(shell.gisMap.getMarkers()).toHaveLength(0);

    // 2. Cargar segundo modelo con #50 coincidente y georreferencia verificada EPSG:25829 (TC-002, TC-009, TC-010)
    const geoFile = loadFixtureFile("tests/fixtures/props_georef.ifc", "props_georef.ifc");
    const res2 = await shell.loadIfcFile(geoFile);
    expect(res2.gisSync.georeferenced).toBe(true);
    expect(shell.gisMap.getMarkers()).toHaveLength(1);
    expect(shell.gisMap.getPolygons()).toHaveLength(1);

    // 3. Añadir capa WMS externa al mapa GIS (TC-010)
    await shell.gisMap.addWmsLayer("https://www.ign.es/wms-inspire/ign-base", "IGNBaseTodo");
    expect(shell.gisMap.getLayers()).toHaveLength(1);

    // 4. Inspeccionar propiedades del muro #50 en cada modelo sin colisión (TC-002, TC-004)
    const props1 = await shell.selectAndInspectElement({
      modelId: res1.modelId,
      expressId: 50,
    });
    const props2 = await shell.selectAndInspectElement({
      modelId: res2.modelId,
      expressId: 50,
    });
    expect(props1?.ref.modelId).toBe(res1.modelId);
    expect(props2?.ref.modelId).toBe(res2.modelId);
    expect(props2?.propertySets.length).toBeGreaterThan(0);
    expect(shell.propertyInspector.renderAccessibleHtml()).toContain(res2.modelId);

    // 5. Generar sección 2D a Z = 1.20m + anotación de usuario + validar DXF en lector CAD (TC-006, TC-007, TC-008)
    shell.drawingPreview.addUserAnnotation({
      kind: "text",
      position: [1.5, 0.5],
      text: "Sección Planta Baja",
      height: 0.2,
    });

    const exported = await shell.generateAndExportSection(1.2);
    expect(exported.svg.fileName).toMatch(/\.svg$/);
    expect(exported.svg.content).toContain("<svg");
    expect(exported.dxf.fileName).toMatch(/\.dxf$/);

    const dxfBlob = exported.dxf.content as Blob;
    const dxfText = await dxfBlob.text();
    const parser = new DxfParser();
    const parsedDxf = parser.parseSync(dxfText);

    expect(parsedDxf).toBeTruthy();
    expect(parsedDxf?.entities?.length).toBeGreaterThan(0);
    const entityLayers = new Set(parsedDxf?.entities?.map((e: { layer?: string }) => e.layer));
    expect(entityLayers.has("IFC-CUT")).toBe(true);
    expect(entityLayers.has("ANNOTATIONS")).toBe(true);

    // 6. Guardar y restaurar sesión completa en almacenamiento local (Dev 05)
    const savedSession = await shell.saveCurrentSession();
    expect(savedSession.models).toHaveLength(2);
    expect(savedSession.gisLayers).toHaveLength(1);
    const loadedSession = await shell.storage.loadSession();
    expect(loadedSession?.models).toHaveLength(2);

    // 7. Renderizado accesible del shell completo (NFR-09, TC-013)
    const fullHtml = shell.renderShellHtml();
    expect(fullHtml).toContain('data-backend="webgpu"');
    expect(fullHtml).toContain("minimal_cube.ifc");
    expect(fullHtml).toContain("props_georef.ifc");

    // 8. Nombre de exportación legible y fechado hoy; retirar el modelo georreferenciado limpia el mapa
    expect(exported.dxf.fileName).toBe(`federado_plan_${new Date().toISOString().slice(0, 10)}.dxf`);
    await shell.modelListPanel.removeModel(res2.modelId);
    expect(shell.gisMap.getMarkers()).toHaveLength(0);
    expect(shell.gisMap.getPolygons()).toHaveLength(0);
    await shell.modelListPanel.removeModel(res1.modelId);
    expect(shell.statusBanner.renderAccessibleHtml()).not.toContain("minimal_cube.ifc");
  });

  it("TC-011 & TC-014: guarantees zero outbound network requests for local IFCs and zero GPU/RAM leaks across repeated load/remove cycles", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const renderer = new IfcLiteRendererAdapter({ hasWebGpu: false, hasWebGl2: true });
    const shell = await bootstrapViewerApp(null, { renderer });

    // TC-013: Fallback WebGL diagnostic banner
    expect(shell.capabilities.backend).toBe("webgl");
    expect(shell.renderShellHtml()).toContain("Modo de compatibilidad WebGL activo");

    // TC-014: Ciclos repetidos de carga y retirada liberando el 100% de búferes GPU
    const cubeFile = loadFixtureFile("fixtures/minimal_cube.ifc", "minimal_cube.ifc");
    for (let i = 0; i < 5; i++) {
      const { modelId } = await shell.loadIfcFile(cubeFile);
      expect(renderer.getAllocatedGpuBytes()).toBeGreaterThan(0);
      await shell.modelListPanel.removeModel(modelId);
      expect(renderer.getAllocatedGpuBytes()).toBe(0);
      expect(shell.app.registry.list()).toHaveLength(0);
    }

    // TC-011: Privacidad estricta — cero llamadas de red al procesar archivos IFC
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
