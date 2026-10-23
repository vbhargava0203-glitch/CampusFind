# CampusFind project report

**Content draft—official Sai University formatting pending.**

Sai University · School of Computing and Data Science · B.Tech Computer Science

Web Technology and Internet Programming · Academic Year 2026–2027

Project title: Campus Lost and Found Portal

Application name: CampusFind — Sai University Lost & Found Portal

![Sai University logo supplied by the student](../public/assets/sai-university-logo.png)

Student name: [To be supplied]  
Roll number: [To be supplied]  
Instructor: [To be supplied]  
Submission deadline: 30 November 2026  
GitHub repository: [Actual repository URL pending]  
Deployed application: [Actual verified HTTPS URL pending]

This editable draft provides report content based on the implemented application and genuine local evidence. The official two-page assignment brief refers to a prescribed university report format but does not provide the template. The supplied attachment folder and relevant report/template filenames in Downloads were checked; no Sai University report template was supplied. Required front matter, declarations, certificates, signatures, page order and typography must be taken from the official template once provided. This draft does not claim official formatting compliance or instructor approval.

## Abstract

CampusFind is a database-driven web application for reporting and recovering lost belongings. Users can register, submit lost or found reports, search and filter listings, and exchange private identifying evidence through claims or recovery responses. A reporter or administrator reviews each response. Approval reserves an item, and a separate confirmation records the completed handover. This distinction avoids presenting an approved match as a physical recovery.

The frontend uses semantic HTML5, CSS3 and vanilla JavaScript ES modules. Node.js and Express serve the frontend and REST API from one origin. MongoDB stores users, items, claims, sessions and processed images through Mongoose. Transactions and unique indexes protect claim consistency. Verification included 25 passing integration tests and a Postman collection executed with Newman: 36 requests and 81 passing assertions. Browser checks covered registration, mobile report submission, combined filtering, private response submission, approval and recovery. Cloud deployment and official report formatting remain dependent on the required accounts, approvals and template.

## Problem statement

Students may lose personal belongings while others find them without knowing whom to contact. Disconnected reports make it difficult to search available information or track a possible match. A shared portal can organise reports and keep the recovery decision visible to the people involved. The application must also protect private evidence and prevent unauthorised users from editing reports or approving claims.

## Objectives

- Provide a responsive interface for browsing and reporting lost/found items.
- Store reports persistently and retrieve them dynamically.
- Support keyword search, category/location/type filters, pagination and date sorting.
- Authenticate users and enforce ownership and administrative permissions on the server.
- Maintain a private, auditable response and handover workflow.
- Demonstrate REST APIs, database CRUD, Postman testing and individual understanding of the implementation.

## Scope and requirements

The official brief requires a home page, authentication, report forms, search and filters, claim management, a user dashboard, an admin dashboard, at least eight Postman cases, at least ten sample items, an approved additional feature, a GitHub repository, a deployed application and a report in the prescribed format. `REQUIREMENTS_CHECKLIST.md` maps these requirements to files and evidence.

The user's implementation requirements further specify MongoDB with Mongoose, persistent server-side sessions, no frontend framework, backend field allowlists, secure uploads and explicit separation of approval from handover. CampusFind implements these requirements in one Express service. No university email-domain rule, official logo, building name, address or handover policy has been invented.

The additional feature is date sorting: newest reported, oldest reported, and most recent date lost/found. It combines with filters and pagination. **Implemented, instructor approval to be confirmed.** The implementation must be revised if a different assigned feature is provided.

The application does not currently implement email verification, password recovery, notifications, or revocation of an approved response. It is designed for a student assessment and a modest dataset, rather than a complete university-wide operational service.

## Architecture

The browser loads `public/index.html`, `styles.css` and ES modules. `app.js` loads the current session and configuration and selects the requested page function. `pages.js` contains the main journeys; `ui.js` constructs reusable cards, messages and controls; `api.js` wraps Fetch with JSON handling, cookies and the CSRF header.

Express receives requests through security headers, parsers, session middleware, user loading, CSRF checks, rate limiting, validation and authorisation. Routes call Mongoose models. MongoDB is the persistent source of truth. The frontend and API share one origin, so there is no cross-origin cookie configuration to maintain.

```text
Browser HTML and CSS
  -> ES modules and Fetch
  -> Express middleware and REST routes
  -> Validation and authorisation
  -> Mongoose models and transaction services
  -> MongoDB replica set
       Users | Items with images | Claims | Sessions
```

The local demonstration launcher runs an actual MongoDB replica set using WiredTiger files in `.data/mongo`. This is disk persistence, not a mock array or localStorage database. The test runner starts isolated databases separate from both demonstration and production records. A cloud deployment uses MongoDB Atlas.

## User roles and journeys

