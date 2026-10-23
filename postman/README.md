# Postman testing instructions

The collection contains 36 ordered requests with 81 assertions. It covers successful and invalid registration, login and logout, item creation/retrieval/update, combined filtering/sorting, ownership failures, private claim submission, duplicate/self-claim failures, forbidden admin access, approval, recovery, and closed-item rejection.

## Automated local run

```powershell
npm.cmd run test:postman
```

This launches an isolated real MongoDB replica set and Express HTTP server, then runs Newman. It does not use or clear the database in `.env`. The result summary is saved to `evidence/postman-results.json` and the case table to `evidence/POSTMAN_TEST_CASES.md`. Those files are sanitized: no session cookies, passwords, or response bodies. The delivered `postman-run.txt` is genuine CLI output.

## Run in Postman desktop and capture screenshots

1. Start `npm.cmd run demo` or your dedicated test deployment.
2. Import `CampusFind.postman_collection.json` and `CampusFind.Local.postman_environment.json`.
3. Select the Local environment. Keep `baseUrl` at `http://localhost:3000` (no trailing slash). For a deployed test environment, import the Deployed environment and replace the placeholder with the verified HTTPS origin.
4. Keep Postman's cookie jar enabled. Run the **entire collection in order**, one iteration. Do not manually set cookies. The first request initializes unique fictional account emails and a temporary random password. Tests capture CSRF tokens and created IDs automatically.
5. Open the Runner summary and capture the request and assertion totals. Save as `postman-desktop-summary.png`.
6. Capture representative request URL, status, response body and Test Results tabs: successful registration; invalid registration; item retrieval; update; unauthorized access; forbidden ownership; claim; approval; recovery. Use `postman-desktop-01.png` etc. Never include actual passwords, session cookies or real private evidence.
7. Add each screenshot name to the evidence table. Export the Runner results if your Postman version supports it, after removing secrets. Do not export populated collection variables containing temporary passwords.

The delivered evidence is from Newman, not from the Postman desktop UI. Desktop screenshots are still a student capture step if the evaluator requires them. The collection is designed for Runner/Newman; sending isolated requests out of order may lack the current token or resource IDs.

## Direct Newman command against a running demonstration server

```powershell
npx.cmd newman run postman/CampusFind.postman_collection.json -e postman/CampusFind.Local.postman_environment.json
```

This creates fictional users and a recovered report in the selected database. Use a dedicated demo/test database only. The normal `test:postman` script is safer because it always creates its own database. Newman is a development dependency and is not installed by the production build. Its current transitive dependency advisories are recorded in the README; do not use it to run untrusted collections.
