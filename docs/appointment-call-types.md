# Appointment call types — local proof and staging hold

Task: https://app.notion.com/p/4452ef154ee781dfb8f2d0099f5519b4

Appointments have one mutually exclusive call type. Ineligible consultation outcomes (`NOT_ELIGIBLE`) or QuickWLP lead outcomes (`INELIGIBLE`) take priority, followed by lab review, follow-up and initial Weight Loss Program. Booking kinds, status and appointment creation remain unchanged.

The stable consultation ID identifies a mirrored appointment across stores. Rx owns the doctor, date and action target. Classification retains evidence from either copy, including mirrors outside the selected date range. Distinct IDs are preserved; there is no patient/time fuzzy matching. The Ops appointment panel is independent of revenue program/model filters and states this explicitly.

## Repeatable verification

- Backend: `npm run test:appointment-calls`. Set `APPOINTMENT_CALL_TEST_PORT` to the owned loopback PostgreSQL fixture port to also exercise the SQL suite. It creates and drops its own disposable database; never use shared credentials.
- Doctor Portal: `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npm run test:call-types`. The real screen uses synthetic intercepted reads; nonlocal requests and operational writes are blocked. Set `CALL_PROOF_DIR` to retain screenshots, videos and result.json.
- Ops Portal: use the existing `.cursor/skills/verify-dardoc-ops-portal` launch and doctor checks, then `drive-call-types.mjs`. Set `VERIFY_PW_CACHE`, `VERIFY_EVIDENCE_DIR` and `VERIFY_BASE_URL` to the existing Playwright cache, evidence directory and local harness URL. It drives the real dashboard and calendar controls with a synthetic read-only backend.

## Proof scope

The sample day is 29 December 2026, Dubai time: four synthetic appointments, one per call type. Doctor proof covers both doctor accounts, each type, doctor/date filters and an empty date. Ops proof covers all four types, manual count from reference rows, doctor/type intersections and an empty date. Screenshots and videos are retained under `/workspace/scratch/call-proof/doctor` and `/workspace/scratch/call-proof/ops`; machine-readable result.json files list the exercised query scopes.

This is local harness proof, not staging or production proof. Doctor and Ops staging sites, staging Clerk sign-in and test accounts are still required. Keep the task In progress and In production unchecked until the same journeys are proven on staging. No pipeline 105 or production release is authorized by this change.
