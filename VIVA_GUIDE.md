# CampusFind viva and demonstration guide

This guide describes the actual submitted code. Read the files, run the application, and practise making a change yourself. AI assistance was used for implementation, tests and documentation; disclose it according to the course rules. Do not claim understanding of code you have not reviewed.

## Explain the request lifecycle

A user visits `/browse`. Express serves `public/index.html`; CSS styles the layout and `public/js/app.js` loads as a JavaScript module. It imports `api.js`, `ui.js` and `pages.js`. The browse function reads URL parameters and calls `api('/items?...')`. The Fetch wrapper awaits the response and checks its status. Express validates query fields, asks Mongoose to query MongoDB, and returns JSON. The browser creates cards and sets user text with `textContent`.

A mutation includes the session cookie and CSRF header. Express loads the user from the MongoDB-backed session, validates fields, checks ownership, and performs the write. Claim decisions use a transaction because the Item and Claim documents must agree.

## Twenty likely questions

1. **Why semantic HTML?** Header, nav, main, section, article, form and footer identify content purpose and help assistive technology. Look at `public/index.html` and generated page sections in `pages.js`.
2. **How is the UI responsive?** `styles.css` uses grids, flexible containers and breakpoints at 1050, 800 and 580 pixels. At small widths the menu collapses and cards/forms use one column. A reduced-motion query removes transitions.
3. **Where is DOM manipulation?** `ui.js` creates elements and assigns textContent; `pages.js` replaces the main section after data arrives. Navigation and form handlers attach with addEventListener or onclick.
4. **Why JavaScript modules?** The HTML script has type=module. `api.js` handles HTTP/session state, `ui.js` holds reusable rendering helpers, and `pages.js` implements journeys. Imports avoid unrelated global variables.
5. **What does async/await do?** It expresses Promise sequencing clearly. `await fetch` waits for the response and `await response.json` parses it. It does not block the browser's entire UI thread while the network is pending.
6. **What is middleware?** A function in Express's request pipeline. Helmet, body parsers, sessions, user loading, CSRF, rate limits, authorization and routes run in order. Errors reach the final error handler in `src/app.js`.
7. **How are data stored?** MongoDB stores User, Item, Claim and session documents. Mongoose supplies schemas, references, validation and query methods. Images are JPEG bytes inside Item records.
8. **Where are CRUD operations?** Item.create inserts; Item.find/findById read; guarded item saves update; Item.deleteOne deletes an unclaimed report. There is no database array in the frontend.
9. **Authentication versus authorization?** Authentication establishes the account through login. Authorization decides whether that account may perform a specific action, such as editing a report it owns or accessing admin statistics.
10. **Why hash passwords?** A one-way bcrypt hash verifies a password without storing its plaintext. Cost 12 slows guessing. bcrypt uses a generated salt, so equal passwords do not produce identical stored hashes.
11. **What is a session?** MongoDB stores the user ID and CSRF token under a session identifier. The browser keeps a signed HttpOnly cookie. Regeneration after login prevents reuse of an earlier session ID.
12. **What does CSRF protection do?** A different site might cause a browser to send cookies automatically. Mutations require a random session-bound token in a custom header and reject a mismatched Origin. SameSite cookies supply another layer.
13. **How is XSS reduced?** User text is written with textContent, not inserted into HTML strings. CSP limits script sources, image content is re-encoded, and SVG uploads are rejected. Static markup strings contain developer-controlled HTML only.
14. **How do search, filters and sorting combine?** A strict schema validates query parameters. The API builds one filter and one deterministic sort, then applies skip/limit. URLSearchParams preserves choices in browser links. Keywords are escaped before creating a regex.
15. **Why separate approval and recovery?** Approval selects a likely match and reserves the item. Physical recovery is confirmed after handover. The statuses let the UI describe what has actually happened.
16. **What prevents two approvals?** Both approval transactions write the same parent item. MongoDB write conflicts force a retry, which sees reserved status. A unique partial index also permits only one approved Claim per item.
17. **What happens to competing claims?** Recovery changes all pending competitors to rejected with an explanatory review note in the same transaction. Their evidence remains accessible only to authorised participants.
18. **What HTTP status codes are used?** 201 means creation; 400 invalid input; 401 missing/invalid authentication; 403 forbidden access or CSRF failure; 404 missing resource; 409 conflicting state/duplicate; 429 rate limit; 500 unexpected server failure.
19. **How did Postman verify the API?** The collection runs ordered requests, automatically retains cookies and CSRF tokens, captures IDs, and asserts status/data. The delivered Newman run executed 36 requests with 81 passing assertions. Desktop screenshots remain separate evidence.
20. **How is deployment configured?** Express listens on PORT. Atlas supplies persistent storage; SESSION_SECRET stays private; APP_ORIGIN is the exact HTTPS origin; TRUST_PROXY and Secure cookies account for the hosting proxy. The cloud URL is pending actual deployment and verification.

