import { SYNC_MODE, type SyncMode } from "@leetsync/shared";

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000/api/v1";
const FRONTEND_URL = import.meta.env.VITE_FRONTEND_URL ?? "http://localhost:5173";

export interface StoredAuth {
  accessToken: string;
  refreshToken: string;
}

export interface StoredRepository {
  id: string;
  owner: string;
  name: string;
  defaultBranch: string;
}

export interface StoredSettings {
  syncMode: SyncMode;
  notificationsEnabled: boolean;
}

export interface QueuedSubmission {
  id: string;
  payload: Record<string, unknown>;
  createdAt: string;
  retryCount: number;
}

export const storage = {
  async getAuth(): Promise<StoredAuth | null> {
    const result = await chrome.storage.local.get(["accessToken", "refreshToken"]);
    if (!result.accessToken) return null;
    return {
      accessToken: result.accessToken as string,
      refreshToken: result.refreshToken as string,
    };
  },

  async setAuth(auth: StoredAuth): Promise<void> {
    await chrome.storage.local.set({
      accessToken: auth.accessToken,
      refreshToken: auth.refreshToken,
      loggedIn: true,
    });
  },

  async clearAuth(): Promise<void> {
    await chrome.storage.local.remove(["accessToken", "refreshToken", "loggedIn", "repository"]);
  },

  async getRepository(): Promise<StoredRepository | null> {
    const result = await chrome.storage.local.get("repository");
    return (result.repository as StoredRepository) ?? null;
  },

  async setRepository(repo: StoredRepository): Promise<void> {
    await chrome.storage.local.set({ repository: repo });
  },

  async getSettings(): Promise<StoredSettings> {
    const result = await chrome.storage.local.get(["syncMode", "notificationsEnabled"]);
    return {
      syncMode: (result.syncMode as SyncMode) ?? SYNC_MODE.ASK_BEFORE_COMMIT,
      notificationsEnabled: result.notificationsEnabled !== false,
    };
  },

  async setSettings(settings: Partial<StoredSettings>): Promise<void> {
    await chrome.storage.local.set(settings);
  },

  async getQueue(): Promise<QueuedSubmission[]> {
    const result = await chrome.storage.local.get("pendingQueue");
    return (result.pendingQueue as QueuedSubmission[]) ?? [];
  },

  async setQueue(queue: QueuedSubmission[]): Promise<void> {
    await chrome.storage.local.set({ pendingQueue: queue });
  },

  async enqueue(item: QueuedSubmission): Promise<void> {
    const queue = await this.getQueue();
    queue.push(item);
    await this.setQueue(queue);
  },

  getFrontendAuthUrl(): string {
    return `${FRONTEND_URL}/auth/extension`;
  },

  getApiBase(): string {
    return API_BASE;
  },
};

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.message ?? `API error ${response.status}`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function generateId(): string {
  return crypto.randomUUID();
}
