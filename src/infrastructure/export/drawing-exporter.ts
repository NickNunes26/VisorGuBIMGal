import type { ExportPort } from "../../application/ports";
import type { DrawingDocument } from "../../domain/drawings";
import { buildDxfText, encodeWindows1252 } from "./dxf-writer";
import { buildSvg } from "./svg-writer";

export class DrawingExporter implements ExportPort {
  exportToDxf(doc: DrawingDocument): Blob {
    return new Blob([encodeWindows1252(buildDxfText(doc))], { type: "application/dxf" });
  }

  exportToSvg(doc: DrawingDocument): string {
    return buildSvg(doc);
  }
}

/** Nombre de descarga: <modelo>_<tipo>_<fecha>.<ext>, solo caracteres seguros. */
export function exportFileName(baseName: string, kind: DrawingDocument["kind"], ext: "dxf" | "svg", date = new Date()): string {
  const safe = baseName.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "_") || "modelo";
  return `${safe}_${kind === "section" ? "seccion" : kind}_${date.toISOString().slice(0, 10)}.${ext}`;
}
