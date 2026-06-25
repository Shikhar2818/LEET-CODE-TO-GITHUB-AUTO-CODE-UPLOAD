import type { RepositoryLayout } from "../constants/repository-layout";
import type { SyncMode } from "../constants/sync-mode";

export interface Settings {
  syncMode: SyncMode;
  notifications: boolean;
  repositoryLayout: RepositoryLayout;
  defaultBranch: string;
  theme: "light" | "dark" | "system";
  language: string;
  timezone: string;
}
