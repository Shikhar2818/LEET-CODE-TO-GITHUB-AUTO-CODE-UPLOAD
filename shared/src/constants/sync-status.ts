export const SYNC_JOB_STATUS = {
  QUEUED: "Queued",
  PROCESSING: "Processing",
  COMPLETED: "Completed",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
} as const;

export type SyncJobStatus =
  (typeof SYNC_JOB_STATUS)[keyof typeof SYNC_JOB_STATUS];

export const SYNC_RESULT_TYPE = {
  SUCCESS: "Success",
  ALREADY_SYNCED: "Already Synced",
  UPDATED: "Updated",
  FAILED: "Failed",
  UNAUTHORIZED: "Unauthorized",
  RATE_LIMITED: "Rate Limited",
} as const;

export type SyncResultType =
  (typeof SYNC_RESULT_TYPE)[keyof typeof SYNC_RESULT_TYPE];
