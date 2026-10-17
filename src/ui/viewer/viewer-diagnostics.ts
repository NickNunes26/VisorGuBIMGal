import type { RendererCapabilities } from "../../application/ports/bim-renderer.port";
import { escapeHtml } from "../components";

/**
 * Pantalla de diagnóstico de compatibilidad gráfica (`NFR-03`, `TC-013`, `RSK-07` — Dev 02).
 * Evita pantallas en blanco cuando WebGPU no está disponible en el navegador/driver del usuario.
 */
export function renderRendererDiagnosticsHtml(capabilities: RendererCapabilities): string {
  if (capabilities.backend === "webgpu") {
    return `<div role="status" data-backend="webgpu" class="renderer-status-ok">${escapeHtml(
      capabilities.diagnostics ?? "Motor WebGPU activo",
    )}</div>`;
  }

  if (capabilities.backend === "webgl") {
    return `<div role="status" data-backend="webgl" class="renderer-status-fallback">
      <strong>Modo de compatibilidad WebGL activo:</strong>
      <span>${escapeHtml(
        capabilities.diagnostics ??
          "WebGPU no está disponible en este equipo; utilizando fallback WebGL.",
      )}</span>
    </div>`;
  }

  return `<section role="alert" aria-live="assertive" data-backend="none" class="renderer-diagnostics-screen">
    <h2>Aceleración gráfica 3D no disponible</h2>
    <p>${escapeHtml(
      capabilities.diagnostics ??
        "Este navegador o controlador gráfico no soporta WebGPU ni WebGL2.",
    )}</p>
    <ul>
      <li>Verifique que la aceleración por hardware esté activada en su navegador.</li>
      <li>En Linux o equipos corporativos, compruebe el soporte de Vulkan/WebGPU en <code>chrome://gpu</code>.</li>
      <li>El árbol espacial, propiedades IFC y exportación de planos 2D siguen operativos.</li>
    </ul>
  </section>`;
}
