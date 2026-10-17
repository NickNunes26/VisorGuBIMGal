import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../../../src/app";
import type { BimRendererPort } from "../../../src/application/ports";

const fakeRenderer = (): BimRendererPort => ({
  init: vi.fn(async () => ({ backend: "none" as const })),
  loadGeometry: vi.fn(async () => undefined),
  unloadGeometry: vi.fn(async () => undefined),
  setModelVisible: vi.fn(),
  isolateElements: vi.fn(),
  setCameraView: vi.fn(),
  highlightElement: vi.fn(),
});
const open = (p: string) => new File([readFileSync(p)], p.split("/").pop()!);

describe("composition root: flujo completo con IFC reales", () => {
  it("carga A+B en cola, consulta, corta, exporta y retira", async () => {
    const renderer = fakeRenderer();
    const app = createApp({ renderer, newModelId: (() => { let i = 0; return () => ["A", "B"][i++]; })() });

    const { ids, done } = app.useCases.loadQueue.enqueue([open("fixtures/minimal_cube.ifc"), open("fixtures/federated_twin.ifc")]);
    expect(ids).toEqual(["A", "B"]);
    await done;
    expect(app.registry.list().map((m) => [m.id, m.status, m.units])).toEqual([["A", "ready", "m"], ["B", "ready", "m"]]);

    const walls = await app.useCases.filterByClass.execute(["A", "B"], ["IfcWall"]);
    expect(walls).toHaveLength(2);
    const tree = await app.useCases.getSpatialTree.execute("A");
    expect(tree.type).toBe("IfcProject");

    const doc = await app.drawings.generateSection(["A", "B"], { a: 0, b: 0, c: 1, d: -1.2 });
    expect(doc.layers.map((l) => l.name)).toContain("IFC-CUT");
    expect(await app.exporter.exportToDxf(doc).text()).toContain("EOF");

    app.useCases.isolateElements.execute(walls);
    expect(renderer.isolateElements).toHaveBeenCalledWith(walls);

    await app.useCases.removeModel.execute("A");
    expect(app.registry.has("A")).toBe(false);
    await expect(app.useCases.getSpatialTree.execute("A")).rejects.toThrow(/not found/);
    // B sigue disponible tras retirar A
    expect((await app.useCases.getSpatialTree.execute("B")).type).toBe("IfcProject");
  });

  it("un IFC corrupto queda en error y no impide cargar los demás", async () => {
    const app = createApp({ renderer: fakeRenderer() });
    const bad = new File(["esto no es un IFC"], "bad.ifc");
    const { ids, done } = app.useCases.loadQueue.enqueue([bad, open("fixtures/minimal_cube.ifc")]);
    await done;
    const [b, g] = ids.map((id) => app.registry.get(id));
    expect(g.status).toBe("ready");
    expect(b.status).toBe("error");
    expect(b.errorMessage).toMatch(/Not a valid IFC/);
  });
});
