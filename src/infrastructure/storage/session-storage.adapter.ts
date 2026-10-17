import type { SessionStoragePort } from "../../application/ports/session-storage.port";
import type { CameraState, GisLayerConfig, SessionState } from "../../domain/session";
import type { ModelRecord } from "../../domain/models";

export class SessionValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SessionValidationError";
  }
}

export interface SessionStorageOptions {
  dbName?: string;
  storeName?: string;
  sessionKey?: string;
  /** Optional custom IDBFactory (defaults to globalThis.indexedDB if available). */
  idbFactory?: IDBFactory | null;
}

const DEFAULT_DB_NAME = "visor-gubimgal-db";
const DEFAULT_STORE_NAME = "sessions";
const DEFAULT_SESSION_KEY = "active-session";

function isFiniteTriple(val: unknown): val is [number, number, number] {
  return (
    Array.isArray(val) &&
    val.length === 3 &&
    typeof val[0] === "number" &&
    Number.isFinite(val[0]) &&
    typeof val[1] === "number" &&
    Number.isFinite(val[1]) &&
    typeof val[2] === "number" &&
    Number.isFinite(val[2])
  );
}

function validateCamera(camera: unknown): CameraState | undefined {
  if (camera === undefined || camera === null) return undefined;
  if (typeof camera !== "object") {
    throw new SessionValidationError("Invalid camera state: expected object");
  }
  const c = camera as Record<string, unknown>;
  if (!isFiniteTriple(c.position) || !isFiniteTriple(c.target)) {
    throw new SessionValidationError(
      "Invalid camera state: position and target must be finite [x, y, z] tuples",
    );
  }
  return {
    position: [c.position[0], c.position[1], c.position[2]],
    target: [c.target[0], c.target[1], c.target[2]],
  };
}

function validateModelRecord(raw: unknown, index: number): ModelRecord {
  if (typeof raw !== "object" || raw === null) {
    throw new SessionValidationError(`Invalid model at index ${index}: expected object`);
  }
  const m = raw as Record<string, unknown>;
  if (typeof m.id !== "string" || m.id.trim() === "") {
    throw new SessionValidationError(`Invalid model at index ${index}: id must be non-empty string`);
  }
  if (typeof m.fileName !== "string" || m.fileName.trim() === "") {
    throw new SessionValidationError(
      `Invalid model at index ${index}: fileName must be non-empty string`,
    );
  }
  const validStatuses = new Set(["queued", "loading", "ready", "error"]);
  if (typeof m.status !== "string" || !validStatuses.has(m.status)) {
    throw new SessionValidationError(`Invalid model status at index ${index}`);
  }
  if (typeof m.visible !== "boolean") {
    throw new SessionValidationError(`Invalid model visible flag at index ${index}`);
  }
  const validUnits = new Set(["m", "mm", "unknown"]);
  if (typeof m.units !== "string" || !validUnits.has(m.units)) {
    throw new SessionValidationError(`Invalid model units at index ${index}`);
  }
  if (m.displayTransform !== undefined) {
    if (
      !Array.isArray(m.displayTransform) ||
      m.displayTransform.length !== 16 ||
      !m.displayTransform.every((n) => typeof n === "number" && Number.isFinite(n))
    ) {
      throw new SessionValidationError(
        `Invalid displayTransform at model index ${index}: must be 16 finite numbers`,
      );
    }
  }

  return structuredClone(m as unknown as ModelRecord);
}

function validateGisLayer(raw: unknown, index: number): GisLayerConfig {
  if (typeof raw !== "object" || raw === null) {
    throw new SessionValidationError(`Invalid GIS layer at index ${index}: expected object`);
  }
  const g = raw as Record<string, unknown>;
  if (typeof g.id !== "string" || g.id.trim() === "") {
    throw new SessionValidationError(`Invalid GIS layer at index ${index}: id required`);
  }
  const validKinds = new Set(["wms", "wmts", "basemap"]);
  if (typeof g.kind !== "string" || !validKinds.has(g.kind)) {
    throw new SessionValidationError(`Invalid GIS layer kind at index ${index}`);
  }
  if (typeof g.url !== "string" || g.url.trim() === "") {
    throw new SessionValidationError(`Invalid GIS layer url at index ${index}`);
  }
  if (typeof g.enabled !== "boolean") {
    throw new SessionValidationError(`Invalid GIS layer enabled flag at index ${index}`);
  }
  return {
    id: g.id,
    kind: g.kind as GisLayerConfig["kind"],
    url: g.url,
    ...(typeof g.layerName === "string" ? { layerName: g.layerName } : {}),
    enabled: g.enabled,
  };
}

