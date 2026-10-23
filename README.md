# CampusFind

**Sai University Lost & Found Portal** · Web Technology and Internet Programming · Individual assessment · 2026–2027.

CampusFind is a complete single-origin Express application with semantic HTML, responsive CSS, vanilla ES modules, and MongoDB/Mongoose persistence. Users report lost/found items, search listings, privately respond, review matches, and confirm physical recovery. Administrators manage the same workflows with database-backed statistics.

**Submission deadline: 30 November 2026, through Google Classroom.**

## Current delivery status

- Application, backend, database models, seed, admin creation, source, and deployment configuration implemented.
- 25 integration tests passed; 36 Postman/Newman requests and 81 assertions passed. See `evidence/` for genuine local results.
- Report content draft supplied. **Official Sai University formatting is pending** because the prescribed template was not among the supplied files.
- Extra feature: date sorting is implemented; **instructor approval to be confirmed**.
- No verified deployed URL or GitHub remote has been supplied. Render is a proposed deployment target, subject to instructor approval. See `docs/DEPLOYMENT.md`.
- Student name, roll number, instructor, verified locations, official report template, and approved hosting platform remain to be supplied. Nothing is signed or submitted on the student's behalf.

## Quick start on Windows

Install Node.js 22.12 or later (Node 24 was used here) and Git. Open PowerShell in this folder. The local demo command downloads an official MongoDB binary on first use and starts a **real single-node replica set with WiredTiger disk persistence**; despite the development launcher's package name, the application does not use a mock database.

```powershell
Set-Location 'C:\PATH\TO\campusfind'
npm.cmd ci
npm.cmd run demo
```

Open `http://localhost:3000`. Register your own user. Twelve labelled sample items are inserted without replacing existing records. There is no shared administrator or sample-user password. Stop the application with Ctrl+C. Run `npm.cmd run demo` again to reopen the same database in `.data/mongo`. Do not delete `.data` if you need your records or sessions. Port 27018 must be available. Keep the local MongoDB instance on loopback; it is for development only.

The demo launcher manages its own database URI and session secret and does not require `.env`. The `.data/session-secret` file is ignored by Git and must remain private. `npm ci --omit=dev` deliberately excludes this local launcher and test tools.

## Regular setup with MongoDB Atlas

Create an Atlas database, create a database-specific user, and configure the permitted network access for your local computer or chosen host. Use a replica set URI; standalone MongoDB does not support the project's transactions. Do not put credentials into source control or screenshots.

```powershell
Copy-Item '.env.example' '.env'
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
notepad '.env'
# In .env: set MONGODB_URI, paste the generated SESSION_SECRET,
# set APP_ORIGIN=http://localhost:3000 and TRUST_PROXY=0.
npm.cmd run dev
```

Example URI shape only: `mongodb+srv://USERNAME:URL_ENCODED_PASSWORD@CLUSTER.mongodb.net/campusfind?retryWrites=true&w=majority`. Replace every placeholder. MongoDB holds users, reports, claims, server-side sessions, and processed image bytes. No local upload directory or external image service is needed.

Seed only a dedicated demonstration database:

```powershell
$env:ALLOW_DEMO_SEED = 'true'
npm.cmd run seed
Remove-Item Env:ALLOW_DEMO_SEED
```

Seeding refuses production and requires an explicit opt-in. Stable sample keys make it idempotent. It never clears a collection. Sample records include open, recovered, and closed states; their recovered status is a labelled fixture, not evidence of a real handover. Configurable locations are supplied in `CAMPUS_LOCATIONS`. Sample names are not official campus building names.

## Create an administrator securely

Use the regular `.env` database configuration. To target the running local demo, temporarily set `MONGODB_URI=mongodb://127.0.0.1:27018/campusfind_demo?replicaSet=campusfind-rs` and a valid `SESSION_SECRET` in the current PowerShell environment. The admin script only writes the user record; its session secret does not replace the demo server's secret.

```powershell
$env:ADMIN_NAME = Read-Host 'Administrator name'
$env:ADMIN_EMAIL = Read-Host 'Administrator email'
$securePassword = Read-Host 'Administrator password (12+ characters)' -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
  $env:ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
  npm.cmd run admin:create
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
  Remove-Item Env:ADMIN_PASSWORD -ErrorAction SilentlyContinue
  Remove-Variable securePassword,passwordPointer -ErrorAction SilentlyContinue
}
Remove-Item Env:ADMIN_NAME,Env:ADMIN_EMAIL -ErrorAction SilentlyContinue
```

