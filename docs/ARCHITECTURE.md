# Architecture and data integrity

The browser requests semantic HTML and CSS from Express. `public/js/app.js` loads session and configuration data, chooses the page module, and renders database results through `textContent` and element creation. Fetch requests use relative `/api` URLs, so cookies and frontend share one origin. Browser storage is not the application database.

```mermaid
flowchart LR
  B[Browser HTML CSS ES modules] -->|Fetch and session cookie| E[Express middleware and REST routes]
  E --> V[Zod validation and authorization]
  V --> M[Mongoose models and transactions]
  M --> D[(MongoDB replica set)]
  E --> S[MongoDB session store]
  S --> D
```

## Models and relationships

| Model | Principal fields | Relationship and constraints |
|---|---|---|
| User | name, email, passwordHash, role, timestamps | Unique normalized email; hash excluded from default selects; role defaults to user |
| Item | title, category, description, location, type, relevantDate, creator, status, approvedClaim, revision, image metadata and bytes, sample label, timestamps | Creator references User; approvedClaim references Claim; sampleKey unique when present |
| Claim | item, claimant, responseType, evidence, status, active, reviewer, reviewNote, reviewedAt, timestamps | References Item and User; one active response per claimant/item; one approved response per item |
| Session | cookie metadata, userId, csrf | Managed by connect-mongo with TTL expiry; browser receives only a signed session identifier |

Relationships are User 1:N Item, User 1:N Claim, and Item 1:N Claim. MongoDB does not provide relational foreign keys. Routes check referenced items inside a transaction; deletion is forbidden once claim history exists. Accounts are not deleted through this application's API. Indexes enforce unique normalized email, active-response uniqueness, and approved-response uniqueness. Indexes also support owner listing lookup, common filters, and relevant-date ordering. Substring keyword queries are escaped regular expressions, not executable input. Large deployments would need a dedicated search index and further query optimisation.

Date-only `relevantDate` uses ISO YYYY-MM-DD strings, so ordering is correct without midnight timezone shifts. Server validation checks real calendar dates, bounds, and today in Asia/Kolkata. `createdAt` is the submission timestamp and is shown separately.

## State transitions

| Current item state | Action | Next item state | Claim effect |
|---|---|---|---|
| open | Another user sends response | open | New pending/active claim |
| open | Reporter/admin approves pending response | reserved | Chosen claim approved/active; at most one |
| open or reserved | Reporter/admin rejects pending response | unchanged | Rejected/inactive; reviewer and note recorded |
| reserved | Reporter/admin confirms actual handover | recovered | Approved claim retained; all pending competitors rejected/inactive with reason |
| open | Reporter/admin closes listing | closed | All pending claims rejected/inactive with reason |
| closed | Reporter/admin reopens listing | open | Prior rejections stay historical |
| open, no claim history | Reporter/admin edits listing | open | No claim evidence exists to invalidate |
| open or closed, no claim history | Reporter/admin deletes listing | deleted | Embedded image removed with document |

Approved and rejected decisions are final. This assessment does not implement revocation of an approved claim or reopening a recovered item. An accidental approval requires an operational recovery policy outside the current UI; do not mutate database records casually. A rejected claimant may submit new evidence while the item is open. Users cannot respond to their own items, and an administrator cannot review a response they personally submitted.

## Why simultaneous approvals are safe

`src/claims.js` uses `mongoose.connection.transaction`. Each claim creation, decision, close, reopen, recovery, edit, or delete first increments the parent item's revision in the same transaction. Competing writes conflict on that parent document. MongoDB retries a transaction against the new committed state; a second approval then sees `reserved` and returns 409. A partial unique index on approved claims supplies a second constraint. The item pointer and claim decision commit together or neither commits. No parallel queries run inside a transaction. Recovery updates the item and competing claims atomically.

The same parent lock prevents a claim being inserted while another operation deletes or closes the item. An image is embedded in the Item document, so deleting an unclaimed report cannot leave an orphaned upload.

## Security and validation

Passwords are bcrypt hashed with cost 12 and limited to 72 UTF-8 bytes. Session IDs regenerate after registration/login and are destroyed on logout. Cookies use HttpOnly, SameSite=Lax, seven-day expiry, and Secure in production. A session-bound random CSRF token is required for all mutations. The browser supplies it in `X-CSRF-Token`; supplied Origin must match APP_ORIGIN. Login errors avoid revealing whether the email exists, and a dummy bcrypt hash reduces obvious timing differences. Registration still reports duplicate accounts as 409, an accepted assessment tradeoff.

Every protected route checks the server-side user. Ownership is checked for mutations even if the UI hides a button. Claim evidence is served only to the claimant's own view, the listing owner's review view, or an administrator. Populated claimant names exclude email. Public item payloads use an explicit field selection. Strict request schemas reject unknown fields, including role, creator, and status injection. Helmet supplies security headers and CSP; rate limits, body/file limits, escaped search terms, and central JSON errors constrain common failure modes.

Uploads accept decoded JPEG, PNG and WebP only, at most 2 MB and 25 megapixels. Sharp decodes, removes metadata and re-encodes to JPEG bounded to 1400×1400. SVG, executable/spoofed data and oversized input are rejected. Image bytes live in MongoDB and are excluded from list queries. The image endpoint serves a fixed JPEG content type with `nosniff`.

## Boundaries and scaling

This is one application instance with in-process rate-limit counters. Horizontal deployment would require a shared limiter, and sensitive production services should add account verification, password recovery, operational logging, backup/retention rules, moderation and an agreed handover process. Atlas access control and database backups are deployment responsibilities. Querying a large personal dashboard is not paginated in this student-scale application; public and admin listing views are paginated. Test fixtures and sample recovered records must not be interpreted as real campus activity.

## Administrator reset

The retained administrator's sessionVersion is incremented on reset. loadUser compares it with the session's userVersion, so an old session cannot regain access even if a concurrent response saves it after deletion. AppSetting stores the persistent demo-seed disabled flag. The reset deletes reports, their embedded images, claims, other accounts and sessions in one transaction, then creates a new session for the retained administrator.

src/maintenance.js coordinates active/queued writes with an exclusive reset in a single Node process. Concurrent normal writes remain possible, so the original transaction-based claim race protection still applies. Run only one service instance for this deployment; a shared maintenance lock is required for a multi-instance reset. Details and limits: RESET_DATA.md.
