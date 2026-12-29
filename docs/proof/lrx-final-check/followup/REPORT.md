# Lifestyle RX current-source preparation follow-up

Final acceptance is HELD, not run. Dev DB access was withdrawn; every data mutation here used an owned disposable isolated copy and made-up data. No video was recorded. No production release, pipeline 105, held PR change, message, or Notion edit was performed.

Full original checklist: `../checklist/README.md` and related `RUN-REPORT.md`, copied byte-for-byte from merged PR 9089, with hashes in `../checklist/SOURCE.json`. Latest repeatable commands and guard requirements: `CURRENT-LOCAL.md`. Earlier screenshots remain unchanged in the parent proof folder.

## Executed results

**198 PASS, 15 FAIL, 16 BLOCKED** across 229 aggregated task checks. These are scoped checks, not sixteen completed journeys. Exact per-check/environment entries are in `results-by-task.json`.

- Real local app preparation: 23 passed, 13 failed, 16 blocked. The Doctor Portal used its actual synthetic sign-in and actual RealBackend/PostgreSQL. Fresh note save returned 201; completion returned 200; household isolation, retained chronology and all four sources passed. Initial fresh chart readback had 110 notes. Backend sample-day count was six (1/2/2/1), with matching doctor and empty-date filters and one mirrored lab appointment counted once.
- Existing backend SQL/HTTP/helper checks: 51/51. Separate actual PostgreSQL pause/idempotency persistence: 34/34 (30 pause, four Adyen/Tabby/Tamara durable create checks with provider doubles).
- Checkout retry/API checks: 58/58. Storefront staging routing/retry checks: 19/19. These are isolated regression/component tests, not a patient provider-backed hosted purchase.
- Ops membership browser: 5/5 groups, seven screenshots, billing boundary double. One/two month pause, three-month refusal, resume/history, inactive medication-link refusal and renewal-only alternative passed. No link or message was sent.
- Payment/subscription simulator: 6/6; AED99 fixtures, no provider traffic, not AED149 Stripe invoices.
- Current prescription read-model acceptance: one passed / two failed. The current projection exposes no retrievable PDF and marks paid pre-dispatch prescriptions non-amendable; dispatched lock passes. No generated PDF bytes were available after the actual routing/approval dependency, so ERX field checks could not execute. No template or field completeness is claimed.
- Additional notes browser/SQL suite: 6/6, including five overlapping SQL tests and one browser journey across chart/chat/task/hub/schedule. Only the browser journey is added to the aggregate; the five SQL checks are not counted twice. Its isolated bridge retained 114 entries with all sources, refresh and history; this is distinct from the actual full-app sign-in journey.
- Supplemental safety baseline: 48/48, including the stronger final gate; not added to aggregate because 21 tests overlap. Backend typecheck passed. Runner syntax checks passed.

The Ops client harness uses the current real components/layout provider and a documented fixture identity, with GETs on the actual local backend. It is not full Ops Clerk sign-in. Pharmacy queue/review responses are explicitly labelled doubles and no dispatch is performed. The current staged Doctor/Ops branches lack the UI changes locally applied in the earlier proof/lrx-usage; held PRs 36/140 were not applied here.

## Per-task matrix

Counts are PASS/FAIL/BLOCKED. Regression/component passes are partial evidence; no whole-task acceptance is inferred.

| Task | Local integrated P/F/B | Local component P/F/B | Local regression/simulator P/F/B | Hosted/artifact P/F/B |
|---|---|---|---|---|
| 1. Paid order patient linking | 1/0/0 | 0/0/0 | 28/0/0 | 0/0/1 |
| 2. Safe staging environment inventory | 1/0/0 | 0/0/0 | 1/0/0 | 0/0/1 |
| 3. Legacy Ops bookmarks and filters | 0/0/0 | 7/2/0 | 0/0/0 | 0/0/0 |
| 4. Doctor, Ops and pharmacist verification tools | 1/0/1 | 0/0/0 | 0/0/0 | 0/0/0 |
| 5. Payment retries and Ops statuses | 0/0/0 | 0/0/0 | 65/0/0 | 0/0/1 |
| 6. Pause, resume, reactivation and membership | 0/0/0 | 5/0/0 | 32/0/0 | 0/0/1 |
| 7. Immediate lab PDF visibility and task closure | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/1 |
| 8. Review decisions, DOB and unambiguous matching | 0/1/0 | 1/3/0 | 0/0/0 | 0/0/1 |
| 9. Approval and rejected-order pharmacy lock | 0/0/0 | 1/3/0 | 0/0/0 | 0/0/1 |
| 10. Exact ERX PDF and pharmacy handoff | 0/0/1 | 0/0/0 | 6/1/0 | 0/0/1 |
| 11. Storefront → checkout → staging records | 0/0/0 | 0/0/0 | 19/0/0 | 0/0/1 |
| 12. Four appointment types, filters and deduplication | 5/1/0 | 0/1/0 | 12/0/0 | 0/0/1 |
| 13. All notes, history, refresh and unified timeline | 5/0/0 | 1/0/0 | 5/0/0 | 0/0/1 |
| 14. Treating-doctor routing and queue isolation | 1/1/0 | 0/0/0 | 0/0/0 | 0/0/1 |
| 15. Amend paid prescriptions before dispatch | 0/0/0 | 0/0/0 | 1/1/0 | 0/0/1 |
| 16. Sanitized 14 December evidence | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/1 |

