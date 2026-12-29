# Lifestyle RX final acceptance — prepare now, run last

Project: https://app.notion.com/p/4442ef154ee781f9bb0ad7de1c19517b

This is preparation, not completion of Final check. Run the final hosted acceptance only after all sixteen predecessor tasks are on dev and their required checks have passed. Local evidence cannot close hosted journeys. No production release, pipeline 105, held PR 9052, real-record repair, prescription, payment, message, or Notion update is part of this suite. Videos are explicitly off, overriding the older task text. Screenshots are the visual proof.

## Repeatable execution and safety

1. Record exact RealBackend, doctor, Ops, storefront and checkout source SHAs, deployed backend SHA, immutable images if available, CI IDs, date and qualification expiry. Reconcile each feature's merged dev PR first. Do not start the final run if any phase remains outstanding.
2. Obtain dedicated staging Doctor and Ops/pharmacy portals and test identities (Adi), storefront routing verification (Engineer), and test-mode Adyen/Tabby/Tamara accounts (Adi). Inspect the actual deployed runtime configuration: isolated synthetic dataset, outbound notifications disabled on the server, provider test mode, no production bindings, no shared credentials. A filename, a staging hostname or an HTTP 200 alone is insufficient. Keep sanitized reviewed evidence; credentials stay in memory/environment only. Do not change shared settings.
3. The committed target allowlist intentionally admits only known staging API/checkout/storefront hosts. Doctor/Ops hosts remain refused until their new dedicated hosts are reviewed and explicitly added to `scripts/lrx-final-check/safety.mjs`. Local mode accepts loopback only. Production `rx.dardoc.co`, `ops.dardoc.co`, `api.dardoc.com` and doctor-dashboard-dev are prohibited. Unknown hosts, redirects, external requests, messaging/reset/replay routes, expired qualifications and non-synthetic fixtures fail closed. No retries of uncertain payments or mutations.
4. Prepare new synthetic scenario fixtures in the isolated dataset using the existing verification/bootstrap tools where supported. Use separate orders for each destructive decision. Include name/mobile exact match, no match, duplicate match, household siblings, missing DOB, all review states, all payment providers, membership dates including month-end/leap-year, all four note sources and >100 notes, both appointment tables, pre/post-dispatch prescriptions and three doctor identities. Every fixture ID begins `synthetic-`. This runner does not seed or repair a shared database.
5. Supply `LRX_CONFIG` as a path to a secret-free JSON manifest (contract below). Put role credentials only in its named environment variables. Reusing signed-in real accounts or persisting storage state is prohibited. The runner uses real sign-in controls; absent accounts fail. Disable video and traces, block service workers and all unapproved origins. Keep only synthetic screenshots and sanitized summaries.
6. Preparation inventory: `node scripts/lrx-final-check/run.mjs`. Without qualified configuration it writes sixteen BLOCKED results and exits 1; this is intentional, never a pass. Isolated safety/service baseline: `node scripts/lrx-final-check/local.mjs`. Local real notes journey: `PATIENT_NOTES_UI_REPO=/workspace/doctor-dashboard PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium node scripts/lrx-final-check/local.mjs --notes`. Doctor checkout must be the recorded `staging/lifestyle-rx` source. The copied verification driver removes all video options and sets `video:false` in proof.
7. Last, repeat with fresh fixtures and `allOtherTasksOnDev:true`: `LRX_CONFIG=/workspace/lrx-qualified.json LRX_RESULTS_DIR=/workspace/lrx-final-check node scripts/lrx-final-check/run.mjs --final`. Never set this flag merely to unblock preparation. Any FAIL/BLOCKED exits 1. `finalAcceptance` becomes true only for sixteen passing hosted tasks; a complete local run still cannot certify acceptance. Run at desktop and mobile viewport using fresh fixtures before sign-off; the current driver sets desktop 1440×1000 (mobile remains a separate required run).
8. Fresh-read every mutation and reconcile order/charge counts, audit histories and artifacts. Screenshots alone do not prove persistence. Stop that case on ambiguous writes; inspect state without resubmission. Close browsers and dispose only owned datasets/fixtures. Publish synthetic evidence to `unitedadi/doctor-dashboard`, branch `proof/lrx-final-check`, with no PR. Never copy existing repository screenshots or videos without verifying their contents.

