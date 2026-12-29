# TASK-014 — Account access

The Angular login and registration screens use the Mawed brand and the team’s Wesal registration background. Registration starts with the customer or owner choice. Profile editing, Google linking and sign-out confirmation are available in My account.

## Configuration after approval

1. Create a Google OAuth web client. Add the exact JavaScript origins for the frontend, including https://mawed-chi.vercel.app and http://localhost:4200 for local testing. Add test users if the consent screen is in testing.
2. Set GOOGLE_CLIENT_ID on the backend. No Google client secret is needed for the GIS button. The frontend reads the public ID from the API and hides the button when absent.
3. Set FRONTEND_URL to the trusted frontend origin without a trailing slash. Configure RESEND_API_KEY and RESEND_FROM on the backend using a verified sender. No provider keys belong in Angular.
4. Apply the AccountAccess migration via the existing migration command before serving the updated API. It adds three nullable user columns. The down migration removes the links and pending recovery tokens.
5. Verify Google registration, linking, returning login, and recovery email delivery on a test account. Confirm a used link fails and old sessions are rejected.

## Testing

Run npm test and npm run test:e2e in backend. Run npm run test:db only against disposable local PostgreSQL and MongoDB instances. The Google verifier and Resend request are mocked. Run npm test -- --watch=false and npm run build in frontend.

The task branch is excluded from automatic Vercel previews in frontend/vercel.json. Production settings are unchanged.
