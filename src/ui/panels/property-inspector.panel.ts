import type { ElementProperties, ElementRef } from "../../domain/models";
import type { GetElementPropertiesUseCase } from "../../application/use-cases/properties";
import { escapeHtml } from "../components";

/**
 * Panel Inspector de Propiedades IFC (`src/ui/panels/` — Dev 10).
 * Muestra GlobalId, clase IFC, atributos, materiales y PropertySets del elemento seleccionado (`TC-004`, `NFR-09`).
 */
export class PropertyInspectorPanelController {
  private currentProperties: ElementProperties | null = null;
  private lastError: string | null = null;

  constructor(private readonly getElementProperties: GetElementPropertiesUseCase) {}

  async inspectElement(ref: ElementRef | null): Promise<ElementProperties | null> {
    this.lastError = null;
    if (!ref) {
      this.currentProperties = null;
      return null;
    }

    try {
      this.currentProperties = await this.getElementProperties.execute(ref);
      return this.currentProperties;
    } catch (err) {
      this.currentProperties = null;
      this.lastError = err instanceof Error ? err.message : String(err);
      return null;
    }
  }

  getCurrentProperties(): ElementProperties | null {
    return this.currentProperties;
  }

  getLastError(): string | null {
    return this.lastError;
  }

  renderAccessibleHtml(): string {
    if (this.lastError) {
      return `<aside aria-label="Inspector de propiedades IFC"><div role="alert">${escapeHtml(
        this.lastError,
      )}</div></aside>`;
    }
    const props = this.currentProperties;
    if (!props) {
      return `<aside aria-label="Inspector de propiedades IFC"><p>Seleccione un elemento 3D o del árbol espacial para ver sus propiedades.</p></aside>`;
    }

    const attrRows = Object.entries(props.attributes)
      .map(
        ([k, v]) =>
          `<tr><th scope="row">${escapeHtml(k)}</th><td>${escapeHtml(String(v ?? "—"))}</td></tr>`,
      )
      .join("");

    const psetBlocks = props.propertySets
      .map((pset) => {
        const rows = pset.properties
          .map(
            (p) =>
              `<tr><th scope="row">${escapeHtml(p.name)}</th><td>${escapeHtml(
                String(p.value ?? "—"),
              )}${p.unit ? ` ${escapeHtml(p.unit)}` : ""}</td></tr>`,
          )
          .join("");
        return `<section aria-label="PropertySet ${escapeHtml(pset.name)}"><h4>${escapeHtml(
          pset.name,
        )}</h4><table><tbody>${rows}</tbody></table></section>`;
      })
      .join("");

    const materials =
      props.materials.length > 0
        ? `<p><strong>Materiales:</strong> ${props.materials.map(escapeHtml).join(", ")}</p>`
        : "";

    return `<aside aria-label="Inspector de propiedades IFC">
      <header>
        <h3>${escapeHtml(props.name ?? `#${props.ref.expressId}`)}</h3>
        <dl>
          <dt>Modelo</dt><dd>${escapeHtml(props.ref.modelId)}</dd>
          <dt>Express ID</dt><dd>${props.ref.expressId}</dd>
          <dt>GlobalId</dt><dd>${escapeHtml(props.ref.globalId ?? "N/A")}</dd>
          <dt>Clase IFC</dt><dd>${escapeHtml(props.ifcClass)}</dd>
        </dl>
      </header>
      ${materials}
      <section aria-label="Atributos directos"><table><tbody>${attrRows}</tbody></table></section>
      ${psetBlocks}
    </aside>`;
  }
}
