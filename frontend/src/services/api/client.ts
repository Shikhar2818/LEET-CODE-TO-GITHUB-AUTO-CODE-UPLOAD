const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000/api/v1";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json();
  if (!response.ok) {
    throw new ApiError(
      data.message ?? "Request failed",
      response.status,
      data.error ?? "unknown",
    );
  }
  return data as T;
}

export const api = {
  getHealth: () => request<{ status: string; version: string }>("/health"),

  getGitHubAuthUrl: (redirectUri?: string) =>
    request<{ authorizationUrl: string }>(
      `/auth/github${redirectUri ? `?redirect_uri=${encodeURIComponent(redirectUri)}` : ""}`,
    ),

  handleGitHubCallback: (code: string, state: string) =>
    request<AuthResponse>(`/auth/github/callback?code=${code}&state=${state}`),

  refreshToken: (refreshToken: string) =>
    request<AuthResponse>("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refreshToken }),
    }),

  logout: (token: string) =>
    request<void>("/auth/logout", { method: "POST" }, token),

  getMe: (token: string) => request<User>("/auth/me", {}, token),

  listRepositories: (token: string) =>
    request<{ repositories: GitHubRepo[] }>("/repositories", {}, token),

  linkRepository: (token: string, body: LinkRepoBody) =>
    request<Repository>("/repositories", { method: "POST", body: JSON.stringify(body) }, token),

  getActiveRepository: (token: string) =>
    request<Repository | null>("/repositories/active", {}, token),

  getLatestCommit: (token: string, repoId: string) =>
    request<LatestCommit | null>(`/repositories/${repoId}/latest-commit`, {}, token),

  getAnalytics: (token: string) => request<Analytics>("/analytics", {}, token),

  getContributions: (token: string) =>
    request<Contributions>("/analytics/contributions", {}, token),

  getSyncHistory: (token: string, params?: { limit?: number; offset?: number }) => {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.offset) qs.set("offset", String(params.offset));
    return request<Paginated<SyncHistoryItem>>(
      `/sync/history?${qs.toString()}`,
      {},
      token,
    );
  },

  getSettings: (token: string) => request<AppSettings>("/settings", {}, token),

  updateSettings: (token: string, body: Partial<AppSettings>) =>
    request<AppSettings>("/settings", { method: "PATCH", body: JSON.stringify(body) }, token),

  getNotifications: (token: string) =>
    request<AppNotification[]>("/notifications", {}, token),
};

export interface User {
  id: string;
  githubId: string;
  username: string;
  email: string | null;
  displayName: string | null;
  avatarUrl: string | null;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: User;
}

export interface GitHubRepo {
  owner: string;
  name: string;
  defaultBranch: string;
  isPrivate: boolean;
}

export interface Repository {
  id: string;
  owner: string;
  name: string;
  defaultBranch: string;
  repositoryLayout: string;
  isPrivate: boolean;
  isActive: boolean;
}

export interface LinkRepoBody {
  owner: string;
  name: string;
  defaultBranch: string;
  repositoryLayout: string;
  isPrivate: boolean;
  createNew: boolean;
}

export interface Analytics {
  totalSolved: number;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  currentStreak: number;
  longestStreak: number;
  weeklyStreak: number;
  averageRuntime: number;
  averageMemory: number;
  languagesUsed: Record<string, number>;
  monthlyProgress: Record<string, number>;
}

export interface Contributions {
  total: number;
  days: { date: string; count: number }[];
}

export interface SyncHistoryItem {
  id: string;
  problemNumber: number;
  problemTitle: string;
  difficulty: string;
  language: string;
  runtime: string | null;
  memory: string | null;
  commitSha: string | null;
  status: string;
  resultType: string | null;
  createdAt: string;
  completedAt: string | null;
  errorMessage: string | null;
  repositoryId: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface AppSettings {
  theme: string;
  notificationsEnabled: boolean;
  syncMode: string;
  repositoryLayout: string;
  defaultBranch: string;
  timezone: string;
  language: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  timestamp: string;
}

export interface LatestCommit {
  sha: string;
  message: string;
  date: string;
  url: string;
}
