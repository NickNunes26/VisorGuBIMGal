import { describe, expect, it } from "vitest";
import {
  Proj4CoordinateService,
  applyMat4,
  invertAffine,
  localToMapFromMapConversion,
} from "../../../src/infrastructure/coordinates-proj4";
import type { CoordinateReference } from "../../../src/domain/coordinates";

// Punto de control: Santiago de Compostela ≈ lon -8.5449, lat 42.8806 (UTM 29N).
const svc = new Proj4CoordinateService();
const ref = (over: Partial<CoordinateReference> = {}): CoordinateReference => ({
  crsId: "EPSG:25829",
  source: "ifc-map-conversion",
  confidence: "verified",
  localToMap: localToMapFromMapConversion({ eastings: 537000, northings: 4749000, orthogonalHeight: 250 }),
  ...over,
});

describe("Proj4CoordinateService", () => {
  it("convierte local -> lon/lat en el entorno esperado (Galicia)", () => {
    const [lon, lat] = svc.localToLonLat(ref(), [0, 0, 0])!;
    expect(lon).toBeGreaterThan(-9);
    expect(lon).toBeLessThan(-8);
    expect(lat).toBeGreaterThan(42.5);
    expect(lat).toBeLessThan(43.5);
  });

  it("ida y vuelta con rotación y escala dentro de 1 mm", () => {
    const r = ref({
      localToMap: localToMapFromMapConversion({
        eastings: 537000, northings: 4749000, orthogonalHeight: 0,
        xAxisAbscissa: 0.8, xAxisOrdinate: 0.6, scale: 1.0001,
      }),
    });
    const lonLat = svc.localToLonLat(r, [123.4, -56.7, 0])!;
    const [x, y] = svc.lonLatToLocal(r, lonLat)!;
    expect(x).toBeCloseTo(123.4, 3);
    expect(y).toBeCloseTo(-56.7, 3);
  });

  it("rechaza referencias no fiables (no inventa transformaciones)", () => {
    expect(svc.localToLonLat(ref({ confidence: "unknown" }), [0, 0, 0])).toBeNull();
    expect(svc.localToLonLat(ref({ crsId: undefined }), [0, 0, 0])).toBeNull();
    expect(svc.localToLonLat(ref({ crsId: "EPSG:99999" }), [0, 0, 0])).toBeNull();
    expect(svc.localToLonLat(ref({ localToMap: undefined }), [0, 0, 0])).toBeNull();
    expect(svc.lonLatToLocal(ref({ localToMap: new Array(16).fill(0) }), [-8.5, 42.8])).toBeNull();
  });

  it("MapConversion rota el eje X según abscisa/ordenada", () => {
    const m = localToMapFromMapConversion({ eastings: 0, northings: 0, orthogonalHeight: 0, xAxisAbscissa: 0, xAxisOrdinate: 1 });
    const [e, n] = applyMat4(m, [1, 0, 0]);
    expect(e).toBeCloseTo(0);
    expect(n).toBeCloseTo(1);
    expect(() => localToMapFromMapConversion({ eastings: 0, northings: 0, orthogonalHeight: 0, xAxisAbscissa: 0, xAxisOrdinate: 0 })).toThrow();
  });

  it("invertAffine devuelve null si es singular", () => {
    expect(invertAffine(new Array(16).fill(0))).toBeNull();
  });
});
