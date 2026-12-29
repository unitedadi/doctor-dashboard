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

Status: local synthetic qualification; hosted Dev sign-in is not provisioned. Production main and PR 37 remain held. Dedicated integration target: `staging/lifestyle-rx`, with automatic Vercel deployment disabled for it and `codex/lifestyle-rx-devtest`.

Optional staging API: https://api-staging.dardoc.com (verify dataset and outbound isolation before use). The committed development and test configurations target loopback and defaults to the development-only `mp_engineer_dev` workspace. The local synthetic backend is http://127.0.0.1:3991. Do not enable a bypass against shared Dev before dataset and outbound isolation are verified.

Seed from the RealBackend README, heading **Dev/test environment**. Doctor: **Dr. Engineer Test (dev)**, `engineer_dev_doctor`, doctor-engineer@example.com. Ops: **Engineer Ops Test (dev)**, `engineer_dev_ops_user`, ops-engineer@example.com. No real identities or patient examples are required.

For the guarded local doctor sign-in, start the RealBackend synthetic server with its egress preload, then run:

```sh
VITE_DEVTEST_SIGN_IN=true VITE_API_BASE=http://127.0.0.1:3991 VITE_API_PROXY_TARGET=http://127.0.0.1:3991 npm run dev -- --host 127.0.0.1 --port 3992
```

Enter the process-supplied Dev secret at use time. The backend verifies it and returns a 15-minute opaque token held in browser memory. No secret is read from a VITE variable or included in the build. The frontend refuses this path outside development, on public hosts, or with a nonloopback backend; production keeps Clerk. The synthetic backend separately refuses production, mixed data and missing egress protection.

Hosted secret-store binding remains unavailable; required Dev-only secret name is `DEVTEST_SIGN_IN_SECRET`, not provisioned by this task. The standalone RealBackend usage runner generates its secret in memory and needs no saved credential. Never put a secret in this README.

Payment simulations: from RealBackend, `node --test scripts/devtest/payments.test.mjs`. These model invoices and retries without contacting Stripe; they are not Stripe test-mode provider proof.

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
