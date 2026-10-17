import type { GeometryResult } from "@ifc-lite/geometry";

/**
 * Malla completa de un modelo en coordenadas IFC absolutas (Z arriba, metros), lista para el renderer.
 * Doble precisión: el renderer aplica su propio RTC f64 -> f32 (RSK-01) y conserva la posición
 * relativa entre modelos federados.
 */
export interface PackedModelMesh {
  positions: Float64Array;
  indices: Uint32Array;
  /** expressId por vértice: identidad para selección y aislamiento. */
  expressIds: Uint32Array;
}

const ZERO = { x: 0, y: 0, z: 0 };

/**
 * Concatena las mallas de IFClite deshaciendo sus marcos de precisión:
 * mundo IFClite (Y arriba) = `origin` por elemento + `positions` (+ `originShift` si lo aplicó JS);
 * IFC (Z arriba) = (x, -z, y)_mundo + `wasmRtcOffset`. Se omite la geometría de tipo
 * (`geometryClass === 2`), que IFClite duplica sobre las ocurrencias.
 */
export function packModelMesh(result: Pick<GeometryResult, "meshes" | "coordinateInfo">): PackedModelMesh {
  const meshes = result.meshes.filter((m) => (m.geometryClass ?? 0) !== 2 && m.indices.length > 0);
  let vertexCount = 0;
  let indexCount = 0;
  for (const m of meshes) {
    vertexCount += m.positions.length / 3;
    indexCount += m.indices.length;
  }

  const positions = new Float64Array(vertexCount * 3);
  const indices = new Uint32Array(indexCount);
  const expressIds = new Uint32Array(vertexCount);
  const info = result.coordinateInfo;
  const shift = info?.hasLargeCoordinates ? info.originShift : ZERO;
  const rtc = info?.wasmRtcOffset ?? ZERO;

  let v = 0;
  let i = 0;
  for (const m of meshes) {
    const [ox, oy, oz] = m.origin ?? [0, 0, 0];
    const n = m.positions.length / 3;
    for (let k = 0; k < n; k++) {
      const wx = ox + m.positions[k * 3] + shift.x;
      const wy = oy + m.positions[k * 3 + 1] + shift.y;
      const wz = oz + m.positions[k * 3 + 2] + shift.z;
      const out = (v + k) * 3;
      positions[out] = wx + rtc.x;
      positions[out + 1] = -wz + rtc.y;
      positions[out + 2] = wy + rtc.z;
      expressIds[v + k] = m.entityIds?.[k] ?? m.expressId;
    }
    for (let j = 0; j < m.indices.length; j++) indices[i + j] = v + m.indices[j];
    v += n;
    i += m.indices.length;
  }
  return { positions, indices, expressIds };
}
