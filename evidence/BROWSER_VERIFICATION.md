# Browser verification record

Genuine local browser checks were performed on 17-18 October 2026 using the in-app browser and the running Express/MongoDB application. These screenshots are not a cloud deployment or Postman desktop evidence. Counts reflect the database at capture time. Fictional QA accounts were used for the report/claim journey; credentials are excluded from the deliverables.

| Journey | Observed result | Screenshot |
|---|---|---|
| Registration, sign-in and mobile report submission | Report created and visible on its detail page | report-mobile.jpg, item-open.jpg |
| Home and browse | MongoDB totals and real item cards displayed | home-overview.jpg, home-desktop.jpg |
| Search plus category/location/type/date sorting | Matching report returned; filters represented in URL | browse-filtered.jpg |
| Second user's private response | Claim appears as pending on claimant dashboard | claim-pending.jpg |
| Listing owner approves response | Item reserved; separate handover step remains | claim-approved.jpg |
| Separate recovery confirmation | Report shows recovered after owner confirmation | recovery-confirmed.jpg |
| Administration | Database counts and response review displayed | admin-dashboard.jpg |
| Mobile navigation, logout and protected access | Menu works; protected dashboard redirects after logout | Observed interactively |
| Reset form | Scope, current password, typed confirmation and Cancel visible | admin-reset.jpg |
| Reset validation and cancellation | Wrong phrase blocked; wrong password rejected; Cancel clears fields/errors | Observed interactively in separate test database |
| Reset mobile layout | At requested 390px viewport, document scrollWidth 375px: no horizontal overflow | admin-reset-mobile.jpg |

The reset screenshots use a separate database containing 12 fictional seed reports and one test administrator. No successful destructive reset was submitted through the browser. The successful deletion, rollback, revoked sessions and empty-database persistence are verified in integration tests 21-25. The working demonstration database was preserved.

Earlier home/report mobile checks used a requested 390px viewport without horizontal overflow. Browser logs for the original report/claim journey contained no errors. These checks do not establish comprehensive accessibility certification or compatibility with every browser/device.

The student supplied the Sai University logo on 23 October 2026. It is now included in the application header and report cover. Older workflow captures retain the earlier application mark.
The updated logo loaded at its original 404px source width. Desktop and 390px mobile document widths were within the viewport. The new desktop capture is home-college-logo.jpg.
