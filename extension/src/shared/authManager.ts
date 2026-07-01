import { storage, apiRequest } from "./storage";
import type { AuthPayload } from "./messages";

const REFRESH_ENDPOINT = "/auth/refresh";

export interface AuthState {
    accessToken: string;
    refreshToken: string;
}

export class AuthManager {
    /**
     * Single source of truth for extension auth.
     * - Reads tokens from chrome.storage.local
     * - Clears stale tokens on refresh failure
     */
    async getAuthState(): Promise<AuthState | null> {
        return storage.getAuth();
    }

    async setAuthState(payload: AuthPayload): Promise<void> {
        await storage.setAuth({ accessToken: payload.accessToken, refreshToken: payload.refreshToken });
    }

    async clearAuthState(): Promise<void> {
        await storage.clearAuth();
        // storage.clearAuth should remove repository + auth-related state.
    }

    async refreshIfNeeded(): Promise<AuthState> {
        const current = await this.getAuthState();
        if (!current) throw new Error("Not authenticated");

        try {
            const refreshed = await apiRequest<AuthPayload>(
                REFRESH_ENDPOINT,
                {
                    method: "POST",
                    body: JSON.stringify({ refreshToken: current.refreshToken }),
                },
            );

            // Backend response uses alias fields: accessToken/refreshToken.
            await this.setAuthState({
                accessToken: (refreshed as any).accessToken ?? (refreshed as any).access_token,
                refreshToken: (refreshed as any).refreshToken ?? (refreshed as any).refresh_token,
            });

            const next = await this.getAuthState();
            if (!next) throw new Error("Auth refresh produced empty auth state");
            return next;
        } catch (e) {
            await this.clearAuthState();
            throw e;
        }
    }

}