## Waiting work and real blockers

Executed review-action and appointment-filter failures retain FAIL and are annotated **WAITING_ON_TASK_8** / **WAITING_ON_TASK_12**. Other current assertion failures: retention bookmarks lose date/owner filters; customer-only legacy bookmark opens a customer page instead of RX programs; the report-free patient chart lacks the expected explicit empty state; pharmacy Dispense is enabled for unapproved/rejected rows and lacks the waiting reason; returning-patient paid review routes to the legacy doctor; PDF visibility and paid prescription amendment eligibility are absent. These belong to their existing feature tasks and were not repaired or weakened here.

BLOCKED is reserved for unavailable safe execution: no qualified hosted roles/dataset/provider/outbound isolation, published Ops source without secure full-portal synthetic sign-in, actual generated PDF dependency, and missing redacted historical incident evidence. No shared Dev DB was queried or seeded. Existing investigation assertions were not fabricated. Full final mode requires all sixteen predecessor usage tests to pass, explicit sign-off and sixteen distinct proof receipts, not merely code on dev.

## Reproducibility and attempts

Source identities are in `sources.json`. Backend product base: `895217310b25c972ea4b86269ab1df3bacc636ca`. Doctor `4fe3922ed3c5b8cc6d416c5aa722c415f1b8e258`; Ops `09f769f0662b51bbf1b880fc0ebcab8180769c2b`; checkout `8171acb20e9c73507f771faaa113c4892a2f1b21`; storefront `6209cb714991279c44a6798dedda5ac19f7b3a2c`. All source branches were read first. Source product code was unchanged by this PR.

Earlier development attempts found fixture-schema/household constraints, a missing child egress preload, a fetch API mismatch, missing bundler/layout provider or Ops actor headers, and a note receipt race/old-marker false positive. These were runner/fixture defects, corrected without product changes. Final persistence uses a unique note and its real successful POST receipt. Legacy comparisons use semantic old-to-new filters. The final clean run used a fresh schema-only database and removed its owned container and both disposable datasets; see `cleanup.json`. Partial/debug attempts are retained locally outside the published final counts.

## PR and CI

Original PR 9089 remains completed: https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend/pullrequest/9089 . It was not completed again. Fresh read-only lookup found automatic **Fast Dev 24118 succeeded** for exact merge `69bfc4e5fbb8ad64138fe9068f3c36f1eb16dcc8`. This corrects the earlier report that no run was yet observed. Later Fast Dev 24123 failed for tested product base `8952173`, and latest observed 24156 failed for `451178f`; these were not retried or repaired. See `ci.json` for full identifiers.

New verification PR: https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend/pullrequest/9107 — **COMPLETED into dev**, merge `a9ea0f923dd8d770321b5fb41e1124db208c0b36`. Source `ec03e024f971ce4b82a08250717d25cc99978d84`. Required admission CI **24159 succeeded** for exact PR merge snapshot `537daadda0c5d169d1b151e557f2f0103e6b31f3`, with approved/unexpired required policy. Earlier 24155 approval expired; the guard stopped before submitting a write. Completion was submitted only once after current approval, then verified by fresh readback. No bypass or manual build was used.

Definition 103 is admission validation, not the full test gate. No automatic Fast Dev 93 run for new merge a9ea0f9 was observed at the final read; no new deployment/runtime qualification is claimed. Old merge 69bfc4e has successful Fast Dev 24118. Later unrelated Fast Dev 24156 is failed on `451178fe6b2de2fe053347df8a90e001ddc05642`. These CI lookups were read-only. Final acceptance remains HELD until all predecessor usage tests pass.

## Artifacts

All PNGs are synthetic; file names and SHA256 hashes are in `screenshots.json`. New screenshot paths include `LRX-03-*.png`, `LRX-08-action-*.png`, `LRX-09-*.png`, `LRX-12-*.png`, `LRX-13-*.png`, `membership/*.png`, and `notes-panels/*.png`. No videos, full DOM dumps, session storage, headers, tokens or provider credentials are published. Results/log files are sanitized and deliberately omit raw patient contents.

Current curated evidence has 43 new synthetic PNGs, plus the original parent screenshots preserved unchanged. All temporary databases and local listeners were removed.
