// Punto de entrada del Web Worker. Se instancia con createIfcliteWorker() (browser.ts).
import { serveIfclite } from "./host";
import type { PortLike } from "./protocol";

serveIfclite(self as unknown as PortLike);
