# Deployment and verification

**Status: deployment configuration prepared; no cloud deployment or verified public URL exists yet.** Proposed target: Render Node web service plus MongoDB Atlas. Instructor permission for the hosting platform is still required. The official assignment does not name an approved provider. No hosting purchase has been made.

## Required inputs

1. Your actual GitHub repository with this source and lockfile.
2. Instructor-approved Node hosting account. Render instructions below apply if approved.
3. MongoDB Atlas connection string for a dedicated application database, with a database user and permitted host access. Atlas must support transactions.
4. The final HTTPS application origin for `APP_ORIGIN`.
5. Verified campus locations and your report/student details.

Do not send credentials in a public repository, report, screenshot, or chat. Enter them directly in the hosting platform's secret fields. The connected tools in this task do not supply an Atlas database or Render account. The connected Sites runtime does not support the required Mongoose TCP connection and conventional Express server; no substitute static deployment is claimed.

## Render procedure if approved

Push this repository first. Create a Node web service from it (or use `render.yaml` after reviewing the selected paid `starter` plan and its current cost yourself). Choose the branch containing the submission. Configure:

| Setting | Value |
|---|---|
| Build command | `npm ci --omit=dev` |
| Start command | `npm start` |
| Health check | `/api/health` |
| Node | 24 |
| NODE_ENV | `production` |
| MONGODB_URI | Secret Atlas URI including the dedicated database name |
| SESSION_SECRET | Secret random value, at least 32 characters; keep stable across redeployments |
| APP_ORIGIN | Exact final `https://...` origin, no trailing slash |
| TRUST_PROXY | `1` for Render's single trusted reverse proxy; verify for another platform |
| CAMPUS_LOCATIONS | Comma-separated verified locations; default names remain explicitly sample locations |
| PORT | Hosting platform supplied; application reads it |

Set the origin to the hostname assigned by the service before completing the release. Secure cookies need HTTPS and correct proxy configuration. Do not set `ALLOW_DEMO_SEED` or administrative credentials in long-lived production environment settings. Do not run `npm run demo` in production. Create an administrator once using the documented command in a trusted environment connected to Atlas, then remove temporary credential variables.

## Images and persistence

Run a single Node process and one service instance. The administrator reset coordinates concurrent writes within that process; multiple instances require a shared maintenance lock first. Avoid overlapping instances or direct database writers during reset. The action permanently clears the configured database's application data except the acting administrator; see `RESET_DATA.md`.

Images are re-encoded and stored directly in MongoDB Item documents. Configure MongoDB backups; no ephemeral deployment filesystem holds uploads. The application reads the same Atlas database after restart or redeploy. A changing session secret invalidates old signed cookies, so preserve it unless intentionally rotating it.

Demonstration seed data is intentionally refused by the seed script in production. If assessment demonstration requires sample records on the deployed instance, use a dedicated staging database and seed it from your trusted local environment with NODE_ENV=development and ALLOW_DEMO_SEED=true, then point the production-configured web service at that dedicated demonstration database. Never reseed a real campus operational database. Samples are still labelled on the website.

## Post-deployment checks

```powershell
$baseUrl = 'https://YOUR-VERIFIED-APPLICATION-HOSTNAME'
Invoke-RestMethod "$baseUrl/api/health"
Invoke-RestMethod "$baseUrl/api/items?limit=1"
Invoke-RestMethod "$baseUrl/api/config"
```

Open the website over HTTPS. Register a fictional assessment account, create a report with an image, reload it, and check it on mobile. Use a second account to respond, then the reporter to approve and confirm handover. Verify logout and forbidden admin access. Restart/redeploy the service and confirm the item, image and session still exist. Inspect the cookie for HttpOnly, Secure and SameSite=Lax.

Import the Deployed Postman environment and replace its hostname placeholder. Run the collection only on the dedicated assessment/staging database. Save its genuine new results separately from local evidence. Record the final URL, date, commit SHA, health result, and screenshots here after verification. Do not describe local test evidence as deployed evidence.

## Release record to complete

- GitHub URL: pending actual remote.
- Deployed HTTPS URL: pending deployment.
- Approved provider and approval evidence: pending.
- Deployed commit SHA: pending.
- HTTPS smoke test and persistence test: not yet executed in cloud.
- Cloud Postman run: not yet executed.
