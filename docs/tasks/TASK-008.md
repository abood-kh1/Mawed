# TASK-008 — Preferences and notifications

Started from main after dashboard PR #4 merged. Uses existing MongoDB collections and indexes. No new libraries or migrations. See the [API](../API_CONTRACTS.md#notifications-and-preferences).

## Walkthrough

1. Sign in and open Settings from My account. A new account uses the schema defaults of Arabic, light mode and email enabled. Change all three, save and sign out. Signing in again restores them. Arabic sets the document direction to RTL. Navigation and common labels use a small dictionary with English fallback. Some older forms, dialogs and validation messages remain in English.
2. Submit two requests for the same hall and day. Confirm one as the owner. Both customers get an in-app notice with the hall and event date. Direct rejection also sends a notice. Cancellation does not.
3. Open Notifications or press Refresh. Mark one message read, then mark all read. Check the account counter. The app loads notices on login and on opening or refreshing the inbox. There is no live push.

The hall transaction captures pending rivals under the existing lock. After commit the service inserts the decision notices in MongoDB. Failures are logged without changing SQL status. No automatic retries. TASK-010 can read emailNotifications by userId. This setting has no effect on in-app messages.

## Verification

- Nest and Angular production builds passed. Backend unit 8, API 15, database integration 57 and Angular 14 tests passed.
- PostgreSQL and MongoDB tests exercised saved preferences, validation, two separate inboxes, direct and automatic rejection, confirmation, read actions and a simulated notification write failure. The existing pg driver deprecation warning remains.
- Chrome with disposable databases verified the three settings after sign-out and sign-in, RTL, the dashboard, actual booking API decisions, unread counts of 2, 1 and 0, and persisted MongoDB records.
