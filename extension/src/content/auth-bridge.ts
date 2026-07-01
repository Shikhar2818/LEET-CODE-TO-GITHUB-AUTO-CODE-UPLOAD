window.addEventListener("message", (event) => {
  if (event.origin !== window.location.origin) return;
  const data = event.data;
  if (data?.type !== "LEETSYNC_AUTH") return;

  if (data.accessToken && data.refreshToken) {
    try {
      if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.id) {
        console.warn("[LeetSync] Extension context is invalidated. Please refresh the page.");
        return;
      }
      chrome.runtime.sendMessage({
        type: "AUTH_RECEIVED",
        payload: {
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
        },
      }).catch(() => {});
    } catch (err) {
      console.warn("[LeetSync] Extension context is invalidated. Please refresh the page.");
    }
  }
});

try {
  if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.id) {
    chrome.runtime.onMessage.addListener((message) => {
      try {
        if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.id) return;
        if (message.type === "LEETSYNC_AUTH" && message.accessToken) {
          chrome.runtime.sendMessage({
            type: "AUTH_RECEIVED",
            payload: message,
          }).catch(() => {});
        }
      } catch {
        // ignore
      }
    });
  }
} catch {
  // ignore
}
