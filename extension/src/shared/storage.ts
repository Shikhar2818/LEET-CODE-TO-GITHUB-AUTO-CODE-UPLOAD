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
    // Clear all auth-related state so UI + background cannot get stuck on stale "Connected".
    await chrome.storage.local.remove([
      "accessToken",
      "refreshToken",
      "loggedIn",
      "repository",
      "pendingSubmission",
      "pendingQueue",
      "repository",
    ]);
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
  
  if (response.status === 401 && path !== "/auth/refresh") {
    // Attempt token refresh if unauthorized
    const auth = await storage.getAuth();
    if (auth && auth.refreshToken) {
      try {
        const refreshResponse = await fetch(`${API_BASE}/auth/refresh`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ refreshToken: auth.refreshToken }),
        });
        if (refreshResponse.ok) {
          const refreshed = await refreshResponse.json();
          const newAccess = refreshed.accessToken ?? refreshed.access_token;
          const newRefresh = refreshed.refreshToken ?? refreshed.refresh_token;
          if (newAccess && newRefresh) {
            await storage.setAuth({ accessToken: newAccess, refreshToken: newRefresh });
            
            // Retry the original request with the new token
            headers.Authorization = `Bearer ${newAccess}`;
            const retryResponse = await fetch(`${API_BASE}${path}`, { ...options, headers });
            if (!retryResponse.ok) {
              const body = await retryResponse.json().catch(() => ({}));
              throw new ApiRequestError(formatApiError(body, retryResponse.status), retryResponse.status);
            }
            if (retryResponse.status === 204) return undefined as T;
            return retryResponse.json() as Promise<T>;
          }
        }
      } catch (err) {
        console.warn("[LeetSync] Token refresh failed:", err);
      }
    }
    // If refresh failed or was not possible, clear auth and throw original error
    await storage.clearAuth();
    throw new Error("Session expired. Please log in again.");
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiRequestError(formatApiError(body as Record<string, unknown>, response.status), response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function generateId(): string {
  return crypto.randomUUID();
}

export class ApiRequestError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
  }
}

function formatApiError(body: Record<string, unknown>, status: number): string {
  const details = body.details as
    | { errors?: Array<{ loc?: (string | number)[]; msg?: string }> }
    | undefined;
  if (details?.errors?.length) {
    const summary = details.errors
      .map((e) => {
        const field = (e.loc ?? []).slice(1).join(".") || "field";
        return `${field}: ${e.msg ?? "invalid"}`;
      })
      .join("; ");
    return `Request validation failed (${summary})`;
  }
  return (body.message as string) ?? `API error ${status}`;
}
