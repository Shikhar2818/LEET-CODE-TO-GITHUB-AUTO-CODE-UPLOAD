import { SubmissionDetector, extractSubmission, sendToBackground } from "./extractor";
import type { ExtensionMessage } from "../shared/messages";

const detector = new SubmissionDetector();

function init(): void {
  if (!window.location.hostname.includes("leetcode.com")) return;

  detector.start(() => {
    const submission = extractSubmission();
    if (!submission) return;

    const message: ExtensionMessage = {
      type: "SUBMISSION_DETECTED",
      payload: submission,
    };
    sendToBackground(message);
  });

  window.addEventListener("beforeunload", () => detector.stop());
}

init();
