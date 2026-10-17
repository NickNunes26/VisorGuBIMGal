import type { DrawingDocument, SectionPlane } from "../../domain/drawings";
import type { ModelId } from "../../domain/models";

export interface DrawingGeneratorPort {
  generateSection(modelIds: ModelId[], plane: SectionPlane): Promise<DrawingDocument>;
}
