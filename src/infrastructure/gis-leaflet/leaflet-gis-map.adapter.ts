import type { GisMapPort } from "../../application/ports/gis-map.port";
import type { GisLayerConfig } from "../../domain/session";

export interface BasemapPreset {
  id: string;
  label: string;
  urlTemplate: string;
  attribution: string;
  maxZoom: number;
}

export const DEFAULT_BASEMAP_PRESETS: readonly BasemapPreset[] = [
  {
    id: "osm-standard",
    label: "OpenStreetMap",
    urlTemplate: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "© OpenStreetMap contributors",
    maxZoom: 19,
  },
  {
    id: "ign-pnoa",
    label: "Ortofoto PNOA (IGN España)",
    urlTemplate: "https://www.ign.es/wmts/pnoa-ma?request=GetTile&layer=OI.OrthoimageCoverage&TileMatrixSet=GoogleMapsCompatible&TileMatrix={z}&TileCol={x}&TileRow={y}&format=image/jpeg",
    attribution: "© Instituto Geográfico Nacional (PNOA)",
    maxZoom: 20,
  },
];

export interface GisLayerWarning {
  url: string;
  layerName: string;
  reason: string;
  timestamp: number;
}

export interface MarkerRecord {
  coords: [number, number];
  label: string;
}

export interface PolygonRecord {
  rings: [number, number][];
}

/**
 * Contrato mínimo del motor Leaflet (window.L o inyectado en tests),
 * manteniendo el adaptador libre de dependencias rígidas mientras soporta Leaflet real.
 */
export interface LeafletEngineLike {
  createMap?(containerId: string, center: [number, number], zoom: number): void;
  setTileLayer?(urlTemplate: string, attribution: string): void;
  addWmsTileLayer?(url: string, layerName: string): Promise<void> | void;
  addMarker?(latLon: [number, number], label: string): void;
  addPolygon?(latLonRings: [number, number][]): void;
  clearOverlays?(): void;
}

export interface LeafletGisMapOptions {
  defaultCenter?: [number, number]; // [lon, lat]
  defaultZoom?: number;
  engine?: LeafletEngineLike;
  /** Función opcional de sondeo CORS/disponibilidad de WMS. */
  wmsProbe?: (url: string, layerName: string) => Promise<void>;
  onWarning?: (warning: GisLayerWarning) => void;
}

/**
 * Calcula los 4 vértices en coordenadas locales XY de la Caja Envolvente Orientada (OBB)
 * a partir de dimensiones `[width, depth]`, origen local `[ox, oy]` y rotación en radianes (`RSK-05`).
 */
export function computeLocalObbCorners(
  originXY: [number, number],
  sizeXY: [number, number],
  rotationRad = 0,
): [number, number][] {
  const [ox, oy] = originXY;
  const [w, d] = sizeXY;
  const cos = Math.cos(rotationRad);
  const sin = Math.sin(rotationRad);

  const localOffsets: [number, number][] = [
    [0, 0],
    [w, 0],
    [w, d],
    [0, d],
  ];

  return localOffsets.map(([dx, dy]) => [
    ox + dx * cos - dy * sin,
    oy + dx * sin + dy * cos,
  ]);
}

/**
 * Implementación de `GisMapPort` (Dev 06).
 * Soporta mapas base (OSM, Ortofoto PNOA), capas OGC WMS/WMTS con degradación controlada ante fallos CORS
 * (`SPEC_IFCLITE_BIM_GIS_VIEWER.md` §8.3) y representación de marcador + huella OBB (`RSK-05`).
 */
export class LeafletGisMapAdapter implements GisMapPort {
  private containerId: string | null = null;
  private activeBasemap: BasemapPreset = DEFAULT_BASEMAP_PRESETS[0];
  private readonly layers: GisLayerConfig[] = [];
  private readonly markers: MarkerRecord[] = [];
  private readonly polygons: PolygonRecord[] = [];
  private readonly warnings: GisLayerWarning[] = [];
  private readonly defaultCenter: [number, number];
  private readonly defaultZoom: number;
  private readonly engine?: LeafletEngineLike;
  private readonly wmsProbe?: (url: string, layerName: string) => Promise<void>;
  private readonly onWarning?: (warning: GisLayerWarning) => void;

