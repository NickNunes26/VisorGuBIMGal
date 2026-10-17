import { describe, expect, it } from "vitest";
import {
  IndexedDbSessionStorageAdapter,
  SessionValidationError,
  validateSessionState,
} from "../../../src/infrastructure/storage";
import type { SessionState } from "../../../src/domain/session";

const sampleSession: SessionState = {
  version: 1,
  models: [
    {
      id: "model-a",
      fileName: "edificio_norte.ifc",
      schema: "IFC4",
      status: "ready",
      visible: true,
      color: "#2563eb",
      units: "m",
      coordinateReference: {
        crsId: "EPSG:25829",
        source: "ifc-map-conversion",
        localToMap: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 548120.5, 4736210.2, 24.5, 1],
        verticalDatum: "EGM08-REDNAP",
        confidence: "verified",
      },
      displayTransform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 10, -5, 0, 1],
    },
    {
      id: "model-b",
      fileName: "instalaciones_mep.ifc",
      schema: "IFC2X3",
      status: "ready",
      visible: false,
      units: "mm",
    },
  ],
  camera: {
    position: [25.5, -40.0, 18.2],
    target: [0, 0, 3.5],
  },
  gisLayers: [
    {
      id: "ign-base",
      kind: "wms",
      url: "https://www.ign.es/wms-inspire/ign-base",
      layerName: "IGNBaseTodo",
      enabled: true,
    },
    {
      id: "osm-basemap",
      kind: "basemap",
      url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      enabled: true,
    },
  ],
};

describe("Dev 05 — IndexedDbSessionStorageAdapter & SessionState validation", () => {
  it("returns null when no session has been stored yet", async () => {
    const storage = new IndexedDbSessionStorageAdapter({ idbFactory: null });
    expect(await storage.loadSession()).toBeNull();
  });

  it("saves and restores a complete federated SessionState with CRS, camera and GIS layers", async () => {
    const storage = new IndexedDbSessionStorageAdapter({ idbFactory: null });
    await storage.saveSession(sampleSession);

    const loaded = await storage.loadSession();
    expect(loaded).toEqual(sampleSession);
    expect(loaded).not.toBe(sampleSession);
  });

  it("isolates stored session from external mutations (defensive cloning)", async () => {
    const storage = new IndexedDbSessionStorageAdapter({ idbFactory: null });
    const mutableCopy = structuredClone(sampleSession);
    await storage.saveSession(mutableCopy);

    mutableCopy.models[0].visible = false;
    mutableCopy.camera!.position[0] = 9999;

    const loaded = await storage.loadSession();
    expect(loaded?.models[0].visible).toBe(true);
    expect(loaded?.camera?.position[0]).toBe(25.5);
  });

  it("exports formatted JSON and re-imports it losslessly", () => {
    const storage = new IndexedDbSessionStorageAdapter({ idbFactory: null });
    const json = storage.exportSessionJson(sampleSession);
    expect(json).toContain('"EPSG:25829"');
    expect(json).toContain('"IGNBaseTodo"');

    const roundTrip = storage.importSessionJson(json);
    expect(roundTrip).toEqual(sampleSession);
  });

  it("clears the stored session cleanly", async () => {
    const storage = new IndexedDbSessionStorageAdapter({ idbFactory: null });
    await storage.saveSession(sampleSession);
    await storage.clearSession();
    expect(await storage.loadSession()).toBeNull();
  });

  it("works with a simulated browser IDBFactory (IndexedDB transaction lifecycle)", async () => {
    const storeData = new Map<string, unknown>();
    let closedCount = 0;

    const fakeIdbFactory = {
      open: (_name: string, _version?: number) => {
        const req: Record<string, unknown> = {};
        queueMicrotask(() => {
          const fakeDb = {
            objectStoreNames: { contains: () => false },
            createObjectStore: () => ({}),
            transaction: (_storeName: string, _mode: string) => {
              const tx: Record<string, unknown> = {
                objectStore: () => ({
                  put: (val: unknown, key: string) => {
                    storeData.set(key, val);
                    queueMicrotask(() => {
                      if (typeof tx.oncomplete === "function") tx.oncomplete();
                    });
                  },
                  get: (key: string) => {
                    const getReq: Record<string, unknown> = {};
                    queueMicrotask(() => {
                      getReq.result = storeData.get(key);
                      if (typeof getReq.onsuccess === "function") getReq.onsuccess();
                    });
                    return getReq;
                  },
                  delete: (key: string) => {
                    storeData.delete(key);
                    queueMicrotask(() => {
                      if (typeof tx.oncomplete === "function") tx.oncomplete();
                    });
                  },
                }),
              };
              return tx;
            },
            close: () => {
              closedCount += 1;
            },
          };
          req.result = fakeDb;
          if (typeof req.onupgradeneeded === "function") req.onupgradeneeded();
          if (typeof req.onsuccess === "function") req.onsuccess();
        });
        return req;
      },
    } as unknown as IDBFactory;

    const storage = new IndexedDbSessionStorageAdapter({ idbFactory: fakeIdbFactory });
    await storage.saveSession(sampleSession);
    const loaded = await storage.loadSession();
    expect(loaded).toEqual(sampleSession);

    await storage.clearSession();
    expect(await storage.loadSession()).toBeNull();
    expect(closedCount).toBe(4);
  });

  it("rejects corrupted JSON and invalid SessionState schemas with SessionValidationError", () => {
    const storage = new IndexedDbSessionStorageAdapter({ idbFactory: null });

    expect(() => storage.importSessionJson("{bad json")).toThrow(SessionValidationError);
    expect(() => validateSessionState({ version: 2, models: [], gisLayers: [] })).toThrow(
      SessionValidationError,
    );
    expect(() =>
      validateSessionState({
        version: 1,
        models: [{ id: "", fileName: "a.ifc", status: "ready", visible: true, units: "m" }],
        gisLayers: [],
      }),
    ).toThrow(SessionValidationError);
    expect(() =>
      validateSessionState({
        version: 1,
        models: [],
        camera: { position: [1, 2, Number.NaN], target: [0, 0, 0] },
        gisLayers: [],
      }),
    ).toThrow(SessionValidationError);
  });
});
