import type { Repository } from "./repository";

export interface ExtensionState {
  loggedIn: boolean;
  jwt: string | null;
  repository: Repository | null;
  pendingQueue: unknown[];
  extensionVersion: string;
}
