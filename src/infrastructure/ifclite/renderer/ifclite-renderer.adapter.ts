import { elementKey, type ElementRef, type ModelId } from "../../../domain/models";
import type { BimRendererPort, RendererCapabilities } from "../../../application/ports/bim-renderer.port";
import type { LoadedModelHandle } from "../../../application/ports/ifc-parser.port";
import { WebGlMeshPainter, type MeshDrawCall } from "./webgl-mesh-painter";

export type ExtendedCameraView =
  | "orbit"
  | "top"
  | "front"
  | "fit-all"
  | "north"
  | "south"
  | "east"
  | "west";

export interface GpuMeshBufferRecord {
  centeredVerticesF32: Float32Array;
  indicesU32: Uint32Array;
  expressIdsU32: Uint32Array;
  byteLength: number;
}

export interface LoadedGeometryState {
  modelId: ModelId;
  handle: LoadedModelHandle;
  visible: boolean;
  rtcOffset: [number, number, number];
  meshBuffers?: GpuMeshBufferRecord;
}

export interface GpuDetectionEnv {
  hasWebGpu?: boolean;
  hasWebGl2?: boolean;
  adapterName?: string;
}

/**
 * Calcula el vector de desplazamiento Relative-To-Center (RTC) en doble precisión (`f64`)
 * y centra los vértices en `(0, 0, 0)` antes de subirlos a `Float32Array` de GPU (`RSK-01`).
 */
export function applyRelativeToCenterF32(worldPositionsF64: Float64Array): {
  rtcOffset: [number, number, number];
  centeredVerticesF32: Float32Array;
} {
  const count = Math.floor(worldPositionsF64.length / 3);
  if (count === 0) {
    return { rtcOffset: [0, 0, 0], centeredVerticesF32: new Float32Array(0) };
  }

  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;
  for (let i = 0; i < count; i++) {
    sumX += worldPositionsF64[i * 3];
    sumY += worldPositionsF64[i * 3 + 1];
    sumZ += worldPositionsF64[i * 3 + 2];
  }

  const rtcOffset: [number, number, number] = [sumX / count, sumY / count, sumZ / count];
  const centeredVerticesF32 = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    centeredVerticesF32[i * 3] = worldPositionsF64[i * 3] - rtcOffset[0];
    centeredVerticesF32[i * 3 + 1] = worldPositionsF64[i * 3 + 1] - rtcOffset[1];
    centeredVerticesF32[i * 3 + 2] = worldPositionsF64[i * 3 + 2] - rtcOffset[2];
  }

  return { rtcOffset, centeredVerticesF32 };
}

/**
 * Detecta las capacidades gráficas del navegador (WebGPU -> WebGL fallback -> none)
 * cumpliendo `NFR-03`, `TC-013` y `RSK-07`.
 */
export async function detectGraphicsCapabilities(
  canvas?: HTMLCanvasElement | null,
  envOverride?: GpuDetectionEnv,
): Promise<RendererCapabilities> {
  if (envOverride) {
    if (envOverride.hasWebGpu) {
      return {
        backend: "webgpu",
        diagnostics: `WebGPU activo (${envOverride.adapterName ?? "GPU Adapter"})`,
      };
    }
    if (envOverride.hasWebGl2) {
      return {
        backend: "webgl",
        diagnostics:
          "WebGPU no disponible en este navegador/driver; operando en modo fallback WebGL2.",
      };
    }
    return {
      backend: "none",
      diagnostics:
        "Ni WebGPU ni WebGL2 están disponibles. Verifique la aceleración por hardware del navegador.",
    };
  }

  const nav =
    typeof navigator !== "undefined" ? (navigator as unknown as Record<string, unknown>) : null;
  if (nav && "gpu" in nav && nav.gpu) {
    try {
      const gpu = nav.gpu as { requestAdapter?: () => Promise<unknown> };
      const adapter = await gpu.requestAdapter?.();
      if (adapter) {
        return {
          backend: "webgpu",
          diagnostics: "WebGPU inicializado correctamente.",
        };
      }
    } catch {
      // Continuar hacia la comprobación de fallback WebGL
    }
  }

  if (canvas && typeof canvas.getContext === "function") {
    try {
      // Sondear WebGL en un canvas auxiliar si existe DOM para no bloquear el contexto 2D del canvas principal
      const probe =
        typeof document !== "undefined" && typeof document.createElement === "function"
          ? document.createElement("canvas")
          : canvas;
      const gl =
        probe.getContext("webgl2") ??
        probe.getContext("webgl") ??
        canvas.getContext("webgl2") ??
        canvas.getContext("webgl");
      if (gl) {
        return {
          backend: "webgl",
          diagnostics: "WebGPU no disponible; fallback WebGL activado.",
        };
      }
    } catch {
      // Sin soporte WebGL
    }
  }

  return {
    backend: "none",
    diagnostics:
      "WebGPU no soportado en este entorno. Use Chrome/Edge 113+ con aceleración gráfica activa o active WebGL.",
  };
}

