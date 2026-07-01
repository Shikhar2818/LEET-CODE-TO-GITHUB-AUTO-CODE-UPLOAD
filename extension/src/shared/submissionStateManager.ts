import type { Submission } from "@leetsync/shared";

export type ExtensionState =
    | "IDLE"
    | "SUBMISSION_DETECTED"
    | "PENDING_COMMIT"
    | "POPUP_READY"
    | "COMMIT_CLICKED"
    | "SYNC_REQUEST_SENT"
    | "SYNC_SUCCESS"
    | "SYNC_FAILED";

export type SubmissionFingerprint = string;

export type SubmissionEvent = {
    fingerprint: SubmissionFingerprint;
    submission: Submission;
    detectedAt: number;
};

function stableStringify(obj: unknown): string {
    if (obj === null || typeof obj !== "object") return JSON.stringify(obj);
    if (Array.isArray(obj)) return `[${obj.map(stableStringify).join(",")}]`;

    const record = obj as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(record[k])}`).join(",")}}`;
}

export function computeSubmissionFingerprint(submission: Submission): SubmissionFingerprint {
    // Fingerprint must be stable across repeated detections of the same accepted submission.
    // Uses slug + runtime + memory + language (not submissionTime — that changes on each extract).
    const slug = submission.url.split("/problems/")[1]?.replace(/\/+$/, "") ?? "unknown-slug";

    return stableStringify({
        problemSlug: slug,
        runtime: submission.runtime,
        memory: submission.memory,
        language: submission.language,
    });
}

export class SubmissionStateManager {
    private state: ExtensionState = "IDLE";
    private currentFingerprint: SubmissionFingerprint | null = null;
    private processedFingerprints = new Map<SubmissionFingerprint, "DONE" | "IN_PROGRESS">();

    // Transition logger (background-only for now)
    private logEnabled = true;

    constructor(opts?: { logEnabled?: boolean }) {
        if (typeof opts?.logEnabled === "boolean") this.logEnabled = opts.logEnabled;
    }

    getState(): ExtensionState {
        return this.state;
    }

    getCurrentFingerprint(): SubmissionFingerprint | null {
        return this.currentFingerprint;
    }

    isFingerprintAlreadyHandled(fingerprint: SubmissionFingerprint): boolean {
        return this.processedFingerprints.get(fingerprint) === "DONE";
    }

    isFingerprintInProgress(fingerprint: SubmissionFingerprint): boolean {
        return this.processedFingerprints.get(fingerprint) === "IN_PROGRESS";
    }

    beginForNewSubmission(event: SubmissionEvent): { ignored: boolean; reason?: string } {
        const fp = event.fingerprint;
        if (this.isFingerprintAlreadyHandled(fp)) {
            return { ignored: true, reason: "fingerprint already completed" };
        }

        if (this.isFingerprintInProgress(fp)) {
            return { ignored: true, reason: "fingerprint already in progress" };
        }

        // If we are in the middle of a different submission, ignore this one.
        if (this.currentFingerprint && this.currentFingerprint !== fp) {
            return { ignored: true, reason: "another submission already in progress" };
        }

        this.currentFingerprint = fp;
        this.processedFingerprints.set(fp, "IN_PROGRESS");
        this.transition("SUBMISSION_DETECTED");
        return { ignored: false };
    }

    pendingCommit(): void {
        this.transition("PENDING_COMMIT");
    }

    popupReady(): void {
        this.transition("POPUP_READY");
    }

    commitClicked(): void {
        this.transition("COMMIT_CLICKED");
    }

    syncRequestSent(): void {
        this.transition("SYNC_REQUEST_SENT");
    }

    syncSuccess(): void {
        this.transition("SYNC_SUCCESS");
        if (this.currentFingerprint) this.processedFingerprints.set(this.currentFingerprint, "DONE");
        this.resetToIdle();
    }

    syncFailed(): void {
        this.transition("SYNC_FAILED");
        if (this.currentFingerprint) this.processedFingerprints.set(this.currentFingerprint, "DONE");
        this.resetToIdle();
    }

    /** User dismissed pending commit — allow re-detection of the same submission. */
    dismissPending(): void {
        if (this.currentFingerprint) {
            this.processedFingerprints.delete(this.currentFingerprint);
        }
        this.transition("IDLE");
        this.currentFingerprint = null;
    }

    /** Sync failed but pending commit should remain retryable from the popup. */
    syncFailedRetryable(): void {
        this.transition("POPUP_READY");
    }

    // For debugging: allow forcing IDLE if you hit extension invalidation/worker restart.
    resetAll(): void {
        this.state = "IDLE";
        this.currentFingerprint = null;
        this.processedFingerprints.clear();
    }


    private transition(next: ExtensionState): void {
        const prev = this.state;
        this.state = next;
        if (this.logEnabled) {
            // eslint-disable-next-line no-console
            console.info(`[LeetSync][StateMachine] ${prev} -> ${next}`);
        }
    }

    private resetToIdle(): void {
        this.state = "IDLE";
        this.currentFingerprint = null;
    }
}

