import { describe, expect, it } from "vitest";
import { SectionGizmoTool } from "../../../src/ui/viewer/tools";
import {
  DrawingPreviewController,
  buildDrawingExportFileName,
} from "../../../src/ui/drawings";
import type { DrawingGeneratorPort } from "../../../src/application/ports/drawing-generator.port";
import type { ExportPort } from "../../../src/application/ports/export.port";

describe("Dev 11 — SectionGizmoTool & DrawingPreviewController", () => {
  it("computes normalized section plane equations for Z-plan, X/Y sections, and flipped orientation", () => {
    const gizmo = new SectionGizmoTool();
    gizmo.setEnabled(true);
    gizmo.setRange(-5, 30);
    const state = gizmo.setElevation(1.5);

    expect(state.enabled).toBe(true);
    expect(state.plane).toEqual({ a: 0, b: 0, c: 1, d: -1.5 });

    // Clamping al rango máximo
    expect(gizmo.setElevation(99).elevationOrOffset).toBe(30);

    // Invertir orientación del plano
    gizmo.setElevation(1.2);
    const flipped = gizmo.flipDirection();
    expect(flipped.plane).toEqual({ a: 0, b: 0, c: -1, d: 1.2 });

    // Plano arbitrario normalizado
    const custom = gizmo.setCustomPlane({ a: 3, b: 4, c: 0, d: -10 });
    expect(custom.plane.a).toBeCloseTo(-0.6, 5);
    expect(custom.plane.b).toBeCloseTo(-0.8, 5);
    expect(custom.plane.d).toBeCloseTo(2.0, 5);
  });

  it("generates 2D preview, preserves user annotations across regenerations (SPEC §9.3), controls 2D zoom/pan, and prepares DXF/SVG downloads (TC-006, TC-007)", async () => {
    const generator: DrawingGeneratorPort = {
      generateSection: async (modelIds, plane) => ({
        id: `sec-${plane.d}`,
        sourceModels: modelIds,
        kind: "section",
        units: "m",
        layers: [
          {
            name: "IFC-CUT",
            entities: [
              {
                kind: "line",
                points: [
                  [0, 0],
                  [10, 0],
                ],
              },
            ],
          },
        ],
        metadata: { elevation: String(-plane.d) },
      }),
    };

    const exporter: ExportPort = {
      exportToDxf: (doc) => new Blob([`DXF:${doc.layers.length}`], { type: "application/dxf" }),
      exportToSvg: (doc) => `<svg data-layers="${doc.layers.length}"></svg>`,
    };

    const preview = new DrawingPreviewController(generator, exporter);
    preview.addUserAnnotation({
      kind: "text",
      position: [5, 2],
      text: "Cota +1.20m",
      height: 0.25,
    });

    const doc1 = await preview.generatePreview(["edificio_A"], { a: 0, b: 0, c: 1, d: -1.2 });
    expect(doc1.layers.map((l) => l.name)).toEqual(["IFC-CUT", "ANNOTATIONS"]);

    // Regenerar a otra cota conserva las anotaciones de usuario (SPEC §9.3)
    const doc2 = await preview.generatePreview(["edificio_A"], { a: 0, b: 0, c: 1, d: -2.5 });
    const annotationsLayer = doc2.layers.find((l) => l.name === "ANNOTATIONS");
    expect(annotationsLayer?.entities).toHaveLength(1);

    // Zoom y pan en la vista previa 2D
    preview.zoomBy(2);
    preview.panBy(40, -15);
    expect(preview.getViewport()).toEqual({ zoom: 2, panX: 40, panY: -15 });

    // Descargas parametrizadas DXF y SVG
    const dxfPayload = preview.exportDxfPayload("2026-10-17");
    const svgPayload = preview.exportSvgPayload("2026-10-17");

    expect(dxfPayload.fileName).toBe("edificio_A_section_2026-10-17.dxf");
    expect(svgPayload.fileName).toBe("edificio_A_section_2026-10-17.svg");
    expect(svgPayload.content).toContain('data-layers="2"');
    expect(buildDrawingExportFileName(doc2, "dxf", "2026-10-17")).toBe(
      "edificio_A_section_2026-10-17.dxf",
    );
  });
});
