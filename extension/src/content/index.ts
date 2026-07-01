import { SubmissionDetector, extractSubmission, sendToBackground } from "./extractor";
import type { ExtensionMessage } from "../shared/messages";
import { computeSubmissionFingerprint } from "../shared/submissionStateManager";

let detector: SubmissionDetector | null = null;
let lastSentFingerprint: string | null = null;

function ensureDetector(): void {
  if (!detector) {
    detector = new SubmissionDetector();
    detector.start(() => {
      const submission = extractSubmission();
      if (!submission) return;

      const fp = computeSubmissionFingerprint(submission);
      if (fp === lastSentFingerprint) return;
      lastSentFingerprint = fp;

      const message: ExtensionMessage = {
        type: "SUBMISSION_DETECTED",
        payload: submission,
      };
      sendToBackground(message);
    });
  }
}

function init(): void {
  if (!window.location.hostname.includes("leetcode.com")) return;

  // IMPORTANT: Do NOT recreate observers on URL changes.
  // The detector observes document.body subtree and is safe across SPA navigation.
  ensureDetector();

  window.addEventListener("beforeunload", () => detector?.stop());

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.pendingSubmission && !changes.pendingSubmission.newValue) {
      lastSentFingerprint = null;
    }
  });
}

init();

