window.addEventListener("message", (event) => {
  if (event.origin !== window.location.origin) return;
  const data = event.data;
  if (data?.type !== "LEETSYNC_AUTH") return;

  if (data.accessToken && data.refreshToken) {
    chrome.runtime.sendMessage({
      type: "AUTH_RECEIVED",
      payload: {
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
      },
    });
  }
});

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "LEETSYNC_AUTH" && message.accessToken) {
    chrome.runtime.sendMessage({
      type: "AUTH_RECEIVED",
      payload: message,
    });
  }
});
