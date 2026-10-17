import { extractMaterialsOnDemand, normalizeIfcTypeName, type IfcDataStore } from "@ifc-lite/parser";
import type { PropertyReaderPort } from "../../../application/ports";
import type {
  ElementFilter,
  ElementProperties,
  ElementRef,
  ModelId,
  PropertyValue,
  SpatialNode,
  SpatialNodeType,
} from "../../../domain/models";
import type { IfcliteModelStore } from "./model-store";

// IfcTypeEnum de @ifc-lite/data (valores numéricos estables en la versión fijada).
const SPATIAL_TYPES: Record<number, { cls: string; type: SpatialNodeType }> = {
  1: { cls: "IfcProject", type: "IfcProject" },
  2: { cls: "IfcSite", type: "IfcSite" },
  3: { cls: "IfcBuilding", type: "IfcBuilding" },
  4: { cls: "IfcBuildingStorey", type: "IfcBuildingStorey" },
  5: { cls: "IfcSpace", type: "IfcSpace" },
};

const canonicalClass = (raw: string): string => normalizeIfcTypeName(raw);

const str = (v: unknown): string | undefined => (typeof v === "string" && v.length > 0 ? v : undefined);

export class IfclitePropertyReader implements PropertyReaderPort {
  constructor(private readonly models: IfcliteModelStore) {}

  async getSpatialTree(modelId: ModelId): Promise<SpatialNode> {
    const store = this.models.get(modelId);
    const project = store.spatialHierarchy?.project;
    if (!project) throw new Error(`Model ${modelId} has no IfcProject spatial hierarchy`);

    const build = async (n: typeof project): Promise<SpatialNode> => {
      const meta = SPATIAL_TYPES[n.type as number] ?? { cls: "IfcSpatialElement", type: "element" as const };
      const elements = await Promise.all(
        n.elements.map(async (id): Promise<SpatialNode> => {
          const e = store.getEntity(id);
          return {
            ref: this.ref(modelId, id, e?.attributes[0]),
            ifcClass: e ? canonicalClass(e.type) : "IfcProduct",
            name: str(e?.attributes[2]),
            type: "element",
            children: [],
          };
        }),
      );
      const e = store.getEntity(n.expressId);
      return {
        ref: this.ref(modelId, n.expressId, e?.attributes[0]),
        ifcClass: meta.cls,
        name: n.name || undefined,
        type: meta.type,
        children: [...(await Promise.all(n.children.map(build))), ...elements],
      };
    };
    return build(project);
  }

  async getElementProperties(ref: ElementRef): Promise<ElementProperties> {
    const store = this.models.get(ref.modelId);
    const entity = store.getEntity(ref.expressId);
    if (!entity) throw new Error(`Element not found: ${ref.modelId}#${ref.expressId}`);

    const propertySets = store.getProperties(ref.expressId).map((ps) => ({
      name: ps.name,
      properties: ps.properties.map(
        (p): PropertyValue => ({
          name: p.name,
          value: typeof p.value === "object" ? (p.value === null ? null : String(p.value)) : (p.value as PropertyValue["value"]),
          ...(p.unit ? { unit: p.unit } : {}),
        }),
      ),
    }));

    return {
      ref: this.ref(ref.modelId, ref.expressId, entity.attributes[0]),
      ifcClass: canonicalClass(entity.type),
      name: str(entity.attributes[2]),
      attributes: {
        GlobalId: str(entity.attributes[0]) ?? null,
        Name: str(entity.attributes[2]) ?? null,
        Description: str(entity.attributes[3]) ?? null,
        ObjectType: str(entity.attributes[4]) ?? null,
      },
      propertySets,
      materials: this.materialNames(store, ref.expressId),
    };
  }

  async listElements(filter: ElementFilter & { modelId: ModelId }): Promise<ElementRef[]> {
    const store = this.models.get(filter.modelId);
    const out = new Map<number, ElementRef>();
    for (const cls of filter.ifcClasses) {
      for (const e of store.getEntitiesByType(cls)) out.set(e.expressId, this.ref(filter.modelId, e.expressId, e.attributes[0]));
    }
    return [...out.values()];
  }

  private ref(modelId: ModelId, expressId: number, globalId: unknown): ElementRef {
    const g = str(globalId);
    return g ? { modelId, expressId, globalId: g } : { modelId, expressId };
  }

  private materialNames(store: IfcDataStore, expressId: number): string[] {
    try {
      const m = extractMaterialsOnDemand(store, expressId) as { name?: string; layers?: { materialName?: string }[] } | null;
      if (!m) return [];
      const names = [m.name, ...(m.layers ?? []).map((l) => l.materialName)].filter((n): n is string => !!n);
      return [...new Set(names)];
    } catch {
      return []; // las propiedades siguen siendo útiles aunque el material no se pueda leer
    }
  }
}
