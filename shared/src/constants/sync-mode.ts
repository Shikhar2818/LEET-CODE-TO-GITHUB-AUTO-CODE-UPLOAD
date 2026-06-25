export const SYNC_MODE = {
  ASK_BEFORE_COMMIT: "ASK_BEFORE_COMMIT",
  AUTO_COMMIT: "AUTO_COMMIT",
} as const;

export type SyncMode = (typeof SYNC_MODE)[keyof typeof SYNC_MODE];
