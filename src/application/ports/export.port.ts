import type { DrawingDocument } from "../../domain/drawings";

export interface ExportPort {
  exportToDxf(doc: DrawingDocument): Blob;
  exportToSvg(doc: DrawingDocument): string;
}
