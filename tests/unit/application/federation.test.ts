import { describe, expect, it, vi } from "vitest";
import {
  IsolateElementsUseCase,
  LoadIfcUseCase,
  ModelRegistry,
  RemoveModelUseCase,
  ToggleVisibilityUseCase,
} from "../../../src/application/use-cases/federation";
import type { BimRendererPort, IfcParserPort } from "../../../src/application/ports";
import { ModelNotFoundError, ModelNotReadyError, elementKey } from "../../../src/domain/models";

function setup(parseImpl?: IfcParserPort["parseModel"]) {
  const registry = new ModelRegistry();
  const parser: IfcParserPort = {
    parseModel:
      parseImpl ??
      vi.fn(async (modelId: string) => ({
        modelId,
        schema: "IFC4",
        units: "m" as const,
        elementCount: 3,
      })),
    disposeModel: vi.fn(async () => undefined),
  };
  const renderer: BimRendererPort = {
    init: vi.fn(),
    loadGeometry: vi.fn(async () => undefined),
    unloadGeometry: vi.fn(async () => undefined),
    setModelVisible: vi.fn(),
    isolateElements: vi.fn(),
    setCameraView: vi.fn(),
    highlightElement: vi.fn(),
  };
  let n = 0;
  const load = new LoadIfcUseCase({ registry, parser, renderer, newModelId: () => `m${++n}` });
  return { registry, parser, renderer, load };
}

const file = (name: string) => new File(["x"], name);

describe("federation", () => {
  it("elementKey no colisiona entre modelos con el mismo expressId", () => {
    expect(elementKey({ modelId: "a", expressId: 1 })).not.toBe(elementKey({ modelId: "b", expressId: 1 }));
  });

  it("carga dos modelos y los deja ready con ids distintos", async () => {
    const { registry, load } = setup();
    const a = await load.execute(file("a.ifc"));
    const b = await load.execute(file("b.ifc"));
    expect(a).not.toBe(b);
    expect(registry.list().map((r) => r.status)).toEqual(["ready", "ready"]);
    expect(registry.get(a).schema).toBe("IFC4");
  });

  it("retirar un modelo mientras se parsea no lanza ni deja geometría huérfana", async () => {
    let finishParse!: () => void;
    const { registry, parser, renderer, load } = setup(
      (modelId) =>
        new Promise((resolve) => {
          finishParse = () => resolve({ modelId, schema: "IFC4", units: "m", elementCount: 1 });
        }),
    );
    const remove = new RemoveModelUseCase({ registry, parser, renderer });
    const f = file("slow.ifc");
    const id = load.register(f);
    const running = load.run(id, f);
    await Promise.resolve();
    expect(registry.get(id).status).toBe("loading");

    await remove.execute(id);
    expect(registry.has(id)).toBe(false);

    finishParse();
    await expect(running).resolves.toBeUndefined();
    expect(renderer.loadGeometry).not.toHaveBeenCalled();
    expect(parser.disposeModel).toHaveBeenCalledWith(id);
  });

  it("un fallo de parseo deja el modelo en error y libera recursos", async () => {
    const { registry, parser, renderer, load } = setup(async () => {
      throw new Error("boom");
    });
    const id = await load.execute(file("bad.ifc"));
    expect(registry.get(id)).toMatchObject({ status: "error", errorMessage: "boom" });
    expect(parser.disposeModel).toHaveBeenCalledWith(id);
    expect(renderer.unloadGeometry).toHaveBeenCalledWith(id);
  });

  it("retirar un modelo libera renderer y parser y lo borra del registro", async () => {
    const { registry, parser, renderer, load } = setup();
    const id = await load.execute(file("a.ifc"));
    await new RemoveModelUseCase({ registry, parser, renderer }).execute(id);
    expect(registry.has(id)).toBe(false);
    expect(renderer.unloadGeometry).toHaveBeenCalledWith(id);
    expect(parser.disposeModel).toHaveBeenCalledWith(id);
  });

  it("retirar un modelo inexistente lanza ModelNotFoundError", async () => {
    const { registry, parser, renderer } = setup();
    await expect(new RemoveModelUseCase({ registry, parser, renderer }).execute("nope")).rejects.toBeInstanceOf(
      ModelNotFoundError,
    );
  });

  it("toggle de visibilidad invierte y sincroniza con el renderer", async () => {
    const { registry, renderer, load } = setup();
    const id = await load.execute(file("a.ifc"));
    const toggle = new ToggleVisibilityUseCase({ registry, renderer });
    expect(toggle.execute(id)).toBe(false);
    expect(renderer.setModelVisible).toHaveBeenCalledWith(id, false);
    expect(registry.get(id).visible).toBe(false);
  });

  it("no permite alternar visibilidad de un modelo en error", async () => {
    const { registry, renderer, load } = setup(async () => {
      throw new Error("x");
    });
    const id = await load.execute(file("bad.ifc"));
    expect(() => new ToggleVisibilityUseCase({ registry, renderer }).execute(id)).toThrow(ModelNotReadyError);
  });

  it("aislar elementos de varios modelos; null restaura", async () => {
    const { registry, renderer, load } = setup();
    const a = await load.execute(file("a.ifc"));
    const b = await load.execute(file("b.ifc"));
    const isolate = new IsolateElementsUseCase({ registry, renderer });
    const refs = [
      { modelId: a, expressId: 1 },
      { modelId: b, expressId: 1 },
    ];
    isolate.execute(refs);
    expect(renderer.isolateElements).toHaveBeenLastCalledWith(refs);
    isolate.execute(null);
    expect(renderer.isolateElements).toHaveBeenLastCalledWith(null);
  });
});
