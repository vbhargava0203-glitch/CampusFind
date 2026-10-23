# Reset all user data

Sign in as an administrator, open **Admin**, and expand **Reset all user data**. Enter your current administrator password and type **RESET ALL DATA** exactly. The final button permanently resets the application's current database. Cancel closes the form without changing data.

The action deletes every report (including sample, closed and recovered reports), its embedded uploaded image, all private claims/recovery responses, and every account except the administrator performing the reset. Other administrators are also deleted. All previous sessions are revoked, including other sessions belonging to the retained administrator. The browser performing the reset receives a new authenticated session and CSRF token.

The retained administrator's name, email, password and role stay intact. The empty portal can immediately accept new registrations and reports. Sample seeding is disabled in the database, so restarting `npm run demo` or running the seed command does not silently recreate deleted samples. A separate fresh database can be used when a new seeded demonstration is needed. Reset does not delete external database backups or files already downloaded to someone's device.

## Server behaviour

`POST /api/admin/reset` requires an authenticated administrator, a valid CSRF token, a matching Origin when present, the current administrator password, and the exact confirmation phrase. The JSON body is `{ "password": "your current password", "confirmation": "RESET ALL DATA" }`. Five attempts per 15 minutes are permitted per client IP. No password or session token is written to evidence files.

`src/maintenance.js` lets normal writes run concurrently. Reset waits for active mutations to finish, then temporarily holds new mutations. Queued authenticated requests reload their user and session version before writing. A MongoDB transaction deletes the related collections, revokes sessions, increments the retained administrator's session version, and persists the seed-disable setting together. A failed transaction rolls back the changes. The session version also prevents an old in-flight session save from restoring administrator access.

The process-level coordination requires **one Node process / one service instance** for this assessment deployment. Do not run clustered workers, multiple replicas, a seed command or other direct database writers during a reset. Multiple-instance support would require a shared maintenance lock before enabling the action there. Reset acts only on the database named in the application's MongoDB URI.

## Verification

Integration tests 21-25 run against a unique disposable test database. They verify authentication, authorization, CSRF, confirmation and password checks; rollback after an injected failure; write/reset ordering; removal of reports, images, claims and other accounts; old-session revocation; retained administrator access; persistence after reconnect; and seed suppression. The current working demonstration database was not reset during testing.

The general Postman collection deliberately does not include a successful reset request: ordinary collection runs should not erase the database being demonstrated. The destructive reset is exercised by the isolated integration suite.
