import type { ModelId, ModelRecord } from "../../domain/models";
import type {
  LoadIfcUseCase,
  ModelRegistry,
  RemoveModelUseCase,
  ToggleVisibilityUseCase,
} from "../../application/use-cases/federation";
import { escapeHtml, StatusBannerComponent } from "../components";

export interface ModelListPanelDeps {
  registry: ModelRegistry;
  /** Solo se usa `execute`; permite pasar la cola de carga (`LoadQueue`) envuelta. */
  loadIfc: Pick<LoadIfcUseCase, "execute">;
  removeModel: RemoveModelUseCase;
  toggleVisibility: ToggleVisibilityUseCase;
  statusBanner?: StatusBannerComponent;
}

/**
 * Panel UI de Lista de Modelos Federados (`src/ui/panels/` — Dev 10).
 * Controla carga de archivos, alternancia de visibilidad, asignación de color y retirada segura (`TC-002`, `TC-003`, `TC-005`).
 */
export class ModelListPanelController {
  private readonly listeners = new Set<(models: ModelRecord[]) => void>();

  constructor(private readonly deps: ModelListPanelDeps) {}

  subscribe(listener: (models: ModelRecord[]) => void): () => void {
    this.listeners.add(listener);
    listener(this.deps.registry.list());
    return () => this.listeners.delete(listener);
  }

  async openModelFile(file: File): Promise<ModelId> {
    const bannerId = `load:${file.name}`;
    this.deps.statusBanner?.setLoading(bannerId, `Cargando ${file.name}...`, 20);
    const id = await this.deps.loadIfc.execute(file);
    const record = this.deps.registry.get(id);

    if (record.status === "error") {
      this.deps.statusBanner?.setError(
        bannerId,
        `No se pudo abrir "${file.name}": ${record.errorMessage ?? "Archivo IFC inválido"}`,
      );
    } else {
      this.deps.statusBanner?.dismiss(bannerId);
    }

    this.notify();
    return id;
  }

  toggleModelVisibility(modelId: ModelId): ModelRecord {
    this.deps.toggleVisibility.execute(modelId);
    const updated = this.deps.registry.get(modelId);
    this.notify();
    return updated;
  }

  setModelColor(modelId: ModelId, hexColor: string): ModelRecord {
    const updated = this.deps.registry.update(modelId, { color: hexColor });
    this.notify();
    return updated;
  }

  async removeModel(modelId: ModelId): Promise<void> {
    await this.deps.removeModel.execute(modelId);
    this.notify();
  }

  getModels(): ModelRecord[] {
    return this.deps.registry.list();
  }

  renderAccessibleHtml(): string {
    const models = this.getModels();
    if (models.length === 0) {
      return `<section aria-label="Modelos cargados"><p>No hay modelos IFC cargados.</p></section>`;
    }

    const items = models
      .map((m) => {
        const err = m.errorMessage
          ? `<span role="alert" class="model-error">${escapeHtml(m.errorMessage)}</span>`
          : "";
        return `<li data-model-id="${escapeHtml(m.id)}" data-status="${m.status}">
          <span class="model-name">${escapeHtml(m.fileName)}</span>
          <span class="model-meta">(${escapeHtml(m.schema ?? "IFC")} · ${m.units})</span>
          <button type="button" aria-pressed="${m.visible}" data-action="toggle-visibility" aria-label="Alternar visibilidad de ${escapeHtml(m.fileName)}">${
            m.visible ? "Visible" : "Oculto"
          }</button>
          <input type="color" value="${escapeHtml(m.color ?? "#3b82f6")}" aria-label="Color de ${escapeHtml(
            m.fileName,
          )}" data-action="color" />
          <button type="button" data-action="remove" aria-label="Retirar modelo ${escapeHtml(
            m.fileName,
          )}">Retirar</button>
          ${err}
        </li>`;
      })
      .join("");

    return `<section aria-label="Modelos cargados"><ul role="list">${items}</ul></section>`;
  }

  private notify(): void {
    const snapshot = this.deps.registry.list();
    for (const fn of this.listeners) fn(snapshot);
  }
}