type Vec3 = [number, number, number];

const EMPTY_MESH: GpuMeshBufferRecord = {
  centeredVerticesF32: new Float32Array(0),
  indicesU32: new Uint32Array(0),
  expressIdsU32: new Uint32Array(0),
  byteLength: 0,
};

const MODEL_PALETTE = ["#38bdf8", "#a78bfa", "#34d399", "#fbbf24", "#f472b6"];
const HIGHLIGHT_RGB: Vec3 = [245, 158, 11];
/** Dirección de luz fija (Z arriba) para el sombreado plano por cara. */
const LIGHT_DIR: Vec3 = (() => {
  const v: Vec3 = [0.35, 0.55, 0.75];
  const n = Math.hypot(...v);
  return [v[0] / n, v[1] / n, v[2] / n];
})();

function hexToRgb(hex: string): Vec3 {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const v = m ? parseInt(m[1], 16) : 0x38bdf8;
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** Paso de rejilla "redondo" (1, 2, 5 × 10^n) para unas ~10 divisiones. */
function niceGridStep(extent: number): number {
  const raw = Math.max(extent, 1e-3) / 10;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * pow;
}

function localBoundsOf(vertices: Float32Array): { min: Vec3; max: Vec3 } | undefined {
  if (vertices.length < 3) return undefined;
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < vertices.length; i += 3) {
    for (let a = 0; a < 3; a++) {
      const v = vertices[i + a];
      if (v < min[a]) min[a] = v;
      if (v > max[a]) max[a] = v;
    }
  }
  return { min, max };
}

const AXES: { dir: Vec3; css: string; rgb: Vec3 }[] = [
  { dir: [1, 0, 0], css: "#ef4444", rgb: [0.94, 0.27, 0.27] },
  { dir: [0, 1, 0], css: "#22c55e", rgb: [0.13, 0.77, 0.37] },
  { dir: [0, 0, 1], css: "#3b82f6", rgb: [0.23, 0.51, 0.96] },
];

interface SceneView {
  center: Vec3;
  half: Vec3;
  scale: number;
  uc: number;
  vc: number;
  dc: number;
  dRange: number;
}

interface DrawTriangle {
  pts: [number, number, number, number, number, number];
  depth: number;
  fill: string;
  highlighted: boolean;
}

/**
 * Adaptador de Renderizado 3D (`BimRendererPort` — Dev 02).
 * Gestiona ciclo de vida de geometría federada (`RSK-03`), búferes GPU con centrado RTC (`RSK-01`, `RSK-06`),
 * cámaras ortogonales, aislamiento, selección/resaltado sin colisión de `expressId` (`TC-002`).
 * Dibuja la malla teselada real (subida con `uploadModelMeshBuffers`) en el `<canvas>` con Canvas 2D:
 * proyección ortográfica/axonométrica, orden del pintor y sombreado plano. Vista previa, no el motor WebGPU.
 */
