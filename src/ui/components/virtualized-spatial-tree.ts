import { elementKey, type ElementRef, type SpatialNode } from "../../domain/models";

export interface FlattenedTreeRow {
  key: string;
  ref: ElementRef;
  ifcClass: string;
  label: string;
  depth: number;
  hasChildren: boolean;
  expanded: boolean;
}

export interface VirtualViewportSlice {
  totalRows: number;
  totalHeightPx: number;
  offsetTopPx: number;
  startIndex: number;
  endIndex: number;
  visibleRows: FlattenedTreeRow[];
}

/**
 * Árbol Espacial Virtualizado (`src/ui/components/` — Dev 10).
 * Aplana únicamente los nodos expandidos y calcula la ventana visible `[startIndex, endIndex]`
 * en $O(V)$ para evitar congelar el DOM con modelos de decenas de miles de elementos (`NFR-07`, `NFR-09`).
 */
export class VirtualizedSpatialTree {
  private roots: SpatialNode[] = [];
  private readonly expandedKeys = new Set<string>();
  private selectedKey: string | null = null;
  private classFilter: Set<string> | null = null;
  private flattenedCache: FlattenedTreeRow[] = [];

  constructor(private readonly rowHeightPx = 28, private readonly overscanRows = 3) {}

  setRoots(roots: SpatialNode[]): void {
    this.roots = roots;
    // Expandir el primer nivel (IfcProject / IfcSite) por defecto
    for (const root of roots) {
      this.expandedKeys.add(elementKey(root.ref));
    }
    this.rebuildCache();
  }

  toggleExpand(ref: ElementRef): boolean {
    const key = elementKey(ref);
    if (this.expandedKeys.has(key)) {
      this.expandedKeys.delete(key);
      this.rebuildCache();
      return false;
    }
    this.expandedKeys.add(key);
    this.rebuildCache();
    return true;
  }

  expandAll(): void {
    const visit = (node: SpatialNode) => {
      if (node.children.length > 0) {
        this.expandedKeys.add(elementKey(node.ref));
        for (const child of node.children) visit(child);
      }
    };
    for (const r of this.roots) visit(r);
    this.rebuildCache();
  }

  collapseAll(): void {
    this.expandedKeys.clear();
    this.rebuildCache();
  }

  setClassFilter(ifcClasses: string[] | null): void {
    this.classFilter =
      ifcClasses && ifcClasses.length > 0
        ? new Set(ifcClasses.map((c) => c.toUpperCase()))
        : null;
    this.rebuildCache();
  }

  selectNode(ref: ElementRef | null): void {
    this.selectedKey = ref ? elementKey(ref) : null;
  }

  getSelectedKey(): string | null {
    return this.selectedKey;
  }

  /**
   * Calcula las filas que deben montarse en el viewport para un `scrollTopPx` y `viewportHeightPx` dados.
   */
  getViewportSlice(scrollTopPx: number, viewportHeightPx: number): VirtualViewportSlice {
    const totalRows = this.flattenedCache.length;
    const totalHeightPx = totalRows * this.rowHeightPx;
    if (totalRows === 0 || viewportHeightPx <= 0) {
      return {
        totalRows,
        totalHeightPx,
        offsetTopPx: 0,
        startIndex: 0,
        endIndex: 0,
        visibleRows: [],
      };
    }

    const rawStart = Math.floor(Math.max(0, scrollTopPx) / this.rowHeightPx);
    const visibleCount = Math.ceil(viewportHeightPx / this.rowHeightPx);
    const startIndex = Math.max(0, rawStart - this.overscanRows);
    const endIndex = Math.min(totalRows, rawStart + visibleCount + this.overscanRows);

    return {
      totalRows,
      totalHeightPx,
      offsetTopPx: startIndex * this.rowHeightPx,
      startIndex,
      endIndex,
      visibleRows: this.flattenedCache.slice(startIndex, endIndex),
    };
  }

  /**
   * Genera marcado HTML accesible WAI-ARIA (`role="tree"`, `aria-expanded`, `aria-level`, `NFR-09`)
   * únicamente para las filas del slice virtualizado.
   */
  renderAccessibleHtml(scrollTopPx: number, viewportHeightPx: number): string {
    const slice = this.getViewportSlice(scrollTopPx, viewportHeightPx);
    const rowsHtml = slice.visibleRows
      .map((row) => {
        const isSelected = row.key === this.selectedKey;
        const expandedAttr = row.hasChildren ? ` aria-expanded="${row.expanded}"` : "";
        return `<div role="treeitem" tabindex="0" data-ref="${escapeHtml(row.key)}" aria-level="${
          row.depth + 1
        }" aria-selected="${isSelected}"${expandedAttr} style="padding-left:${
          row.depth * 16
        }px;height:${this.rowHeightPx}px">[${escapeHtml(row.ifcClass)}] ${escapeHtml(
          row.label,
        )}</div>`;
      })
      .join("");

    return `<div role="tree" aria-label="Árbol espacial IFC" style="height:${slice.totalHeightPx}px;position:relative"><div style="transform:translateY(${slice.offsetTopPx}px)">${rowsHtml}</div></div>`;
  }

  private rebuildCache(): void {
    const rows: FlattenedTreeRow[] = [];

    const matchesOrHasMatchingDescendant = (node: SpatialNode): boolean => {
      if (!this.classFilter) return true;
      if (this.classFilter.has(node.ifcClass.toUpperCase())) return true;
      return node.children.some(matchesOrHasMatchingDescendant);
    };

    const walk = (node: SpatialNode, depth: number) => {
      if (!matchesOrHasMatchingDescendant(node)) return;
      const key = elementKey(node.ref);
      const hasChildren = node.children.length > 0;
      const expanded = this.expandedKeys.has(key);
      rows.push({
        key,
        ref: node.ref,
        ifcClass: node.ifcClass,
        label: node.name ?? `#${node.ref.expressId}`,
        depth,
        hasChildren,
        expanded,
      });

      if (hasChildren && expanded) {
        for (const child of node.children) {
          walk(child, depth + 1);
        }
      }
    };

    for (const root of this.roots) {
      walk(root, 0);
    }
    this.flattenedCache = rows;
  }
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
