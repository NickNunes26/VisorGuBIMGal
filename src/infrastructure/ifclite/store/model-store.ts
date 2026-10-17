import type { IfcDataStore } from "@ifc-lite/parser";
import { ModelNotFoundError, type ModelId } from "../../../domain/models";

/**
 * Almacén de los IfcDataStore de IFClite por ModelId. Es la única fuente de estado
 * de parseo: parser (escribe) y property reader (lee) comparten la misma instancia.
 */
export class IfcliteModelStore {
  private readonly stores = new Map<ModelId, IfcDataStore>();

  has(id: ModelId): boolean {
    return this.stores.has(id);
  }

  set(id: ModelId, store: IfcDataStore): void {
    this.stores.set(id, store);
  }

  get(id: ModelId): IfcDataStore {
    const store = this.stores.get(id);
    if (!store) throw new ModelNotFoundError(id);
    return store;
  }

  delete(id: ModelId): boolean {
    return this.stores.delete(id);
  }

  get size(): number {
    return this.stores.size;
  }
}
