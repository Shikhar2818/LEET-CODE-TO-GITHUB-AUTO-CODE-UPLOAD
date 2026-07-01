import { SYNC_MODE } from "@leetsync/shared";
import { storage } from "../shared/storage";
import type { SyncResultPayload } from "../shared/messages";

interface ExtensionState {
  loggedIn: boolean;
  repository: { owner: string; name: string; defaultBranch: string } | null;
  settings: { syncMode: string; notificationsEnabled: boolean };
  queueLength: number;
  pendingSubmission: {
    title: string;
    difficulty: string;
    language: string;
    runtime?: string;
    memory?: string;
    repository: { owner: string; name: string; defaultBranch: string } | null;
    commitMessage: string;
  } | null;
}

let isCommitting = false;
let bannerTimeout: ReturnType<typeof setTimeout> | null = null;
let renderTimer: ReturnType<typeof setTimeout> | null = null;

const statusEl = document.getElementById("status")!;
const statusText = document.getElementById("status-text")!;
const syncModeEl = document.getElementById("sync-mode")!;
const bannerEl = document.getElementById("banner")!;
const pendingEl = document.getElementById("pending")!;
const repoCard = document.getElementById("repo-card")!;
const connectBtn = document.getElementById("connect-btn")!;
const retryBtn = document.getElementById("retry-btn") as HTMLButtonElement;
const commitBtn = document.getElementById("commit-btn") as HTMLButtonElement;
const dismissBtn = document.getElementById("dismiss-btn") as HTMLButtonElement;
const commitInput = document.getElementById("commit-message") as HTMLInputElement;
const dashboardLink = document.getElementById("dashboard-link") as HTMLAnchorElement;

dashboardLink.href = storage.getFrontendAuthUrl().replace("/auth/extension", "");

function showBanner(type: "success" | "error" | "info", message: string, autoHideMs = 5000): void {
  if (bannerTimeout) clearTimeout(bannerTimeout);
  bannerEl.className = `banner visible ${type}`;
  bannerEl.textContent = message;
  if (autoHideMs > 0) {
    bannerTimeout = setTimeout(() => {
      bannerEl.className = "banner";
    }, autoHideMs);
  }
}

function difficultyClass(difficulty: string): string {
  const lower = difficulty.toLowerCase();
  if (lower.includes("easy")) return "easy";
  if (lower.includes("hard")) return "hard";
  return "medium";
}

function syncModeLabel(mode: string): string {
  if (mode === SYNC_MODE.AUTO_COMMIT) return "Auto sync";
  return "Ask before commit";
}

async function getState(): Promise<ExtensionState> {
  return chrome.runtime.sendMessage({ type: "GET_STATE" }) as Promise<ExtensionState>;
}

function setCommitting(committing: boolean): void {
  isCommitting = committing;
  commitBtn.disabled = committing;
  dismissBtn.disabled = committing;
  commitInput.disabled = committing;
  commitBtn.innerHTML = committing
    ? '<span class="spinner"></span>Syncing...'
    : "Commit to GitHub";
}