export class IfcLiteRendererAdapter implements BimRendererPort {
  private canvas: HTMLCanvasElement | null = null;
  private capabilities: RendererCapabilities = { backend: "none" };
  private readonly loadedModels = new Map<ModelId, LoadedGeometryState>();
  private readonly localBounds = new Map<ModelId, { min: Vec3; max: Vec3 }>();
  private readonly modelColors = new Map<ModelId, string>();
  private isolatedKeys: Set<string> | null = null;
  private highlightedRef: ElementRef | null = null;
  private cameraView: ExtendedCameraView = "orbit";
  private frameCount = 0;
  private glPainter: WebGlMeshPainter | null = null;
  /** Índices filtrados por aislamiento, solo para la ruta WebGL. */
  private readonly isolatedIndices = new Map<ModelId, Uint32Array>();
  private statusListener: ((status: string, selected: string | null) => void) | null = null;

  constructor(private readonly envOverride?: GpuDetectionEnv) {}

  async init(canvas: HTMLCanvasElement): Promise<RendererCapabilities> {
    this.canvas = canvas ?? null;
    this.capabilities = await detectGraphicsCapabilities(canvas, this.envOverride);
    if (typeof HTMLCanvasElement !== "undefined" && canvas instanceof HTMLCanvasElement) {
      // WebGL2 en el canvas real; si no hay, Canvas 2D (el contexto de un canvas no se puede cambiar después).
      try {
        const gl = canvas.getContext("webgl2", { antialias: true });
        if (gl) this.glPainter = new WebGlMeshPainter(gl);
      } catch {
        this.glPainter = null;
      }
      if (typeof ResizeObserver !== "undefined") {
        new ResizeObserver(() => this.renderFrame()).observe(canvas);
      }
    }
    this.renderFrame();
    return this.capabilities;
  }

  /**
   * Registra el modelo sin geometría: el teselado llega después con `uploadModelMeshBuffers`
   * (no se dibuja nada inventado mientras tanto).
   */
  async loadGeometry(modelId: ModelId, handle: LoadedModelHandle): Promise<void> {
    this.loadedModels.set(modelId, {
      modelId,
      handle,
      visible: true,
      rtcOffset: [0, 0, 0],
      meshBuffers: EMPTY_MESH,
    });
    if (!this.modelColors.has(modelId)) {
      this.modelColors.set(modelId, MODEL_PALETTE[(this.loadedModels.size - 1) % MODEL_PALETTE.length]);
    }
    this.renderFrame();
  }

  setModelColor(modelId: ModelId, hexColor: string): void {
    this.modelColors.set(modelId, hexColor);
    this.renderFrame();
  }

  getModelColor(modelId: ModelId): string | undefined {
    return this.modelColors.get(modelId);
  }

  /**
   * Sube búferes de malla teselada aplicando centrado Relative-To-Center (RTC) en `f64` -> `f32` (`RSK-01`, `RSK-06`).
   */
  uploadModelMeshBuffers(
    modelId: ModelId,
    worldVerticesF64: Float64Array,
    indicesU32: Uint32Array,
    expressIdsU32: Uint32Array,
  ): GpuMeshBufferRecord {
    const entry = this.loadedModels.get(modelId);
    if (!entry) {
      throw new Error(`Cannot upload mesh buffers: model ${modelId} is not loaded in renderer`);
    }
    const { rtcOffset, centeredVerticesF32 } = applyRelativeToCenterF32(worldVerticesF64);
    entry.rtcOffset = rtcOffset;
    const record: GpuMeshBufferRecord = {
      centeredVerticesF32,
      indicesU32,
      expressIdsU32,
      byteLength:
        centeredVerticesF32.byteLength + indicesU32.byteLength + expressIdsU32.byteLength,
    };
    entry.meshBuffers = record;
    const bounds = localBoundsOf(centeredVerticesF32);
    if (bounds) this.localBounds.set(modelId, bounds);
    else this.localBounds.delete(modelId);
    if (this.glPainter) {
      this.glPainter.setModel(modelId, centeredVerticesF32, indicesU32, expressIdsU32);
      this.applyIsolationToGpu(modelId);
    }
    this.renderFrame();
    return record;
  }

