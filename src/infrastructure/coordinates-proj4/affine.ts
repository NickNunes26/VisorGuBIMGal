/** Utilidades sobre matrices 4x4 column-major (convención de CoordinateReference.localToMap). */
export type Mat4 = number[];

export function applyMat4(m: Mat4, [x, y, z]: [number, number, number]): [number, number, number] {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

/** Inversa de una transformación afín (última fila 0,0,0,1). Devuelve null si es singular. */
export function invertAffine(m: Mat4): Mat4 | null {
  const [a, b, c, e, f, g, i, j, k] = [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]];
  const det = a * (f * k - g * j) - b * (e * k - g * i) + c * (e * j - f * i);
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null;
  const inv3 = [
    (f * k - g * j) / det, (c * j - b * k) / det, (b * g - c * f) / det,
    (g * i - e * k) / det, (a * k - c * i) / det, (c * e - a * g) / det,
    (e * j - f * i) / det, (b * i - a * j) / det, (a * f - b * e) / det,
  ];
  const [tx, ty, tz] = [m[12], m[13], m[14]];
  const t = [
    -(inv3[0] * tx + inv3[1] * ty + inv3[2] * tz),
    -(inv3[3] * tx + inv3[4] * ty + inv3[5] * tz),
    -(inv3[6] * tx + inv3[7] * ty + inv3[8] * tz),
  ];
  // column-major
  return [
    inv3[0], inv3[3], inv3[6], 0,
    inv3[1], inv3[4], inv3[7], 0,
    inv3[2], inv3[5], inv3[8], 0,
    t[0], t[1], t[2], 1,
  ];
}
