import type { Submission } from "@leetsync/shared";

export type ExtensionMessageType =
  | "SUBMISSION_DETECTED"
  | "SYNC_REQUEST"
  | "SYNC_RESULT"
  | "AUTH_RECEIVED"
  | "QUEUE_RETRY"
  | "DISMISS_PENDING"
  | "GET_STATE";

export interface ExtensionMessage<T = unknown> {
  type: ExtensionMessageType;
  payload: T;
}

export interface AuthPayload {
  accessToken: string;
  refreshToken: string;
}

export interface SyncResultPayload {
  success: boolean;
  resultType: string;
  commitUrl?: string;
  errorMessage?: string;
}

export type MessageHandler = (
  message: ExtensionMessage,
  sender: chrome.runtime.MessageSender,
) => Promise<unknown> | unknown;
