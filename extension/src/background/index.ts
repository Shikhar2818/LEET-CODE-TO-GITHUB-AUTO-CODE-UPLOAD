import { SYNC_MODE } from "@leetsync/shared";
import type { Submission } from "@leetsync/shared";
import type { AuthPayload, ExtensionMessage, SyncResultPayload } from "../shared/messages";
import {
  apiRequest,
  generateId,
  storage,
  type QueuedSubmission,
} from "../shared/storage";

const EXTENSION_VERSION = "1.0.0";

async function notify(title: string, message: string, requireInteraction = false): Promise<void> {
  const settings = await storage.getSettings();
  if (!settings.notificationsEnabled) return;

  await chrome.notifications.create({
    type: "basic",
    iconUrl: "public/icons/icon128.png",
    title,
    message,
    requireInteraction,
  });
}

async function fetchActiveRepository(token: string) {
  const repo = await apiRequest<{
    id: string;
    owner: string;
    name: string;
    defaultBranch: string;
  } | null>("/repositories/active", {}, token);

  if (repo) {
    await storage.setRepository({
      id: repo.id,
      owner: repo.owner,
      name: repo.name,
      defaultBranch: repo.defaultBranch,
    });
  }
  return repo;
}

async function fetchSettings(token: string) {
  const settings = await apiRequest<{
    syncMode: string;
    notificationsEnabled: boolean;
  }>("/settings", {}, token);

  await storage.setSettings({
    syncMode: settings.syncMode as typeof SYNC_MODE.ASK_BEFORE_COMMIT,
    notificationsEnabled: settings.notificationsEnabled,
  });
}

async function syncSubmission(submission: Submission): Promise<SyncResultPayload> {
  const auth = await storage.getAuth();
  if (!auth) {
    return { success: false, resultType: "Unauthorized", errorMessage: "Not logged in" };
  }

  let repo = await storage.getRepository();
  if (!repo) {
    const fetched = await fetchActiveRepository(auth.accessToken);
    if (!fetched) {
      return {
        success: false,
        resultType: "Failed",
        errorMessage: "No repository configured",
      };
    }
    repo = {
      id: fetched.id,
      owner: fetched.owner,
      name: fetched.name,
      defaultBranch: fetched.defaultBranch,
    };
  }

  const payload = {
    problemNumber: submission.problemNumber,
    title: submission.title,
    difficulty: submission.difficulty,
    language: submission.language,
    runtime: submission.runtime,
    memory: submission.memory,
    submissionTime: submission.submissionTime,
    url: submission.url,
    sourceCode: submission.sourceCode,
    tags: submission.tags,
    repositoryId: repo.id,
    repositoryBranch: repo.defaultBranch,
    extensionVersion: EXTENSION_VERSION,
    clientVersion: EXTENSION_VERSION,
  };

  try {
    const result = await apiRequest<{
      success: boolean;
      resultType: string;
      commitUrl: string | null;
      errorMessage: string | null;
    }>("/sync", { method: "POST", body: JSON.stringify(payload) }, auth.accessToken);

    return {
      success: result.success,
      resultType: result.resultType,
      commitUrl: result.commitUrl ?? undefined,
      errorMessage: result.errorMessage ?? undefined,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sync failed";
    await storage.enqueue({
      id: generateId(),
      payload: payload as unknown as Record<string, unknown>,
      createdAt: new Date().toISOString(),
      retryCount: 0,
    });
    return {
      success: false,
      resultType: "Failed",
      errorMessage: `${message} — queued for retry`,
    };
  }
}

async function handleSubmissionDetected(submission: Submission): Promise<void> {
  const auth = await storage.getAuth();
  if (!auth) {
    await notify("LeetSync", "Please log in via the dashboard to sync submissions.");
    return;
  }

  await fetchSettings(auth.accessToken);
  const settings = await storage.getSettings();

  if (settings.syncMode === SYNC_MODE.ASK_BEFORE_COMMIT) {
    await chrome.storage.local.set({ pendingSubmission: submission });
    await notify(
      "Accepted Submission Detected",
      `${submission.title} — open LeetSync popup to commit`,
      true,
    );
    return;
  }

  const result = await syncSubmission(submission);
  await handleSyncResult(result, submission.title);
}

async function handleSyncResult(result: SyncResultPayload, title: string): Promise<void> {
  if (result.success) {
    await notify("Sync Successful", `${title}: ${result.resultType}`);
  } else {
    await notify("Sync Failed", result.errorMessage ?? "Unknown error", true);
  }
}

async function processQueue(): Promise<void> {
  const auth = await storage.getAuth();
  if (!auth) return;

  const queue = await storage.getQueue();
  if (queue.length === 0) return;

  const remaining: QueuedSubmission[] = [];

  for (const item of queue) {
    try {
      await apiRequest("/sync", {
        method: "POST",
        body: JSON.stringify(item.payload),
      }, auth.accessToken);
    } catch {
      item.retryCount += 1;
      if (item.retryCount < 5) {
        remaining.push(item);
      }
    }
  }

  await storage.setQueue(remaining);
}

chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  handleMessage(message).then(sendResponse).catch((err) => {
    sendResponse({ error: err instanceof Error ? err.message : "Unknown error" });
  });
  return true;
});

chrome.runtime.onMessageExternal.addListener((message, _sender, sendResponse) => {
  if (message.type === "LEETSYNC_AUTH" && message.accessToken) {
    handleAuthReceived(message as AuthPayload).then(() => sendResponse({ ok: true }));
    return true;
  }
  return false;
});

async function handleMessage(message: ExtensionMessage): Promise<unknown> {
  switch (message.type) {
    case "SUBMISSION_DETECTED":
      await handleSubmissionDetected(message.payload as Submission);
      return { ok: true };

    case "SYNC_REQUEST":
      await chrome.storage.local.remove("pendingSubmission");
      const result = await syncSubmission(message.payload as Submission);
      await handleSyncResult(result, (message.payload as Submission).title);
      return result;

    case "AUTH_RECEIVED":
      await handleAuthReceived(message.payload as AuthPayload);
      return { ok: true };

    case "GET_STATE": {
      const auth = await storage.getAuth();
      const repo = await storage.getRepository();
      const settings = await storage.getSettings();
      const queue = await storage.getQueue();
      const pending = await chrome.storage.local.get("pendingSubmission");
      return {
        loggedIn: Boolean(auth),
        repository: repo,
        settings,
        queueLength: queue.length,
        pendingSubmission: pending.pendingSubmission ?? null,
      };
    }

    case "QUEUE_RETRY":
      await processQueue();
      return { ok: true };

    default:
      return { ok: false };
  }
}

async function handleAuthReceived(payload: AuthPayload): Promise<void> {
  await storage.setAuth(payload);
  await fetchActiveRepository(payload.accessToken);
  await fetchSettings(payload.accessToken);
  await notify("LeetSync", "Successfully connected to your account");
}

chrome.alarms.create("processQueue", { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "processQueue") {
    processQueue();
  }
});

chrome.notifications.onClicked.addListener(async () => {
  chrome.action.openPopup();
});

console.info("[LeetSync] Background service worker initialized");
