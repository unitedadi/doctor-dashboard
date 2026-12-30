# doctor-dashboard

DarDoc doctor dashboard for appointments, patients, chat, and Rx care-plan prescribing.

## Local Development

```bash
npm install
npm run dev
```

Local dev runs on Vite and uses `.env.development`:

```env
VITE_API_BASE=/api
VITE_DOCTOR_ID=doctor_sami_dev
VITE_API_PROXY_TARGET=http://127.0.0.1:3991
```

`/api` is proxied by Vite to the backend target, so browser code can keep calling `/api/...` locally.

## Production / Vercel

Vercel does not use the Vite dev proxy. Set this in Vercel Environment Variables for Production only (Dev previews require the isolated setup below):

```env
VITE_API_BASE=https://realbackend-api-prod.ambitiousmeadow-4e77b741.uaenorth.azurecontainerapps.io
VITE_DOCTOR_ID=doctor_sami_dev
```

Then deploy normally from the linked GitHub repo. The project includes `vercel.json` with:

- framework: `vite`
- build command: `npm run build:prod`
- output directory: `dist`
- SPA fallback rewrite to `index.html`

## Scripts

```bash
npm run dev        # local dev, uses .env.development
npm run build      # production build
npm run build:dev  # development-mode build
npm run build:prod # production-mode build
npm run preview    # preview built dist locally
npm run lint
```

## Schedule refresh regression check

```bash
npx playwright install chromium # once per machine
npm run test:appointments
```

Runs the real dashboard with synthetic appointments for both doctors and mocked API reads;
it does not access Production or change patient records. Checks 30-second visible-tab refresh,
focus/reconnect refresh, selection and sidebar counts, failed/slow responses, date changes,
and cleanup when leaving Schedule. Authentication bypass is limited to this local Vite test.

## Dev/test environment

This is Engineer's **isolated local synthetic copy** of the staging source. Do not use shared Dev data, api-staging, Key Vault, hosted previews or production endpoints. No hosted environment or firewall change is required. Production authentication remains unchanged.

Check out these repositories as siblings: RealBackend (`dev`), doctor-dashboard, dardoc-ops-portal and dardoc-checkout (`staging/lifestyle-rx`), and dardoc-web-next (`lifestyle-rx-staging`). Use Node 24, Docker and locked `npm ci` dependencies in each repository. Install the Playwright Chromium dependency, or use `/usr/bin/chromium` on Linux.

From RealBackend:

```sh
python3 scripts/devtest/bootstrap.py
DEVTEST_DOCTOR_UI_REPO=../doctor-dashboard \
DEVTEST_OPS_UI_REPO=../dardoc-ops-portal \
DEVTEST_WEBSITE_REPO=../dardoc-web-next \
DEVTEST_CHECKOUT_REPO=../dardoc-checkout \
DEVTEST_WITH_PHARMACIST=true \
node --require ./scripts/devtest/no-egress.cjs scripts/devtest/run.mjs
```

Use absolute peer paths (or resolve the relative examples before invocation). The runner starts the actual local API, Doctor/Ops/website/checkout code, PostgreSQL and a synthetic Mongo directory. Bootstrap creates an owned, empty schema on loopback 55432. Each run creates a fresh uniquely named `lifestyle_rx_synthetic_run_*` database, copies **schema only**, verifies empty identity/order tables, then runs the idempotent synthetic seed. The seed runs before commerce fixtures; no production or Dev row is read or copied. Synthetic pharmacy fixtures are created only inside that disposable lifecycle. PostgreSQL and Mongo run databases are removed on success or failure. No workers or delivery consumers are started.

| Piece | Loopback URL |
|---|---|
| RealBackend | http://127.0.0.1:3991 |
| Doctor copy | http://127.0.0.1:3992 |
| Ops copy | http://127.0.0.1:3993 |
| Website copy | http://127.0.0.1:3994/weight-loss-rx/wegovy |
| Checkout copy | http://127.0.0.1:3995/c/<synthetic-intent> |
| Pharmacist copy (optional flag above) | http://127.0.0.1:3996/pharmacy-ops |
| Payment double | http://127.0.0.1:3997 |

For interactive use add `--serve`. Supply `DEVTEST_SIGN_IN_SECRET` through a local process secret manager (at least 32 characters); never commit or print its value. With no supplied value, the automated runner generates it in memory and drives the sign-ins itself. Stop the runner with Ctrl-C to shut down its child processes and delete its run databases.

Synthetic users: **Dr. Engineer Test (dev)** (`engineer_dev_doctor`, doctor-engineer@example.com), **Engineer Ops Test (dev)** (`engineer_dev_ops_user`, ops-engineer@example.com), **Engineer Pharmacist Test (dev)** (`engineer_dev_pharmacist_user`, pharmacist-engineer@example.com). The synthetic patient household is `engineer_dev_customer`, with separate Alex/Blair profiles and example.com contacts. The US 555 test number is invented and no delivery is allowed.

