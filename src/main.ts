import { createApp, type App } from "./app";
import type { BimRendererPort, RendererCapabilities } from "./application/ports";
import type { ElementProperties, ElementRef, ModelId, SpatialNode } from "./domain/models";
import type { SessionState } from "./domain/session";
import { IfcLiteRendererAdapter } from "./infrastructure/ifclite/renderer";
import { LeafletGisMapAdapter } from "./infrastructure/gis-leaflet";
import { IndexedDbSessionStorageAdapter } from "./infrastructure/storage";
import { StatusBannerComponent, VirtualizedSpatialTree } from "./ui/components";
import { DrawingPreviewController, type ExportDownloadPayload } from "./ui/drawings";
import { MapSyncController, type ModelFootprintSyncResult } from "./ui/map";
import { ModelListPanelController, PropertyInspectorPanelController } from "./ui/panels";
import { renderRendererDiagnosticsHtml, SectionGizmoTool } from "./ui/viewer";
import { createIfcliteWorker } from "./workers/browser";
import { WorkerEngineClient } from "./workers/client";
import type { IfcEngine } from "./workers/engine";

export interface ViewerShellOptions {
  renderer?: BimRendererPort;
  engine?: IfcEngine;
  storage?: IndexedDbSessionStorageAdapter;
  gisMap?: LeafletGisMapAdapter;
}

export interface ViewerShellInstance {
  app: App;
  renderer: BimRendererPort;
  capabilities: RendererCapabilities;
  statusBanner: StatusBannerComponent;
  modelListPanel: ModelListPanelController;
  spatialTree: VirtualizedSpatialTree;
  propertyInspector: PropertyInspectorPanelController;
  sectionGizmo: SectionGizmoTool;
  drawingPreview: DrawingPreviewController;
  gisMap: LeafletGisMapAdapter;
  mapSync: MapSyncController;
  storage: IndexedDbSessionStorageAdapter;
  loadIfcFile(file: File): Promise<{ modelId: ModelId; gisSync: ModelFootprintSyncResult }>;
  selectAndInspectElement(ref: ElementRef | null): Promise<ElementProperties | null>;
  /** Color del modelo en el panel y en el visor 3D. */
  setModelColor(modelId: ModelId, hexColor: string): void;
  generateAndExportSection(
    elevationMeters?: number,
  ): Promise<{ dxf: ExportDownloadPayload; svg: ExportDownloadPayload }>;
  saveCurrentSession(): Promise<SessionState>;
  renderShellHtml(): string;
}

export interface ShellPanelsHtml {
  backend: string;
  statusBanner: string;
  modelList: string;
  spatialTree: string;
  diagnostics: string;
  propertyInspector: string;
}

/**
 * Maquetación completa del shell. Sin argumentos produce el esqueleto estático (canvas, mapa, controles)
 * que debe existir en el DOM antes de `bootstrapViewerApp` (el renderer necesita el canvas real
 * e `initMap` el contenedor `#gis-map-container`).
 */
export function renderShellLayoutHtml(panels: Partial<ShellPanelsHtml> = {}): string {
  return `<div class="visor-shell" data-backend="${panels.backend ?? "pending"}">
      <header class="viewer-toolbar" role="toolbar" aria-label="Herramientas principales BIM/GIS">
        <strong>VisorGuBIMGal</strong>
        <label class="toolbar-file">Abrir IFC
          <input type="file" id="ifc-file-input" accept=".ifc" multiple />
        </label>
        <label>Cota de sección (m)
          <input type="number" id="section-elevation" value="1.2" step="0.1" />
        </label>
        <button type="button" id="generate-section-btn" disabled>Generar sección</button>
        <span id="export-links" aria-live="polite"></span>
        <div id="status-banner">${panels.statusBanner ?? ""}</div>
      </header>
      <div class="viewer-workspace">
        <aside class="viewer-sidebar-left">
          <div id="model-list-panel">${panels.modelList ?? ""}</div>
          <div id="spatial-tree-panel">${panels.spatialTree ?? ""}</div>
        </aside>
        <main class="viewer-stage">
          <div class="viewer-canvas-wrap">
            <canvas id="bim-canvas" aria-label="Visor 3D BIM"></canvas>
            <div id="renderer-diagnostics">${panels.diagnostics ?? ""}</div>
            <div id="renderer-hud" aria-live="polite"></div>
          </div>
          <div class="viewer-bottom-split">
            <div id="gis-map-container" aria-label="Mapa GIS 2D"></div>
            <div id="drawing-preview-panel" aria-label="Previsualización 2D DXF/SVG"></div>
          </div>
        </main>
        <aside class="viewer-sidebar-right" id="property-inspector-panel">
          ${panels.propertyInspector ?? ""}
        </aside>
      </div>
    </div>`;
}

