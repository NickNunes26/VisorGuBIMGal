import type { DrawingDocument, DrawingEntity, SectionPlane } from "../../domain/drawings";
import type { ModelId } from "../../domain/models";
import type { DrawingGeneratorPort } from "../../application/ports/drawing-generator.port";
import type { ExportPort } from "../../application/ports/export.port";

export interface Viewport2DTransform {
  zoom: number;
  panX: number;
  panY: number;
}

export interface ExportDownloadPayload {
  fileName: string;
  mimeType: string;
  content: Blob | string;
}

/**
 * Construye nombres de archivo parametrizados y seguros (`<modelo>_<tipo>_<fecha>.<ext>`)
 * según `SPEC_IFCLITE_BIM_GIS_VIEWER.md` §9.1 y `DISTRIBUCION_TRABAJO_PARALELO_10_DEVS.md` Dev 04/11.
 */
export function buildDrawingExportFileName(
  doc: DrawingDocument,
  ext: "dxf" | "svg",
  dateIso = new Date().toISOString(),
  baseName?: string,
): string {
  const rawModel = baseName ?? doc.sourceModels[0] ?? "federado";
  const safeModel = rawModel.replace(/[^a-zA-Z0-9_-]/g, "_");
  const safeDate = dateIso.slice(0, 10).replace(/[^0-9-]/g, "");
  return `${safeModel}_${doc.kind}_${safeDate}.${ext}`;
}

/**
 * Controlador de Previsualización 2D, Zoom/Pan, Anotaciones Separadas y Descarga DXF/SVG (`src/ui/drawings/` — Dev 11).
 * Cumple `SPEC_IFCLITE_BIM_GIS_VIEWER.md` §9.1 y §9.3: las anotaciones de usuario se conservan separadas
 * de la geometría derivada para poder regenerar la sección sin perderlas.
 */
export class DrawingPreviewController {
  private baseDocument: DrawingDocument | null = null;
  private readonly userAnnotations: DrawingEntity[] = [];
  private viewport: Viewport2DTransform = { zoom: 1, panX: 0, panY: 0 };

  constructor(
    private readonly generator: DrawingGeneratorPort,
    private readonly exporter: ExportPort,
  ) {}

  async generatePreview(modelIds: ModelId[], plane: SectionPlane): Promise<DrawingDocument> {
    if (modelIds.length === 0) {
      throw new Error("At least one modelId is required to generate a 2D section");
    }
    this.baseDocument = await this.generator.generateSection(modelIds, plane);
    return this.getMergedDocument()!;
  }

  /**
   * Añade una anotación de texto o polilínea en la capa separada `ANNOTATIONS`,
   * que persiste aunque se regenere el corte 2D (`SPEC` §9.3).
   */
  addUserAnnotation(entity: DrawingEntity): void {
    this.userAnnotations.push(structuredClone(entity));
  }

  clearUserAnnotations(): void {
    this.userAnnotations.length = 0;
  }

  getMergedDocument(): DrawingDocument | null {
    if (!this.baseDocument) return null;
    const cloned = structuredClone(this.baseDocument);
    if (this.userAnnotations.length > 0) {
      const existingLayer = cloned.layers.find((l) => l.name === "ANNOTATIONS");
      if (existingLayer) {
        existingLayer.entities.push(...structuredClone(this.userAnnotations));
      } else {
        cloned.layers.push({
          name: "ANNOTATIONS",
          entities: structuredClone(this.userAnnotations),
        });
      }
    }
    return cloned;
  }

  zoomBy(factor: number): Viewport2DTransform {
    if (!Number.isFinite(factor) || factor <= 0) {
      throw new Error("Zoom factor must be a positive finite number");
    }
    this.viewport = {
      ...this.viewport,
      zoom: Math.min(50, Math.max(0.05, this.viewport.zoom * factor)),
    };
    return this.getViewport();
  }

  panBy(dx: number, dy: number): Viewport2DTransform {
    this.viewport = {
      ...this.viewport,
      panX: this.viewport.panX + dx,
      panY: this.viewport.panY + dy,
    };
    return this.getViewport();
  }

  resetViewport(): Viewport2DTransform {
    this.viewport = { zoom: 1, panX: 0, panY: 0 };
    return this.getViewport();
  }

  getViewport(): Viewport2DTransform {
    return { ...this.viewport };
  }

  /** `baseName` sustituye al id interno del modelo en el nombre (p. ej. el nombre del fichero IFC). */
  exportDxfPayload(dateIso = new Date().toISOString(), baseName?: string): ExportDownloadPayload {
    const doc = this.requireDocument();
    const blob = this.exporter.exportToDxf(doc);
    return {
      fileName: buildDrawingExportFileName(doc, "dxf", dateIso, baseName),
      mimeType: "application/dxf",
      content: blob,
    };
  }

  exportSvgPayload(dateIso = new Date().toISOString(), baseName?: string): ExportDownloadPayload {
    const doc = this.requireDocument();
    const svg = this.exporter.exportToSvg(doc);
    return {
      fileName: buildDrawingExportFileName(doc, "svg", dateIso, baseName),
      mimeType: "image/svg+xml",
      content: svg,
    };
  }

  private requireDocument(): DrawingDocument {
    const doc = this.getMergedDocument();
    if (!doc) {
      throw new Error("No 2D drawing has been generated yet. Call generatePreview() first.");
    }
    return doc;
  }
}