Visitors can browse, search and view public details. A signed-in user can create reports, manage eligible own reports, submit a response to another person's open listing, view their submitted responses and review responses to their reports. Administrators can manage listings and responses and view aggregate statistics. Role checks apply to both the admin HTML entry point and every admin API endpoint.

For a found listing, a second user submits an ownership claim. For a lost listing, the response says that the respondent has found the item. Evidence is visible only to the claimant, listing owner and administrator. The owner reviews identifying details, approves or rejects the response, and records a review note. Approval sets the item to reserved. After a handover, the owner or administrator confirms recovery and the item becomes recovered.

## Database design

| Entity | Fields and relationships |
|---|---|
| User | Name, normalized unique email, passwordHash, role, sessionVersion, timestamps. One user may create many items and claims. |
| Item | Title, category, description, configurable location, lost/found type, date-only relevantDate, creator reference, state, approvedClaim reference, revision, image metadata/bytes, sample label, timestamps. |
| Claim | Item reference, claimant reference, ownership/recovery type, private evidence, pending/approved/rejected state, active flag, reviewer, review note, reviewedAt, timestamps. |
| Session | Session ID, cookie data, user ID and CSRF token, maintained by connect-mongo with expiry. |

Mongoose ObjectId references represent relationships. MongoDB is not a relational database with foreign-key enforcement, so application checks protect referenced resources. An item with claim history cannot be deleted. Unique indexes enforce normalized email, one active response per claimant/item pair, and one approved response per item. Further indexes support common filters, date ordering and per-user queries.

Item dates use validated YYYY-MM-DD strings, preserving date-only meaning and sortable order. Submission timestamps are stored separately as createdAt. A relevant date cannot be an invalid calendar date or lie in the future relative to India time.

## Claim consistency and permitted transitions

| Starting state | Action | Result |
|---|---|---|
| Open item | Other user submits evidence | Pending claim; item stays open |
| Open item and pending claim | Owner/admin approves | Claim approved; item reserved |
| Open/reserved item and pending claim | Owner/admin rejects | Claim rejected and inactive |
| Reserved item | Owner/admin confirms physical recovery | Item recovered; competing pending claims rejected with reason |
| Open item | Owner/admin closes | Item closed; pending claims rejected with reason |
| Closed item | Owner/admin reopens | Item open; historic rejections remain |

Every transaction involving claims first writes the parent item's revision. Two approvals therefore contend on the same document. MongoDB retries a conflicting transaction against committed state; the later approval sees the reserved item and returns HTTP 409. A partial unique index on approved claims adds a database constraint. The claim decision and item status commit together or roll back together. Recovery and closure update competing claims within the same transaction.

Self-claims, duplicate active responses, claims on reserved/closed/recovered listings, unauthorised decisions, and a reviewer's own response approval are rejected. Reports with response history cannot be edited, preserving the information against which evidence was submitted. Only unclaimed open/closed reports can be deleted. Approved and rejected claim decisions are final in the current scope.

## REST API design

The API uses `/api` and consistent JSON envelopes containing `ok`, `data` and `message` on success, or `ok`, `message` and optional field details on failure. Creation returns 201. Invalid input returns 400; authentication failure 401; forbidden access or CSRF failure 403; missing objects 404; conflicts 409; excessive requests 429.

| Area | Routes |
|---|---|
| Authentication | POST auth/register, auth/login, auth/logout; GET auth/me |
| Listings | GET/POST items; GET/PATCH/DELETE items/:id; GET items/:id/image |
| State changes | PATCH items/:id/status; POST items/:id/confirm-recovery |
| Responses | POST/GET items/:id/claims; GET claims/mine; PATCH claims/:id/status |
| Dashboard/admin | GET dashboard, admin/stats, admin/items, admin/claims |
| Configuration/health | GET config, stats, health |

The full methods, inputs, limits and access rules are in `docs/API.md`. Administrators use shared, authorised item/claim mutation routes rather than a parallel unguarded implementation. Public listing queries combine escaped keyword matching, category, location, type and status with sort and pagination. ObjectId tie-breakers make ordering deterministic.

## Implementation

The home page displays current MongoDB counts and recent reports. Sample records are explicitly labelled, and the totals disclose that they include samples. Browse filters are represented in URL query parameters so a reload or shared link preserves state. Cards show item type, status, category, location and date. Empty and no-result states explain the available next action.

Report forms use required fields, length limits, date controls and native select elements. The backend repeats validation using strict Zod schemas and allowlists. Server errors keep the form and its values available. Loading and submit-disabled states prevent accidental repeated interactions. The dashboard separates own listings, sent responses and received responses. Keyboard arrow navigation is supported for its tabs.

