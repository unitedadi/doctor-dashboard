# Scenario 4 UAE completion — lrx9065s4

PASS: 45/45 assertions across three new cases. Earlier checks were not repeated.

Tested RealBackend `c5f63a1fbaa0282dd476881b1b83dc5f861735a5`; PR 9065 merge `8df311cb0e3e2b78f732a81b5c58334c5f168687` independently confirmed as ancestor. All four matching/order/directory source hashes equal the earlier proof. No application source change, bug, fix PR, CI, merge or release.

Owned fresh PostgreSQL 16 and MongoDB 7, loopback only, disposable schema-only bootstrap and synthetic fixtures. Node 24.22.3, locked npm dependencies. Containers named `lrx9065s4-pg` and `lrx9065s4-mongo`; cleanup completed. The real HTTP checkout, HMAC-signed payment webhook, idempotency replays, Mongo directory and authenticated doctor chart handlers ran. Dev-only sign-in: Dr. Engineer Test; unsigned chart access refused (401). No browser/UI was launched; chart evidence is API JSON, so no screenshot is applicable.

The application socket preload was active and its external-connect refusal probe passed before checkout testing. Explicit safe application environment, no shared/provider credentials, background runtime disabled, only FULFILL_PAID_VERTICAL_ORDER_V2 processed. Financial/Xero/invoice/finalization jobs remained queued and were disposed with the local stores; WhatsApp message count was zero. Provider recipient was absent; no external dispatch occurred. Production, shared Dev, api-staging, investigation services, real patients, held PRs and release pipelines were untouched.

Literal payer phone was inserted without normalization into the synthetic customer profile, which the real checkout path reads via customer_id (as in the recorded harness). It is not a new phone field invented in the checkout request. Each after-create order customer_phone_snapshot preserves the literal value. The member phone is stored literally in both PostgreSQL patient_profiles and Mongo patients before order creation; see each before file. Distinct customer/name/member identities prevent ambiguity.

| Prefix | Stored chart phone | Payer/order phone | Order | Expected = actual patient | Result |
|---|---|---|---|---|---|
| `s4-uae-local` | `+971500000000` | `0500000000` | `DL-W6SDQ` | `engineer_dev_link_s4-uae-local_patient_1` | PASS |
| `s4-uae-spaces` | `+971500000000` | `971 50 000 0000` | `DL-NG1L3` | `engineer_dev_link_s4-uae-spaces_patient_1` | PASS |
| `s4-uae-reverse` | `0500000000` | `+971500000000` | `DL-QJRW0` | `engineer_dev_link_s4-uae-reverse_patient_1` | PASS |

For every case: create 201, payment 200, payment replay 200, keyed create replay 201 (same order), doctor chart 200 (contains patient and order). PAID, correct patient link, intake_pending false, DOCTOR_REVIEW_REQUIRED version 2, one routing event. One payment/dedupe row; complete after-payment and after-replay snapshots are identical.

Each prefix has `-create.http.json`, `-payment.http.json`, `-payment-replay.http.json`, `-create-replay.http.json`, `-doctor-chart.http.json`, `.before.json`, `.after-create.json`, `.after-payment.json`, `.after-replay.json`. Headers/tokens omitted; HMAC/sign-in material redacted. `results.json`, `code-tested.json`, `safety.json`, `runtime-summary.json`, `cleanup.json`, `usage.log` and this directory’s harness files are run-specific. The original `../harness/` remains untouched.

To reproduce: use the pinned source and locked dependencies; copy the two .mjs wrappers and this bootstrap.py into scripts/devtest. Adjust only local paths in run-proof.py. It refuses existing task container names, runs only these three cases, and cleans up in finally. No UI path is set.
