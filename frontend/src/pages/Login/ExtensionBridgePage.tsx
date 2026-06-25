import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";

declare global {
  interface Window {
    chrome?: {
      runtime?: {
        sendMessage: (extensionId: string, message: unknown) => void;
        lastError?: { message: string };
      };
    };
  }
}

export default function ExtensionBridgePage() {
  const { accessToken, isAuthenticated, isLoading } = useAuth();
  const refreshToken = localStorage.getItem("leetsync_refresh_token");

  useEffect(() => {
    if (isLoading) return;

    const extensionId = new URLSearchParams(window.location.search).get("extensionId");
    const payload = isAuthenticated
      ? { type: "LEETSYNC_AUTH", accessToken, refreshToken }
      : { type: "LEETSYNC_AUTH", error: "not_authenticated" };

    if (extensionId && window.chrome?.runtime?.sendMessage) {
      window.chrome.runtime.sendMessage(extensionId, payload);
    }

    window.postMessage(payload, window.location.origin);
  }, [accessToken, refreshToken, isAuthenticated, isLoading]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <p className="text-muted-foreground">
        {isAuthenticated ? "Extension connected. You can close this tab." : "Please log in first."}
      </p>
    </div>
  );
}
