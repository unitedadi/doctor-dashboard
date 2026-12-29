# Lifestyle RX prescription edits — isolated local qualification

Status: In progress. Development implementation is complete; hosted Doctor/Ops staging qualification remains required before Done. No production release.

Source: https://app.notion.com/p/4452ef154ee781fe9f41c8884540e8be

## Implementation

Clinicians can correct paid and unpaid prescriptions until dispatch through care-plan, QuickWLP and DIRECT paths. Reasons and actor/time audit are required. Original snapshots and replacement links remain immutable. DIRECT issuance/additions require no new consultation. Paid replacements cannot create another checkout. Paid price differences are visible in Pharmacy Ops and hold dispatch for manual reconciliation, with no automatic charge/refund. The original pharmacy approval gate is retained.

The published ERX template from backend PR 9105 and Doctor PR 42 is reused. Both original and replacement PDFs are stored atomically before amendment commits, never overwritten, and remain available through authenticated patient-file downloads. Missing clinician signing configuration fails closed. Before a later production release, configure each clinician's approved ERX signing profile using the dependency's runbook; this task does not create real profiles.

## PRs and environment

- Backend: https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend/pullrequest/9110 → dev.
- Doctor: https://github.com/unitedadi/doctor-dashboard/pull/44 → staging/lifestyle-rx.
- Ops: https://github.com/unitedadi/dardoc-ops-portal/pull/146 → staging/lifestyle-rx.

The portal targets and feature/proof branches have Vercel deployment disabled. Backend dev triggers Fast Dev; production pipelines have no automatic trigger. Required CI/policies must pass before completion. No production release or held PR changes are included.

All remaining tests use isolated synthetic PostgreSQL only. The full usage journey signs into the real Doctor and Ops portals, uses the actual local backend, and creates a fresh disposable database from the local schema-only template. It uses only made-up engineer_dev_ records, strict loopback-only dev-test authentication and blocked nonloopback backend/browser egress. Production Clerk and backend clinical authentication remain unchanged. No HTTP/API mocks are used by the acceptance journey. The database is dropped on exit; provider credentials are removed from child process environments.

## Results

| Verification | Result |
| --- | --- |
| Amendment policy unit | 18 passed |
| Prescribing/amend/withdraw/checkout regression | 293 passed; 1 existing optional payment-provider/browser QA conditional test skipped because an isolated provider URL is unavailable |
| Shipment and doctor-approval/routing regression | 82 passed (47 + 35) |
| ERX template/atomic approval | 20 passed |
| Exact dispatch-guard inventory | 26 passed |
| Backend local sign-in/environment policy | 11 passed |
| Doctor portal | 112 passed; development build passed |
| Ops portal | 393 passed; Next build passed |
| Ops strict local auth policy | 1 test covering 8 unsafe configurations passed |
| Signed-in real-portal usage | 4/4 acceptance checks passed; 12 screenshots; 5 immutable PDFs |
| Backend typecheck | Passed |

Usage readback proves unchanged paid order totals, zero payment records/automatic charges/refunds, no additional follow-up, persisted DISPENSED, and all five PDFs. Earlier/current authenticated PDF bytes match stored SHA256 hashes; the earlier hash stays unchanged. Screenshots explicitly label offline PDF rendering of the bytes actually opened by the portal; they do not claim native headless viewer rendering.

## Transferable proof

Artifact-only branch: https://github.com/unitedadi/doctor-dashboard/tree/proof/lrx-rx-edits . It contains synthetic screenshots and sanitized logs only, with no PR. Screenshots are also at `/workspace/lrx-usage-videos/lrx-rx-edits/`. No video was recorded, per Aditya's override. CI run IDs and final completion status are reported with the PR results; the latest proof refresh changes screenshots only, per request.

- signed-01-doctor-signed-in.png: Doctor signed in through the guarded local test login.
- signed-02-patient-file.png: Patient file shows paid prescriptions and edit controls.
- signed-03-paid-edit-with-reason.png: Paid correction form with instructions and required reason.
- signed-04-paid-edit-saved.png: Paid replacement saved.
- signed-05-version-history.png: Current and earlier versions retained in one patient file.
- signed-06-direct-issue-without-followup.png: DIRECT prescription with reason, without another follow-up.
- signed-07-direct-issue-saved.png: Independent prescription successfully issued.
- signed-08-ops-price-alert.png: Signed-in Ops sees AED 100 price difference, clinician, reason and time.
- signed-09-ops-dispatched.png: Normal Ops Dispense action persisted DISPENSED.
- signed-10-doctor-dispatched-lock.png: Doctor patient file shows dispatched editing lock and retained PDFs.
- signed-pdf-earlier-version-open.png: Earlier immutable ERX PDF opened through authenticated portal; labelled offline rendering.
- signed-pdf-updated-version-open.png: Updated immutable ERX PDF opened through authenticated portal; labelled offline rendering.

## Reproduce

Use the existing Lifestyle RX local setup READMEs, the owned synthetic Docker database label, and both portal checkouts based on staging/lifestyle-rx. Strip service credentials. The runner prepares the normal runtime-owned manifest schema and guards its own database lifecycle.

```sh
RX_EDITS_UI_REPO=/path/to/doctor-dashboard RX_EDITS_OPS_REPO=/path/to/dardoc-ops-portal RX_EDITS_PROOF_DIR=/workspace/lrx-usage-videos/lrx-rx-edits node scripts/devtest/rx-edits-portals.mjs
```

Hosted portal staging is unavailable and unproven. Keep the task In progress and In production false until the same signed-in journeys also pass there. The optional external payment-provider browser QA is not part of the local four-criterion usage proof and remains unrun.

## Visible-proof corrections

The original-prescription sidebar now stacks original and replacement cards with wrapping headers, removing narrow-column collisions. Patient-details errors were isolated-fixture gaps: the PostgreSQL-only copy did not implement the directory member-list read and lacked a birth date. The strict local adapter now reads only owned engineer_dev_ PostgreSQL identities, and the synthetic fixture is complete. Production directory/authentication paths are unchanged. The full signed-in journey was rerun 4/4, with explicit assertions for no demographic error and no summary overlap.

Ops PR 146 keeps staging/lifestyle-rx as instructed. It integrates PR 148’s exact read-only PrescriptionDocuments component and API reader from its dev-specific commit a71d3e9, while preserving staging’s existing prescription verification actions. The same journey retrieves the generated PDF through the Ops proxy and matches its immutable stored hash. No wholesale merge from stale Ops dev is used. The latest proof-branch commit updates PNG screenshots only.
