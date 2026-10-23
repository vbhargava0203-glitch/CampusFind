# Postman test cases and actual results

Executed with Newman against a real local Express server and isolated MongoDB replica set. These are CLI results, not screenshots of the Postman desktop application.

| Scenario | Method | Expected result | Actual result | Evidence reference |
|---|---|---|---|---|
| 00 Initialise session and test run | GET | HTTP 200 | 200; PASS | postman-results.json request 1 |
| 01 Load configured locations | GET | HTTP 200 | 200; PASS | postman-results.json request 2 |
| 02 Invalid registration input | POST | HTTP 400 | 400; PASS | postman-results.json request 3 |
| 03 Successful owner registration | POST | HTTP 201 | 201; PASS | postman-results.json request 4 |
| 04 Create authenticated item | POST | HTTP 201 | 201; PASS | postman-results.json request 5 |
| 05 Retrieve created item | GET | HTTP 200 | 200; PASS | postman-results.json request 6 |
| 06 Combined search filter and date sorting | GET | HTTP 200 | 200; PASS | postman-results.json request 7 |
| 07 Authorized item update | PATCH | HTTP 200 | 200; PASS | postman-results.json request 8 |
| 08 Verify updated item | GET | HTTP 200 | 200; PASS | postman-results.json request 9 |
| 09 Self claim rejection | POST | HTTP 409 | 409; PASS | postman-results.json request 10 |
| 10 Normal user forbidden from admin | GET | HTTP 403 | 403; PASS | postman-results.json request 11 |
| 11 Logout owner | POST | HTTP 200 | 200; PASS | postman-results.json request 12 |
| 12 Unauthorized dashboard request | GET | HTTP 401 | 401; PASS | postman-results.json request 13 |
| 13 Refresh anonymous CSRF | GET | HTTP 200 | 200; PASS | postman-results.json request 14 |
| 14 Incorrect login credentials | POST | HTTP 401 | 401; PASS | postman-results.json request 15 |
| 15 Register second user | POST | HTTP 201 | 201; PASS | postman-results.json request 16 |
| 16 Forbidden update by different user | PATCH | HTTP 403 | 403; PASS | postman-results.json request 17 |
| 17 Successful private claim submission | POST | HTTP 201 | 201; PASS | postman-results.json request 18 |
| 18 Duplicate active claim rejection | POST | HTTP 409 | 409; PASS | postman-results.json request 19 |
| 19 Claimant cannot list competing private evidence | GET | HTTP 403 | 403; PASS | postman-results.json request 20 |
| 20 Claimant can see own response | GET | HTTP 200 | 200; PASS | postman-results.json request 21 |
| 21 Claimant cannot approve | PATCH | HTTP 403 | 403; PASS | postman-results.json request 22 |
| 22 Logout claimant | POST | HTTP 200 | 200; PASS | postman-results.json request 23 |
| 23 Refresh anonymous CSRF | GET | HTTP 200 | 200; PASS | postman-results.json request 24 |
| 24 Successful owner login | POST | HTTP 200 | 200; PASS | postman-results.json request 25 |
| 25 Owner reviews received claim | GET | HTTP 200 | 200; PASS | postman-results.json request 26 |
| 26 Authorized claim approval | PATCH | HTTP 200 | 200; PASS | postman-results.json request 27 |
| 27 Approval reserves without claiming recovery | GET | HTTP 200 | 200; PASS | postman-results.json request 28 |
| 28 Confirm physical recovery | POST | HTTP 200 | 200; PASS | postman-results.json request 29 |
| 29 Verify recovered status | GET | HTTP 200 | 200; PASS | postman-results.json request 30 |
| 30 Owner logout | POST | HTTP 200 | 200; PASS | postman-results.json request 31 |
| 31 Refresh anonymous CSRF | GET | HTTP 200 | 200; PASS | postman-results.json request 32 |
| 32 Claimant login | POST | HTTP 200 | 200; PASS | postman-results.json request 33 |
| 33 Prevent claim after recovery | POST | HTTP 409 | 409; PASS | postman-results.json request 34 |
| 34 Final logout | POST | HTTP 200 | 200; PASS | postman-results.json request 35 |
| 35 Protected access removed | GET | HTTP 401 | 401; PASS | postman-results.json request 36 |
