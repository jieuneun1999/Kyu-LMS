import "server-only";
import { GoogleConnectionError, object } from "./oauth";
import type { googleConfig } from "./config";

type Command =
  | { action: "begin"; args: { state_hash: string; ciphertext: string } }
  | { action: "consume"; args: { state_hash: string } }
  | { action: "save"; args: { flow_id: string; sub: string; display_name: string; scopes: string[]; ciphertext: string } }
  | { action: "refresh"; args: { version: string; scopes: string[]; ciphertext: string } }
  | { action: "expire" | "disconnect_finish" | "refresh_claim" | "refresh_release"; args: { version: string } }
  | { action: "read" | "disconnect_begin"; args?: never };

export class GoogleCredentialStorage {
  private config: ReturnType<typeof googleConfig>;

  constructor(config: ReturnType<typeof googleConfig>) {
    this.config = config;
  }

  async command(userId: string, command: Command): Promise<Record<string, unknown> | null> {
    try {
      const response = await fetch(new URL("/rest/v1/rpc/kyu_google_connection", this.config.supabaseUrl), {
        method: "POST",
        headers: {
          apikey: this.config.serviceKey,
          "Content-Type": "application/json",
          ...(this.config.serviceKey.startsWith("eyJ") ? { Authorization: `Bearer ${this.config.serviceKey}` } : {}),
        },
        body: JSON.stringify({ p_action: command.action, p_user_id: userId, p_args: command.args ?? {} }),
        cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new GoogleConnectionError("UNAVAILABLE");
      const value: unknown = await response.json();
      return value === null ? null : object(value);
    } catch {
      throw new GoogleConnectionError("UNAVAILABLE");
    }
  }
}
