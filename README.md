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
VITE_API_PROXY_TARGET=https://api-staging.dardoc.com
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

Shared API: https://api-staging.dardoc.com. The committed development configuration now targets staging rather than production and defaults to the development-only `mp_engineer_dev` workspace. The local synthetic backend is http://127.0.0.1:3991. Do not enable a bypass against shared Dev before dataset and outbound isolation are verified.

Seed from the RealBackend README, heading **Dev/test environment**. Doctor: **Dr. Engineer Test (dev)**, `engineer_dev_doctor`, doctor-engineer@example.com. Ops: **Engineer Ops Test (dev)**, `engineer_dev_ops_user`, ops-engineer@example.com. No real identities or patient examples are required.

For the guarded local doctor sign-in, start the RealBackend synthetic server with its egress preload, then run:

```sh
VITE_DEVTEST_SIGN_IN=true VITE_API_BASE=http://127.0.0.1:3991 VITE_API_PROXY_TARGET=http://127.0.0.1:3991 npm run dev -- --host 127.0.0.1 --port 3992
```

Enter the process-supplied Dev secret at use time. The backend verifies it and returns a 15-minute opaque token held in browser memory. No secret is read from a VITE variable or included in the build. The frontend refuses this path outside development, on public hosts, or with a nonloopback backend; production keeps Clerk. The synthetic backend separately refuses production, mixed data and missing egress protection.

Hosted secret-store binding remains unavailable; required Dev-only secret name is `DEVTEST_SIGN_IN_SECRET`, not provisioned by this task. The standalone RealBackend usage runner generates its secret in memory and needs no saved credential. Never put a secret in this README.

Payment simulations: from RealBackend, `node --test scripts/devtest/payments.test.mjs`. These model invoices and retries without contacting Stripe; they are not Stripe test-mode provider proof.

Verification: `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npm test`, `npm run build:dev`; paired notes journey from RealBackend with `PATIENT_NOTES_UI_REPO` pointing here. Fresh screenshots/video and results are in `docs/proof/devtest-20261229/`. The real local frontend sign-in and synthetic Patient hub pass. Shared hosted doctor login and paid Direct Purchase approval remain incomplete.

## Authenticated doctor identity

Normal sign-in reads the physician's active profile from authenticated `GET /doctor/workspace`.
An unlinked, suspended, ambiguous or non-physician identity stops at Workspace not linked.
There is no email alias or query-string fallback to Sami. `VITE_DOCTOR_ID` and the static
account map are used only by explicit local tests, never to select a signed-in doctor's identity.
The paired backend endpoint must reach Dev before using the updated portal against Dev.
This dev lane has automatic Vercel deployment disabled; do not merge it into main.

Routing usage screenshots and logs are kept in the private RealBackend repository on
`proof/lrx-doctor-routing`, under `lrx-usage-videos/lrx-doctor-routing/`. These prove the
local harness with a simulated payment provider, not hosted staging or a provider sandbox.
