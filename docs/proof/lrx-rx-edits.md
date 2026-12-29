# Lifestyle RX prescription edits proof

Status: In progress. No production release. Hosted staging qualification remains required before Done.

Source: https://app.notion.com/p/4452ef154ee781fe9f41c8884540e8be

Implemented dispatch-based paid/unpaid amendment eligibility, required reasons and actor/time audit, immutable version links and stored ERX PDFs, DIRECT issuance/additions without a consultation, and visible paid-price-change alerts in Pharmacy Ops. Financial reconciliation is manual; no automatic charge/refund. Existing clinician authentication and pharmacy approval gates remain enforced.

Reused published ERX work from RealBackend PR 9105 and Doctor PR 42; no parallel template. Each replacement and original has an immutable stored PDF. Local tests compare authenticated downloads with database hashes.

Verified locally on isolated synthetic PostgreSQL only: 18 amendment unit tests; 293 prescribing/amend/withdraw/checkout regression passes, one existing provider/browser QA test conditional on an unavailable isolated provider URL; 20 ERX tests; 82 shipment/approval regressions. Doctor portal 112 tests and development build passed. Ops portal verification and the complete signed-in journey are being finalized.

The signed-in journey uses the real Doctor Vite portal, real Ops Next portal, real guarded local backend, a fresh disposable PostgreSQL database, and made-up engineer_dev_ records only. It opens both PDF versions from the patient file and checks stored hashes, issues without another appointment, checks the Ops alert, and exercises normal Ops dispatch followed by the Doctor lock. No HTTP mocks, production endpoints or real patients. Production authentication remains unchanged; strict loopback-only dev-test sign-in is reused from the existing Lifestyle RX setup.

Screenshots and sanitized results: /workspace/lrx-usage-videos/lrx-rx-edits/. Final transferable proof will be on the artifact-only proof/lrx-rx-edits branch in unitedadi/doctor-dashboard, without a PR. No video.

Reproduce with both portal checkouts based on staging/lifestyle-rx, owned Docker PostgreSQL bootstrap from the Lifestyle RX local README, and environment stripped of service credentials:

```sh
RX_EDITS_UI_REPO=/path/to/doctor-dashboard RX_EDITS_OPS_REPO=/path/to/dardoc-ops-portal RX_EDITS_PROOF_DIR=/workspace/lrx-usage-videos/lrx-rx-edits node scripts/devtest/rx-edits-portals.mjs
```

The runner validates the synthetic Docker label, creates its own database from the schema-only template, uses the non-egress preload, and drops its database afterward. All remaining tests use the isolated test copy; shared Dev database access is not used.

Portal PRs target deployment-disabled staging/lifestyle-rx; backend targets dev (Fast Dev only). Production pipelines are manual and out of scope. Required CI/policies must pass before completion. Hosted Doctor/Ops staging proof remains blocked until staging exists, so this task stays In progress.