Responsive CSS uses grid and flex layouts with small-screen breakpoints. The mobile menu, visible focus styles, explicit labels, skip link, status text and reduced-motion support improve usability. User data is rendered with textContent or equivalent element APIs rather than interpreted as HTML. Visual item fallbacks are developer-authored SVG icons; they are not representations of actual belongings.

## Authentication and security

Passwords are hashed using bcrypt cost 12. Public registration always creates the user role and rejects an injected role field. The separate admin-creation script obtains credentials through temporary environment variables and refuses to modify an existing account. Authentication regenerates the session ID; logout destroys it. MongoDB persists session data. Cookies have HttpOnly, SameSite=Lax, seven-day expiry, and Secure in production.

All mutations require a session-bound CSRF token in the X-CSRF-Token header. Supplied Origin must match APP_ORIGIN. Authentication attempts and API traffic are rate limited. Helmet adds headers and a content security policy. JSON and upload limits bound input sizes. Central error handling returns readable messages without stack traces or database internals. Claims and item modifications enforce server-side permissions independently of UI controls.

Optional images accept only actual decoded JPEG, PNG or WebP input up to 2 MB and 25 megapixels. Sharp removes metadata, resizes to at most 1400×1400 and encodes JPEG. SVG and spoofed files are rejected. Processed bytes are stored in MongoDB with the item, so they survive a deployment restart and do not depend on ephemeral disk. Public list queries exclude the binary image field.

## Testing methodology and actual results

The requested administrator reset is available in the Admin dashboard. It requires the current administrator password and the exact phrase RESET ALL DATA. One transaction removes all reports, embedded images, private responses and other accounts, revokes prior sessions, increments the retained administrator's session version and disables future sample seeding. The administrator performing the reset receives a new authenticated session. A single-process write barrier drains active writes and makes queued requests revalidate their sessions. The assessment deployment therefore uses one Node process and one service instance; a shared lock is needed before supporting multiple instances. Reset was exercised only in isolated test databases, preserving the working demonstration data.

Integration tests use Node's test runner, Supertest and an isolated real MongoDB replica set. They cover validation, authentication, cookie settings, CSRF, page/API guards, CRUD, combined queries, image processing, private evidence, status transitions, simultaneous approvals, seed safety, headers and rate limiting. A restart test launches two separate server processes against the same database and checks that records and an authenticated session remain available after the first process exits.

**Delivered integration run: 25 tests passed, 0 failed.** Evidence: `evidence/integration.tap`. Tests 21-25 cover reset authorization, validation, rollback, write ordering, deletion, session revocation, persistence and seed suppression. The final syntax check uses `npm run check`. The production dependency audit reports zero known vulnerabilities in `evidence/dependency-audit.json`. Newman has documented development-only transitive advisories; production installation excludes development dependencies.

The importable Postman collection was run through Newman against a real Express HTTP server and isolated MongoDB. It creates unique fictional users, obtains and refreshes CSRF tokens, manages cookies, captures IDs, and makes automated assertions. **Delivered collection run: 36 requests, 81 assertions, 0 failures.** Evidence: `evidence/postman-results.json`, `postman-run.txt` and `POSTMAN_TEST_CASES.md`. These are actual local CLI results, not Postman desktop screenshots or cloud evidence.

| Representative case | Expected | Actual delivered result |
|---|---|---|
| Valid registration | 201 and user role | Passed |
| Invalid registration | 400 with details | Passed |
| Correct/incorrect login | 200 / 401 | Passed |
| Create/retrieve/update item | 201 / 200 / 200 | Passed |
| Combined search/filter/sort | Only matching item | Passed |
| No login / wrong owner | 401 / 403 | Passed |
| Submit claim | 201 pending | Passed |
| Self/duplicate claim | 409 | Passed |
| Claimant tries approval | 403 | Passed |
| Owner approval | Reserved, not recovered | Passed |
| Confirm handover | Recovered | Passed |
| New claim after recovery | 409 | Passed |
| Normal user admin request | 403 | Passed |
| Logout followed by protected GET | 401 | Passed |

The full evidence table records every collection request, expected HTTP status, actual status and an evidence reference. Screenshots from the Postman desktop Runner remain a capture step if the evaluator specifically requires that interface.

## Application screenshots and browser verification

The saved screenshots were taken from the actual local application with MongoDB data. Report and claim evidence shown in them is fictional test data. Counts reflect the database at capture time and may differ as later test records are added. The college logo supplied by the student was added on 23 October 2026; earlier workflow screenshots retain the previous application mark. No screenshot represents a deployed application.

![Desktop home](../evidence/home-college-logo.jpg)

Figure 1. Desktop home page with report actions and database-backed counts.

![Filtered browsing](../evidence/browse-filtered.jpg)

Figure 2. Combined keyword, category, location, type and date-sort selection.

![Mobile reporting](../evidence/report-mobile.jpg)

Figure 3. Report form at a 390-pixel viewport. Mobile report submission was completed successfully.