  /** Sube a GPU los índices de los triángulos aislados del modelo (o todos si no hay aislamiento). */
  private applyIsolationToGpu(modelId: ModelId): void {
    const mesh = this.loadedModels.get(modelId)?.meshBuffers;
    if (!this.glPainter || !mesh) return;
    if (!this.isolatedKeys) {
      if (this.isolatedIndices.delete(modelId)) this.glPainter.setModelIndices(modelId, mesh.indicesU32);
      return;
    }
    const kept: number[] = [];
    const idx = mesh.indicesU32;
    for (let t = 0; t + 2 < idx.length; t += 3) {
      if (this.isElementIsolated({ modelId, expressId: mesh.expressIdsU32[idx[t]] })) {
        kept.push(idx[t], idx[t + 1], idx[t + 2]);
      }
    }
    const filtered = new Uint32Array(kept);
    this.isolatedIndices.set(modelId, filtered);
    this.glPainter.setModelIndices(modelId, filtered);
  }

  async unloadGeometry(modelId: ModelId): Promise<void> {
    const entry = this.loadedModels.get(modelId);
    if (entry?.meshBuffers) {
      // Desasignar referencias a TypedArrays para liberación inmediata de memoria (RSK-03, TC-014)
      entry.meshBuffers = EMPTY_MESH;
    }
    this.loadedModels.delete(modelId);
    this.localBounds.delete(modelId);
    this.modelColors.delete(modelId);
    this.isolatedIndices.delete(modelId);
    this.glPainter?.removeModel(modelId);
    if (this.highlightedRef?.modelId === modelId) {
      this.highlightedRef = null;
    }
    this.renderFrame();
  }

  setModelVisible(modelId: ModelId, visible: boolean): void {
    const entry = this.loadedModels.get(modelId);
    if (entry) {
      entry.visible = visible;
      this.renderFrame();
    }
  }

  isolateElements(refs: ElementRef[] | null): void {
    this.isolatedKeys = refs === null ? null : new Set(refs.map((r) => elementKey(r)));
    for (const id of this.loadedModels.keys()) this.applyIsolationToGpu(id);
    this.renderFrame();
  }

  setCameraView(view: "orbit" | "top" | "front" | "fit-all"): void {
    this.cameraView = view;
    this.renderFrame();
  }

  setExtendedCameraView(view: ExtendedCameraView): void {
    this.cameraView = view;
    this.renderFrame();
  }

  highlightElement(ref: ElementRef | null): void {
    this.highlightedRef = ref ? { ...ref } : null;
    this.renderFrame();
  }

  /**
   * Proyección ortográfica de la vista activa (Z arriba): `[u, v]` en metros de pantalla
   * (v crece hacia abajo) y profundidad (mayor = más lejos de la cámara) para el orden del pintor.
   */
  private project(x: number, y: number, z: number): Vec3 {
    switch (this.cameraView) {
      case "top":
        return [x, -y, -z];
      case "front":
      case "south":
        return [x, -z, y];
      case "north":
        return [-x, -z, -y];
      case "east":
        return [y, -z, -x];
      case "west":
        return [-y, -z, x];
      case "fit-all":
      case "orbit":
      default:
        // Axonométrica isométrica desde el suroeste y en alto: cámara en la dirección (-1, -1, +1)
        return [(x - y) / Math.SQRT2, -(x + y + 2 * z) / Math.sqrt(6), (x + y - z) / Math.sqrt(3)];
    }
  }

