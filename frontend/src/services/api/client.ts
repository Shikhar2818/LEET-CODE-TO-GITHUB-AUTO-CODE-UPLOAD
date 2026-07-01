const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000/api/v1";

const REFRESH_KEY = "leetsync_refresh_token";
const TOKEN_KEY = "leetsync_access_token";
const USER_KEY = "leetsync_user";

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

function readNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function readRecord(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object") return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, count]) => [
      key,
      readNumber(count),
    ]),
  );
}

function normalizeAnalytics(data: Record<string, unknown>): Analytics {
  return {
    totalSolved: readNumber(data.totalSolved ?? data.total_solved),
    easySolved: readNumber(data.easySolved ?? data.easy_solved),
    mediumSolved: readNumber(data.mediumSolved ?? data.medium_solved),
    hardSolved: readNumber(data.hardSolved ?? data.hard_solved),
    currentStreak: readNumber(data.currentStreak ?? data.current_streak),
    longestStreak: readNumber(data.longestStreak ?? data.longest_streak),
    weeklyStreak: readNumber(data.weeklyStreak ?? data.weekly_streak),
    averageRuntime: readNumber(data.averageRuntime ?? data.average_runtime),
    averageMemory: readNumber(data.averageMemory ?? data.average_memory),
    languagesUsed: readRecord(data.languagesUsed ?? data.languages_used),
    monthlyProgress: readRecord(data.monthlyProgress ?? data.monthly_progress),
    lastUpdated: (data.lastUpdated ?? data.last_updated ?? null) as string | null,
  };
}

function normalizeSyncHistoryItem(item: Record<string, unknown>): SyncHistoryItem {
  return {
    id: String(item.id ?? ""),
    problemNumber: readNumber(item.problemNumber ?? item.problem_number),
    problemTitle: String(item.problemTitle ?? item.problem_title ?? ""),
    difficulty: String(item.difficulty ?? ""),
    language: String(item.language ?? ""),
    runtime: (item.runtime as string | null) ?? null,
    memory: (item.memory as string | null) ?? null,
    commitSha: (item.commitSha ?? item.commit_sha ?? null) as string | null,
    status: String(item.status ?? ""),
    resultType: (item.resultType ?? item.result_type ?? null) as string | null,
    createdAt: String(item.createdAt ?? item.created_at ?? ""),
    completedAt: (item.completedAt ?? item.completed_at ?? null) as string | null,
    errorMessage: (item.errorMessage ?? item.error_message ?? null) as string | null,
    repositoryId: String(item.repositoryId ?? item.repository_id ?? ""),
  };
}

function normalizeRepository(data: Record<string, unknown> | null): Repository | null {
  if (!data) return null;
  return {
    id: String(data.id ?? ""),
    owner: String(data.owner ?? ""),
    name: String(data.name ?? ""),
    defaultBranch: String(data.defaultBranch ?? data.default_branch ?? "main"),
    repositoryLayout: String(data.repositoryLayout ?? data.repository_layout ?? ""),
    isPrivate: Boolean(data.isPrivate ?? data.is_private),
    isActive: Boolean(data.isActive ?? data.is_active ?? true),
  };
}

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  if (!refreshToken) return null;

  const response = await fetch(`${API_BASE}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });

  if (!response.ok) return null;

  const data = await response.json();
  const accessToken = data.accessToken ?? data.access_token;
  const nextRefresh = data.refreshToken ?? data.refresh_token;
  if (!accessToken || !nextRefresh) return null;

  localStorage.setItem(TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_KEY, nextRefresh);
  if (data.user) {
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  }
  window.dispatchEvent(new CustomEvent("leetsync:auth", { detail: data }));
  return accessToken;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
  allowRefresh = true,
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

  const data = await response.json().catch(() => ({}));

  if (response.status === 401 && allowRefresh && token && path !== "/auth/refresh") {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return request<T>(path, options, refreshed, false);
    }
  }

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

  getActiveRepository: async (token: string) => {
    const data = await request<Record<string, unknown> | null>("/repositories/active", {}, token);
    return normalizeRepository(data);
  },

  getLatestCommit: (token: string, repoId: string) =>
    request<LatestCommit | null>(`/repositories/${repoId}/latest-commit`, {}, token),

  getAnalytics: async (token: string) => {
    const data = await request<Record<string, unknown>>("/analytics", {}, token);
    return normalizeAnalytics(data);
  },

  getContributions: (token: string) =>
    request<Contributions>("/analytics/contributions", {}, token),

  getSyncHistory: async (token: string, params?: { limit?: number; offset?: number }) => {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.offset) qs.set("offset", String(params.offset));
    const data = await request<{
      items: Record<string, unknown>[];
      total: number;
      limit: number;
      offset: number;
    }>(`/sync/history?${qs.toString()}`, {}, token);

    return {
      items: data.items.map(normalizeSyncHistoryItem),
      total: data.total,
      limit: data.limit,
      offset: data.offset,
    } satisfies Paginated<SyncHistoryItem>;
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
  lastUpdated: string | null;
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
