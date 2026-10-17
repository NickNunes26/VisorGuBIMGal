import type { SessionState } from "../../domain/session";

export interface SessionStoragePort {
  saveSession(session: SessionState): Promise<void>;
  loadSession(): Promise<SessionState | null>;
  exportSessionJson(session: SessionState): string;
}