/**
 * Inicializa y conecta todos los adaptadores y controladores UI del visor BIM/GIS (`src/main.ts`).
 * Cumple la regla de arquitectura hexagonal: `ui` y ` infrastructure` sólo se ensamblan aquí y en `src/app/`.
 */
export async function bootstrapViewerApp(
  canvas?: HTMLCanvasElement | null,
  options: ViewerShellOptions = {},
): Promise<ViewerShellInstance> {
  const renderer = options.renderer ?? new IfcLiteRendererAdapter();
  const app = createApp({
    renderer,
    engine: options.engine,
  });

  const capabilities = await renderer.init((canvas ?? ({} as HTMLCanvasElement)) as HTMLCanvasElement);

  const statusBanner = new StatusBannerComponent();
  const spatialTree = new VirtualizedSpatialTree(28, 3);
  const propertyInspector = new PropertyInspectorPanelController(app.useCases.getElementProperties);
  const sectionGizmo = new SectionGizmoTool(renderer);
  const drawingPreview = new DrawingPreviewController(app.drawings, app.exporter);

  const gisMap = options.gisMap ?? new LeafletGisMapAdapter();
  gisMap.initMap("gis-map-container");
  const mapSync = new MapSyncController(gisMap, app.coordinates);

  // Sin `idbFactory` usa `globalThis.indexedDB`; cae a memoria solo donde no existe (Node, modo privado restringido).
  const storage = options.storage ?? new IndexedDbSessionStorageAdapter();

  // Adaptador ligero de LoadIfcUseCase sobre la cola de concurrencia de `createApp`
  const modelListPanel = new ModelListPanelController({
    registry: app.registry,
    loadIfc: {
      execute: async (file: File) => {
        const { ids, done } = app.useCases.loadQueue.enqueue([file]);
        await done;
        return ids[0];
      },
    },
    removeModel: app.useCases.removeModel,
    toggleVisibility: app.useCases.toggleVisibility,
    statusBanner,
  });

  // Estado por modelo fuera del registro (árbol, mapa, avisos); se limpia cuando el modelo desaparece.
  const treeRoots = new Map<ModelId, SpatialNode>();
  const knownModels = new Set<ModelId>();
  modelListPanel.subscribe((models) => {
    const present = new Set(models.map((m) => m.id));
    for (const id of knownModels) {
      if (present.has(id)) continue;
      knownModels.delete(id);
      treeRoots.delete(id);
      mapSync.unsyncModel(id);
      statusBanner.dismiss(`crs:${id}`);
      statusBanner.dismiss(`mesh:${id}`);
    }
    spatialTree.setRoots([...treeRoots.values()]);
  });

  /** Envía el teselado real del modelo al visor 3D. Un fallo no invalida el modelo (árbol y planos siguen). */
  async function uploadModelMesh(modelId: ModelId): Promise<void> {
    if (!(renderer instanceof IfcLiteRendererAdapter)) return;
    try {
      const mesh = await app.geometry.getModelMesh(modelId);
      if (!app.registry.has(modelId)) return; // retirado mientras se teselaba
      renderer.uploadModelMeshBuffers(modelId, mesh.positions, mesh.indices, mesh.expressIds);
    } catch (err) {
      if (!app.registry.has(modelId)) return;
      statusBanner.setWarning(
        `mesh:${modelId}`,
        `No se pudo generar la geometría 3D de "${app.registry.get(modelId).fileName}": ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  async function loadIfcFile(
    file: File,
  ): Promise<{ modelId: ModelId; gisSync: ModelFootprintSyncResult }> {
    const modelId = await modelListPanel.openModelFile(file);
    knownModels.add(modelId);
    const record = app.registry.get(modelId);
    if (record.status !== "ready") {
      return { modelId, gisSync: { modelId, georeferenced: false } };
    }

    const [tree] = await Promise.all([
      app.useCases.getSpatialTree.execute(modelId),
      uploadModelMesh(modelId),
    ]);
    if (!app.registry.has(modelId)) {
      return { modelId, gisSync: { modelId, georeferenced: false } };
    }
    treeRoots.set(modelId, tree);
    spatialTree.setRoots([...treeRoots.values()]);
    // El color del panel y el del visor 3D parten del mismo valor.
    if (renderer instanceof IfcLiteRendererAdapter) {
      const color = renderer.getModelColor(modelId);
      if (color) modelListPanel.setModelColor(modelId, color);
    }

    const gisSync = mapSync.syncModelToMap(record);
    if (!gisSync.georeferenced && gisSync.warning) {
      statusBanner.setWarning(`crs:${modelId}`, gisSync.warning);
    }
    return { modelId, gisSync };
  }

  function setModelColor(modelId: ModelId, hexColor: string): void {
    modelListPanel.setModelColor(modelId, hexColor);
    if (renderer instanceof IfcLiteRendererAdapter) renderer.setModelColor(modelId, hexColor);
  }

  async function selectAndInspectElement(ref: ElementRef | null): Promise<ElementProperties | null> {
    renderer.highlightElement(ref);
    spatialTree.selectNode(ref);
    return propertyInspector.inspectElement(ref);
  }

  async function generateAndExportSection(
    elevationMeters = 1.2,
  ): Promise<{ dxf: ExportDownloadPayload; svg: ExportDownloadPayload }> {
    sectionGizmo.setEnabled(true);
    const gizmoState = sectionGizmo.setElevation(elevationMeters);
    const readyModelIds = app.registry
      .list()
      .filter((m) => m.status === "ready" && m.visible)
      .map((m) => m.id);

    await drawingPreview.generatePreview(readyModelIds, gizmoState.plane);
    // Nombre legible: el fichero IFC (sin extensión) si hay uno, "federado" si hay varios.
    const baseName =
      readyModelIds.length === 1
        ? app.registry.get(readyModelIds[0]).fileName.replace(/\.ifc$/i, "")
        : "federado";
    const now = new Date().toISOString();
    return {
      dxf: drawingPreview.exportDxfPayload(now, baseName),
      svg: drawingPreview.exportSvgPayload(now, baseName),
    };
  }

  async function saveCurrentSession(): Promise<SessionState> {
    const session: SessionState = {
      version: 1,
      models: app.registry.list(),
      camera: {
        position: [15, -25, 12],
        target: [0, 0, 0],
      },
      gisLayers: [...gisMap.getLayers()],
    };
    await storage.saveSession(session);
    return session;
  }

  function renderShellHtml(): string {
    return renderShellLayoutHtml({
      backend: capabilities.backend,
      statusBanner: statusBanner.renderAccessibleHtml(),
      modelList: modelListPanel.renderAccessibleHtml(),
      spatialTree: spatialTree.renderAccessibleHtml(0, 400),
      diagnostics: renderRendererDiagnosticsHtml(capabilities),
      propertyInspector: propertyInspector.renderAccessibleHtml(),
    });
  }

  return {
    app,
    renderer,
    capabilities,
    statusBanner,
    modelListPanel,
    spatialTree,
    propertyInspector,
    sectionGizmo,
    drawingPreview,
    gisMap,
    mapSync,
    storage,
    loadIfcFile,
    selectAndInspectElement,
    setModelColor,
    generateAndExportSection,
    saveCurrentSession,
    renderShellHtml,
  };
}

/** Reconstruye un `ElementRef` desde `data-ref` (el parser HTML sustituye el separador U+0000 por U+FFFD). */
function parseElementKey(key: string): ElementRef | null {
  const match = /^(.*)[\u0000�](\d+)$/.exec(key);
  return match ? { modelId: match[1], expressId: Number(match[2]) } : null;
}

/**
 * Monta el shell en el DOM: primero el esqueleto estático (canvas + contenedor GIS), después
 * `bootstrapViewerApp` con el canvas real, y por último conecta los controles a la instancia.
 */
export async function mountViewerShell(
  rootEl: HTMLElement,
  options: ViewerShellOptions = {},
): Promise<ViewerShellInstance> {
  rootEl.innerHTML = renderShellLayoutHtml();
  const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
    rootEl.querySelector<T>(`#${id}`) as T;

  const shell = await bootstrapViewerApp(byId<HTMLCanvasElement>("bim-canvas"), options);
  rootEl.querySelector<HTMLElement>(".visor-shell")!.dataset.backend = shell.capabilities.backend;

  const fileInput = byId<HTMLInputElement>("ifc-file-input");
  const elevationInput = byId<HTMLInputElement>("section-elevation");
  const sectionButton = byId<HTMLButtonElement>("generate-section-btn");
  const exportLinks = byId("export-links");
  const treePanel = byId("spatial-tree-panel");
  const drawingPanel = byId("drawing-preview-panel");
  let objectUrls: string[] = [];

  if (shell.renderer instanceof IfcLiteRendererAdapter) {
    const hud = byId("renderer-hud");
    shell.renderer.setStatusListener((status, selected) => {
      hud.textContent = selected ? `${status} · ${selected}` : status;
    });
  }

  function refreshPanels(): void {
    byId("status-banner").innerHTML = shell.statusBanner.renderAccessibleHtml();
    byId("model-list-panel").innerHTML = shell.modelListPanel.renderAccessibleHtml();
    treePanel.innerHTML = shell.spatialTree.renderAccessibleHtml(
      treePanel.scrollTop,
      treePanel.clientHeight || 400,
    );
    byId("renderer-diagnostics").innerHTML = renderRendererDiagnosticsHtml(shell.capabilities);
    byId("property-inspector-panel").innerHTML = shell.propertyInspector.renderAccessibleHtml();
    sectionButton.disabled = !shell.app.registry
      .list()
      .some((m) => m.status === "ready" && m.visible);
  }

  async function run(bannerId: string, action: () => Promise<unknown>): Promise<void> {
    try {
      await action();
    } catch (err) {
      console.error(err);
      shell.statusBanner.setError(bannerId, err instanceof Error ? err.message : String(err));
    } finally {
      refreshPanels();
    }
  }

  function addDownloadLink(payload: ExportDownloadPayload, label: string): void {
    const url = URL.createObjectURL(
      payload.content instanceof Blob
        ? payload.content
        : new Blob([payload.content], { type: payload.mimeType }),
    );
    objectUrls.push(url);
    const link = document.createElement("a");
    link.href = url;
    link.download = payload.fileName;
    link.textContent = label;
    exportLinks.append(link, " ");
  }

  // Las llamadas a la API (también desde `window.__shell`) refrescan los paneles igual que la UI.
  const withRefresh =
    <A extends unknown[], R>(fn: (...args: A) => Promise<R>) =>
    async (...args: A): Promise<R> => {
      try {
        return await fn(...args);
      } finally {
        refreshPanels();
      }
    };
  const api: ViewerShellInstance = {
    ...shell,
    loadIfcFile: withRefresh(shell.loadIfcFile),
    selectAndInspectElement: withRefresh(shell.selectAndInspectElement),
    generateAndExportSection: withRefresh(shell.generateAndExportSection),
  };
  // Retiradas, visibilidad y colores hechos desde la API.
  shell.modelListPanel.subscribe(() => refreshPanels());

  fileInput.addEventListener("change", () => {
    const files = [...(fileInput.files ?? [])];
    fileInput.value = "";
    void run("load", () => Promise.all(files.map((f) => api.loadIfcFile(f))));
  });

  sectionButton.addEventListener("click", () => {
    void run("section", async () => {
      const elevation = Number(elevationInput.value);
      const { dxf, svg } = await api.generateAndExportSection(
        Number.isFinite(elevation) ? elevation : 1.2,
      );
      objectUrls.forEach((u) => URL.revokeObjectURL(u));
      objectUrls = [];
      exportLinks.replaceChildren();
      addDownloadLink(dxf, "Descargar DXF");
      addDownloadLink(svg, "Descargar SVG");
      // <img> en lugar de innerHTML: el SVG lleva textos derivados del IFC y no debe ejecutarse como DOM.
      const preview = document.createElement("img");
      preview.src = objectUrls[objectUrls.length - 1];
      preview.alt = `Sección a cota ${elevation} m`;
      drawingPanel.replaceChildren(preview);
    });
  });

  byId("model-list-panel").addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLElement>("button[data-action]");
    const modelId = button?.closest<HTMLElement>("li[data-model-id]")?.dataset.modelId;
    if (!button || !modelId) return;
    if (button.dataset.action === "toggle-visibility") {
      void run("visibility", async () => shell.modelListPanel.toggleModelVisibility(modelId));
    } else if (button.dataset.action === "remove") {
      void run("remove", () => shell.modelListPanel.removeModel(modelId));
    }
  });

  byId("model-list-panel").addEventListener("change", (event) => {
    const input = event.target as HTMLInputElement;
    const modelId = input.closest<HTMLElement>("li[data-model-id]")?.dataset.modelId;
    if (input.dataset.action !== "color" || !modelId) return;
    void run("color", async () => shell.setModelColor(modelId, input.value));
  });

  treePanel.addEventListener("click", (event) => {
    const item = (event.target as HTMLElement).closest<HTMLElement>('[role="treeitem"][data-ref]');
    const ref = item ? parseElementKey(item.dataset.ref ?? "") : null;
    if (!item || !ref) return;
    if (item.hasAttribute("aria-expanded")) shell.spatialTree.toggleExpand(ref);
    void run("inspect", () => api.selectAndInspectElement(ref));
  });

  treePanel.addEventListener("scroll", () => {
    treePanel.innerHTML = shell.spatialTree.renderAccessibleHtml(
      treePanel.scrollTop,
      treePanel.clientHeight || 400,
    );
  });

  refreshPanels();
  return api;
}

// Auto-mount en navegador cuando existe #app (parseo y secciones en el Web Worker, RSK-03)
if (typeof document !== "undefined") {
  const rootEl = document.getElementById("app");
  if (rootEl) {
    const worker = createIfcliteWorker();
    // `PortLike` tipa `onmessage` con `{ data }`; un Worker real es compatible en ejecución.
    const port = worker as unknown as ConstructorParameters<typeof WorkerEngineClient>[0];
    const engine = new WorkerEngineClient(port, { onTerminate: () => worker.terminate() });
    mountViewerShell(rootEl, { engine })
      .then((shell) => {
        // Acceso de depuración desde la consola del navegador
        (window as unknown as { __shell?: ViewerShellInstance }).__shell = shell;
      })
      .catch((err) => {
        console.error(err);
        rootEl.textContent = `No se pudo iniciar el visor: ${err instanceof Error ? err.message : String(err)}`;
      });
  }
}
