import { readFileSync } from "node:fs";
import { MessageChannel } from "node:worker_threads";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../../../src/app";
import type { BimRendererPort } from "../../../src/application/ports";
import { DuplicateModelError, ModelNotFoundError } from "../../../src/domain/models";
import { InvalidIfcError } from "../../../src/infrastructure/ifclite/parser/ifclite-parser.adapter";
import { UnsupportedSectionPlaneError } from "../../../src/infrastructure/ifclite/drawing-2d";
import { WorkerCrashedError, WorkerEngineClient, serveIfclite, type PortLike, type WorkerClientOptions } from "../../../src/workers";

const open = (p: string) => new File([readFileSync(p)], p.split("/").pop()!);

/** Cliente y host conectados por un MessageChannel: mismo protocolo, structured clone y transferencia reales. */
function connect(onProgress?: WorkerClientOptions["onProgress"]) {
  const { port1, port2 } = new MessageChannel();
  const asPort = (p: typeof port1) => p as unknown as PortLike & { onerror: null };
  serveIfclite(asPort(port2));
  const client = new WorkerEngineClient(asPort(port1), { onProgress, onTerminate: () => { port1.close(); port2.close(); } });
  return client;
}

const fakeRenderer = (): BimRendererPort => ({
  init: vi.fn(async () => ({ backend: "none" as const })),
  loadGeometry: vi.fn(async () => undefined),
  unloadGeometry: vi.fn(async () => undefined),
  setModelVisible: vi.fn(),
  isolateElements: vi.fn(),
  setCameraView: vi.fn(),
  highlightElement: vi.fn(),
});

describe("Worker RPC (MessageChannel)", () => {
  it("parsea, consulta y corta a través del protocolo", async () => {
    const client = connect();
    try {
      const h = await client.parser.parseModel("m", open("tests/fixtures/props_georef.ifc"));
      expect(h).toMatchObject({ modelId: "m", schema: "IFC4", units: "m" });
      expect(h.coordinateReference?.crsId).toBe("EPSG:25829");

      const tree = await client.properties.getSpatialTree("m");
      expect(tree.type).toBe("IfcProject");
      const props = await client.properties.getElementProperties({ modelId: "m", expressId: 50 });
      expect(props.propertySets[0].name).toBe("Pset_WallCommon");
      expect(await client.properties.listElements({ modelId: "m", ifcClasses: ["IfcWall"] })).toHaveLength(2);

      const doc = await client.drawings.generateSection(["m"], { a: 0, b: 0, c: 1, d: -1.2 });
      expect(doc.layers.map((l) => l.name)).toContain("IFC-CUT");
    } finally {
      client.terminate();
    }
  });

  it("el ArrayBuffer se transfiere al worker (el hilo principal no lo retiene)", async () => {
    const { port1, port2 } = new MessageChannel();
    const seen: ArrayBuffer[] = [];
    const p1 = port1 as unknown as PortLike;
    const spy: PortLike = {
      postMessage: (m, t) => {
        seen.push((m as { buffer: ArrayBuffer }).buffer);
        (port1 as unknown as { postMessage(m: unknown, t?: unknown): void }).postMessage(m, t);
      },
      get onmessage() { return p1.onmessage; },
      set onmessage(fn) { p1.onmessage = fn; },
    };
    serveIfclite(port2 as unknown as PortLike);
    const client = new WorkerEngineClient(spy);
    await client.parser.parseModel("m", open("fixtures/minimal_cube.ifc"));
    expect(seen[0].byteLength).toBe(0); // desvinculado tras la transferencia
    client.terminate();
    port1.close(); port2.close();
  });

  it("emite progreso de parseo", async () => {
    const events: [string, string, number][] = [];
    const client = connect((id, p) => events.push([id, p.phase, p.percent]));
    await client.parser.parseModel("m", open("fixtures/minimal_cube.ifc"));
    client.terminate();
    expect(events.length).toBeGreaterThan(0);
    expect(events.every(([id]) => id === "m")).toBe(true);
  });

  it("conserva los errores tipados a través del límite del worker", async () => {
    const client = connect();
    try {
      await expect(client.properties.getSpatialTree("nope")).rejects.toBeInstanceOf(ModelNotFoundError);
      await client.parser.parseModel("m", open("fixtures/minimal_cube.ifc"));
      await expect(client.parser.parseModel("m", open("fixtures/minimal_cube.ifc"))).rejects.toBeInstanceOf(DuplicateModelError);
      await expect(client.parser.parseModel("bad", new File(["no es ifc"], "bad.ifc"))).rejects.toBeInstanceOf(InvalidIfcError);
      await expect(client.drawings.generateSection(["m"], { a: 1, b: 1, c: 0, d: 0 })).rejects.toBeInstanceOf(UnsupportedSectionPlaneError);
    } finally {
      client.terminate();
    }
  });

  it("peticiones concurrentes se correlacionan por id", async () => {
    const client = connect();
    try {
      await Promise.all([
        client.parser.parseModel("A", open("fixtures/minimal_cube.ifc")),
        client.parser.parseModel("B", open("fixtures/federated_twin.ifc")),
      ]);
      const [a, b] = await Promise.all([
        client.properties.listElements({ modelId: "A", ifcClasses: ["IfcWall"] }),
        client.properties.listElements({ modelId: "B", ifcClasses: ["IfcWall"] }),
      ]);
      expect([a[0].modelId, b[0].modelId]).toEqual(["A", "B"]);
    } finally {
      client.terminate();
    }
  });

  it("terminate rechaza las peticiones pendientes y futuras con WorkerCrashedError", async () => {
    const client = connect();
    const pending = client.parser.parseModel("m", open("fixtures/minimal_cube.ifc"));
    client.terminate();
    await expect(pending).rejects.toBeInstanceOf(WorkerCrashedError);
    await expect(client.properties.getSpatialTree("m")).rejects.toBeInstanceOf(WorkerCrashedError);
  });

  it("un error del canal (onerror) rechaza lo pendiente", async () => {
    const posted: unknown[] = [];
    const port = { postMessage: (m: unknown) => posted.push(m), onmessage: null, onerror: null as null | ((e: unknown) => void) };
    const client = new WorkerEngineClient(port as unknown as PortLike);
    const p = client.properties.getSpatialTree("m");
    port.onerror!({ message: "boom" });
    await expect(p).rejects.toThrow(/boom/);
  });
});

describe("createApp con motor en Worker", () => {
  it("el flujo completo funciona igual que en modo inline", async () => {
    const engine = connect();
    const app = createApp({ renderer: fakeRenderer(), engine, newModelId: (() => { let i = 0; return () => ["A", "B"][i++]; })() });
    const { done } = app.useCases.loadQueue.enqueue([open("fixtures/minimal_cube.ifc"), open("fixtures/federated_twin.ifc")]);
    await done;
    expect(app.registry.list().map((m) => m.status)).toEqual(["ready", "ready"]);
    expect(await app.useCases.filterByClass.execute(["A", "B"], ["IfcWall"])).toHaveLength(2);
    const doc = await app.drawings.generateSection(["A", "B"], { a: 0, b: 0, c: 1, d: -1.2 });
    expect(await app.exporter.exportToDxf(doc).text()).toContain("EOF");
    await app.useCases.removeModel.execute("A");
    await expect(app.useCases.getSpatialTree.execute("A")).rejects.toBeInstanceOf(ModelNotFoundError);
    engine.terminate();
  });
});
