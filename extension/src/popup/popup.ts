import { storage } from "../shared/storage";

interface ExtensionState {
  loggedIn: boolean;
  repository: { owner: string; name: string; defaultBranch: string } | null;
  settings: { syncMode: string };
  queueLength: number;
  pendingSubmission: {
    title: string;
    difficulty: string;
    language: string;
  } | null;
}

async function getState(): Promise<ExtensionState> {
  return chrome.runtime.sendMessage({ type: "GET_STATE" }) as Promise<ExtensionState>;
}

async function render(): Promise<void> {
  const state = await getState();
  const statusEl = document.getElementById("status")!;
  const connectBtn = document.getElementById("connect-btn")!;
  const retryBtn = document.getElementById("retry-btn")!;
  const repoInfo = document.getElementById("repo-info")!;
  const pendingEl = document.getElementById("pending")!;
  const queueCount = document.getElementById("queue-count")!;

  if (state.loggedIn) {
    statusEl.textContent = "Connected";
    statusEl.className = "status connected";
    connectBtn.style.display = "none";
  } else {
    statusEl.textContent = "Not connected";
    statusEl.className = "status disconnected";
    connectBtn.style.display = "block";
  }

  if (state.repository) {
    repoInfo.textContent = `Repo: ${state.repository.owner}/${state.repository.name} (${state.repository.defaultBranch})`;
  } else if (state.loggedIn) {
    repoInfo.textContent = "No repository linked — configure in dashboard Settings";
  }

  if (state.queueLength > 0) {
    retryBtn.style.display = "block";
    queueCount.textContent = String(state.queueLength);
  } else {
    retryBtn.style.display = "none";
  }

  if (state.pendingSubmission) {
    pendingEl.style.display = "block";
    document.getElementById("pending-title")!.textContent = state.pendingSubmission.title;
    document.getElementById("pending-info")!.textContent =
      `${state.pendingSubmission.difficulty} · ${state.pendingSubmission.language}`;
  } else {
    pendingEl.style.display = "none";
  }
}

document.getElementById("connect-btn")!.addEventListener("click", () => {
  chrome.tabs.create({ url: storage.getFrontendAuthUrl() });
});

document.getElementById("retry-btn")!.addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "QUEUE_RETRY" });
  await render();
});

document.getElementById("commit-btn")!.addEventListener("click", async () => {
  const pending = (await chrome.storage.local.get("pendingSubmission")).pendingSubmission;
  if (!pending) return;
  await chrome.runtime.sendMessage({ type: "SYNC_REQUEST", payload: pending });
  await chrome.storage.local.remove("pendingSubmission");
  await render();
});

document.getElementById("dismiss-btn")!.addEventListener("click", async () => {
  await chrome.storage.local.remove("pendingSubmission");
  await render();
});

render();
