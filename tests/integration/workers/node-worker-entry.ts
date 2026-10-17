// Entrada de worker_threads para pruebas: mismo host que el Worker del navegador, sobre parentPort.
import { parentPort } from "node:worker_threads";
import { serveIfclite } from "../../../src/workers/host";
import type { PortLike } from "../../../src/workers/protocol";

serveIfclite(parentPort as unknown as PortLike);
