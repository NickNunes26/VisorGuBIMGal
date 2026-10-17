import { escapeHtml } from "./virtualized-spatial-tree";

export interface StatusNotification {
  id: string;
  level: "info" | "loading" | "warning" | "error";
  message: string;
  progressPercent?: number;
}

/**
 * Gestor de indicadores visuales de progreso de carga y errores amigables (`NFR-04`, `NFR-09` — Dev 10).
 */
export class StatusBannerComponent {
  private readonly items = new Map<string, StatusNotification>();

  setLoading(id: string, message: string, progressPercent?: number): void {
    this.items.set(id, { id, level: "loading", message, progressPercent });
  }

  setError(id: string, friendlyMessage: string): void {
    this.items.set(id, { id, level: "error", message: friendlyMessage });
  }

  setWarning(id: string, message: string): void {
    this.items.set(id, { id, level: "warning", message });
  }

  dismiss(id: string): void {
    this.items.delete(id);
  }

  list(): StatusNotification[] {
    return [...this.items.values()];
  }

  renderAccessibleHtml(): string {
    const notifications = this.list();
    if (notifications.length === 0) return "";
    return notifications
      .map((n) => {
        const role = n.level === "error" ? "alert" : "status";
        const progress =
          typeof n.progressPercent === "number"
            ? ` <progress max="100" value="${Math.min(100, Math.max(0, n.progressPercent))}"></progress>`
            : "";
        return `<div role="${role}" aria-live="polite" data-status-id="${escapeHtml(
          n.id,
        )}" data-level="${n.level}">${escapeHtml(n.message)}${progress}</div>`;
      })
      .join("");
  }
}
