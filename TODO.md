# TODO

## Extension state machine debug + fix
- [ ] Read existing extension content/background/popup flow (done).
- [ ] Identify duplicate observer registration + repeated polling in content/index.ts.
- [ ] Implement SubmissionStateManager with fingerprint-based dedupe.
- [ ] Add transition logging for full lifecycle in background.
- [ ] Ensure Ask Before Commit: store pendingSubmission once per fingerprint; show only one notification; ignore duplicates.
- [ ] Verify SYNC_REQUEST triggers exactly once and POST /sync is called.
- [ ] Update queue retry behavior (no auto-sync in ASK_BEFORE_COMMIT).
- [ ] Rebuild extension.
- [ ] Validate with Chrome Network + notifications: exactly one per accepted submission.

