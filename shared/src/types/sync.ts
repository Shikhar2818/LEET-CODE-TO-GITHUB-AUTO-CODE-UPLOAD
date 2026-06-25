import type { Submission } from "./submission";
import type { Repository } from "./repository";
import type { SyncJobStatus } from "../constants/sync-status";
import type { SyncResultType } from "../constants/sync-status";

export interface SyncJob {
  id: string;
  submission: Submission;
  repository: Repository;
  status: SyncJobStatus;
  retryCount: number;
  startedAt: string;
  completedAt: string | null;
  commitSha: string | null;
}

export interface SyncResult {
  success: boolean;
  commitSha: string | null;
  commitUrl: string | null;
  executionTime: number;
  errorMessage: string | null;
  resultType: SyncResultType;
}
