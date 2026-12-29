# Hosted test copy — BLOCKED, not deployed

The prior isolated local setup and proof commit **be12483** are preserved. This folder records the separate 29 December 17:30 GST hosted request. No hosted Doctor, Ops or backend URL was created. No browser screenshots or hosted network capture are claimed.

## Exact blocker

Vercel access is available and doctor-dashboard-dev is an existing Vite project. The inspected non-production account has **zero database integrations**, doctor dev has **zero existing named sandboxes/sessions**, and checkout-dev has **zero named sandboxes**. There is no isolated backend/database target or credential binding available through these connections. Frontend hosting alone cannot run the existing backend's PostgreSQL/Mongo stack.

Cloud's configured preview is owner-only, not a public hosted URL. The available Sites provider is Cloudflare Workers (128 MB, HTTP external connections, no raw TCP), with D1/SQLite; it is not a direct deployment target for this Node/PostgreSQL/Mongo backend. No existing non-production server deployment credential is bound in this Cloud environment.

**What unblocks it:** the non-production platform maintainer supplies access to an existing suitable Node/container host with public TLS and owned isolated PostgreSQL/Mongo storage, or compatible isolated DB bindings plus a backend deployment target, and a server-only test-secret binding. No new paid resource, shared Dev DB, Dev Key Vault or production setting is authorized. Once that exists, a hosted profile must explicitly allowlist its exact hosts, verify the fresh synthetic DB identity, disable deliveries and live providers, and pass hosted browser/network qualification before use.

## Work completed

- Hardened backend, Doctor and Ops test configuration against production/shared checkout, provider and database endpoint overrides, even when the main backend is local.
- Tests enumerate api.dardoc.com, rx.dardoc.co, ops.dardoc.co, www.dardoc.com, production checkout, api-staging and live Stripe/Adyen/Tabby/Tamara hosts. No request is sent to those hosts by these pure guard tests.
- Hosted/production test sign-in remains rejected. The flag stays off by default and production keeps ordinary Clerk authentication. Local sign-in still verifies a server-held secret and fixed synthetic users.
- Guard tests PASS: backend **17/17**, Doctor **4/4**, Ops **7/7**. Existing payment/egress tests also pass. Full local regressions: Doctor **118/118**, Ops **426/426**.
- Runtime startup refusal **3/3 PASS**: backend rejects a shared database host; actual Vite startup and Ops config loading reject production endpoints before listening. Child sockets/fetches were blocked. See startup-refusal.json.
- Existing PRs updated: [RealBackend 9121](https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend/pullrequest/9121) → dev; [Doctor 45](https://github.com/unitedadi/doctor-dashboard/pull/45), [Ops 151](https://github.com/unitedadi/dardoc-ops-portal/pull/151) → staging/lifestyle-rx. All remain unmerged. README hosted qualification notes are on codex/lrx-isolated-test-copy in all three repos.
- Required RealBackend validation regenerated normally after the source update: **24267 succeeded**, source d0c6c967b0faa4245382d46d93ba69cb567ec319, merge snapshot ce197efb317615c177d2869f39fbf54cbe5a2f70. Fresh policy readback was approved and unexpired. After dev advanced and expired the earlier validation, the required policy was requeued once through the normal policy evaluation endpoint. The resulting 24267 validation is approved and unexpired in the final readback. See ado-policy.json and ci.json; no merge or deployment occurred.

Concurrent Ops staging changes initially prevented PR checks from starting. They were integrated into the feature branch only, retaining the new pharmacy regression, endpoint guards and webpack setting; staging and main were not merged.

The first Doctor CI attempt exposed an over-broad classification of GitHub CI metadata as an application API endpoint. This was corrected with a regression proving metadata is allowed while production hosts remain refused. No check was disabled.

Final GitHub CI: Doctor runs 52532750254, 52532750328, 52532750430 all succeeded; Ops runs 52533349709, 52533349722, 52533349825 all succeeded. ci.json records the final snapshot.

## Hosted usage status

Doctor sign-in/inbox/chart/notes/prescriptions: **BLOCKED**. Ops sign-in/pharmacy/RX programs/old-link redirects: **BLOCKED**. Hosted network capture and screenshots: **BLOCKED**. These checks need the isolated backend first. The earlier local screenshots and loopback traffic remain valid local proof and are not relabelled as hosted evidence.

No production or shared Dev data was read or written. No Dev Key Vault access, deployment, shared setting/domain/alias change, paid resource, message, Notion edit, video, main merge or release occurred. The old May project/alias was not inspected beyond its appearance in the account project inventory and was not modified. Hold PR 9052 remains respected.

## Evidence index

- [hosting-inventory.json](hosting-inventory.json): capability checks and exact missing host/bindings.
- [results.json](results.json): explicit PASS/BLOCKED statuses; all hosted URLs are null.
- [startup-refusal.json](startup-refusal.json): observed nonzero startup exits and exact refusal codes.
- [ado-policy.json](ado-policy.json): required policy approved/unexpired after normal validation.
- [source-shas.json](source-shas.json): tested source commits.
- [backend-guards.log](backend-guards.log), [doctor-guards.log](doctor-guards.log), [ops-guards.log](ops-guards.log): sanitized test totals.
- [doctor-full.log](doctor-full.log), [ops-full.log](ops-full.log): full local regression totals.
- [ci.json](ci.json): final CI/policy snapshot.
