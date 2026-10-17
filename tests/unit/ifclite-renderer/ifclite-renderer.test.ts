import { describe, expect, it } from "vitest";
import {
  IfcLiteRendererAdapter,
  applyRelativeToCenterF32,
} from "../../../src/infrastructure/ifclite/renderer";
import { renderRendererDiagnosticsHtml } from "../../../src/ui/viewer";

describe("Dev 02 — IfcLiteRendererAdapter, WebGPU/WebGL fallback diagnostics & RTC jitter mitigation", () => {
  it("detects WebGPU, WebGL fallback, and non-GPU environments with accessible diagnostic screens (NFR-03, TC-013)", async () => {
    const fakeCanvas = {} as HTMLCanvasElement;

    const webgpuRenderer = new IfcLiteRendererAdapter({
      hasWebGpu: true,
      adapterName: "NVIDIA RTX",
    });
    const capGpu = await webgpuRenderer.init(fakeCanvas);
    expect(capGpu.backend).toBe("webgpu");
    expect(renderRendererDiagnosticsHtml(capGpu)).toContain('data-backend="webgpu"');

    const webglRenderer = new IfcLiteRendererAdapter({
      hasWebGpu: false,
      hasWebGl2: true,
    });
    const capGl = await webglRenderer.init(fakeCanvas);
    expect(capGl.backend).toBe("webgl");
    expect(renderRendererDiagnosticsHtml(capGl)).toContain("Modo de compatibilidad WebGL activo");

    const noGpuRenderer = new IfcLiteRendererAdapter({
      hasWebGpu: false,
      hasWebGl2: false,
    });
    const capNone = await noGpuRenderer.init(fakeCanvas);
    expect(capNone.backend).toBe("none");
    const alertHtml = renderRendererDiagnosticsHtml(capNone);
    expect(alertHtml).toContain('role="alert"');
    expect(alertHtml).toContain("Aceleración gráfica 3D no disponible");
  });

  it("manages federated model geometry lifecycle, GPU buffer allocation/deallocation, visibility, isolation, and camera views (TC-003, TC-014)", async () => {
    const renderer = new IfcLiteRendererAdapter({ hasWebGpu: true });
    await renderer.init({} as HTMLCanvasElement);

    await renderer.loadGeometry("mod-1", {
      modelId: "mod-1",
      schema: "IFC4",
      units: "m",
      elementCount: 25,
    });
    expect(renderer.getLoadedModelIds()).toEqual(["mod-1"]);
    // Sin teselado todavía: no se inventa geometría
    expect(renderer.getAllocatedGpuBytes()).toBe(0);

    // Subida de búferes de malla teselada con centrado RTC (RSK-01, RSK-06)
    const meshRecord = renderer.uploadModelMeshBuffers(
      "mod-1",
      new Float64Array([500000, 4700000, 10, 500010, 4700000, 10, 500005, 4700010, 10]),
      new Uint32Array([0, 1, 2]),
      new Uint32Array([50, 50, 50]),
    );
    expect(meshRecord.byteLength).toBe(9 * 4 + 3 * 4 + 3 * 4);
    expect(renderer.getAllocatedGpuBytes()).toBe(meshRecord.byteLength);

    renderer.setModelVisible("mod-1", false);
    expect(renderer.getLoadedModelState("mod-1")?.visible).toBe(false);

    renderer.isolateElements([{ modelId: "mod-1", expressId: 50 }]);
    expect(renderer.isElementIsolated({ modelId: "mod-1", expressId: 50 })).toBe(true);
    expect(renderer.isElementIsolated({ modelId: "mod-1", expressId: 51 })).toBe(false);
    renderer.isolateElements(null);
    expect(renderer.isElementIsolated({ modelId: "mod-1", expressId: 51 })).toBe(true);

    renderer.setCameraView("top");
    expect(renderer.getCameraView()).toBe("top");

    renderer.highlightElement({ modelId: "mod-1", expressId: 50 });
    await renderer.unloadGeometry("mod-1");
    expect(renderer.getLoadedModelIds()).toHaveLength(0);
    expect(renderer.getAllocatedGpuBytes()).toBe(0);
    expect(renderer.getHighlightedElement()).toBeNull();
  });

  it("applies Relative-To-Center (RTC) offset in f64 before converting to Float32Array to prevent UTM vertex jitter (RSK-01)", () => {
    const utmVerticesF64 = new Float64Array([
      548120.125, 4747230.5, 10.0,
      548130.125, 4747230.5, 10.0,
    ]);

    const { rtcOffset, centeredVerticesF32 } = applyRelativeToCenterF32(utmVerticesF64);
    expect(rtcOffset[0]).toBeCloseTo(548125.125, 6);
    expect(rtcOffset[1]).toBeCloseTo(4747230.5, 6);
    expect(rtcOffset[2]).toBeCloseTo(10.0, 6);

    expect(centeredVerticesF32[0]).toBeCloseTo(-5.0, 6);
    expect(centeredVerticesF32[3]).toBeCloseTo(5.0, 6);
  });

  it("renders the uploaded mesh (not placeholder geometry) and highlights the real element onto the canvas", async () => {
    const ops: string[] = [];
    const mockCtx2d = {
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      font: "",
      fillRect: () => ops.push("fillRect"),
      beginPath: () => ops.push("beginPath"),
      moveTo: () => {},
      lineTo: () => {},
      closePath: () => {},
      stroke: () => ops.push(`stroke:${mockCtx2d.strokeStyle}`),
      fill: () => ops.push("fill"),
      fillText: (text: string) => ops.push(`text:${text}`),
    };
    const mockCanvas = {
      width: 300,
      height: 150,
      clientWidth: 800,
      clientHeight: 480,
      getContext: (type: string) => (type === "2d" ? mockCtx2d : null),
    } as unknown as HTMLCanvasElement;

    const renderer = new IfcLiteRendererAdapter({ hasWebGpu: true });
    await renderer.init(mockCanvas);
    expect(renderer.getFrameCount()).toBe(1);
    expect(ops).toContain("fillRect");
    // El búfer del canvas sigue a su tamaño CSS (no queda en 300x150 estirado)
    expect([mockCanvas.width, mockCanvas.height]).toEqual([800, 480]);

    await renderer.loadGeometry("mod-canvas", {
      modelId: "mod-canvas",
      schema: "IFC4",
      units: "m",
      elementCount: 3,
    });
    expect(renderer.getFrameCount()).toBe(2);
    expect(ops).not.toContain("fill");

    // Muro 5 x 0.3 x 3 (dos caras) del elemento #50, en coordenadas UTM
    renderer.uploadModelMeshBuffers(
      "mod-canvas",
      new Float64Array([
        500000, 4700000, 0, 500005, 4700000, 0, 500005, 4700000, 3, 500000, 4700000, 3,
        500000, 4700000.3, 0, 500005, 4700000.3, 0, 500005, 4700000.3, 3, 500000, 4700000.3, 3,
      ]),
      new Uint32Array([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]),
      new Uint32Array([50, 50, 50, 50, 50, 50, 50, 50]),
    );
    expect(ops).toContain("fill");
    expect(ops.some((o) => o.includes("4 triángulos"))).toBe(true);

    ops.length = 0;
    renderer.highlightElement({ modelId: "mod-canvas", expressId: 999 });
    expect(ops).not.toContain("stroke:#fbbf24");

    ops.length = 0;
    renderer.highlightElement({ modelId: "mod-canvas", expressId: 50 });
    expect(ops).toContain("stroke:#fbbf24");
    expect(ops.some((o) => o.includes("Seleccionado: mod-canvas #50"))).toBe(true);
  });
});
