# Preparation results, 29 December 2026

Final acceptance is **not run** and no task is certified complete. Backend source: `542b9656a61552b5aab630501e4c789af37eed1a` (dev at checkout); Doctor Portal: `4fe3922ed3c5b8cc6d416c5aa722c415f1b8e258` (`staging/lifestyle-rx`). The new verification files are on the feature PR; exact PR-head rerun and CI metadata are published with the proof branch. Underlying product source was not changed.

43/43 isolated baseline tests passed: 12 target/safety, 21 existing Direct Purchase SQL/service, 6 synthetic sign-in and 4 Stripe environment. 6/6 notes tests passed: five real service/SQL regressions and one browser React/backend journey, five saves, 114 retained entries, twelve screenshots. 6/6 existing payment-simulator tests passed (AED99 fixtures; not the required AED149 provider billing proof). No skips. The first default Vitest attempt failed in database setup because localhost PostgreSQL was absent; no assertions ran in that attempt. The explicit isolated config resolved that tooling blocker without changing assertions or global setup.

The preparation inventory exits 1 with **16 BLOCKED / 0 PASS / 0 FAIL** because no qualified hosted runtime/fixtures were supplied. Future feature assertions are implemented in the browser journeys; hosted selectors, synthetic deep links and readback bindings still need qualification against actual staged portals. No mock success response is accepted as hosted evidence. The independent baseline does not make these tasks pass.

| Task | Hosted E2E | Current local proof / blocker |
|---|---|---|
| 1 Paid patient link | BLOCKED | Existing 21-test Direct Purchase SQL/service subset passes; no new hosted purchase or four-real-order proof inspected |
| 2 Environment | BLOCKED | Public health/config inspection completed; full role portals/runtime isolation missing |
| 3 Old Ops links | BLOCKED | Dedicated Ops staging/source link inventory and fixtures missing |
| 4 Verification tools | BLOCKED | Real doctor notes browser subset passes; full role sign-in and Ops/pharmacist unproven |
| 5 Checkout retries | BLOCKED | Synthetic simulator passes; actual three-provider UI/backend proof missing |
| 6 Membership | BLOCKED | Simulator skip/resume/retry behavior passes; actual AED149 Stripe test invoices/portal proof missing |
| 7 Lab PDFs | BLOCKED | Portal identities, synthetic upload fixture and hosted backend qualification missing |
| 8 Review/DOB/matching | BLOCKED | Service baseline subset only; remaining action UI, audit and matching journeys not run |
| 9 Pharmacy lock | BLOCKED | Existing release-gate SQL/service subset passes; pharmacist UI/dispatch E2E unproven |
| 10 ERX/handoff | BLOCKED | Visibility service subset only; sample/reference golden absent and hosted pharmacist unavailable |
| 11 Storefront isolation | BLOCKED / unsafe configuration found | `window.ENV.BASE_API_URL` is `https://api.dardoc.com/`; no purchase submitted |
| 12 Classification | BLOCKED | Staging portals and independent canonical sample-day readbacks missing |
| 13 Notes/timeline | BLOCKED | 6/6 isolated real SQL + React/backend journey passes; hosted proof and Samah examples absent |
| 14 Doctor routing | BLOCKED | Three staged doctor accounts, history fixtures and authorized routing evidence missing |
| 15 Prescription edits | BLOCKED | Hosted paid/dispatched fixtures, audit readbacks and ERX golden missing |
| 16 14 Dec cause | BLOCKED | Existing redacted log/query/repair artifacts not supplied; no production investigation performed |

Backend staging `/health`: HTTP 200, SHA `2af6089b2798de7d20b1e069e84c523cd566b993`; runtime/database/egress/payment isolation unknown. Checkout-dev: HTTP 200, not qualified for writes. Storefront: HTTP 200, explicit production API setting above. No shared setting changed. Dedicated Doctor/Ops/pharmacy sites, role accounts/test customer phones and test payment details: Adi. Storefront binding: Engineer, with Adi approval required for shared settings.

Proof is copied to `/workspace/lrx-final-check/` and published separately in `unitedadi/doctor-dashboard`, `proof/lrx-final-check`, `docs/proof/lrx-final-check/`. Files: `results.json`, `test-summary.json`, `environment-results.json`, `attempts.json`, `local-browser-results.json`, sanitized payment log, and twelve PNGs: `full-saved`, `full-oldest-after-refresh`, `task-saved`, `task-oldest-after-refresh`, `hub-saved`, `hub-oldest-after-refresh`, `appointment-saved`, `appointment-oldest-after-refresh`, `chat-saved`, `chat-oldest-after-refresh`, `after-followup-completion`, `chat-fresh-history`. No video, private records, headers, tokens or auth state are included.

Full checklist and repeatable final-run gates: [the full checklist](https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend?path=/docs/acceptance/lifestyle-rx/README.md&version=GBdev). Production/release controls, held PR 9052 and Notion were untouched. No messages, real patient mutations, approvals, prescribing, dispensing or payments occurred.

PR: https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend/pullrequest/9089

Tested PR source SHA: `74bf40b7af9bd2ef5c2faff4e9cc37ed7152dad6`. Local reruns: baseline 43/43, notes 6/6, backend typecheck PASS. Automatic CI 24117 (definition 103) was in progress at initial publication; see `ci-status.json` for final observed policy status.

## Final observed PR and CI state

PR 9089 is completed into dev; merge SHA `69bfc4e5fbb8ad64138fe9068f3c36f1eb16dcc8`. Required policy approved. Admission CI 24117, definition 103, succeeded for PR merge snapshot `b98d5e07a0460755f65c3db44702ab6f708a28e5`; it is not full test CI. No automatic Fast Dev run for merge SHA 69bfc4e was observed at the final check. Prior run 24115 succeeded for prior dev SHA `38b6751be7d323fb97b7c25eaf8c8a466007d758`; it does not qualify this merge. Pipeline 93 is enabled; no manual run was queued. Public staging health returned that same prior SHA, healthy, and does not match the new merge. No new deployment is claimed. Final acceptance remains NOT RUN.

Local test source is `74bf40b7af9bd2ef5c2faff4e9cc37ed7152dad6`; the doctor source is `4fe3922ed3c5b8cc6d416c5aa722c415f1b8e258`. The initial staging health observation was `2af6089b2798de7d20b1e069e84c523cd566b993`; the final observation is recorded separately in staging-health.json.

Screenshot files (all synthetic, all PNG):

- `after-followup-completion.png`
- `appointment-oldest-after-refresh.png`
- `appointment-saved.png`
- `chat-fresh-history.png`
- `chat-oldest-after-refresh.png`
- `chat-saved.png`
- `full-oldest-after-refresh.png`
- `full-saved.png`
- `hub-oldest-after-refresh.png`
- `hub-saved.png`
- `task-oldest-after-refresh.png`
- `task-saved.png`
