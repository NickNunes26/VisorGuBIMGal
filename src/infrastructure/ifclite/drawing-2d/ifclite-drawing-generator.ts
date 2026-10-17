import { Drawing2DGenerator, createSectionConfig } from "@ifc-lite/drawing-2d";
import type { DrawingGeneratorPort } from "../../../application/ports";
import type { DrawingDocument, DrawingLayer, SectionPlane } from "../../../domain/drawings";
import type { ModelId } from "../../../domain/models";
import { mapDrawingToLayers } from "./drawing-mapper";
import type { MeshProvider } from "./mesh-provider";
import { toAxisSection } from "./section-plane";

export interface DrawingGeneratorOptions {
  newDrawingId?: () => string;
  includeHiddenLines?: boolean;
}

export class IfcliteDrawingGenerator implements DrawingGeneratorPort {
  constructor(
    private readonly meshes: MeshProvider,
    private readonly options: DrawingGeneratorOptions = {},
  ) {}

  async generateSection(modelIds: ModelId[], plane: SectionPlane): Promise<DrawingDocument> {
    if (modelIds.length === 0) throw new Error("generateSection requires at least one model");
    const { axis, position, flipped } = toAxisSection(plane); // valida antes de procesar geometría
    const generator = new Drawing2DGenerator();
    await generator.initialize();

    try {
      const merged = new Map<string, DrawingLayer>();
      for (const modelId of modelIds) {
        const meshes = await this.meshes.getMeshes(modelId);
        const config = createSectionConfig(axis, position);
        config.plane.flipped = flipped;
        const drawing = await generator.generate(meshes, config, {
          useGPU: false,
          includeHiddenLines: this.options.includeHiddenLines ?? false,
        });
        for (const layer of mapDrawingToLayers(drawing, { flipY: axis === "y" })) {
          const target = merged.get(layer.name) ?? { name: layer.name, entities: [] };
          target.entities.push(...layer.entities);
          merged.set(layer.name, target);
        }
      }

      return {
        id: this.options.newDrawingId?.() ?? `section-${axis}-${position}`,
        sourceModels: [...modelIds],
        kind: axis === "y" ? "plan" : "section",
        units: "m", // IFClite entrega geometría en metros
        layers: [...merged.values()],
        metadata: {
          generator: "@ifc-lite/drawing-2d@4.2.0",
          sectionAxis: axis,
          sectionPosition: String(position),
          flipped: String(flipped),
          models: modelIds.join(","),
        },
      };
    } finally {
      generator.dispose();
    }
  }
}
