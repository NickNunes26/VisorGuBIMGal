import { describe, expect, it, vi } from "vitest";
import { LoadIfcUseCase, LoadQueue, ModelRegistry } from "../../../src/application/use-cases/federation";
import type { BimRendererPort, IfcParserPort } from "../../../src/application/ports";

function setup(concurrency = 1) {
  const registry = new ModelRegistry();
  let inFlight = 0;
  let maxInFlight = 0;
  const gates: Array<() => void> = [];
  const parser: IfcParserPort = {
    parseModel: vi.fn(async (modelId: string) => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise<void>((r) => gates.push(r));
      inFlight--;
      return { modelId, schema: "IFC4", units: "m" as const, elementCount: 1 };
    }),
    disposeModel: vi.fn(async () => undefined),
  };
  const renderer = { loadGeometry: vi.fn(async () => undefined), unloadGeometry: vi.fn(async () => undefined) } as unknown as BimRendererPort;
  let n = 0;
  const loader = new LoadIfcUseCase({ registry, parser, renderer, newModelId: () => `m${++n}` });
  const queue = new LoadQueue({ loader, registry }, concurrency);
  const release = async () => {
    await new Promise((r) => setTimeout(r, 0));
    gates.shift()?.();
  };
  return { registry, queue, release, parser, maxInFlight: () => maxInFlight };
}
const files = (n: number) => Array.from({ length: n }, (_, i) => new File(["x"], `f${i}.ifc`));
const statuses = (r: ModelRegistry) => r.list().map((m) => m.status);

describe("LoadQueue", () => {
  it("registra todo como queued/loading al instante y respeta la concurrencia", async () => {
    const { registry, queue, release, maxInFlight } = setup(1);
    const { ids, done } = queue.enqueue(files(3));
    expect(ids).toHaveLength(3);
    await new Promise((r) => setTimeout(r, 0));
    expect(statuses(registry)).toEqual(["loading", "queued", "queued"]);
    for (let i = 0; i < 3; i++) await release();
    await done;
    expect(statuses(registry)).toEqual(["ready", "ready", "ready"]);
    expect(maxInFlight()).toBe(1);
  });

  it("concurrency 2 corre dos a la vez", async () => {
    const { queue, release, maxInFlight } = setup(2);
    const { done } = queue.enqueue(files(4));
    for (let i = 0; i < 4; i++) await release();
    await done;
    expect(maxInFlight()).toBe(2);
  });

  it("un modelo retirado mientras espera no se carga", async () => {
    const { registry, queue, release, parser } = setup(1);
    const { ids, done } = queue.enqueue(files(2));
    registry.remove(ids[1]);
    await release();
    await done;
    expect(parser.parseModel).toHaveBeenCalledTimes(1);
  });

  it("un fallo no bloquea el resto de la cola", async () => {
    const failing = setup(1);
    (failing.parser.parseModel as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("bad"));
    const { done } = failing.queue.enqueue(files(2));
    await failing.release();
    await done;
    expect(statuses(failing.registry)).toEqual(["error", "ready"]);
  });

  it("rechaza concurrencia inválida", () => {
    expect(() => setup(0)).toThrow(RangeError);
  });
});
