# Lifestyle RX prescription edits — local proof

Status: In progress. No production deployment. Do not mark Done or In production.

Source: https://app.notion.com/p/4452ef154ee781fe9f41c8884540e8be
PDF dependency: https://app.notion.com/p/4452ef154ee781aeab66d26e81c081ef

Implemented: dispatch-based amendment eligibility across care-plan, QuickWLP and DIRECT prescriptions; mandatory amendment/direct-issue reasons; actor/time audit and immutable version links; transfer of the unique active paid-order pointer with historical binding retained; nonpayable paid replacements and no automatic charge/refund; an additive database dispatch guard; read-only Ops price-change alert; direct issuance/additions from the patient file; all prescription records retained in the full patient chart. Existing checkout/withdrawal and pharmacy approval gates remain enforced.

Local verification:
- Focused amendment unit tests: 18 passed.
- Prescribe/amend/withdraw/checkout PostgreSQL and HTTP regressions: 293 passed, 1 existing conditional browser/provider QA test unrun (requires PRESCRIPTION_BROWSER_QA_URL); 294 total.
- Shipment/dispense/approval-evidence regressions: 82 passed.
- Doctor portal: 111 passed; development build passed.
- Ops portal: 390 passed; Next build passed.
- Backend typecheck passed.
- Paired browser journey: four automated journey checks passed using actual doctor components, actual protected backend routes, isolated PostgreSQL and the actual Ops alert component. Eight screenshots, no video. The PDF-opening portion is blocked, so only three of the four task usage criteria are complete; the paid-edit criterion is partial.

Isolation: fresh disposable localhost PostgreSQL database, synthetic fixtures only, process environment stripped of service credentials, backend nonloopback sockets blocked, browser external hosts blocked, local test middleware supplies a synthetic clinician and an authenticated synthetic Ops actor. The dispatch fixture changes only its own synthetic order. No shared staging dataset, real provider, real patient or production endpoint was exercised.

Proof files: /workspace/lrx-usage-videos/lrx-rx-edits/ . A separate artifact-only branch proof/lrx-rx-edits in unitedadi/doctor-dashboard will hold the synthetic screenshots and sanitized verification logs; no proof PR.

Screenshots:
1. 01-paid-before-dispatch.png — paid prescriptions in the patient file with editing available.
2. 02-clinician-edit-with-reason.png — paid original, corrected instructions and required clinical reason.
3. 03-paid-edit-saved.png — successful replacement confirmation.
4. 04-patient-file-retains-versions.png — superseded and current clinical versions in the same patient record.
5. 05-new-prescription-without-followup.png — DIRECT issuance with a required reason.
6. 06-independent-prescription-saved.png — successful independent prescription, no consultation created.
7. 07-ops-price-change-alert.png — actual Ops alert component reads the backend price difference, clinician, time and reason; no automatic financial action.
8. 08-dispatched-edit-blocked.png — editing locked after the synthetic order becomes DISPENSED; the actual amendment endpoint also returns 409.

Outstanding:
- The parallel ERX PDF implementation was not present in the inspected dev/open PRs. Reuse its renderer, document store and authorized download routes; regenerate each clinical replacement and prove earlier/new PDFs open from the patient file. No substitute template or fake PDF is claimed.
- Hosted Doctor and Ops staging proof remains required once provisioned. These screenshots show local component harnesses, not deployed portal sign-in or complete Ops portal navigation.
- Paid price or basket differences intentionally hold dispatch for manual Ops reconciliation. This change neither charges/refunds nor adds a financial reconciliation action.
- PR CI and required checks must pass before merge. Portal targets: deployment-disabled staging/lifestyle-rx; backend: dev. No main, production release pipeline or held PR changes.

Reproduce locally after the RealBackend Dev/test bootstrap in its README:
```
# Use a separate, empty, owned synthetic regression database and remove all provider credentials.
# The non-egress preload is required. Never substitute a shared service.
RX_EDITS_UI_REPO=/path/to/doctor-dashboard RX_EDITS_OPS_REPO=/path/to/dardoc-ops-portal RX_EDITS_PROOF_DIR=/workspace/lrx-usage-videos/lrx-rx-edits PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium \
  node --require ./scripts/devtest/no-egress.cjs ./node_modules/vitest/vitest.mjs run test/doctorDashboardPrescriptions.test.ts -t 'paired synthetic prescription edit usage'
```
The runner needs APP_ENV=local, NODE_ENV=test and localhost PG settings for a disposable database initialized with repository migrations. It refuses using any real account through the fixture setup; the local test middleware is not mounted by the production server.
