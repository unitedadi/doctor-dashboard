# Executable checks against current dev/test source

This follow-up replaces the blanket-blocked preparation inventory with independent, actually executed checks. The full hosted final acceptance remains deferred. The original checklist from PR 9089 is also copied byte-for-byte to `unitedadi/doctor-dashboard`, branch `proof/lrx-final-check`, `docs/proof/lrx-final-check/checklist/`, with source SHA and file hashes.

Sources at start: RealBackend dev `895217310b25c972ea4b86269ab1df3bacc636ca`; doctor staging `4fe3922ed3c5b8cc6d416c5aa722c415f1b8e258`; Ops staging `09f769f0662b51bbf1b880fc0ebcab8180769c2b`; checkout staging `8171acb20e9c73507f771faaa113c4892a2f1b21`; storefront lifestyle-rx-staging `6209cb714991279c44a6798dedda5ac19f7b3a2c`. The earlier proof/lrx-usage applied held doctor PR36 and Ops PR140 locally. This runner tests the requested staging branches unchanged and never applies or merges those held sources.

## Run the current local preparation

Install each repository's locked dependencies. The RealBackend root README **Dev/test environment** supplies the owned PostgreSQL bootstrap, base seed, local sign-in and no-egress preload reused here. With no existing `lifestyle-rx-devtest-pg` container:

```sh
python3 scripts/lrx-final-check/stack.py \
  --doctor-repo /workspace/doctor-dashboard \
  --ops-repo /workspace/dardoc-ops-portal \
  --out /workspace/lrx-final-check/followup
```

This owns a fresh loopback-only database, copies schema only, self-seeds invented household/appointment/order data, generates a secret in memory, drives actual Doctor Portal source, and removes its owned container/databases on either result. It strips service credentials, preloads the server socket egress guard, blocks browser external requests, disables service workers and never records video, traces or storage state. An existing container is refused. The inner `node scripts/lrx-final-check/run.mjs --current-local` mode also validates the container label and exact loopback database binding before writes. Do not point either mode at a shared database.

The Doctor app uses its real guarded local sign-in and real HTTP/backend/PostgreSQL notes and appointment-summary paths. The Ops harness bundles the current real client components with the real layout session provider, the existing fixture identity boundary, and current legacy-link mapper. Its read proxy supplies only the synthetic Ops session/actor, to the local API. It is not full Clerk/Next sign-in proof. Pharmacy queue/review reads use explicitly labelled response doubles because published Ops source has no full synthetic pharmacist login. The actual pharmacy page is exercised, its enabled/disabled controls asserted, and no dispatch or notification action is sent. Legacy checks compare equivalent old/new filter semantics, not unchanged parameter names. The existing mapping loses retention filters and sends a customer-only bookmark outside the requested RX workspace; these remain failures.

The note test uses a fresh unique marker, waits for the real successful POST receipt, then checks fresh server state and reloads/reopens the actual app. This avoids false positives from previously seeded text or a race with a pending save. Completion uses a fresh appointment each run, never resets one, and preserves prior note text/history. All raw setup/selector attempts are separate from final product results; tooling failures are not counted as product failures.

## Additional implemented checks

```sh
node scripts/lrx-final-check/local.mjs --services
PATIENT_NOTES_UI_REPO=/workspace/doctor-dashboard node scripts/lrx-final-check/local.mjs --notes
python3 scripts/lrx-final-check/membership-local.py \
  --ops-repo /workspace/dardoc-ops-portal \
  --out /workspace/lrx-final-check/followup/membership
node --test scripts/devtest/payments.test.mjs
npx vitest run --config vitest.lrx-prescription-acceptance.config.ts
```

The paired notes run also executes the real chart/chat/task/hub/schedule components against actual isolated SQL/service reads and writes: six tests, including five SQL tests already in the service run and one browser journey. The summary adds only that browser journey, avoiding duplicate counts.

The service config reuses 51 existing isolated SQL/HTTP/helper tests for patient linking, review release, prescription visibility, notes and appointment classification. The real Ops membership components drive 1/2-month pauses, 3-month refusal, resume/history, inactive medication-link refusal, renewal-only alternative and existing cancellation. Its billing boundary is the documented double, not Stripe invoices. The simulator is also a double, with AED99 fixtures.

`vitest.lrx-persistence.config.ts` runs 30 actual pause/resume SQL/service tests and four three-provider idempotency HTTP/SQL tests. Supply a separate fresh owned migrated/schema-only database on loopback, seed only the `shipments` vertical, and remove that database afterward. Never run these against the portal dataset while sign-in checks are running: their synthetic namespace intentionally differs from the portal seed. Their external provider boundary is mocked. The follow-up execution used `lifestyle_rx_synthetic_regressions` inside the same owned container, removed before the final clean usage run.

Checkout's existing focused suite (`Summary.paymentRecovery.test.tsx`, `api.test.ts`) exercises 58 checks. Storefront's documented focused routing suite (`route.test.ts`, `open-rx-purchase-cart.test.ts`) exercises 19. These are actual existing regression/UI-component checks, not hosted provider journeys. Keep their scope labels.

The separate prescription acceptance config executes three real current read-model assertions with a database boundary double: retrievable PDF, paid-before-dispatch amendment eligibility and post-dispatch lock. The first two currently fail; the final one passes. They are deliberately outside the preparatory default CI inventory and are never skipped or represented as passed. No generated Direct Purchase PDF was available after the routing/approval prerequisite, so the listed ERX template fields could not be inspected. This is recorded separately from the failed PDF visibility assertion; no visual/template match is claimed.

`node scripts/lrx-final-check/summarize.mjs /workspace/lrx-final-check/followup` combines explicit result files into per-task/environment pass/fail/blocked counts. It does not add the supplemental 48-check baseline again because 21 of those checks overlap the service run. Partial checks are never a whole-task acceptance pass. Hosted cases stay blocked only for unqualified dataset/outbound/provider isolation and missing dedicated accounts/portals. Historical incident artifacts remain blocked without their redacted evidence; no real patient or production investigation is run.

## Proof and CI

New proof is under `docs/proof/lrx-final-check/followup/` on `proof/lrx-final-check`, including a report, per-task matrix, structured results, manual six-appointment count, fresh readbacks, synthetic PNGs, source manifest and cleanup confirmation. Earlier PNGs remain untouched. No product bug is fixed or assertion relaxed to obtain a pass. New verification code uses a new normal PR to dev, not PR 9089 again. Exact current PR and read-only CI status are retained in the proof report. Production, held PRs, release pipeline 105, messages and Notion remain untouched.

## Latest hold: predecessor usage tests must pass

Dev database access has been withdrawn. Use only the owned isolated test copy with made-up data. No shared Dev database or hosted mutation is authorized. The executed missing doctor-review controls and appointment filters retain FAIL results, annotated WAITING_ON_TASK_8 and WAITING_ON_TASK_12. They belong to those ongoing implementation tasks; this PR does not fix them.

Final mode now refuses to run until code is on dev, all predecessor usage tests are explicitly passed, and sixteen distinct PASS receipts include tested source SHAs and proof paths. It is not enough that feature code has merged. No full final run was invoked during this preparation.
