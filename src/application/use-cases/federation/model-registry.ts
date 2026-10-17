import {
  DuplicateModelError,
  ModelNotFoundError,
  type ModelId,
  type ModelRecord,
} from "../../../domain/models";

/** Registro en memoria de los modelos federados de la sesión. */
export class ModelRegistry {
  private readonly records = new Map<ModelId, ModelRecord>();

  add(record: ModelRecord): void {
    if (this.records.has(record.id)) throw new DuplicateModelError(record.id);
    this.records.set(record.id, { ...record });
  }

  get(id: ModelId): ModelRecord {
    const record = this.records.get(id);
    if (!record) throw new ModelNotFoundError(id);
    return record;
  }

  has(id: ModelId): boolean {
    return this.records.has(id);
  }

  update(id: ModelId, patch: Partial<Omit<ModelRecord, "id">>): ModelRecord {
    const next = { ...this.get(id), ...patch };
    this.records.set(id, next);
    return next;
  }

  remove(id: ModelId): void {
    if (!this.records.delete(id)) throw new ModelNotFoundError(id);
  }

  list(): ModelRecord[] {
    return [...this.records.values()];
  }
}
