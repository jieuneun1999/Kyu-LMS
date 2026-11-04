import type { Provider } from "../academic-items/types";

export type ConnectionStatus =
  | "connected"
  | "read_only"
  | "submission_enabled"
  | "requires_admin_consent"
  | "not_connected"
  | "connection_error";

export interface ConnectedAccount {
  id: string;
  provider: Provider;
  email: string;
  displayName: string;
  status: ConnectionStatus;
  scopes: string[];
  lastSyncedAt?: Date;
  isDemo: boolean;
}