  constructor(options: LeafletGisMapOptions = {}) {
    this.defaultCenter = options.defaultCenter ?? [-8.5448, 42.8782]; // Galicia (Santiago) por defecto
    this.defaultZoom = options.defaultZoom ?? 16;
    this.engine = options.engine;
    this.wmsProbe = options.wmsProbe;
    this.onWarning = options.onWarning;
  }

  initMap(containerId: string): void {
    if (!containerId || containerId.trim() === "") {
      throw new Error("Container ID is required to initialize GIS map");
    }
    this.containerId = containerId;
    const [lon, lat] = this.defaultCenter;
    this.engine?.createMap?.(containerId, [lat, lon], this.defaultZoom);
    this.engine?.setTileLayer?.(this.activeBasemap.urlTemplate, this.activeBasemap.attribution);
    this.syncDomContainer();
  }

  setBasemap(presetId: string): BasemapPreset {
    this.ensureInitialized();
    const found = DEFAULT_BASEMAP_PRESETS.find((b) => b.id === presetId);
    if (!found) {
      throw new Error(`Unknown basemap preset: ${presetId}`);
    }
    this.activeBasemap = found;
    this.engine?.setTileLayer?.(found.urlTemplate, found.attribution);
    this.syncDomContainer();
    return found;
  }

  async addWmsLayer(url: string, layerName: string): Promise<void> {
    this.ensureInitialized();
    const cleanUrl = url.trim();
    const cleanLayer = layerName.trim();
    if (!cleanUrl || !cleanLayer) {
      throw new Error("WMS URL and layerName must be non-empty");
    }

    try {
      if (!/^https?:\/\//i.test(cleanUrl)) {
        throw new Error("WMS URL must use http:// or https:// protocol");
      }
      if (this.wmsProbe) {
        await this.wmsProbe(cleanUrl, cleanLayer);
      }
      await this.engine?.addWmsTileLayer?.(cleanUrl, cleanLayer);
      this.layers.push({
        id: `wms:${cleanLayer}:${this.layers.length + 1}`,
        kind: "wms",
        url: cleanUrl,
        layerName: cleanLayer,
        enabled: true,
      });
    } catch (err) {
      // Degradación controlada (SPEC §8.3): registrar advertencia y permitir continuar sin romper el visor
      const warning: GisLayerWarning = {
        url: cleanUrl,
        layerName: cleanLayer,
        reason: err instanceof Error ? err.message : String(err),
        timestamp: Date.now(),
      };
      this.warnings.push(warning);
      this.onWarning?.(warning);
    }
    this.syncDomContainer();
  }