/**
 * Valida y clona defensivamente un objeto `SessionState`.
 * Garantiza que ni referencias mutables externas ni JSON corrupto rompan la sesión (NFR-04).
 */
export function validateSessionState(input: unknown): SessionState {
  if (typeof input !== "object" || input === null) {
    throw new SessionValidationError("SessionState must be a non-null object");
  }
  const obj = input as Record<string, unknown>;
  if (obj.version !== 1) {
    throw new SessionValidationError(`Unsupported session version: ${String(obj.version)}`);
  }
  if (!Array.isArray(obj.models)) {
    throw new SessionValidationError("SessionState.models must be an array");
  }
  if (!Array.isArray(obj.gisLayers)) {
    throw new SessionValidationError("SessionState.gisLayers must be an array");
  }

  const models = obj.models.map((m, idx) => validateModelRecord(m, idx));
  const gisLayers = obj.gisLayers.map((g, idx) => validateGisLayer(g, idx));
  const camera = validateCamera(obj.camera);

  return {
    version: 1,
    models,
    ...(camera ? { camera } : {}),
    gisLayers,
  };
}

/**
 * Implementación de `SessionStoragePort` con soporte nativo para IndexedDB en navegador
 * y fallback en memoria determinista para entornos sin IndexedDB (Node/Vitest, modo privado restringido).
 * Nunca almacena buffers IFC pesados (RSK-03), únicamente metadatos `ModelRecord`, CRS, cámara y capas GIS.
 */
export class IndexedDbSessionStorageAdapter implements SessionStoragePort {
  private readonly dbName: string;
  private readonly storeName: string;
  private readonly sessionKey: string;
  private readonly idbFactory: IDBFactory | null;
  private readonly memoryFallback = new Map<string, string>();

  constructor(options: SessionStorageOptions = {}) {
    this.dbName = options.dbName ?? DEFAULT_DB_NAME;
    this.storeName = options.storeName ?? DEFAULT_STORE_NAME;
    this.sessionKey = options.sessionKey ?? DEFAULT_SESSION_KEY;
    this.idbFactory =
      options.idbFactory !== undefined
        ? options.idbFactory
        : typeof globalThis !== "undefined" && "indexedDB" in globalThis
          ? globalThis.indexedDB
          : null;
  }

  async saveSession(session: SessionState): Promise<void> {
    const validated = validateSessionState(session);
    const serialized = this.exportSessionJson(validated);

    if (!this.idbFactory) {
      this.memoryFallback.set(this.sessionKey, serialized);
      return;
    }

    const db = await this.openDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(this.storeName, "readwrite");
        const store = tx.objectStore(this.storeName);
        store.put(serialized, this.sessionKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error("IndexedDB write transaction failed"));
      });
    } finally {
      db.close();
    }
  }

  async loadSession(): Promise<SessionState | null> {
    if (!this.idbFactory) {
      const raw = this.memoryFallback.get(this.sessionKey);
      if (!raw) return null;
      return this.importSessionJson(raw);
    }

    const db = await this.openDb();
    try {
      const raw = await new Promise<unknown>((resolve, reject) => {
        const tx = db.transaction(this.storeName, "readonly");
        const store = tx.objectStore(this.storeName);
        const req = store.get(this.sessionKey);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error("IndexedDB read request failed"));
      });

      if (raw === undefined || raw === null) return null;
      if (typeof raw === "string") {
        return this.importSessionJson(raw);
      }
      return validateSessionState(raw);
    } finally {
      db.close();
    }
  }

  async clearSession(): Promise<void> {
    if (!this.idbFactory) {
      this.memoryFallback.delete(this.sessionKey);
      return;
    }

    const db = await this.openDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(this.storeName, "readwrite");
        const store = tx.objectStore(this.storeName);
        store.delete(this.sessionKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error("IndexedDB delete transaction failed"));
      });
    } finally {
      db.close();
    }
  }

  exportSessionJson(session: SessionState): string {
    const validated = validateSessionState(session);
    return JSON.stringify(validated, null, 2);
  }

  importSessionJson(json: string): SessionState {
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch (err) {
      throw new SessionValidationError(
        `Invalid session JSON: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    return validateSessionState(parsed);
  }

  private openDb(): Promise<IDBDatabase> {
    return new Promise<IDBDatabase>((resolve, reject) => {
      if (!this.idbFactory) {
        reject(new Error("IndexedDB is not available"));
        return;
      }
      const req = this.idbFactory.open(this.dbName, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error("Failed to open IndexedDB"));
    });
  }
}
