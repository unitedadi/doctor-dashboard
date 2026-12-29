# PR 9065 patient-linking usage proof — local synthetic copy

This is isolated usage evidence, not shared Dev or release qualification. All six scenarios pass. Separate job `lrx9065s4` completed only the three positive UAE scenario 4 variants with the explicitly approved made-up mobile. Scenarios 1, 2, 3, 5 and 6 and the earlier scenario 4 checks are preserved; they were not rerun.

## Code

- RealBackend `dev`: `c5f63a1fbaa0282dd476881b1b83dc5f861735a5`, resolved from remote dev before checkout.
- [PR 9065](https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend/pullrequest/9065), merge `8df311cb0e3e2b78f732a81b5c58334c5f168687`, is an ancestor. The candidate/name/mobile/directory matching block is byte-identical to that merge.
- Later related commits `441e746d9801ea51dd631ade582133556652204f` (cart encoding/preserved clinician evidence) and `3dbb1e3987f89b92b577156d09a77b3de7aa9799` (release approval/rejected purchases) changed adjacent review code, not the matching block. No matching, phone, directory or order-writer source was modified for this proof. See `code-tested.json`.
- Doctor UI: `staging/lifestyle-rx`, revision recorded in `code-tested.json`. Existing notes/appt-types evidence on this proof branch is unchanged.

## Environment and boundaries

Rebuilt the README's existing `scripts/devtest/bootstrap.py`, `seed.mjs`, `server.mjs`, `environment.mjs` and `no-egress.cjs` approach because the earlier thread's running harness was absent. Node 24 and locked npm dependencies; owned PostgreSQL 16 container on loopback 55432, database `lifestyle_rx_synthetic_portals`. Bootstrap migrates a disposable intermediate database, copies schema only, drops the intermediate database and seeds invented fixtures. No external data was read or copied.

Owned MongoDB 7 on loopback 57017, database `lifestyle_rx_synthetic_directory`. Actual `customerDirectory.listDirectoryMemberOptions` queried the Mongo patients collection; PostgreSQL held the matching operational profiles. Neither directory, chart, SQL, checkout handler nor payment capture was mocked. The doctor chart API and the real doctor frontend were exercised.

The existing dev-only sign-in issued an in-memory 15-minute session for **Dr. Engineer Test (dev)** / `engineer_dev_doctor`. `DEVTEST_SIGN_IN_SECRET`, the local staff key and the synthetic webhook signing key were generated in memory. Checkout used the backend's real staff-authenticated API path with the ephemeral local staff key; doctor reads/UI used the dev-test doctor session. No Clerk or hosted login was used. Unsigned doctor read returned 401.

API process received only an explicit safe environment and local database settings. No shared/provider credentials entered it. The existing socket preload refuses nonloopback sockets; the browser aborts nonloopback requests. Background services are disabled. The custom local wrapper processes only `FULFILL_PAID_VERTICAL_ORDER_V2` through the real job handler; provider, notification, Xero and financial dispatch jobs are not run. No provider API is contacted. See `safety.json`, `runtime-summary.json` and `cleanup.json` for observed checks and cleanup.

Payment mode is the backend's existing `NODE_ENV=test` session fixture, followed by a generated, HMAC-signed synthetic Adyen notification posted over real HTTP to the real webhook handler. It proves local order/payment/link/review persistence, not real Adyen integration. There are no external charges or messages. No production, shared Dev, api-staging, investigation service, real patient, release pipeline or held PR was accessed or changed. No merge or release occurred.

## Intended matching and review behavior

Names use NFC, trim, whitespace collapse and lowercase. Both phones must parse as valid E.164 and be equal; local numbers default to AE. Spaces/dashes/parentheses are handled by the existing phone parser. Invalid numbers return null and never match. A unique eligible profile must also exist under the same customer/member identity in the real chart directory. No match or ambiguity keeps the pending member; payment replay must not backfill it.

Linking occurs in new-order creation, before payment. Payment then produces `PAID`; the real paid-order worker promotes a linked `NOT_SUBMITTED` review to `DOCTOR_REVIEW_REQUIRED`, version 2, with one `DOCTOR_REVIEW_REQUIRED` audit event. Unresolved orders remain `NOT_SUBMITTED`, version 1, with null patient and `intake_pending=true`.