  setMarker(coords: [number, number], label: string): void {
    this.ensureInitialized();
    const [lon, lat] = coords;
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
      throw new Error("Marker coordinates must be finite [lon, lat] numbers");
    }
    this.markers.push({ coords: [lon, lat], label });
    // Leaflet usa convención [lat, lon] internamente
    this.engine?.addMarker?.([lat, lon], label);
    this.syncDomContainer();
  }

  drawPolygon(rings: [number, number][]): void {
    this.ensureInitialized();
    if (rings.length < 3) {
      throw new Error("Polygon requires at least 3 vertices");
    }
    const copy = rings.map(([lon, lat]): [number, number] => [lon, lat]);
    this.polygons.push({ rings: copy });
    const latLonRings = copy.map(([lon, lat]): [number, number] => [lat, lon]);
    this.engine?.addPolygon?.(latLonRings);
    this.syncDomContainer();
  }

  clearOverlays(): void {
    this.ensureInitialized();
    this.markers.length = 0;
    this.polygons.length = 0;
    this.engine?.clearOverlays?.();
    this.syncDomContainer();
  }

  /**
   * Genera una representación SVG/HTML autónoma del mapa GIS 2D (retícula cartográfica,
   * capa base activa, capas WMS, marcadores y huellas OBB) sin realizar peticiones de red externas (`TC-011`).
   */
  renderViewportHtml(): string {
    const width = 360;
    const height = 200;

    // Determinar centro de proyección a partir del último marcador, polígono o centro por defecto
    let centerLon = this.defaultCenter[0];
    let centerLat = this.defaultCenter[1];
    if (this.markers.length > 0) {
      const last = this.markers[this.markers.length - 1];
      centerLon = last.coords[0];
      centerLat = last.coords[1];
    } else if (this.polygons.length > 0 && this.polygons[0].rings.length > 0) {
      const ring = this.polygons[this.polygons.length - 1].rings;
      centerLon = ring.reduce((acc, p) => acc + p[0], 0) / ring.length;
      centerLat = ring.reduce((acc, p) => acc + p[1], 0) / ring.length;
    }

    // Escala local (~0.002 grados de ventana) para visualizar tanto huellas OBB de edificios como el marcador
    const spanDeg = 0.0016;
    const projectLonLat = ([lon, lat]: [number, number]): [number, number] => {
      const nx = (lon - centerLon) / spanDeg;
      const ny = (lat - centerLat) / spanDeg;
      const x = Math.max(16, Math.min(width - 16, width * 0.5 + nx * (width * 0.38)));
      const y = Math.max(24, Math.min(height - 24, height * 0.54 - ny * (height * 0.38)));
      return [Number(x.toFixed(1)), Number(y.toFixed(1))];
    };

    const gridLines: string[] = [];
    for (let gx = 45; gx < width; gx += 45) {
      gridLines.push(
        `<line x1="${gx}" y1="0" x2="${gx}" y2="${height}" stroke="#1e293b" stroke-width="1" />`,
      );
    }
    for (let gy = 40; gy < height; gy += 40) {
      gridLines.push(
        `<line x1="0" y1="${gy}" x2="${width}" y2="${gy}" stroke="#1e293b" stroke-width="1" />`,
      );
    }

    const polygonSvg = this.polygons
      .map((poly, idx) => {
        const pts = poly.rings
          .map((pt) => {
            const [x, y] = projectLonLat(pt);
            return `${x},${y}`;
          })
          .join(" ");
        return `<polygon class="gis-obb-footprint" data-polygon-index="${idx}" points="${pts}" fill="rgba(56, 189, 248, 0.28)" stroke="#38bdf8" stroke-width="2" />`;
      })
      .join("");

    const markerSvg = this.markers
      .map((m, idx) => {
        const [x, y] = projectLonLat(m.coords);
        const safeLabel = m.label
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");
        return `<g class="gis-marker" data-marker-index="${idx}" transform="translate(${x},${y})">
          <circle r="5" fill="#f59e0b" stroke="#0f172a" stroke-width="1.5" />
          <text x="8" y="4" fill="#f8fafc" font-size="11" font-family="system-ui, sans-serif">${safeLabel}</text>
        </g>`;
      })
      .join("");

    const safeBasemap = this.activeBasemap.label
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    return `<div class="gis-viewport" data-basemap="${this.activeBasemap.id}" data-wms-count="${this.layers.length}" style="position:relative;width:100%;height:100%;min-height:160px;background:#0f172a;color:#e2e8f0;overflow:hidden;font-family:system-ui,sans-serif;">
      <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" style="width:100%;height:100%;display:block;" role="img" aria-label="Mapa GIS 2D (${safeBasemap})">
        <rect width="${width}" height="${height}" fill="#0f172a" />
        ${gridLines.join("")}
        ${polygonSvg}
        ${markerSvg}
      </svg>
      <div class="gis-hud" style="position:absolute;top:6px;left:8px;right:8px;display:flex;justify-content:space-between;font-size:11px;background:rgba(15,23,42,0.82);padding:3px 6px;border-radius:4px;pointer-events:none;">
        <span><strong>GIS 2D:</strong> ${safeBasemap} (WMS: ${this.layers.length})</span>
        <span>[${centerLon.toFixed(4)}, ${centerLat.toFixed(4)}] z${this.defaultZoom}</span>
      </div>
    </div>`;
  }

  private syncDomContainer(): void {
    if (!this.containerId || this.engine) return;
    if (typeof document === "undefined" || typeof document.getElementById !== "function") {
      return;
    }
    const el = document.getElementById(this.containerId);
    if (el) {
      el.innerHTML = this.renderViewportHtml();
    }
  }

  getContainerId(): string | null {
    return this.containerId;
  }

  getActiveBasemap(): BasemapPreset {
    return this.activeBasemap;
  }

  getLayers(): readonly GisLayerConfig[] {
    return this.layers;
  }

  getMarkers(): readonly MarkerRecord[] {
    return this.markers;
  }

  getPolygons(): readonly PolygonRecord[] {
    return this.polygons;
  }

  getWarnings(): readonly GisLayerWarning[] {
    return this.warnings;
  }

  private ensureInitialized(): void {
    if (!this.containerId) {
      throw new Error("GIS Map has not been initialized. Call initMap(containerId) first.");
    }
  }
}
