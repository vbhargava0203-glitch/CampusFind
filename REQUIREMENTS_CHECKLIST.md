# Requirements and submission traceability

Source authority: the supplied two-page official Web Technology project brief, read before implementation. The user's detailed pasted request supplies additional engineering and delivery requirements. The official brief requires the prescribed university report format but does not include that template. No official branding, signatures, campus addresses or policies have been invented.

## Official requirements

| Requirement | Implementation | Verification and evidence | Status or remaining dependency |
|---|---|---|---|
| Responsive home with recent reports and search | public/index.html, styles.css, js/pages.js home; GET /api/items and /stats | Genuine home desktop/mobile captures in evidence; database API tests | Implemented |
| Registration login logout protected access | src/app.js, security.js, models.js; authPage | Integration 01–06, Postman 02–03, 11–15, 24, 30–35 | Implemented |
| Lost/found form with title category description location date optional image | report page, validation.js, images.js | Integration 07 and 10; browser mobile submission | Implemented; sample locations must be verified |
| Keyword/category/location/type search | browse page, queryInput, listItems | Integration 08; Postman 06; filtered browser screenshot | Implemented |
| Claim submission review approval rejection and status | claims.js, dashboard, claimCard | Integration 11–16; Postman 17–29, 33 | Implemented |
| User dashboard | GET /api/dashboard; pages.js dashboard | Browser journey and API tests | Implemented |
| Admin dashboard and basic statistics | /admin; /api/admin/*; shared authorised mutations | Integration 06, 14, 16, 17 | Implemented |
| HTML5 CSS3 JavaScript ES6+ | public/ files; native modules and DOM | Syntax checks; browser layout and interaction checks | Implemented; no frontend framework |
| Node.js Express and REST middleware | src/server.js, app.js | Real Express integration/Newman requests | Implemented |
| Persistent database and CRUD | MongoDB/Mongoose User Item Claim; sessions and images in MongoDB | Integration 07–10, 17–19 including process restart | Implemented; replica set required |
| Appropriate security authorization error handling | security.js, validation.js, images.js, error middleware | Negative API tests; production audit JSON | Implemented within documented student-scale scope |
| At least eight Postman API cases | postman collection and environments | 36 actual Newman requests, 81 passing assertions, result JSON and case table | Implemented; desktop screenshots to capture if required |
| Assigned/approved extra feature | Combined date sorting in browse and API | Integration 08, Postman 06 | Implemented, instructor approval to be confirmed |
| At least ten sample items | scripts/seed.js | Integration 19 confirms 12 records and idempotence | Implemented, explicitly fictional |
| Git/GitHub repository and README | Complete source, lockfile, .gitignore, README | Local source package; actual remote pending | Real GitHub repository URL required |
| Approved cloud deployment | render.yaml, docs/DEPLOYMENT.md | Local health/API verified; no cloud evidence fabricated | Host approval, Atlas/hosting configuration, deployment and URL pending |
| Prescribed Sai University report format | docs/REPORT_CONTENT_DRAFT.md and PDF draft | Contents mapped to actual code/evidence | Official template and student details missing; format compliance not claimed |
| Individual demonstration and viva | VIVA_GUIDE.md | 20 questions, five-minute script, modification exercises | Student must practise and demonstrate understanding |
| AI-use disclosure/originality | README, report, viva guide | Explicit assistance disclosure | Adapt to instructor's exact disclosure rules |
| Classroom submission by 30 Nov 2026 | SUBMISSION_CHECKLIST.md | Package ready for remaining personal/platform inputs | Student submission pending |

## Additional requested engineering details

| Requested capability | Files or mechanism | Verification / limitation |
|---|---|---|
| Warm off-white/navy/teal, mobile, keyboard focus, reduced motion | styles.css; semantic controls, skip link, labels, tab keyboard handler | Desktop and 390px UI checks; manual screen-reader audit not claimed |
| Loading empty success error no-results states | ui.js and pages.js | Browser journeys and API error cases; forms preserve entered values on errors |
| Same-origin architecture | Express static routes and relative Fetch URLs | No CORS cross-origin session dependency |
| MongoDB session store and secure cookie settings | express-session/connect-mongo, config.js | Integration 02, 04, 18; cloud Secure-cookie check pending |
| Public registration cannot choose admin | Strict registration schema and explicit user role | Integration 01; separate environment-driven admin script |
| URL filter state pagination and date sorting | browse and listItems | Integration 08, actual filtered browser URL |
| Safe file processing and durable image storage | images.js; embedded Item Buffer excluded by default | Integration 10; no ephemeral upload disk or storage-provider keys |
| Ownership/private evidence | requireOwner; claims/mine; dashboard/admin guards | Integration 09, 12, 13; Postman negative access cases |
| Self/duplicate/closed claim prevention | submitClaim and partial unique indexes | Integration 11, 15, 16 |
| Approval separate from physical recovery | reserved vs recovered; confirmRecovery | Integration 14–15; Postman 27 and 29 |
| Race-safe consistency | Parent item revision write and transactions; approved partial unique index | Two simultaneous approval requests: one 200, one 409; exactly one approved |
| CSRF, hashing, headers, limits and errors | security.js, app.js, validation.js | Integration 02–06, 20; zero production audit advisories at delivery |
| Seed/admin/environment setup | scripts, .env.example, README | Idempotent non-production seed test; no shared production passwords |
| Local/deployed Postman environments and assertions | postman/ | Local run executed; deployed placeholder clearly marked |
| Real persistence after application restart | Separate server processes against same DB/session store | Integration 18 |
| Reproducible source and beginner commands | README, lockfile, deployment docs | Tested install, syntax, API and collection commands |
| Report screenshots and actual results | evidence and report draft | Genuine local screenshots; no invented cloud/Postman desktop images |

Remaining external inputs do not prevent local implementation and tests, but they prevent claiming the entire assessment is submission-complete.

## Requested addition: reset all user data

Implemented an administrator-only reset in `public/js/pages.js`, `src/app.js`, `src/maintenance.js` and `src/security.js`. It requires password re-entry and an exact typed confirmation, removes reports/images/claims/other accounts, retains the acting administrator, revokes old sessions and disables reseeding after restart. Integration tests 21-25 cover authorization, rollback, ordering, deletion, session revocation and persistence in isolated databases. The working demo was not cleared. See `docs/RESET_DATA.md`.
