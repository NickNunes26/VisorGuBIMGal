import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { createLocalEngine } from "../../../src/workers/engine";

function bounds(positions: Float64Array) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let a = 0; a < 3; a++) {
      min[a] = Math.min(min[a], positions[i + a]);
      max[a] = Math.max(max[a], positions[i + a]);
    }
  }
  return { min, max };
}

const fixture = (rel: string) => readFileSync(resolve(process.cwd(), rel)).buffer as ArrayBuffer;

describe("engine.geometry.getModelMesh — teselado para el visor 3D", () => {
  it("devuelve el muro de minimal_cube en coordenadas IFC Z-arriba (5.0 x 0.3 x 3.0 m)", async () => {
    const engine = createLocalEngine();
    await engine.parseBuffer("cube", "minimal_cube.ifc", fixture("fixtures/minimal_cube.ifc"));
    const mesh = await engine.geometry.getModelMesh("cube");

    expect(mesh.indices.length % 3).toBe(0);
    expect(mesh.indices.length).toBeGreaterThanOrEqual(36);
    expect(mesh.expressIds.length).toBe(mesh.positions.length / 3);
    expect(new Set(mesh.expressIds)).toEqual(new Set([50]));
    expect(Math.max(...mesh.indices)).toBeLessThan(mesh.expressIds.length);

    const { min, max } = bounds(mesh.positions);
    expect(min[0]).toBeCloseTo(0, 4);
    expect(max[0]).toBeCloseTo(5.0, 4);
    expect(min[1]).toBeCloseTo(0, 4);
    expect(max[1]).toBeCloseTo(0.3, 4);
    expect(min[2]).toBeCloseTo(0, 4);
    expect(max[2]).toBeCloseTo(3.0, 4);
  });

  it("libera la caché de mallas al retirar el modelo", async () => {
    const engine = createLocalEngine();
    await engine.parseBuffer("cube", "minimal_cube.ifc", fixture("fixtures/minimal_cube.ifc"));
    await engine.geometry.getModelMesh("cube");
    await engine.parser.disposeModel("cube");
    await expect(engine.geometry.getModelMesh("cube")).rejects.toThrow();
  });
});