There is no dedicated ambiguity flag in this implementation. The review flag is the existing paid pending-intake row in `app.doctor_purchase_review_inbox`; ambiguous/no-match orders have exactly one such row. Its category resolves to `purchase_intake` / Patient details needed. The current routing view owns these reviews under a fixed doctor identifier; that policy was left intact. Consequently Engineer's UI does not display those review tasks. The linked patient's paid order is visible in Engineer's chart and is captured in the screenshots.

## Results and file index

For every executed case: checkout POST returned **201**, payment webhook POST **200**, duplicate webhook **200**, keyed checkout replay **201** with the same order ID, and authenticated chart GET **200**. The keyed replay returns its original cached response; database readback establishes the current PAID state.

| Requested scenario | Result | Observed link / review | Evidence prefix |
|---|---|---|---|
| 1. Unique normalized name + mobile | PASS | Correct chart patient; intake false; DOCTOR_REVIEW_REQUIRED v2; one routing event | `s1` |
| 2. Same mobile, different name | PASS | Null patient; intake true; NOT_SUBMITTED v1; one pending-intake inbox row, no routing event | `s2` |
| 3. Two matching chart members | PASS | Neither linked; same pending-intake review state, one inbox row | `s3` |
| 4. Phone formats | PASS | Earlier separator/invalid checks preserved; all three positive UAE variants link, PAID, intake false, DOCTOR_REVIEW_REQUIRED v2; replays stable | Earlier prefixes plus `s4-uae/s4-uae-local`, `s4-uae/s4-uae-spaces`, `s4-uae/s4-uae-reverse` |
| 5. No matching member | PASS | Null patient, pending intake; link/review state unchanged by payment | `s5` |
| 6. Payment and keyed-create replay | PASS | One order/member/payment/dedupe row per case; same patient, review version, inbox count and audit rows | Each prefix's replay files; `results.json` |

Each prefix has:

- `<prefix>-create.http.json`, `-payment.http.json`, `-payment-replay.http.json`, `-create-replay.http.json`, `-doctor-chart.http.json`: method/path, sanitized request body, response status/body. Headers and session material are omitted/redacted.
- `<prefix>.before.json`, `.after-create.json`, `.after-payment.json`, `.after-replay.json`: isolated PostgreSQL order/member/item/review/audit/inbox/payment/dedupe/profile records and Mongo chart members.

Additional files: `results.json` assertion index; `usage.log` sanitized execution output; `code-tested.json`; `doctor-sign-in.http.json`; `doctor-unsigned.http.json`; `doctor-inbox.http.json`; `doctor-patient-hub.png`, `doctor-linked-patient-chart-top.png`, `doctor-linked-patient-chart.png`; `safety.json`; `runtime-summary.json`; `cleanup.json`. Reusable local-only harness files are included under `harness/`.

## Attempts and limits

`attempts/fixture-nonfulfillment/` preserves pilot evidence, not final passing results. A reserved UK mobile was rejected by this version of libphonenumber; a consultation fixture initially lacked track enrollment; an incorrectly nonfulfillment SKU caused payment 500 `vertical_order_items_missing`; a second subscription in one household violated its uniqueness constraint. These were harness/fixture problems. Final fixtures use one household subscription, proper track enrollment, reserved North American 202-555-01xx numbers and a fulfillment SKU. Application code and guards were not weakened. Owned stores were recreated; no shared record was reset.

No defect in PR 9065 was demonstrated. No fix PR, CI build, merge or release was needed. The separate scenario 4 completion below closes the positive UAE-format coverage gap.


## Scenario 4 completion — lrx9065s4

See [s4-uae/README.md](s4-uae/README.md) for the three new cases, literal phone provenance, exact HTTP outcomes, environment/safety checks and preserved run-specific harness. All 45 new assertions passed. The same pinned backend SHA and all four recorded source hashes match the earlier run. Original evidence files and other scenario results are preserved.