Doctor sign-in uses the local secret form. Ops uses HTTP Basic username `engineer_dev_ops_user` and the same local secret; the pharmacist copy uses `engineer_dev_pharmacist_user`. The backend issues short-lived opaque sessions, stores only their hashes in memory, and accepts only fixed synthetic identities under the local guards. The server-side Ops proxy holds its backend token; no secret is built into a public bundle. A pharmacist retains pharmacy-only access and is refused privileged RX/subscription actions.

Payment mode is **simulation**, not genuine Stripe TEST mode. No live payment key or provider is used. The local provider double accepts the SDK requests on loopback, preserves idempotency and sends a signed synthetic webhook through the actual backend handler. The stateful subscription model covers one/two skipped cycles, preserved month-end billing anchors, early/automatic resume, history, processing and retry behavior. Run in RealBackend:

```sh
node --test scripts/devtest/payments.test.mjs scripts/devtest/network-guard.test.mjs
npx vitest run --config vitest.devtest.config.ts
node --test scripts/devtest/disposable.test.mjs
```

Safety is fail-closed: explicit flags are off by default; local test builds refuse production/shared targets; exact loopback endpoint/host allowlists apply; production refuses test sign-in; live/unknown Stripe keys are refused; provider credentials are excluded. The no-egress preload blocks remote sockets, remote fetches and redirects; browser verification aborts nonloopback requests. Website CSP in isolated mode permits only the local checkout/payment double. No email, SMS, WhatsApp or live provider request is delivered. Do not point these flags or identities at any shared database.

Screenshots and sanitized logs are published in [doctor-dashboard proof/lrx-usage](https://github.com/unitedadi/doctor-dashboard/tree/proof/lrx-usage), under `isolated-setup/`, `isolated-website/`, `isolated-old-ops-links/` and `isolated-env-check/`. No videos. Local proof does not authorize a release or satisfy production deployment gates. All production changes ship together later; never queue 105 for this verification.

### Doctor checks

`PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npm test` runs the unit/browser tests. Run every `scripts/check-*.mjs` with the same browser variable. Those regression tools intercept their synthetic API boundary and block nonlocal requests; the main isolated usage runner instead exercises the actual local backend. Development defaults point at loopback, and development/staging target checks refuse production and shared Dev URLs. `VITE_DEVTEST_SIGN_IN=true` is set only by the local runner.

Staging branch guards apply regardless of the build mode: a production endpoint is refused. This source branch is held for review; its hosted deployment is disabled, and no shared hosted configuration or alias was changed.

Verification: `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npm test`, `npm run build:dev`; paired notes journey from RealBackend with `PATIENT_NOTES_UI_REPO` pointing here. Screenshots and results are in `docs/proof/devtest-20261229/`. The real local frontend sign-in and synthetic Patient hub pass. Shared hosted doctor login and paid Direct Purchase approval remain incomplete.

## Endpoint safety regression

Development and test default to the isolated loopback backend on port 3991; no server means requests fail locally.
Vite refuses production and unknown backend aliases, even with `--mode production` on a dev server.
Only loopback and the explicit staging API hostname are allowed. The browser validates its API configuration too,
and local authenticated requests and the Vite proxy refuse redirects. Do not add production aliases to this allowlist.
Production builds retain their existing endpoint configuration and Clerk authentication.
Run `node --test test/nonProductionEndpoints.test.mjs` for the refusal regressions.

## Direct Purchase review actions (local proof)

The Doctor Portal offers Approve, Reject, Request Info, No Answer, missing-DOB entry and recording an answer.
Ops/Pharmacy shows durable callback and manual patient-matching work, with explicit patient selection and audited return to doctor.
No Ops handoff approves a prescription. Rejected orders stay blocked.
The paired local harness uses the real portal components, backend routes, disposable SQL and synthetic directory records.
It simulates paid orders and does not contact a gateway or messaging provider. Hosted staging remains unproven and required before Done.
Screenshots only: `/workspace/lrx-usage-videos/lrx-review-actions/`, also published separately on Doctor Portal branch `proof/lrx-review-actions`.

## Direct Purchase prescription PDF

The patient file exposes authenticated **Open prescription PDF** controls for stored Direct Purchase prescriptions and retains the complete prescription list. Opening uses the existing signed-in API token and an object URL, with no token in a document URL. The paired RealBackend `scripts/devtest/prescription-usage.mjs` drives the real synthetic sign-in, purchase approval, chart, PDF and refresh journey. The local memory-only doctor session requires signing in again after refresh; the test then reopens the same persisted patient file. No production auth or routing is changed. Automatic Vercel deployment is disabled for this feature branch, which targets the existing `staging/lifestyle-rx` integration branch.

### Hosted test-copy qualification (29 December 2026)

Hosted use is currently blocked: no existing compatible isolated PostgreSQL/Mongo backend host or database binding was available through the inspected hosting access. Vercel frontend preview access alone does not provide that backend. The test profiles deliberately reject hosted environments and production/shared service overrides until a dedicated isolated host is provisioned and explicitly allowlisted. Do not relax the guards or point a preview at shared Dev. The old May dardoc-web-portal project and dardoc-web-staging.vercel.app alias must remain unchanged. See doctor-dashboard proof/lrx-usage, hosted-test-copy/README.md, for the exact capability checks and blocked browser verification.
