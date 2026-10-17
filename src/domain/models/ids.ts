export type ModelId = string;

/** Identidad de elemento federada: (modelId, expressId). Nunca usar expressId solo. */
export interface ElementRef {
  modelId: ModelId;
  expressId: number;
  globalId?: string;
}

const SEP = "\u0000";

/** Clave estable y sin colisiones entre modelos, para Map/Set. */
export function elementKey(ref: Pick<ElementRef, "modelId" | "expressId">): string {
  return `${ref.modelId}${SEP}${ref.expressId}`;
}
