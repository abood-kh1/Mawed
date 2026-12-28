# TASK-010 — External cloud integrations

## Configuration

The owner approved Geoapify and Resend. Use existing approved accounts within their quotas. No new dependencies or migrations are needed. Add the following optional values to the private backend/.env and restart Nest. Leave them blank to keep the corresponding integration off.

| Variable | Value |
| --- | --- |
| GEOAPIFY_API_KEY | Geoapify project key for forward geocoding |
| RESEND_API_KEY | Resend key with permission to send |
| RESEND_FROM | Sender address allowed by the Resend account |

Keep keys out of Angular, screenshots, logs, commits and the report. With email configured, real booking decisions can send mail. Use only approved test accounts and recipients.

## Class demonstration

1. Start both databases and apps as described in the [README](../../README.md). As an owner, open My halls and add or edit a hall. Enter a city or public address. Find coordinates sends that text to Geoapify. Select one result, check the latitude and longitude, then save. No matches or a provider error leaves manual entry available. Keep the Geoapify and OpenStreetMap credits visible.
2. A customer can enable email in Settings and choose Arabic or English. For a demonstration use controlled test bookings only. Confirm one of two pending requests on the same day. The winner receives a confirmation and each rival receives a rejection. Direct rejection also triggers a decision email. Disabled email does not suppress in-app notices.
3. Explain that Nest uses the signed-in owner guard for search and the booking customer ID for recipient lookup. PostgreSQL commits first. The existing in-app notices and Resend calls have separate error handling. Only pending bookings can transition. A second action returns 409 before delivery and each message uses a stable booking ID and status as its idempotency key.
4. Both providers use native fetch with a five-second timeout. The app logs a warning on provider failure. Email delivery is best effort without retries. Concurrent rival messages may encounter provider limits. No email is sent for creation or cancellation.

## Reproducible checks

From backend run npm run build, npm test, npm run test:e2e and npm run test:db. From frontend run npm run build and npm test -- --watch=false. The booking integration suite uses temporary PostgreSQL and MongoDB databases with mocked fetch. It checks the committed rows from a separate read when email is attempted, both languages, opt-out, repeated actions, failure isolation, role restrictions, query validation, empty and malformed results and timeouts.

For live checks run the following separately from backend after a build. Confirm available quota and owner permission before each. The second command contacts Resend with a fictional booking and only its test recipient. The script uses the production integration service with local test account inputs and does not write to either database.

```sh
node scripts/check-integrations.cjs geocode
node scripts/check-integrations.cjs send-test-email
```

Expect a normalized Hebron location and a provider acceptance message. Acceptance by the test endpoint does not demonstrate delivery to a personal inbox.

## Evidence

Both builds passed. Backend unit 8, API 15, database 62 and Angular 15 tests passed. Chrome used a real Nest server and disposable databases with simulated external responses. Checked manual fallback, selection and persistence of coordinates, booking with extras, confirmation, one outbound request, in-app notification, dashboard and CSV. The existing pg warning about overlapping queries remains.

Live verification passed on 2026-12-28 with owner approval. Geoapify returned Hebron at latitude 31.528902 and longitude 35.0944873. Resend accepted one test request and returned an email ID for delivered@resend.dev. No customer email was used. These separate live calls verify F09 at the provider API boundary. The browser and automated workflows used mocks.

## Provider references

- [Geoapify forward geocoding](https://apidocs.geoapify.com/docs/geocoding/forward-geocoding/)
- [Resend email API](https://resend.com/docs/api-reference/emails/send-email)
- [Idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys)
- [Resend test addresses](https://resend.com/docs/dashboard/emails/send-test-emails)
