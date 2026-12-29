# Isolated Doctor and Ops usage — PASS

Actual local RealBackend, fresh PostgreSQL/Mongo synthetic run databases, actual local portals. No mocked API responses in these usage walks. Database was removed after readback.

- PASS: Dr. Engineer Test (dev) sign-in, Clinical inbox, Synthetic Alex Engineer chart, note save and prescription form (doctor-01 through doctor-05).
- PASS: Engineer Ops Test (dev), pharmacy queue, paid Direct Purchase/emirate/search filters and RX Programs (ops-01 through ops-03).
- PASS: one-month and two-month pause then resume, Paused display, unchanged 31 January period end, four actor-attributed history entries; three months HTTP 400. See pause-readbacks.json and ops-paused/ops-resumed PNGs. Resume boundaries: 2027-02-28 and 2027-03-31 at 09:14:59Z, one second before the usual 09:15 bill.
- PASS: Engineer Pharmacist Test (dev) pharmacy filters; RX Programs denied; pause HTTP 403 and subscription unchanged ACTIVE. See pharmacist-permissions.json.
- PASS: backend 63/63, Doctor 116/116, Ops 418/418, checkout 509/509; typechecks pass. Production-refusal tests remain enabled.
- PASS: five Doctor check scripts, including eight synthetic intake scenarios. No WhatsApp delivered.
- PASS: supplementary existing Dashboard and Nurse Roster drives in ops-regression/ use their own read-only synthetic stub on 3099. They are explicitly separate from the actual-backend usage above. Dashboard AED 7000→1000; Nurse Roster includes zero priority, dated shifts, confirmation/audit and booking-window behavior.

Earlier follow-up completion, 114 retained notes across four sources and multi-profile isolation remain indexed in ../notes/README.md. Earlier four-call-type/manual-count proof is in ../appt-types/README.md. These were local synthetic runs, not shared Dev.

Payment mode: SIMULATION, not genuine Stripe TEST mode. No test key was obtained from Dev, and no live provider is contacted. The earlier simulator boundary mismatch was fixed and has an HTTP regression test (8/8 combined payment/network checks).

New PRs are open and unmerged: [RealBackend 9121](https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend/pullrequest/9121) → dev; [Doctor 45](https://github.com/unitedadi/doctor-dashboard/pull/45), [Ops 151](https://github.com/unitedadi/dardoc-ops-portal/pull/151), [checkout 74](https://github.com/unitedadi/dardoc-checkout/pull/74) → staging/lifestyle-rx; [website 303](https://github.com/unitedadi/dardoc-web-next/pull/303) → lifestyle-rx-staging. All source branches are codex/lrx-isolated-test-copy. No target branch was merged by this re-plan.

## Evidence files

- [doctor-01-sign-in.png](doctor-01-sign-in.png)
- [doctor-02-inbox.png](doctor-02-inbox.png)
- [doctor-03-chart.png](doctor-03-chart.png)
- [doctor-04-notes.png](doctor-04-notes.png)
- [doctor-05-prescriptions.png](doctor-05-prescriptions.png)
- [ops-01-pharmacy.png](ops-01-pharmacy.png)
- [ops-02-direct-purchase.png](ops-02-direct-purchase.png)
- [ops-03-rx-programs.png](ops-03-rx-programs.png)
- [ops-04-subscription-active.png](ops-04-subscription-active.png)
- [ops-paused-1-months.png](ops-paused-1-months.png)
- [ops-paused-2-months.png](ops-paused-2-months.png)
- [ops-regression/dashboard-after-today-2026-12-29T12-31-56-050Z.png](ops-regression/dashboard-after-today-2026-12-29T12-31-56-050Z.png)
- [ops-regression/dashboard-before-2026-12-29T12-31-56-050Z.png](ops-regression/dashboard-before-2026-12-29T12-31-56-050Z.png)
- [ops-regression/dashboard-proof-2026-12-29T12-31-56-050Z.json](ops-regression/dashboard-proof-2026-12-29T12-31-56-050Z.json)
- [ops-regression/nurse-priority-zero.png](ops-regression/nurse-priority-zero.png)
- [ops-regression/nurse-roster-day-dialog-audit-2026-12-29T12-32-08-715Z.png](ops-regression/nurse-roster-day-dialog-audit-2026-12-29T12-32-08-715Z.png)
- [ops-regression/nurse-roster-day-dialog-hours-2026-12-29T12-32-08-715Z.png](ops-regression/nurse-roster-day-dialog-hours-2026-12-29T12-32-08-715Z.png)
- [ops-regression/nurse-roster-day-dialog-review-2026-12-29T12-32-08-715Z.png](ops-regression/nurse-roster-day-dialog-review-2026-12-29T12-32-08-715Z.png)
- [ops-regression/nurse-roster-day-view-2026-12-29T12-32-08-715Z.png](ops-regression/nurse-roster-day-view-2026-12-29T12-32-08-715Z.png)
- [ops-regression/nurse-roster-parity-proof-2026-12-29T12-32-08-715Z.json](ops-regression/nurse-roster-parity-proof-2026-12-29T12-32-08-715Z.json)
- [ops-regression/nurse-roster-week-grid-2026-12-29T12-32-08-715Z.png](ops-regression/nurse-roster-week-grid-2026-12-29T12-32-08-715Z.png)
- [ops-regression/nurse-schedule-redirect-2026-12-29T12-32-08-715Z.png](ops-regression/nurse-schedule-redirect-2026-12-29T12-32-08-715Z.png)
- [ops-resumed-1-months.png](ops-resumed-1-months.png)
- [ops-resumed-2-months.png](ops-resumed-2-months.png)
- [pause-readbacks.json](pause-readbacks.json)
- [pharmacist-01-queue.png](pharmacist-01-queue.png)
- [pharmacist-02-filtered.png](pharmacist-02-filtered.png)
- [pharmacist-03-rx-denied.png](pharmacist-03-rx-denied.png)
- [pharmacist-permissions.json](pharmacist-permissions.json)