## Five minute demonstration

| Time | Action and explanation |
|---|---|
| 0:00–0:40 | Open home, identify labelled sample items and real database totals. Resize to mobile and show the menu. |
| 0:40–1:20 | Register/sign in with your prepared fictional owner account. Submit a found report with sensible category, location and date. |
| 1:20–1:55 | Search the title, combine filters, change date sorting and point out query parameters. Open the item. |
| 1:55–2:40 | Sign in as a second fictional user. Submit private identifying evidence. Show that an owner cannot claim their own item using the saved API test. |
| 2:40–3:30 | Return as the reporter. Review the response in the dashboard, approve it, and explain reserved status. Simulate completed handover, then confirm recovery. |
| 3:30–4:10 | Show admin statistics and management. Sign out and demonstrate that protected access requires login. |
| 4:10–5:00 | Show the Postman result, transaction function and Mongoose unique index. State date-sort approval and report/deployment status accurately. Explain your AI-assistance disclosure. |

Prepare account credentials privately and use fictional records. Never show passwords or real students' claim evidence on the projector. Do not describe a simulated handover as a real recovery.

## Small modification exercises

- **Add a category.** Edit `categories` in `src/config.js`. The Mongoose enum and server schema use that array; the browser gets it through `/api/config`. Restart and add an integration case that submits the new category. Update demo fixtures only if useful.
- **Change campus locations.** Set `CAMPUS_LOCATIONS` in the environment, restart, and check the report/filter select options. Existing reports retain their saved names; plan migration if an official name changes.
- **Add a new sort option.** Extend `queryInput` in `src/validation.js`, the `sorts` map in `src/app.js`, and the browse select in `public/js/pages.js`. Add a test proving order with two distinct dates.
- **Add a description length counter.** In the report page attach an input event to the textarea and write its length to a labelled help element using textContent. Do not remove server-side length validation.
- **Adjust a mobile layout.** Change the 580px media query in `styles.css`, then inspect home, browse, report and dashboard at 390px and at a desktop size. Confirm no horizontal overflow.

## Be ready to explain limitations

The project does not verify email ownership, reset passwords, send notifications, or revoke an already approved claim. It is sized for a student assessment; personal dashboards load their full lists and the rate limiter is per process. The report template, feature approval and hosting approval must come from the instructor. The official format and a cloud deployment cannot be claimed until those inputs and verification exist.

## Added feature: explain the administrator reset

Open Admin and expand Reset all user data. Explain the irreversible scope and show Cancel; do not erase a demonstration database just to show the UI. Password re-entry, CSRF, role checks and exact typed confirmation protect the action. A MongoDB transaction removes reports/images/claims/other accounts together and retains the acting administrator. A session version revokes older sessions. A persistent setting prevents sample data returning on restart. The in-process maintenance barrier requires one Node service instance. The integration suite tests deletion using a separate database, including rollback on failure.