  /** Ajusta el búfer del canvas al tamaño CSS × devicePixelRatio y devuelve el tamaño en px CSS. */
  private syncCanvasSize(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): [number, number] {
    const cssWidth = canvas.clientWidth > 0 ? canvas.clientWidth : canvas.width > 0 ? canvas.width : 800;
    const cssHeight =
      canvas.clientHeight > 0 ? canvas.clientHeight : canvas.height > 0 ? canvas.height : 480;
    const dpr =
      canvas.clientWidth > 0 && typeof devicePixelRatio === "number" && devicePixelRatio > 0
        ? devicePixelRatio
        : 1;
    const pixelWidth = Math.round(cssWidth * dpr);
    const pixelHeight = Math.round(cssHeight * dpr);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    ctx.setTransform?.(dpr, 0, 0, dpr, 0, 0);
    return [cssWidth, cssHeight];
  }

  /** Caja envolvente de los modelos visibles en coordenadas absolutas (f64). */
  private sceneBounds(): { min: Vec3; max: Vec3 } | null {
    const min: Vec3 = [Infinity, Infinity, Infinity];
    const max: Vec3 = [-Infinity, -Infinity, -Infinity];
    let any = false;
    for (const model of this.loadedModels.values()) {
      const local = this.localBounds.get(model.modelId);
      if (!model.visible || !local) continue;
      any = true;
      for (let a = 0; a < 3; a++) {
        min[a] = Math.min(min[a], model.rtcOffset[a] + local.min[a]);
        max[a] = Math.max(max[a], model.rtcOffset[a] + local.max[a]);
      }
    }
    return any ? { min, max } : null;
  }