The script refuses an existing account instead of silently elevating it. Public registration always creates a normal user and rejects unknown fields, including `role`.

## Reset all user data

Administrators can open **Admin → Reset all user data**. The action requires the current administrator password and the exact phrase `RESET ALL DATA`. It permanently deletes all reports, images, private responses and other accounts, including other administrators. It retains only the acting administrator, rotates that session and revokes all previous sessions. Sample data stays disabled after restart. Cancel makes no changes. See `docs/RESET_DATA.md` for scope and the single-process deployment requirement. This feature has been tested only on isolated test databases; your working demonstration records have been preserved.

## Tests and evidence

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run test:postman
npm.cmd audit --omit=dev
```

Integration and Newman commands create unique local test databases and ignore your configured application URI. They never clear a production database. First runs may take longer while downloading MongoDB. Test database folders remain under ignored `.data/test-*` and `.data/postman-*` for inspection; stop all test processes before removing only those explicitly identified test folders.

`test:postman` executes the importable Postman collection against the real Express server. It writes a sanitized result JSON and test-case table. `postman-run.txt` and `integration.tap` capture the delivered run. Postman desktop screenshots must be captured in Postman; the CLI results are not presented as desktop screenshots. See `postman/README.md`.

The production dependency audit at delivery reported zero known vulnerabilities. The Newman development dependency has transitive audit advisories; it is excluded from production installation. Run only this reviewed local collection with it, update tooling when fixes are available, and inspect current `npm audit` results before reuse. This is not a claim that automated tests or an audit prove the absence of security defects.

## Repository structure

```text
public/             HTML shell, responsive CSS, browser ES modules
src/app.js          Express routing and middleware composition
src/models.js       Mongoose models, indexes, replica-set check
src/claims.js       Transactional state transitions
src/maintenance.js Concurrent-write coordination for the administrator reset
src/security.js    Sessions, CSRF, authentication and ownership
src/validation.js  Strict field allowlists and input validation
src/images.js      Bounded image decoding and conversion
scripts/           Seed, admin creation, demo launcher and verification
tests/             Integration tests against real MongoDB
postman/           Importable collection and local/deployed environments
docs/              Architecture, API, deployment and report content
evidence/          Actual test results and browser screenshots
VIVA_GUIDE.md       Code explanations, questions and demonstration
REQUIREMENTS_CHECKLIST.md  Traceability and remaining dependencies
```

## Git and GitHub from PowerShell

Use your actual repository URL. These commands do not create a remote repository. Create an empty private repository in your GitHub account first (or use the instructor's required visibility), without adding a README there. Inspect files before committing. If this folder is already a repository, skip initialization and preserve its history.

```powershell
git init -b codex/campusfind
git status --short
git add .
git diff --cached --stat
git commit -m "Build CampusFind assessment application"
# Replace with the empty repository you actually created:
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin codex/campusfind
```

If Git asks for your identity, configure your real name/email locally with `git config user.name` and `git config user.email`. Never use someone else's identity. Do not run `git remote add origin` if an origin already exists; inspect it with `git remote -v`. No force push is needed.

## Workflow rules

An open item accepts pending responses. One approved response reserves it. Approval does not mean physical recovery. After handover the reporter or admin confirms recovery, and competing pending responses become rejected with an explanation. Reserved/recovered items do not accept new responses. Only open listings without response history can be edited; listings with response history are retained and can be closed instead of deleted. These rules preserve the evidence reviewed by participants.

Full transition table: `docs/ARCHITECTURE.md`. Route list: `docs/API.md`. Deployment and smoke tests: `docs/DEPLOYMENT.md`.

## AI assistance and individual work

AI assistance was used to generate and revise implementation code, tests, documentation, and report content. Automated verification was executed in the development environment. The student must review and personalise the project, comply with the instructor's AI-use rules, and explain the actual code during the individual demonstration and viva. Do not claim sole unaided authorship or verified university approval.

## College logo

The Sai University image in public/assets/sai-university-logo.png was supplied by the student on 23 October 2026 and is used in the application header and report cover.
