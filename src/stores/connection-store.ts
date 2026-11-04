import { create } from "zustand";
import type { ConnectedAccount } from "@/features/connections/types";
import { DEMO_ACCOUNTS } from "@/features/connections/mock-data";

interface ConnectionStore {
  accounts: ConnectedAccount[];
  getAccountByProvider: (provider: string) => ConnectedAccount | undefined;
}

export const useConnectionStore = create<ConnectionStore>((set, get) => ({
  accounts: DEMO_ACCOUNTS,

  getAccountByProvider: (provider) =>
    get().accounts.find((a) => a.provider === provider),
}));
