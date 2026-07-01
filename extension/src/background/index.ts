import { SYNC_MODE } from "@leetsync/shared";
import type { Submission } from "@leetsync/shared";
import type { AuthPayload, ExtensionMessage, SyncResultPayload } from "../shared/messages";
import {
  apiRequest,
  ApiRequestError,
  generateId,
  storage,
  type QueuedSubmission,
} from "../shared/storage";
import { AuthManager } from "../shared/authManager";
import {
  SubmissionStateManager,
  computeSubmissionFingerprint,
  type SubmissionFingerprint,
} from "../shared/submissionStateManager";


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

const authManager = new AuthManager();
const stateManager = new SubmissionStateManager({ logEnabled: true });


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

type ResolvedRepository = {
  id: string;
  owner: string;
  name: string;
  defaultBranch: string;
};

async function resolveActiveRepository(
  token: string,
  hints?: { repositoryId?: string; repositoryBranch?: string },
): Promise<ResolvedRepository | null> {
  try {
    const fetched = await fetchActiveRepository(token);
    if (fetched?.id) {
      return {
        id: fetched.id,
        owner: fetched.owner,
        name: fetched.name,
        defaultBranch: fetched.defaultBranch,
      };
    }
  } catch (e) {
    console.warn("[LeetSync] Failed to fetch active repository:", e);
  }

  const stored = await storage.getRepository();
  if (stored?.id) {
    return stored;
  }

  if (hints?.repositoryId) {
    return {
      id: hints.repositoryId,
      owner: "",
      name: "",
      defaultBranch: hints.repositoryBranch ?? "main",
    };
  }

  return null;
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

async function syncSubmission(
  submission: Submission,
  options?: { commitMessage?: string; repositoryId?: string; repositoryBranch?: string },
): Promise<SyncResultPayload> {
  const auth = await storage.getAuth();
  if (!auth) {
    return { success: false, resultType: "Unauthorized", errorMessage: "Not logged in" };
  }

  const repo = await resolveActiveRepository(auth.accessToken, {
    repositoryId: options?.repositoryId ?? (submission as Submission & { repositoryId?: string }).repositoryId,
    repositoryBranch:
      options?.repositoryBranch ??
      (submission as Submission & { repositoryBranch?: string }).repositoryBranch,
  });

  if (!repo?.id) {
    return {
      success: false,
      resultType: "Failed",
      errorMessage: "No repository configured — link one in dashboard Settings",
    };
  }

  const payload = {
    problemNumber: submission.problemNumber,
    title: submission.title,
    difficulty: submission.difficulty,
    language: submission.language.slice(0, 64),
    runtime: submission.runtime,
    memory: submission.memory,
    submissionTime: new Date().toISOString(),
    url: submission.url,
    sourceCode: submission.sourceCode,
    tags: submission.tags ?? [],
    repositoryId: repo.id,
    repositoryBranch: repo.defaultBranch,
    commitMessage: options?.commitMessage ?? undefined,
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
    const isValidation = error instanceof ApiRequestError && error.status === 422;

    if (!isValidation) {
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

    return {
      success: false,
      resultType: "Failed",
      errorMessage: message,
    };
  }
}

async function handleSubmissionDetected(submission: Submission): Promise<void> {
  const fingerprint: SubmissionFingerprint = computeSubmissionFingerprint(submission);

  const started = stateManager.beginForNewSubmission({
    fingerprint,
    submission,
    detectedAt: Date.now(),
  });
  if (started.ignored) {
    console.info(
      `[LeetSync][StateMachine] Ignored SUBMISSION_DETECTED (fp=${fingerprint}) reason=${started.reason}`,
    );
    return;
  }

  const auth = await storage.getAuth();
  if (!auth) {
    await notify("LeetSync", "Please log in via the dashboard to sync submissions.");
    stateManager.syncFailed();
    return;
  }

  await fetchSettings(auth.accessToken);
  const settings = await storage.getSettings();

  // Attach repository info for popup immediately.
  let repo = await storage.getRepository();
  if (!repo) {
    const fetched = await fetchActiveRepository(auth.accessToken);
    if (!fetched) {
      await notify("LeetSync", "No repository configured", true);
      stateManager.syncFailed();
      return;
    }
    repo = {
      id: fetched.id,
      owner: fetched.owner,
      name: fetched.name,
      defaultBranch: fetched.defaultBranch,
    };
  }

  const defaultCommitMessage = `LeetSync: ${submission.title} (${submission.difficulty})`;

  if (settings.syncMode === SYNC_MODE.ASK_BEFORE_COMMIT) {
    stateManager.pendingCommit();

    await chrome.storage.local.set({
      pendingSubmission: {
        ...submission,
        repository: { owner: repo.owner, name: repo.name, defaultBranch: repo.defaultBranch },
        repositoryId: repo.id,
        repositoryBranch: repo.defaultBranch,
        commitMessage: defaultCommitMessage,
        // Debug-only id so we can verify we never overwrite pendingSubmission for a duplicate fingerprint.
        submissionId: fingerprint,
      },
    });

    // Show exactly ONE notification for this fingerprint.
    await notify(
      "Accepted Submission Detected",
      `${submission.title} — open LeetSync popup to commit`,
      true,
    );
    stateManager.popupReady();
    return;
  }

  stateManager.syncRequestSent();
  const result = await syncSubmission(submission);
  if (result.success) {
    stateManager.syncSuccess();
  } else {
    stateManager.syncFailed();
  }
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


  await fetchSettings(auth.accessToken);
  const settings = await storage.getSettings();
  if (settings.syncMode === SYNC_MODE.ASK_BEFORE_COMMIT) {
    // In ask-before-commit mode, retries must NOT auto-sync.
    return;
  }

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

    case "SYNC_REQUEST": {
      const pending = message.payload as Submission & {
        commitMessage?: string;
        submissionId?: string;
      };
      const fp = pending.submissionId
        ? (pending.submissionId as SubmissionFingerprint)
        : computeSubmissionFingerprint(pending as Submission);

      // Ignore if a different submission is already being processed.
      if (
        stateManager.getCurrentFingerprint() &&
        stateManager.getCurrentFingerprint() !== fp
      ) {
        console.info(
          `[LeetSync][StateMachine] Ignored SYNC_REQUEST (fp=${fp}) - another submission in progress`,
        );
        return { success: false, resultType: "Ignored", errorMessage: "Another submission in progress" };
      }

      console.info(`[LeetSync][StateMachine] Transition POPUP_READY -> COMMIT_CLICKED (fp=${fp})`);
      stateManager.commitClicked();
      stateManager.syncRequestSent();

      console.info(`[LeetSync][StateMachine] Calling syncSubmission (fp=${fp})`);


      // Prevent duplicate sync requests from overwriting state.
      const result = await syncSubmission(pending as Submission, {
        commitMessage: pending.commitMessage,
        repositoryId: (pending as { repositoryId?: string }).repositoryId,
        repositoryBranch: (pending as { repositoryBranch?: string }).repositoryBranch,
      });


      if (result.success) {
        stateManager.syncSuccess();
        await chrome.storage.local.remove("pendingSubmission");
      } else {
        stateManager.syncFailedRetryable();
      }

      await handleSyncResult(result, pending.title);
      return result;
    }


    case "AUTH_RECEIVED":
      await handleAuthReceived(message.payload as AuthPayload);
      return { ok: true };

    case "GET_STATE": {
      const auth = await storage.getAuth();
      let repo = await storage.getRepository();
      let settings = await storage.getSettings();

      if (auth) {
        try {
          const fetched = await resolveActiveRepository(auth.accessToken);
          if (fetched) {
            repo = fetched;
          } else {
            repo = null;
            await chrome.storage.local.remove("repository");
          }
        } catch (e) {
          console.warn("[LeetSync] Failed to fetch active repository on GET_STATE:", e);
        }

        try {
          await fetchSettings(auth.accessToken);
          settings = await storage.getSettings();
        } catch (e) {
          console.warn("[LeetSync] Failed to fetch settings on GET_STATE:", e);
        }
      }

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

    case "DISMISS_PENDING":
      await chrome.storage.local.remove("pendingSubmission");
      stateManager.dismissPending();
      return { ok: true };

    default:
      return { ok: false };
  }
}

async function handleAuthReceived(payload: AuthPayload): Promise<void> {
  // Central auth write so all contexts derive from one source of truth.
  await authManager.setAuthState(payload);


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