CI baseline is explicitly preparation, consisting of twelve runner safety checks and existing isolated sign-in, Stripe-key and Direct Purchase SQL/service tests. It does not execute, skip, or mark the sixteen acceptance journeys passed. The pure safety test is also discoverable by the unchanged standard CI suite. No CI policy, required review, assertion, exclusion or release control is weakened. Normal PR policies decide merge eligibility.

## Manifest and driver contract

`mode` is `local` or `hosted`; `video` is `off`; `syntheticOnly` is true; `outboundNotifications` is `disabled`; `payments` is `test`. `targets` maps api/patient/doctor/ops/pharmacist/doctorMarwa/doctorSami/doctorThird to independently verified base URLs. `qualification` contains exact `backendSha`, future `expiresAt`, `isolatedDataset:true`, `serverEgressDisabled:true`, and `evidencePath`. That sanitized JSON evidence must confirm the same SHA, `paymentMode:test` and `reviewedRuntimeConfiguration:true`. It records the operator's actual runtime review, not an invented attestation endpoint. Health must freshly return that SHA.

`logins[role]` contains relative sign-in `path`, `userEnv` and `passwordEnv` names, never credentials. `fixtures` maps fixture labels to synthetic IDs. `scenarios` is keyed by the scenario names in `journeys.mjs`; each contains `paths[role][step]` (real seeded UI deep links), `readbacks[key]` (authorized, synthetic-scoped API paths) and optional negative-request bodies. Missing paths, controls, login details, readbacks or assets fail the corresponding task. The runner does not fabricate backend responses. Configure these against the actual portal versions; hosted selectors/readback adapters are not yet qualified. Its default accessible control labels are explicit in the journey code; differences require a reviewed adapter change, not weaker assertions.

Readback keys in `run.mjs` define strict projection contracts for fresh fixture evidence: counts, billing cycles/anchor/history, prescription count, classification rows/totals, ordered notes/version history, queue authorization and notification intent, record isolation, and amendment audit. Bind to existing authenticated verification endpoints or an isolated local adapter backed by real current services/SQL. Do not publish a new production test endpoint or supply precomputed success JSON. Until these bindings exist, affected cases remain blocked/failing. Negative dispatch/amend requests must select only the seeded synthetic booking/prescription. No production record lookup is performed by the suite; a staging-only record-isolation receipt must come from an authorized read-only check.

`files` names `labPdf`, a synthetic-only upload; `syntheticErxGolden`, a reviewed pixel golden generated from the supplied ERX sample with the same synthetic demographics/date; and `incidentEvidence`, existing redacted incident logs/query findings. ERX PDFs are downloaded in memory, parsed and compared pixel-for-pixel with the reviewed synthetic golden. Missing goldens fail rather than claiming the template matches. The original sample is not present in this Cloud workspace. No golden may be generated from the candidate PDF under test.

Each ID below maps to `tasks[number-1]` in `scripts/lrx-final-check/journeys.mjs`; the runner records that ID and one task-level result. Subchecks use stable `.n` suffixes and are assertions within that same test. A task passes only when every subcheck passes. Preconditions for every check: approved isolated target, matching deployed SHA, synthetic fixtures, authenticated stated role, notifications disabled, test payments and fresh evidence. Additional preconditions appear in each section.

## LRX-01 — paid Direct Purchase patient linking

Role: patient, doctor, Ops, pharmacist. Preconditions: new linked order, deliberately broken synthetic paid order, household controls, existing external redacted four-order repair evidence.

- LRX-01.1: Purchase and pay in test mode; open the paid review and patient chart. Expect the same canonical patient ID throughout, retrievable chart/history and no linked-member error.
- LRX-01.2: Reproduce an unlinked paid fixture before repair; resolve it through the manual queue, refresh, approve as doctor and inspect pharmacy. Expect the permanent matching fix restores a valid link, creates a prescription and makes only the approved order eligible.
- LRX-01.3: Review the external four-order repair plan, exact allowed record changes, approved execution diff and post-repair read-only proof/screenshots. Expect only planned records changed. This suite never repairs or approves those real orders. This historical evidence gate remains open if unavailable.

Automation: `LRX-01` browser journey and `LRX-16` redacted repair/incident evidence; isolated `directPurchaseReviewEvidence.test.ts` is supplementary SQL/service proof, not the four real-order sign-off.

