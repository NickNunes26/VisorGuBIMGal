import { createLocalEngine, type LocalEngine, type PackedModelMesh } from "./engine";
import type { PortLike, WorkerMessage, WorkerRequest } from "./protocol";

function meshTransferables(mesh: PackedModelMesh): Transferable[] {
  return [mesh.positions.buffer, mesh.indices.buffer, mesh.expressIds.buffer];
}

function serializeError(err: unknown) {
  return err instanceof Error ? { name: err.name, message: err.message } : { name: "Error", message: String(err) };
}

/**
 * Atiende peticiones del cliente sobre `port` con un motor IFClite propio.
 * Se usa desde `ifclite.worker.ts` (self) y en tests (MessagePort).
 */
export function serveIfclite(port: PortLike, engine?: LocalEngine): void {
  const send = (m: WorkerMessage, transfer: Transferable[] = []) => port.postMessage(m, transfer);
  const local =
    engine ??
    createLocalEngine({
      onProgress: (modelId, p) => send({ kind: "progress", modelId, phase: p.phase, percent: p.percent }),
    });

  const handle = async (req: WorkerRequest): Promise<unknown> => {
    switch (req.op) {
      case "parse":
        return local.parseBuffer(req.modelId, req.fileName, req.buffer);
      case "dispose":
        return local.parser.disposeModel(req.modelId);
      case "spatialTree":
        return local.properties.getSpatialTree(req.modelId);
      case "elementProperties":
        return local.properties.getElementProperties(req.ref);
      case "listElements":
        return local.properties.listElements(req.filter);
      case "section":
        return local.drawings.generateSection(req.modelIds, req.plane);
      case "mesh":
        return local.geometry.getModelMesh(req.modelId);
    }
  };

  port.onmessage = (event) => {
    const req = event.data as WorkerRequest;
    handle(req).then(
      (result) =>
        send(
          { kind: "response", id: req.id, ok: true, result },
          // Las mallas se transfieren (sin copia): pueden ocupar decenas de MB.
          req.op === "mesh" ? meshTransferables(result as PackedModelMesh) : [],
        ),
      (err) => send({ kind: "response", id: req.id, ok: false, error: serializeError(err) }),
    );
  };
}