async function render(): Promise<void> {
  try {
    const state = await getState();

    if (state.loggedIn) {
      statusEl.className = "status-pill connected";
      statusText.textContent = "Connected";
      connectBtn.classList.add("hidden");
    } else {
      statusEl.className = "status-pill disconnected";
      statusText.textContent = "Not connected";
      connectBtn.classList.remove("hidden");
    }

    syncModeEl.textContent = syncModeLabel(state.settings.syncMode);
    syncModeEl.classList.remove("hidden");

    const repoInfo = document.getElementById("repo-info")!;
    if (state.repository) {
      repoCard.classList.remove("hidden");
      repoInfo.textContent = `${state.repository.owner}/${state.repository.name} · ${state.repository.defaultBranch}`;
      repoInfo.classList.remove("muted");
    } else if (state.loggedIn) {
      repoCard.classList.remove("hidden");
      repoInfo.textContent = "No repository linked — set one up in dashboard Settings";
      repoInfo.classList.add("muted");
    } else {
      repoCard.classList.add("hidden");
    }

    const queueCount = document.getElementById("queue-count")!;
    if (state.queueLength > 0 && state.settings.syncMode !== SYNC_MODE.ASK_BEFORE_COMMIT) {
      retryBtn.classList.remove("hidden");
      queueCount.textContent = String(state.queueLength);
    } else {
      retryBtn.classList.add("hidden");
    }

    if (state.pendingSubmission && !isCommitting) {
      pendingEl.classList.remove("hidden");
      document.getElementById("pending-title")!.textContent = state.pendingSubmission.title;

      const diffBadge = document.getElementById("pending-difficulty")!;
      diffBadge.textContent = state.pendingSubmission.difficulty;
      diffBadge.className = `difficulty-badge ${difficultyClass(state.pendingSubmission.difficulty)}`;

      document.getElementById("pending-language")!.textContent = state.pendingSubmission.language;
      document.getElementById("pending-runtime")!.textContent =
        state.pendingSubmission.runtime ? `Runtime: ${state.pendingSubmission.runtime}` : "Runtime: —";
      document.getElementById("pending-memory")!.textContent =
        state.pendingSubmission.memory ? `Memory: ${state.pendingSubmission.memory}` : "Memory: —";

      const repo = state.pendingSubmission.repository ?? state.repository;
      document.getElementById("pending-repo-info")!.textContent = repo
        ? `→ ${repo.owner}/${repo.name} (${repo.defaultBranch})`
        : "No repository linked";

      if (!commitInput.matches(":focus")) {
        commitInput.value = state.pendingSubmission.commitMessage ?? "";
      }
    } else if (!isCommitting) {
      pendingEl.classList.add("hidden");
    }
  } catch (err) {
    statusEl.className = "status-pill disconnected";
    statusText.textContent = "Error loading state";
    showBanner("error", err instanceof Error ? err.message : "Failed to load extension state", 8000);
  }
}

connectBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: storage.getFrontendAuthUrl() });
});

retryBtn.addEventListener("click", async () => {
  retryBtn.disabled = true;
  try {
    await chrome.runtime.sendMessage({ type: "QUEUE_RETRY" });
    showBanner("success", "Retry queue processed");
    await render();
  } catch (err) {
    showBanner("error", err instanceof Error ? err.message : "Retry failed");
  } finally {
    retryBtn.disabled = false;
  }
});

commitBtn.addEventListener("click", async () => {
  const pending = (await chrome.storage.local.get("pendingSubmission")).pendingSubmission;
  if (!pending || isCommitting) return;

  setCommitting(true);

  try {
    const result = (await chrome.runtime.sendMessage({
      type: "SYNC_REQUEST",
      payload: {
        ...pending,
        commitMessage: commitInput.value.trim() || pending.commitMessage,
      },
    })) as SyncResultPayload & { error?: string };

    if (result?.error) {
      showBanner("error", result.error, 0);
      return;
    }

    if (result.success) {
      const detail = result.commitUrl
        ? "View commit on GitHub from your dashboard history."
        : `${result.resultType ?? "Synced"} successfully.`;
      showBanner("success", detail);
    } else {
      showBanner("error", result.errorMessage ?? "Sync failed — check your connection and try again.", 0);
    }
  } catch (err) {
    showBanner("error", err instanceof Error ? err.message : "Sync request failed", 0);
  } finally {
    setCommitting(false);
    await render();
  }
});

dismissBtn.addEventListener("click", async () => {
  if (isCommitting) return;
  await chrome.runtime.sendMessage({ type: "DISMISS_PENDING" });
  showBanner("info", "Submission dismissed — solve again or re-open when ready.");
  await render();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || isCommitting) return;
  if (changes.pendingSubmission || changes.repository || changes.accessToken) {
    if (renderTimer) clearTimeout(renderTimer);
    renderTimer = setTimeout(() => void render(), 150);
  }
});

render();
