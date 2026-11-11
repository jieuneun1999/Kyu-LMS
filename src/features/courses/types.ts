import type { ItemSource, Provider } from "../academic-items/types";

export interface Course {
  id: string;
  name: string;
  code: string;
  source: ItemSource;
  provider?: Provider;
  itemCount: number;
  upcomingCount: number;
  lastSyncedAt?: Date;
  isDemo: boolean;
  stale?: boolean;
  sourceUrl?: string;
}
