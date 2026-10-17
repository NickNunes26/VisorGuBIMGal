import { readFileSync } from "node:fs";
import { mkdirSync } from "node:fs";
import { Worker } from "node:worker_threads";
import { build } from "esbuild";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { WorkerEngineClient, type PortLike } from "../../../src/workers";

const OUT = "node_modules/.cache/visorbim-test/worker.mjs";
let worker: Worker;
let client: WorkerEngineClient;

/** Adapta worker_threads.Worker a PortLike (onmessage recibe { data }). */
function adapt(w: Worker): PortLike & { onerror: ((e: unknown) => void) | null } {
  const port = {
    postMessage: (m: unknown, t?: Transferable[]) => w.postMessage(m, t as never),
    onmessage: null as PortLike["onmessage"],
    onerror: null as ((e: unknown) => void) | null,
  };
  w.on("message", (data) => port.onmessage?.({ data }));
  w.on("error", (e) => port.onerror?.(e));
  return port;
}

/** IFC sintético con N muros para que el parseo dure lo suficiente como para medir el bloqueo. */
function bigIfc(walls: number): File {
  const base = readFileSync("fixtures/minimal_cube.ifc", "utf8");
  const extra: string[] = [];
  const ids: number[] = [];
  for (let i = 0; i < walls; i++) {
    const id = 1000 + i;
    ids.push(id);
    extra.push(`#${id}=IFCWALL('W${String(i).padStart(21, "0")}',#2,'Wall-${i}',$,$,#51,#60,$,$);`);
  }
  extra.push(`#999=IFCRELCONTAINEDINSPATIALSTRUCTURE('5RelContainedBIG0000001',#2,$,$,(${ids.map((i) => `#${i}`).join(",")}),#40);`);
  return new File([base.replace("ENDSEC;\nEND-ISO", extra.join("\n") + "\nENDSEC;\nEND-ISO").replace("ENDSEC;\r\nEND-ISO", extra.join("\n") + "\nENDSEC;\r\nEND-ISO")], "big.ifc");
}

beforeAll(async () => {
  mkdirSync("node_modules/.cache/visorbim-test", { recursive: true });
  await build({
    entryPoints: ["tests/integration/workers/node-worker-entry.ts"],
    outfile: OUT,
    bundle: true,
    format: "esm",
    platform: "node",
    packages: "external", // @ifc-lite/* se resuelve desde node_modules (incluye su WASM)
    logLevel: "silent",
  });
  worker = new Worker(new URL(`../../../${OUT}`, import.meta.url));
  client = new WorkerEngineClient(adapt(worker), { onTerminate: () => void worker.terminate() });
});

afterAll(() => client.terminate());

describe("Worker real (worker_threads)", () => {
  it("parsea y consulta en un hilo distinto", async () => {
    const h = await client.parser.parseModel("m", new File([readFileSync("fixtures/minimal_cube.ifc")], "a.ifc"));
    expect(h.schema).toBe("IFC4");
    const refs = await client.properties.listElements({ modelId: "m", ifcClasses: ["IfcWall"] });
    expect(refs).toEqual([{ modelId: "m", expressId: 50, globalId: "4Wall00000000000000001" }]);
    const doc = await client.drawings.generateSection(["m"], { a: 0, b: 0, c: 1, d: -1.2 });
    expect(doc.layers.map((l) => l.name)).toContain("IFC-HATCH");
  });

  it("el hilo principal sigue respondiendo mientras el worker parsea un IFC grande", async () => {
    const file = bigIfc(40000);
    let ticks = 0;
    let last = performance.now();
    let maxGap = 0;
    const timer = setInterval(() => {
      const now = performance.now();
      maxGap = Math.max(maxGap, now - last);
      last = now;
      ticks++;
    }, 5);

    const t0 = performance.now();
    const handle = await client.parser.parseModel("big", file);
    const parseMs = performance.now() - t0;
    clearInterval(timer);

    expect(handle.elementCount).toBeGreaterThan(40000);
    // Si el parseo bloqueara este hilo no habría ticks durante él.
    expect(ticks).toBeGreaterThan(Math.min(5, parseMs / 50));
    expect(maxGap).toBeLessThan(Math.max(250, parseMs / 2));
    console.info(`[worker] parse ${handle.elementCount} entidades: ${parseMs.toFixed(0)} ms, ticks=${ticks}, maxGap=${maxGap.toFixed(0)} ms`);
  }, 60_000);
});
