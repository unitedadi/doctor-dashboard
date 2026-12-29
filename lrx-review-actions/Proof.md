# Lifestyle RX review actions — screenshot-only local proof

Status: In progress. No production or hosted Dev database was used. Hosted staging is still required before Done.

Implementation PRs:
- https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend/pullrequest/9103
- https://github.com/unitedadi/doctor-dashboard/pull/41
- https://github.com/unitedadi/dardoc-ops-portal/pull/147

Current local proof: 28/28 browser checkpoints; 28 PNG screenshots; no video. See usage-results.json.
The real Doctor Portal action and Ops follow-up components run against real backend review routes with disposable in-memory PostgreSQL and a synthetic directory. Paid orders are simulated; no gateway or messaging provider is contacted. The patient purchase and chart identity reads are harness seams, not a hosted full-portal sign-in or production chart qualification.

The journey covers four doctor decisions, inline DOB, question and answer, callback creation/completion, returning-patient matching, no/ambiguous-match holds, explicit Ops patient-link verification and pharmacy rejection blocking.

Unit/API checks: backend focused 70/70; Doctor Portal 123/123; Ops 375/375. Native purchase/pharmacy 74/74; WhatsApp intake 20/20; physician routing 36/36; routing regression 66/66. Configuration suites overlap; do not sum these as unique tests.

All 11 Rx configurations now pass: 923/923 test executions. Companion/background: 85/85; phone/notification: 19/19. Active-behavior journeys now explicitly set and restore ACTIVE instead of inheriting a default; the phone fixture includes the current subscription-access view, invite identity and booking-note schema. Product OFF/SHADOW, membership gates, rollback and replay assertions remain unchanged. Sanitized test names and exact current counts are in test-results.sanitized.json. No tests or checks have been disabled.

All databases are task-owned, isolated local copies with made-up data. Backend/browser external networking is blocked in the usage journey. No patient, staff, WhatsApp, email or Slack messages were sent. All three implementation PRs remain open together. The RealBackend dev merge automatically triggers Fast Dev and its hosted application-credential migrations; no merge or release was triggered under the latest no-hosted-Dev-database/no-release instruction.

CI at this publication: RealBackend required normal admission build 24161 passed for source 436b5cc48423895b1e602308f480cc5560f08f19; full deployment qualification was not triggered. Doctor Portal CI 52513810545 and 52513810538 passed. Ops CI 52514081310 passed. All current required PR checks are green. These are updated when final checks complete.

Proof branch contains only synthetic screenshots and sanitized test/proof logs, with no source, secrets, real data or inherited videos.