## LRX-02 — safe environment inventory

Role: engineer. Preconditions: all portal addresses, runtime configuration review and identities available.

- LRX-02.1: Load backend and each portal, inspect requested API origins and deployment SHA without submitting anything. Expect explicit ready/not-ready/unknown status for each target and no production requests before mutations.
- LRX-02.2: Record missing staging Doctor/Ops/pharmacy sites, sign-in, customer test phones and payment details (Adi), storefront backend binding (Engineer). Expect an owner and evidence for every gap. Check production addresses only through already-authorized public configuration evidence; never sign in or mutate production.

Automation: `LRX-02`, safety baseline and environment results in `RUN-REPORT.md`.

## LRX-03 — old Ops links

Role: Ops. Preconditions: enumerate every legacy link from Ops source and a non-RX control page.

- LRX-03.1: Open root bookmark, filtered bookmark, deep link and every source-discovered `/lifestyle-rx` entry. Expect `/rx-programs-v2`, preserving each filter and relevant selection.
- LRX-03.2: Open the non-RX control and compare navigation/UI. Expect no unrelated behavior change.

Automation: `LRX-03`; extend `paths.ops` variants when source discovers another legacy link. No old Ops verification skill was present in this backend checkout; this consolidated browser driver supplies the new journey.

## LRX-04 — Doctor and Ops verification tools

Role: doctor, Ops, pharmacist. Preconditions: actual portals, dedicated synthetic role accounts.

- LRX-04.1: Sign in and open inbox, chart, notes and prescriptions. Expect successful role-authenticated navigation.
- LRX-04.2: As Ops open RX programs and membership actions; as pharmacist open pharmacy queue. Expect correct RBAC and Direct Purchase visibility.
- LRX-04.3: Repeat locally and hosted with explicit safe configuration. Expect synthetic screenshot proof, video off, unknown/prod refusal. Local component or service proof is labelled separately.

Automation: `LRX-04`, local notes runner, baseline safety tests. Full local sign-in/portal breadth is still unproven by notes component evidence.

## LRX-05 — retry-safe payments and Ops status

Role: patient, Ops. Preconditions: test-mode card/Adyen, Tabby and Tamara, deterministic timeout/failure/delayed webhook controls.

- LRX-05.1: For each provider force decline, timeout and refresh, retry the same purchase key, then settle. Expect exactly one durable order and one charge; ambiguous writes are reconciled, never blindly retried. Also exercise concurrent submission and changed-body/same-key conflict through existing backend regressions.
- LRX-05.2: Leave payment processing and attempt another click/refresh. Expect clear do-not-pay-again messaging and disabled duplicate action.
- LRX-05.3: Filter failed, incomplete and paid orders in current RX programs. Expect correct membership in each queue and no legacy cohort dependency.

Automation: `LRX-05` plus existing checkout idempotency regression (requires owned database). Provider-backed hosted proof remains required, simulator proof cannot replace it.

## LRX-06 — membership pause/resume and payment links

Role: Samah-equivalent Ops, clock-controlled test provider. Preconditions: active AED149 membership with known monthly anchor, due paused memberships, inactive/reactivated fixtures.

- LRX-06.1: Pause one cycle and two cycles, reload, inspect Stripe test invoices. Expect Paused (never Past Due), exactly 1/2 skipped cycles, usual billing day and month-end/leap-year behavior, actor/time in history.
- LRX-06.2: Submit three months and invalid values at UI/server. Expect refusal before provider write and no exceptions.
- LRX-06.3: Advance isolated provider clock to due date, resume early and reactivate. Expect auto-resume, unchanged billing anchor and full history, including uncertain-write reconciliation without duplicate mutation.
- LRX-06.4: Attempt all four medication-link routes for inactive/paused members: orders, care plans, QuickWLP and RX Ops V2. Expect refusal/renewal-only alternative; active members remain eligible. Never send a link/message.

Automation: `LRX-06`; existing `rxSubscriptionPause.test.ts` and `scripts/devtest/payments.test.mjs` supplement provider-independent coverage.

## LRX-07 — immediate lab reports

Role: Ops, doctor. Preconditions: synthetic PDF, patient with booked LAB_REVIEW and patient without reports.

