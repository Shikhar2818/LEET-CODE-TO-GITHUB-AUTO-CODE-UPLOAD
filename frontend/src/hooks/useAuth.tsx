import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, type AuthResponse, type User } from "@/services/api/client";

interface AuthContextValue {
  user: User | null;
  accessToken: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: () => Promise<void>;
  handleCallback: (code: string, state: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const TOKEN_KEY = "leetsync_access_token";
const REFRESH_KEY = "leetsync_refresh_token";
const USER_KEY = "leetsync_user";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const stored = localStorage.getItem(USER_KEY);
    return stored ? JSON.parse(stored) : null;
  });
  const [accessToken, setAccessToken] = useState<string | null>(
    () => localStorage.getItem(TOKEN_KEY),
  );
  const [isLoading, setIsLoading] = useState(true);

  const persistAuth = useCallback((auth: AuthResponse) => {
    localStorage.setItem(TOKEN_KEY, auth.accessToken);
    localStorage.setItem(REFRESH_KEY, auth.refreshToken);
    localStorage.setItem(USER_KEY, JSON.stringify(auth.user));
    setAccessToken(auth.accessToken);
    setUser(auth.user);
    window.dispatchEvent(new CustomEvent("leetsync:auth", { detail: auth }));
  }, []);

  const clearAuth = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    async function validateSession() {
      const token = localStorage.getItem(TOKEN_KEY);
      const refresh = localStorage.getItem(REFRESH_KEY);
      if (!token) {
        setIsLoading(false);
        return;
      }
      try {
        const me = await api.getMe(token);
        setUser(me);
      } catch {
        if (refresh) {
          try {
            const auth = await api.refreshToken(refresh);
            persistAuth(auth);
          } catch {
            clearAuth();
          }
        } else {
          clearAuth();
        }
      } finally {
        setIsLoading(false);
      }
    }
    validateSession();
  }, [clearAuth, persistAuth]);

  const login = useCallback(async () => {
    const redirectUri = `${window.location.origin}/auth/callback`;
    const { authorizationUrl } = await api.getGitHubAuthUrl(redirectUri);
    window.location.href = authorizationUrl;
  }, []);

  const handleCallback = useCallback(
    async (code: string, state: string) => {
      const auth = await api.handleGitHubCallback(code, state);
      persistAuth(auth);
    },
    [persistAuth],
  );

  const logout = useCallback(async () => {
    if (accessToken) {
      try {
        await api.logout(accessToken);
      } catch {
        /* session may already be invalid */
      }
    }
    clearAuth();
  }, [accessToken, clearAuth]);

  const value = useMemo(
    () => ({
      user,
      accessToken,
      isLoading,
      isAuthenticated: Boolean(user && accessToken),
      login,
      handleCallback,
      logout,
    }),
    [user, accessToken, isLoading, login, handleCallback, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
