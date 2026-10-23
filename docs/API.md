# REST API reference

Administrator reset: `POST /api/admin/reset` with `{ "password": "current administrator password", "confirmation": "RESET ALL DATA" }`. Requires admin authentication and CSRF; limited to five attempts per 15 minutes. Success returns deletion counts, retained administrator and a new CSRF token. It permanently removes all reports/images/claims and other accounts and revokes previous sessions. Missing access is 401/403; invalid phrase/body is 400; wrong password is 401; concurrent reset is 409. See `RESET_DATA.md` for full scope and single-instance requirements.

Base path `/api`. JSON success: `{ "ok": true, "data": ..., "message": "..." }`. JSON failure: `{ "ok": false, "message": "...", "details": [{ "field": "...", "message": "..." }] }`. Dates use ISO formats. Item images are JPEG binary responses.

Begin with `GET /auth/me` to obtain a session cookie and `data.csrfToken`. Send cookies and `X-CSRF-Token` for every POST/PATCH/DELETE. Replace the token after login/register because the session regenerates. GET `/auth/me` after logout before the next mutation. Missing/expired CSRF returns 403; no signed-in user returns 401 when a valid token is supplied. Bad IDs/fields return 400, forbidden ownership/role 403, missing objects 404, and state/uniqueness conflicts 409. Rate limiting returns 429.

| Method and path | Access | Input and result |
|---|---|---|
| GET /health | Public | 200 ready / 503 unavailable; database connectivity |
| GET /config | Public | Configured categories and locations |
| GET /stats | Public | Total, open, recovered item counts |
| GET /auth/me | Public | Current user or null; CSRF token |
| POST /auth/register | Public + CSRF | name, email, password, passwordConfirm; 201 and authenticated session |
| POST /auth/login | Public + CSRF | email, password; 200 and new session/token |
| POST /auth/logout | Signed in | Destroys session and clears cookie |
| GET /items | Public | q, category, location, type, status, sort, page, limit; items and pagination metadata |
| GET /items/:id | Public | Public item fields and canManage boolean |
| GET /items/:id/image | Public | Processed JPEG or 404 |
| POST /items | Signed in | Report fields below, JSON or multipart/form-data; 201 with id |
| PATCH /items/:id | Owner/admin | Allowlisted report fields; open listing without response history |
| DELETE /items/:id | Owner/admin | Only unclaimed open/closed listings; retains recovery history |
| PATCH /items/:id/status | Owner/admin | status open or closed; permitted transitions only |
| POST /items/:id/claims | Other signed-in user | evidence (10–2000 characters); 201 pending claim |
| GET /items/:id/claims | Owner/admin | Private received responses with claimant name |
| GET /claims/mine | Signed in | Only caller's claims with item title/type/status |
| PATCH /claims/:id/status | Owner/admin, not claimant | status approved/rejected and optional reviewNote (0–500 characters) |
| POST /items/:id/confirm-recovery | Owner/admin | Reserved item becomes recovered; competing pending claims close |
| GET /dashboard | Signed in | Own items, submitted claims, received claims |
| GET /admin/stats | Admin | Total/lost/found/open/reserved/recovered/closed items and pending claim count |
| GET /admin/items | Admin | Same combined filters and pagination as /items |
| GET /admin/claims | Admin | Optional status and page; 20 records per page |

Admins manage records through the same item and claim mutation routes; there is no insecure duplicate admin-only mutation implementation. Both `/admin` HTML and `/api/admin/*` are role protected. `/report`, `/edit` and `/dashboard` redirect anonymous visitors to login with a permitted return path.

Report fields: `title` 3–100 characters, `category` from config, `description` 10–2000, `location` from config, `type` lost/found, `relevantDate` YYYY-MM-DD (2000 through today in India). `image` is an optional multipart file. Optional `removeImage` string `true` removes an existing image during update; an uploaded replacement takes precedence. Unknown fields are rejected.

Listing defaults: newest first, page 1, limit 9; limit maximum 24. Sort choices: `newest` (createdAt descending), `oldest` (createdAt ascending), `recent-date` (relevantDate descending). Object ID breaks ties deterministically. The browser keeps filters, sort and page in the URL. Exact category/location values come from `/config`.

```json
{
  "title": "Navy water bottle",
  "category": "Other",
  "description": "A navy metal bottle with a plain screw cap.",
  "location": "Sample Library",
  "type": "found",
  "relevantDate": "2026-10-01"
}
```

Do not publish private evidence in screenshots without masking it. Use the collection's fictional users and evidence for assessment testing.