- LRX-07.1: Upload PDF, immediately open chart and inbox before review. Expect downloadable PDF linked to the same patient and lab consultation with no doctor-review gate.
- LRX-07.2: Close lab task, reload. Expect durable closed status. Open report-free patient; expect explicit empty state, not hidden section.

Automation: `LRX-07`.

## LRX-08 — review actions, DOB and matching

Role: doctor, Ops, returning patient. Preconditions: separate review fixtures for every action and matching case.

- LRX-08.1: Approve, Reject, Request Info and No Answer independently. Expect actor/time audit; requested information retained with open case, and No Answer creates an Ops callback. Only synthetic notification intent may be created, never delivered.
- LRX-08.2: Correct missing DOB inline then approve. Expect audited DOB and successful approval.
- LRX-08.3: Repeat purchase with normalized name/mobile; mismatch DOB/gender must not cause a second patient. Expect one unified existing chart. Test siblings/ambiguous names and no match; expect manual queue, never guessed identity.
- LRX-08.4: Inspect rejected order in pharmacy and server negative release check. Expect permanently locked dispatch.

Automation: `LRX-08`, `LRX-09`, `LRX-01`; service baseline checks only the already implemented subset.

## LRX-09 — pharmacy approval gate

Role: pharmacist, doctor. Preconditions: unapproved, rejected and valid-approved prescriptions/orders.

- LRX-09.1: Open unapproved/rejected queue items and attempt direct server dispatch. Expect visibly disabled Dispense, clear waiting/rejection reason, existing DR401/approval gate and no fulfillment change.
- LRX-09.2: Approve synthetic pending order then reload pharmacist queue and dispense. Expect unlock only after approval with retrievable valid prescription; revoked/rejected/invalid prescription must remain locked.

Automation: `LRX-09` and existing SQL/service Direct Purchase release tests. Dispensing is synthetic only.

## LRX-10 — ERX template and pharmacy handoff

Role: doctor, pharmacist. Preconditions: supplied ERX reference and independent synthetic pixel golden; fresh order.

- LRX-10.1: Approve twice/double-click and fresh-read prescription records. Expect exactly one prescription/idempotency binding.
- LRX-10.2: Download and compare PDF: DarDoc Health Services L.L.C address, P.O. Box, email; Prescription title, ERX number; patient name, issue date, DOB/age, gender; every medicine/quantity; signature, doctor name/title/licence; red RX DISPENSED, NOT VALID FOR REFILLS stamp; watermark; company/licence footer. Expect exact current template layout and required contents, including signature/stamp/watermark pixels.
- LRX-10.3: Reload chart and pharmacist `/pharmacy-ops`; open same PDF. Expect stored retrievable PDF and pharmacist RBAC access, never a missing prescription during handoff.

Automation: `LRX-10`, PDF text and pixel assertions in `run.mjs`; missing sample/golden remains a blocker.

## LRX-11 — storefront/checkout backend isolation

Role: patient, engineer. Preconditions: qualified storefront, checkout, dataset and test providers.

- LRX-11.1: Follow storefront Buy into checkout, submit one synthetic purchase; inspect all API requests and fresh intent/order evidence. Expect staging backend only and zero production records, confirmed through authorized read-only evidence. Do not issue a production query with staging credentials.
- LRX-11.2: If any production binding exists, stop before payment and report the exact offending setting/request plus owner; shared setting changes require Adi's approval.

Automation: `LRX-11`, origin guard and environment inventory. Current HTML production API reference blocks this journey.

## LRX-12 — appointment classification

Role: doctor, Ops. Preconditions: sample date, both source tables, duplicate canonical appointment, each classification and >2 doctor accounts.

- LRX-12.1: Filter each class (Unqualified, Weight Loss Program/Initial, Follow-up, Lab Result Consultation), doctor and date in both portals. Expect consistent classification and matching rows.
- LRX-12.2: Compare dashboard totals to independently queried canonical sample-day count. Expect duplicate across Rx/QuickWLP counted once; no missing or extra appointments. Include NOT_ELIGIBLE/INELIGIBLE source mapping.

Automation: `LRX-12`; totals must be real readbacks, not fixture-declared successes.

## LRX-13 — notes and unified timeline

Role: doctor. Preconditions: >100 notes, four stores, editable note/history and follow-up appointment.