  /**
   * Encaje de cámara: centro de la escena (f64), semiextensiones y transformación de la proyección
   * activa a píxeles CSS. `null` si no hay geometría visible.
   */
  private computeView(width: number, height: number): SceneView | null {
    const scene = this.sceneBounds();
    if (!scene) return null;
    const center: Vec3 = [
      (scene.min[0] + scene.max[0]) / 2,
      (scene.min[1] + scene.max[1]) / 2,
      (scene.min[2] + scene.max[2]) / 2,
    ];
    const half: Vec3 = [
      Math.max((scene.max[0] - scene.min[0]) / 2, 0.5),
      Math.max((scene.max[1] - scene.min[1]) / 2, 0.5),
      Math.max((scene.max[2] - scene.min[2]) / 2, 0.5),
    ];
    let uMin = Infinity;
    let uMax = -Infinity;
    let vMin = Infinity;
    let vMax = -Infinity;
    let dMin = Infinity;
    let dMax = -Infinity;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const [u, v, d] = this.project(sx * half[0], sy * half[1], sz * half[2]);
          uMin = Math.min(uMin, u);
          uMax = Math.max(uMax, u);
          vMin = Math.min(vMin, v);
          vMax = Math.max(vMax, v);
          dMin = Math.min(dMin, d);
          dMax = Math.max(dMax, d);
        }
      }
    }
    return {
      center,
      half,
      scale: 0.85 * Math.min(width / (uMax - uMin), height / (vMax - vMin)),
      uc: (uMin + uMax) / 2,
      vc: (vMin + vMax) / 2,
      dc: (dMin + dMax) / 2,
      // Margen x2: la rejilla sobresale de la caja de la escena
      dRange: Math.max(dMax - dMin, 1e-3) * 2,
    };
  }

  /** Líneas de la rejilla en la cota inferior de la escena (coordenadas relativas al centro). */
  private gridSegments(view: SceneView): Vec3[][] {
    const { half } = view;
    const step = niceGridStep(2 * Math.max(half[0], half[1]));
    const gz = -half[2];
    const gx0 = Math.floor(-half[0] / step) * step - step;
    const gx1 = Math.ceil(half[0] / step) * step + step;
    const gy0 = Math.floor(-half[1] / step) * step - step;
    const gy1 = Math.ceil(half[1] / step) * step + step;
    const segments: Vec3[][] = [];
    for (let g = gx0; g <= gx1 + 1e-9; g += step) segments.push([[g, gy0, gz], [g, gy1, gz]]);
    for (let g = gy0; g <= gy1 + 1e-9; g += step) segments.push([[gx0, g, gz], [gx1, g, gz]]);
    return segments;
  }

  private statusText(visibleModels: number, triangleCount: number, hasScene: boolean): string {
    const status = hasScene
      ? `${triangleCount} triángulos`
      : this.loadedModels.size > 0
        ? "sin geometría teselada"
        : "sin modelos";
    const engine = this.glPainter ? "WebGL2" : "Canvas 2D";
    return `Vista 3D (${engine}) · ${this.cameraView} · modelos visibles ${visibleModels}/${this.loadedModels.size} · ${status}`;
  }

  /** Recibe el texto de estado tras cada fotograma WebGL (que no dibuja texto; Canvas 2D lo pinta en el lienzo). */
  setStatusListener(listener: ((status: string, selected: string | null) => void) | null): void {
    this.statusListener = listener;
    this.renderFrame();
  }

  /**
   * Dibuja la escena (rejilla, mallas reales de los modelos visibles, resaltado) en el `<canvas>`.
   * La cámara encaja la caja envolvente de la escena; cada modelo se coloca con su desplazamiento RTC
   * restado al centro de la escena en f64, así los modelos federados conservan su posición relativa.
   * Con WebGL2 se dibuja en GPU; si no, con Canvas 2D (orden del pintor), apto solo para modelos pequeños.
   */
  renderFrame(): void {
    this.frameCount += 1;
    const canvas = this.canvas;
    if (!canvas || typeof canvas.getContext !== "function") {
      return;
    }
    const selected = this.highlightedRef
      ? `Seleccionado: ${this.highlightedRef.modelId} #${this.highlightedRef.expressId}`
      : null;
    if (this.glPainter) {
      const [visible, triangles, hasScene] = this.renderGl(canvas, this.glPainter);
      this.statusListener?.(this.statusText(visible, triangles, hasScene), selected);
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }
    const [width, height] = this.syncCanvasSize(canvas, ctx);

    ctx.fillStyle = "#0b1220";
    ctx.fillRect(0, 0, width, height);

    let visibleModels = 0;
    let triangleCount = 0;
    const view = this.computeView(width, height);
    if (view) {
      const toScreen = (p: Vec3): [number, number] => [
        width / 2 + (p[0] - view.uc) * view.scale,
        height / 2 + (p[1] - view.vc) * view.scale,
      ];

      ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
      ctx.lineWidth = 1;
      for (const [a, b] of this.gridSegments(view)) {
        const [ax, ay] = toScreen(this.project(...a));
        const [bx, by] = toScreen(this.project(...b));
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }

      // Triángulos de todos los modelos visibles, en coordenadas relativas al centro de la escena
      const triangles: DrawTriangle[] = [];
      for (const model of this.loadedModels.values()) {
        if (!model.visible || !model.meshBuffers) continue;
        visibleModels += 1;
        const { centeredVerticesF32: v, indicesU32: idx, expressIdsU32: ids } = model.meshBuffers;
        const offset = this.modelOffset(model, view.center);
        const baseRgb = hexToRgb(this.modelColors.get(model.modelId) ?? MODEL_PALETTE[0]);

        for (let t = 0; t + 2 < idx.length; t += 3) {
          const i0 = idx[t];
          const i1 = idx[t + 1];
          const i2 = idx[t + 2];
          if (Math.max(i0, i1, i2) * 3 + 2 >= v.length) continue;

          const expressId = ids[i0] ?? 0;
          if (!this.isElementIsolated({ modelId: model.modelId, expressId })) continue;
          const highlighted =
            this.highlightedRef?.modelId === model.modelId &&
            this.highlightedRef.expressId === expressId;

          const p0: Vec3 = [v[i0 * 3] + offset[0], v[i0 * 3 + 1] + offset[1], v[i0 * 3 + 2] + offset[2]];
          const p1: Vec3 = [v[i1 * 3] + offset[0], v[i1 * 3 + 1] + offset[1], v[i1 * 3 + 2] + offset[2]];
          const p2: Vec3 = [v[i2 * 3] + offset[0], v[i2 * 3 + 1] + offset[1], v[i2 * 3 + 2] + offset[2]];

          // Sombreado plano; |n·L| porque el orden de vértices de IFClite no es fiable
          const e1: Vec3 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
          const e2: Vec3 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
          const n: Vec3 = [
            e1[1] * e2[2] - e1[2] * e2[1],
            e1[2] * e2[0] - e1[0] * e2[2],
            e1[0] * e2[1] - e1[1] * e2[0],
          ];
          const len = Math.hypot(n[0], n[1], n[2]);
          if (len === 0) continue;
          const shade =
            0.4 + 0.6 * Math.abs((n[0] * LIGHT_DIR[0] + n[1] * LIGHT_DIR[1] + n[2] * LIGHT_DIR[2]) / len);
          const rgb = highlighted ? HIGHLIGHT_RGB : baseRgb;

          const a = this.project(...p0);
          const b = this.project(...p1);
          const c = this.project(...p2);
          const [ax, ay] = toScreen(a);
          const [bx, by] = toScreen(b);
          const [cx, cy] = toScreen(c);
          triangles.push({
            pts: [ax, ay, bx, by, cx, cy],
            depth: (a[2] + b[2] + c[2]) / 3,
            fill: `rgb(${Math.round(rgb[0] * shade)}, ${Math.round(rgb[1] * shade)}, ${Math.round(rgb[2] * shade)})`,
            highlighted,
          });
        }
      }

      // Orden del pintor: primero lo más lejano
      triangles.sort((t1, t2) => t2.depth - t1.depth);
      triangleCount = triangles.length;
      for (const tri of triangles) {
        const [ax, ay, bx, by, cx, cy] = tri.pts;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.lineTo(cx, cy);
        ctx.closePath();
        ctx.fillStyle = tri.fill;
        ctx.fill();
        // Trazo del mismo color para ocultar las juntas de antialiasing entre triángulos
        ctx.strokeStyle = tri.highlighted ? "#fbbf24" : tri.fill;
        ctx.lineWidth = tri.highlighted ? 1.5 : 0.5;
        ctx.stroke();
      }
    } else {
      for (const model of this.loadedModels.values()) if (model.visible) visibleModels += 1;
    }

    // Triedro de ejes (X rojo, Y verde, Z azul) en la esquina inferior izquierda
    const origin: [number, number] = [36, height - 32];
    for (const axis of AXES) {
      const [u, v] = this.project(...axis.dir);
      ctx.strokeStyle = axis.css;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(origin[0], origin[1]);
      ctx.lineTo(origin[0] + u * 22, origin[1] + v * 22);
      ctx.stroke();
    }

    // Estado al pie, a la derecha del triedro (arriba queda el banner de diagnóstico)
    const status = this.statusText(visibleModels, triangleCount, view !== null);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "12px system-ui, -apple-system, sans-serif";
    ctx.fillText(status, 72, height - 14);
    if (selected) {
      ctx.fillStyle = "#fbbf24";
      ctx.fillText(selected, 72, height - 32);
    }
  }

  /** Desplazamiento del marco RTC del modelo respecto al centro de la escena (resta en f64). */
  private modelOffset(model: LoadedGeometryState, center: Vec3): Vec3 {
    return [
      model.rtcOffset[0] - center[0],
      model.rtcOffset[1] - center[1],
      model.rtcOffset[2] - center[2],
    ];
  }

  /** Matriz de vista-proyección column-major a partir de la proyección activa (es lineal). */
  private viewProjMatrix(view: SceneView, width: number, height: number): Float32Array {
    const r = [this.project(1, 0, 0), this.project(0, 1, 0), this.project(0, 0, 1)];
    const sx = (2 * view.scale) / width;
    const sy = (2 * view.scale) / height;
    const sz = 2 / view.dRange;
    // clip = (sx(u - uc), -sy(v - vc), sz(d - dc))
    return new Float32Array([
      sx * r[0][0], -sy * r[0][1], sz * r[0][2], 0,
      sx * r[1][0], -sy * r[1][1], sz * r[1][2], 0,
      sx * r[2][0], -sy * r[2][1], sz * r[2][2], 0,
      -sx * view.uc, sy * view.vc, -sz * view.dc, 1,
    ]);
  }

  private renderGl(canvas: HTMLCanvasElement, painter: WebGlMeshPainter): [number, number, boolean] {
    const cssWidth = canvas.clientWidth > 0 ? canvas.clientWidth : 800;
    const cssHeight = canvas.clientHeight > 0 ? canvas.clientHeight : 480;
    const dpr = typeof devicePixelRatio === "number" && devicePixelRatio > 0 ? devicePixelRatio : 1;
    const pixelWidth = Math.round(cssWidth * dpr);
    const pixelHeight = Math.round(cssHeight * dpr);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;

    let visibleModels = 0;
    let triangleCount = 0;
    const view = this.computeView(cssWidth, cssHeight);
    const calls: MeshDrawCall[] = [];
    const lines: Parameters<WebGlMeshPainter["draw"]>[3] = [];
    let viewProj: Float32Array = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

    if (view) {
      viewProj = this.viewProjMatrix(view, cssWidth, cssHeight);
      for (const model of this.loadedModels.values()) {
        if (!model.visible || !model.meshBuffers) continue;
        visibleModels += 1;
        triangleCount += (this.isolatedIndices.get(model.modelId) ?? model.meshBuffers.indicesU32).length / 3;
        const rgb = hexToRgb(this.modelColors.get(model.modelId) ?? MODEL_PALETTE[0]);
        calls.push({
          modelId: model.modelId,
          offset: this.modelOffset(model, view.center),
          color: [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255],
          highlight:
            this.highlightedRef?.modelId === model.modelId ? this.highlightedRef.expressId : null,
        });
      }
      lines.push({
        vertices: new Float32Array(this.gridSegments(view).flat(2)),
        color: [0.58, 0.64, 0.72, 0.25],
      });
    } else {
      for (const model of this.loadedModels.values()) if (model.visible) visibleModels += 1;
    }

    // Triedro de ejes en un viewport propio, abajo a la izquierda (solo rotación)
    const gizmo = Math.round(56 * dpr);
    const unit = { center: [0, 0, 0] as Vec3, half: [1, 1, 1] as Vec3, scale: 1, uc: 0, vc: 0, dc: 0, dRange: 4 };
    const axesProj = this.viewProjMatrix(unit, 2.6, 2.6);
    for (const axis of AXES) {
      lines.push({
        vertices: new Float32Array([0, 0, 0, ...axis.dir]),
        color: [...axis.rgb, 1],
        viewProj: axesProj,
        viewport: [Math.round(8 * dpr), Math.round(8 * dpr), gizmo, gizmo],
      });
    }

    painter.draw(viewProj, calls, LIGHT_DIR, lines);
    return [visibleModels, triangleCount, view !== null];
  }

  getCapabilities(): RendererCapabilities {
    return this.capabilities;
  }

  getLoadedModelState(modelId: ModelId): LoadedGeometryState | undefined {
    return this.loadedModels.get(modelId);
  }

  getLoadedModelIds(): ModelId[] {
    return [...this.loadedModels.keys()];
  }

  /**
   * Devuelve el total de bytes asignados en búferes de geometría GPU para verificar ausencia de fugas (`TC-014`, `RSK-03`).
   */
  getAllocatedGpuBytes(): number {
    let total = 0;
    for (const m of this.loadedModels.values()) {
      total += m.meshBuffers?.byteLength ?? 0;
    }
    return total;
  }

  isElementIsolated(ref: ElementRef): boolean {
    if (!this.isolatedKeys) return true;
    return this.isolatedKeys.has(elementKey(ref));
  }

  getHighlightedElement(): ElementRef | null {
    return this.highlightedRef;
  }

  getCameraView(): ExtendedCameraView {
    return this.cameraView;
  }

  getFrameCount(): number {
    return this.frameCount;
  }
}