![Pending private response](../evidence/claim-pending.jpg)

Figure 4. The claimant's dashboard shows the submitted private evidence and pending state.

![Approved response](../evidence/claim-approved.jpg)

Figure 5. Approval is visibly distinguished from physical handover.

![Confirmed recovery](../evidence/recovery-confirmed.jpg)

Figure 6. After a simulated handover, the owner separately confirms recovery.

![Administrator dashboard](../evidence/admin-dashboard.jpg)

Figure 7. Administrator statistics and response management, captured before the reset feature was added.

![Administrator reset](../evidence/admin-reset.jpg)

Figure 8. Reset panel in a separate test database. The scope, password re-entry, typed confirmation and Cancel action are visible. Screenshot shows the form before any reset; successful deletion is verified by integration tests.

Browser actions verified registration, sign-in, reporting, search and combined filters, a second user's private response, the owner's approval, separate recovery confirmation and logout. Mobile home and report widths were checked at 390 pixels; the home page's measured scroll width equalled the viewport. A comprehensive screen-reader certification or broad cross-browser compatibility claim is not made.

## Deployment procedure and status

Deployment is prepared for a conventional Node host, with Render proposed subject to instructor approval, and MongoDB Atlas. The build command is `npm ci --omit=dev`; the start command is `npm start`; the health endpoint is `/api/health`. The service reads PORT and uses NODE_ENV=production, MONGODB_URI, SESSION_SECRET, APP_ORIGIN and TRUST_PROXY. Detailed instructions and post-deployment checks are in `docs/DEPLOYMENT.md`.

MongoDB Atlas credentials, the hosting account and an approved provider were not supplied. There is no verified cloud URL in this delivery. The connected Sites runtime cannot host this required Express/Mongoose application unchanged. A static frontend was not substituted for a functioning full-stack deployment. The GitHub remote is also pending an actual repository URL or repository-creation access. These are remaining submission tasks, not completed deliverables.

After deployment, the student must verify HTTPS, secure cookies, login/logout, report/image persistence, claim workflow and access controls, then run Postman against a dedicated deployed demonstration database and record the actual URL and evidence.

## Results and limitations

The local application implements the mandatory workflows using the requested technologies and real persistence. Integration and Newman results demonstrate the tested functional and security cases, including one-winner concurrent approvals and session persistence after application restart. Genuine browser screenshots document the visible workflow and mobile form.

Remaining limitations include email verification and password recovery, notification delivery, revoking approved claims, a shared rate limiter for multiple application instances, dashboard pagination for large personal datasets, operational backups and retention rules, and a university-approved handover/moderation policy. Tests cover defined scenarios and do not prove that all possible defects are absent. Official formatting, personal report fields, feature approval, hosting approval, GitHub publication and cloud verification remain pending.

## Future improvements

Useful extensions include verified account email, secure password recovery, opt-in notifications, an explicit dispute/revocation process, audit logs, accessible upload descriptions and stronger search indexing. Operational deployment should add monitored backups, documented retention, moderation and a shared rate limiter if running multiple instances. These additions should be prioritised with the instructor and real campus users rather than represented as existing features.

## Conclusion

CampusFind provides a complete locally tested implementation of a campus lost-and-found workflow. It combines a framework-free frontend, Express REST APIs, MongoDB persistence and a transaction-based claim process. The separation between approval and physical recovery makes the status meaningful, while ownership checks and private evidence access protect the participants. The remaining assessment work is to apply the official report template, record required approvals, publish and verify the real repository and deployment, and demonstrate individual understanding.

## References

1. Sai University. Web Technology and Internet Programming Individual Project: Campus Lost and Found Portal. Supplied two-page assignment brief, academic year 2026–2027.
2. Express. Session middleware documentation. https://expressjs.com/en/resources/middleware/session/ — consulted for session cookie and store configuration.
3. Mongoose. Transactions documentation. https://mongoosejs.com/docs/transactions.html — consulted for transaction use and the prohibition on parallel operations within a transaction.
4. Postman. Run and test collections from the command line using Newman CLI. https://learning.postman.com/docs/reference/newman-cli/command-line-integration-with-newman/ — consulted for collection execution and results.
5. Render. Deploy a Node Express App. https://render.com/docs/deploy-node-express-app — consulted for the proposed conventional Node deployment procedure; provider approval remains pending.

## AI assistance disclosure

AI assistance was used to generate and revise application source code, test cases, documentation, and this report-content draft. Automated API tests and browser checks were executed in the development environment; the included evidence reflects those runs. The student must review, understand, personalise and be able to explain the submitted implementation and make modifications independently during the viva. Disclosure wording should be aligned with the instructor's rules. This statement does not claim unaided authorship, official university approval, a real campus recovery, or a completed cloud deployment.