- LRX-13.1: Save from chart, chat, task, hub and schedule cards; reload each. Expect immediate persistence, all older notes visible/paged, no draft/state snap-back, current server notes rather than stale chat seed.
- LRX-13.2: Complete follow-up with existing metadata and repeated/empty fields. Expect merge and retention of earlier text; full chronological timeline labelled by all four sources.
- LRX-13.3: Edit, inspect author/time and previous versions; fail save and inspect rollback. Expect append-only history; no cross-patient household note leakage.
- LRX-13.4: When Samah supplies 2–3 IDs, review under separate explicit real-case authorization and record recoverable/restored notes. Not blocking feature preparation; no fabricated recovered history. Those IDs are absent and no real recovery is run here.

Automation: `LRX-13`; six isolated notes tests (five real SQL/service regressions and one Playwright React/backend journey) already executable. Local pass does not close hosted or historical recovery checks.

## LRX-14 — treating-doctor routing

Role: patient, Dr Marwa-equivalent, Dr Sami-equivalent and third synthetic doctor. Preconditions: latest treating-doctor candidates in all four sources, unknown-doctor fixture.

- LRX-14.1: Purchase for returning Marwa patient, open her queue/history. Expect latest treating doctor; unknown routes to Sami.
- LRX-14.2: Open Sami/third queues and direct cross-doctor API. Expect own queue only, unauthorized access denied, no two-account limitation. Verify notification intents locally with delivery disabled.
- LRX-14.3: Consume existing authorized read-only live-view/doctor-ID confirmation evidence from routing owner; never infer the live identifier or inspect production here.

Automation: `LRX-14`; live-view evidence is a separate prerequisite owned by the routing task.

## LRX-15 — amend until dispatch

Role: authorized clinician, Ops; negative unauthorized account. Preconditions: paid pre-dispatch and dispatched prescriptions, independent ERX golden.

- LRX-15.1: Amend paid pre-dispatch medication/items with mandatory reason. Expect authorization, actor/time, replacement chain and regenerated ERX PDF. Empty reason and unauthorized clinician must fail.
- LRX-15.2: Issue DIRECT prescription/add items without follow-up. Expect no new appointment and always-visible current/older PDFs in chart.
- LRX-15.3: Attempt UI and server edit after dispatch. Expect durable rejection and unchanged prescription.
- LRX-15.4: Change paid amount. Expect Ops alert, zero automatic charges/refunds and retained old PDF/version history.

Automation: `LRX-15`, ERX pixel assertion and amendment audit/count readbacks. Existing prescription unit tests are supplementary only.

## LRX-16 — 14 December root-cause proof

Role: engineer, artifact review only. Preconditions: existing sanitized server logs, payment gateway records, telemetry/query results and repair plan from investigation owner.

- LRX-16.1: Read redacted artifacts; trace successful payment to failed patient-chart approval. Expect linked member could not be found, four anonymized affected aliases, weight-loss Direct Purchase scope, lab exclusion, patient-linking fix recommendation and no data changes during investigation.
- LRX-16.2: Confirm proof includes actual log excerpts/query results with provenance and all patient/payment details removed. Missing historical artifacts remain blocked. Never recreate logs or query real records to make this test green.

Automation: `LRX-16` parses and asserts the supplied redacted evidence; this task's historical completion is not re-certified without its artifacts.

## Cross-cutting sign-off checks

`SAFE-01` / safety baseline: production/unknown targets, hostname confusion, credentials in URLs, cross-origin paths and undeclared origins refused. `SAFE-02`: runtime/dataset/provider test isolation reviewed and unexpired; fixtures synthetic, notifications blocked server and browser, no real dispatch/approval/charge/message. `SAFE-03`: no dispatch before valid retrievable prescription/doctor approval, rejected lock, role authorization and unified patient identity across household controls. `SAFE-04`: idempotency, fresh readback, no retry after uncertainty, audit actor/time and version retention. `SAFE-05`: screenshots synthetic and retrievable, video off, no trace/auth state, tokens/headers/private data absent from logs and proof. `SAFE-06`: all sixteen task results visible; any incomplete, failed or blocked task fails final run. `SAFE-07`: matching SHAs and all required CI/review policies on latest PR commit before merge; dev only, no main/release/held-PR changes. Manual prerequisites and evidence gates remain open until their owners provide proof, even when automated subsets pass.
