"use client";

import { create } from "zustand";
import { googleConnectionState } from "@/components/molecules/google-connection-card";
import { simulatedLmsConnectionState } from "@/components/molecules/simulated-lms-connection-card";
import { TaskApiError, workspaceApi } from "@/features/personal-tasks/client";
import { isObject } from "@/features/personal-tasks/contract";
import { useAcademicStore } from "@/stores/academic-store";

type Provider = { key: "google" | "simulated-lms"; label: string; syncedAt: string | null; canSync: boolean; needsAttention: boolean };
export type SyncPhase = "checking" | "none" | "ready" | "syncing" | "attention";

type SyncState = {
  owner: string | null;
  phase: SyncPhase;
  providers: Provider[];
  lastSyncedAt: string | null;
  message: string | null;
  load: (owner: string) => Promise<void>;
  sync: (owner: string) => Promise<void>;
};

const latest = (providers: Provider[]) =>
  providers.map(entry => entry.syncedAt).filter((value): value is string => Boolean(value)).sort().at(-1) ?? null;

async function readProviders(owner: string) {
  const [google, lms] = await Promise.allSettled([
    workspaceApi(owner, "/api/connections/google").then(googleConnectionState),
    workspaceApi(owner, "/api/connections/simulated-lms").then(simulatedLmsConnectionState),
  ]);
  const providers: Provider[] = [];
  if (google.status === "fulfilled" && google.value.syncAvailable) {
    const account = google.value.accounts.find(entry => entry.status !== "not_connected");
    const canSync = account?.status === "read_only" || account?.status === "connected";
    if (account) providers.push({
      key: "google", label: "Google Classroom", syncedAt: account.syncedAt, canSync,
      needsAttention: !canSync || ["failed", "partial"].includes(account.syncState),
    });
  }
  if (lms.status === "fulfilled" && lms.value.available) {
    const account = lms.value.accounts.find(entry => entry.status !== "not_connected");
    if (account) providers.push({
      key: "simulated-lms", label: "Simulated Microsoft Teams", syncedAt: account.syncedAt, canSync: account.status === "connected",
      needsAttention: account.status !== "connected" || account.syncState === "failed",
    });
  }
  return providers;
}

// One shared view of provider sync for Home and the sidebar, so both show the same time and never double-sync.
export const useWorkspaceSync = create<SyncState>((set, get) => ({
  owner: null,
  phase: "checking",
  providers: [],
  lastSyncedAt: null,
  message: null,
  load: async owner => {
    if (get().phase === "syncing" && get().owner === owner) return;
    if (get().owner !== owner) set({ owner, phase: "checking", providers: [], lastSyncedAt: null, message: null });
    const providers = await readProviders(owner).catch(() => null);
    if (get().owner !== owner || get().phase === "syncing") return;
    if (!providers) return set({ phase: "attention", message: "Connection status is unavailable." });
    set({
      providers, lastSyncedAt: latest(providers), message: null,
      phase: !providers.length ? "none" : providers.some(entry => entry.needsAttention) ? "attention" : "ready",
    });
  },
  sync: async owner => {
    const { providers, phase } = get();
    if (phase === "syncing" || get().owner !== owner) return;
    const usable = providers.filter(entry => entry.canSync);
    if (!usable.length) return;
    set({ phase: "syncing", message: null });
    const failures: string[] = [];
    for (const provider of usable) {
      try {
        const result = await workspaceApi(owner, "/api/connections/" + provider.key + "/sync", "POST", undefined, 115000);
        const ok = isObject(result) && (result.status === "succeeded" || (provider.key === "google" && result.status === "partial"));
        if (!ok) failures.push(provider.label);
      } catch (error) {
        if (error instanceof TaskApiError && ["UNAUTHENTICATED", "SESSION_CHANGED"].includes(error.code)) {
          useAcademicStore.getState().sessionChanged();
          return;
        }
        failures.push(provider.label);
      }
    }
    await useAcademicStore.getState().loadTasks().catch(() => {});
    set({ phase: "ready" });
    await get().load(owner);
    if (failures.length) set({ phase: "attention", message: failures.join(" and ") + " did not finish syncing." });
  },
}));
