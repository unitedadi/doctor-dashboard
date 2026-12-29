# Lifestyle RX notes: local Proof

Task: https://app.notion.com/p/4452ef154ee781e99f43c99196aef94f
Backend PR: https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend/pullrequest/9072

Status: local implementation and usage proof pass. This task is not Done or In production. Doctor Portal and Ops/Pharmacy have no shared staging; repeat the UI journey on staging when it exists. The Portal main branch serves Vercel production and must remain unmerged under this run's production-release hold.

## Changes

All note surfaces render the complete server timeline with source labels and version history. Task and hub saves update their chart immediately. Schedule mode exposes the notes composer and full timeline. Note refreshes preserve unsaved drafts. Chat always fetches the current server timeline and replaces stale seeded notes while keeping acknowledged saves. Note reconciliation deduplicates by identity and preserves a newly saved note across a stale in-flight chart read.

The backend merges completion JSON and records minimal append-only PostgreSQL history for clinical, Rx, Quick Consult and Ops notes. Earlier consultation text remains directly visible even if a completion reuses the same JSON field. Existing authorization checks remain in place; ambiguous household Ops events without a patient link are excluded.

## Results

- Portal npm test: 108 passed, zero failures/skips.
- Appointment refresh: both doctor workspaces passed polling, focus/reconnect, malformed/outage recovery, request overlap, timeout/retry, selected date isolation and cleanup, without mutations.
- Portal development build and complete backend TypeScript check: passed.
- Backend isolated PostgreSQL suite: 5 passed. The actual-service completion regression fails against original source and passes after the fix.
- Paired local usage: 6 passed (5 backend checks plus the browser journey). It seeds 108 notes, performs five real PostgreSQL note inserts from full chart, task, hub, schedule and chat UI, runs the actual follow-up completion service, and verifies 114 timeline entries after refresh. The earlier consultation text and new completion summary are both present. It checks four source labels, fresh chat reads despite a stale seed, history author/time, and every note beyond old list caps.

The browser uses real React components. A loopback-only test bridge executes the real completion service and PostgreSQL writes/history/timeline queries. External calendar, customer notification, engagement scheduling and prescription reconciliation lookups are mocked; no production account, shared database or delivery provider is used. External font requests are aborted. This proves the notes journey locally, not shared Dev/staging authentication or provider delivery.

## Artifacts

- [Recorded usage video](usage-test.webm)
- [After follow-up completion](after-followup-completion.png)
- [Chart saved note](full-saved.png) and [oldest note after refresh](full-oldest-after-refresh.png)
- [Task save](task-saved.png) and [oldest note after refresh](task-oldest-after-refresh.png)
- [Hub save](hub-saved.png) and [oldest note after refresh](hub-oldest-after-refresh.png)
- [Schedule save](appointment-saved.png) and [oldest note after refresh](appointment-oldest-after-refresh.png)
- [Chat save](chat-saved.png), [oldest note after refresh](chat-oldest-after-refresh.png) and [fresh server notes with history](chat-fresh-history.png)
- [Machine-readable usage results](usage-results.json)
- [Portal test log](portal-tests.txt), [appointment regression log](appointment-refresh.txt), [build log](portal-build.txt), [paired usage log](paired-usage.txt), [backend note tests](backend-note-tests.txt), [original-source failing regression](backend-baseline-regression.txt)

## Repeat

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npm test
PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npm run test:appointments
npm run build:dev
```

From the paired RealBackend checkout, install locked dependencies and run:

```sh
PATIENT_NOTES_UI_REPO=/workspace/doctor-dashboard PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npx vitest run --config vitest.patient-notes-usage.config.ts
```

The standalone `scripts/verify-patient-notes.mjs` can also exercise synthetic API fixtures; its results explicitly state whether actual backend completion was used. The attached proof uses the paired PostgreSQL bridge.

## Outstanding

RealBackend PR/Dev qualification is recorded on its PR. No pipeline 105 or production release is permitted in this run. Portal main merge is held because it would release to production. There is no shared Portal/Ops staging yet. Samah's example IDs have not been supplied; no patient records were read or restored. Recoverability must be investigated only after those IDs arrive and only within authorized non-production scope. This task cannot be marked Done until the remaining staging and example-patient criteria are satisfied.
