# Doctor Dashboard Project Memory

Last reviewed: 2026-06-15 14:34 +04

## Purpose

Doctor Dashboard is the DarDoc doctor-facing operations surface. It lets doctors review appointments, open patient charts, use clinical chat, complete consultations, handle refills, review Quick WLP requests, and create Rx care-plan prescriptions.

The business goal is to reduce manual founder/CX intervention by giving doctors and ops users the workflows they need inside the dashboard. If a support request repeats, prefer turning it into a dashboard capability over doing one-off manual fixes.

## Business Context

- DarDoc sells and coordinates healthcare services including weight-loss consultations, GLP-1 prescribing, peptide/supplement care plans, refills, and Quick WLP checkout flows.
- Prescription publishing is gated by completed consultations. If a doctor cannot mark a consultation complete, they may be blocked from prescribing even when the consultation happened.
- CX, partners, and doctors often report issues through chat. Tasks should preserve the user-facing problem, not only the code symptom.
- Doctor Dashboard is currently the first project used to prove the Linear + Mac mini + Codex automation loop.

## Primary Users

- Doctors: review daily schedule, join video consultations, call patients, complete consultations, prescribe allowed products, and follow up via chat.
- CX or ops: use the dashboard indirectly through doctors, support troubleshooting, and request product improvements when repeated manual intervention is needed.
- Aditya: reviews and approves code changes, especially UI changes, through Linear activity screenshots before pushing.

## Product Areas

- Appointments: default to today's clinic, show selected date appointments, join video sessions, call patients, open charts, and complete consultations.
- Patients: list Rx patients and patient details with consultation context.
- Chat: patient messaging and prescription entry points, with completed-consultation gating.
- Prescribe: create or update prescription/care-plan outputs for eligible patients and products.
- Refills: review refill requests and route into prescribing.
- Quick WLP: review booked consultation details and create checkout intents.

## Technical Shape

- Framework: Vite + React.
- Auth: Clerk in normal app usage.
- Local UI review: use `VITE_SKIP_CLERK=1` so Codex/Playwright can render the app without OAuth.
- API base:
  - Local development uses `VITE_API_BASE=/api` and loopback port 3991; production endpoints are refused.
  - Vite proxies `/api` to `VITE_API_PROXY_TARGET`.
  - Production should use `https://realbackend-api-prod.ambitiousmeadow-4e77b741.uaenorth.azurecontainerapps.io`.
- Current doctor account defaults to `mp_sami` / `doctor_sami_dev`.

## Commands

- Install: `npm install`
- Dev: `npm run dev -- --host 0.0.0.0 --port 3001`
- Dev for automated UI review: `VITE_SKIP_CLERK=1 npm run dev -- --host 0.0.0.0 --port 3001`
- Build: `npm run build`
- Lint: `npm run lint`

## Verification Rules

- Run `npm run build` after code changes.
- For UI changes, run the app with `VITE_SKIP_CLERK=1`, capture a screenshot, and attach it to the Linear issue activity before asking for review.
- For date or routing changes, verify the browser state and the actual API request parameters when possible.
- Do not push, deploy, merge, or modify production/customer data unless explicitly approved.

## Automation Rules

- Every new project task must start by reading this file.
- Every completed project task must update the Task History section with:
  - timestamp,
  - source issue or request,
  - files or areas changed,
  - verification performed,
  - remaining risks or follow-ups.
- Keep entries concise. This file is project memory, not a full transcript.
- If a task discovers durable business or technical context, update the relevant section above, not only Task History.

## Current Known Decisions

- For B. Health prescribing, keep ingredient summaries tied to the exact supplier SKU and product ID. See `docs/b-health-ingredients.md` for sources and formulation checks.

- Use `https://rx.dardoc.co` for doctor sign-in. The .com alias points to the same Vercel project but is rejected by the current Clerk instance. Send its entry and chart URLs to .co before loading Clerk.

- Use Linear as the review board for Mac mini tasks.
- Keep Doctor Dashboard as the first repo for proving the automation flow before expanding to other projects.
- UI changes should be reviewed from screenshots attached to Linear.
- Skip-Clerk mode is intentional for automated local UI review only.
- Code changes should stay local/reviewable until Aditya approves push.

## Task History

### 2026-12-29 - Lifestyle RX notes and timeline

- Source: Aditya-approved disappearing follow-up notes task, Codex Cloud only. Complete timeline/source labels, version history, fresh chat reads, draft preservation and task/hub/schedule save propagation.
- Verification: 108 Portal tests, both appointment refresh workspaces, development build, and paired real-PostgreSQL/backend/React usage journey passed. Screenshots, silent video and logs: docs/proof/patient-notes/Proof.md.
- Main is production-connected; merge stays held under this run's no-production-release instruction. Shared Portal/Ops staging and Samah example-patient recovery checks remain outstanding; task is not Done.

### 2026-12-28 14:41 +04 - B. Health pack photos

- Samarth requested the correct supplement photos during prescribing and review.
- The picker, selected items, reissue, refill history, confirmation and Patient Hub prescription details use exact `bh-` product IDs. Keep `src/lib/bHealthPhotos.json` and `public/assets/product/b-health/` in sync. Unmapped products retain their text. The prescription payload is unchanged.
- All 90 non-browser tests passed with local shared dependencies. Two isolated Chrome checks used fictional follow-up and QuickWLP consultations. They covered flavour matching, failed image loads, quantity zero, retry and confirmation with no live requests. The production build needs remote verification due to limited local disk space.

### 2026-12-28 13:44 +04 - B. Health catalogue recovery

- Samarth reported a failed B. Health catalogue on the follow-up prescription screen. The previous loader hid the access refusal behind a stock message.
- Updated prescribe.jsx, BHealthPicker.jsx and lib/bHealthFormulary.js to request the active doctor and track, distinguish session and workspace failures, provide retry and continue checking selected supplements across tabs. Transient errors keep the last catalogue read-only. A changed price, stock or catalogue version blocks issuance until reviewed.
- Blank instructions are omitted from prescription items. The new payload passed the production backend's care plan, direct and QuickWLP validation schemas with fictional inputs.
- All 86 non-browser tests passed, including eight new B. Health checks. Both JSX files transpiled. A local render covered all 90 reference packs with simulated stock. Verify the Vercel build and authenticated catalogue after the matching backend release. No prescription was issued in these checks.

### 2026-12-28 13:29 +04 - Doctor sign-in during the B. Health rollout

- During Samarth's live rollout check, Clerk returned HTTP 400 with `origin_invalid` on rx.dardoc.com. The sign-in form loaded on rx.dardoc.co. Both domains served the same build.
- Added temporary redirects in vercel.json for the .com homepage and both existing chart link formats. Authentication, role checks and preview hosts are unchanged.
- Recheck the live sign-in form, chart path and workspace query. Only a clinician can confirm the signed-in order flow.

### 2026-12-28 13:19 +04 - B. Health prescribing

- Samarth requested the B. Health rollout for the doctor dashboard, both checkout paths and pharmacy operations.
- The prescription picker now has a separate B. Health tab with grouped products, stock updates, alternatives, search and a Routine filter. The order carries the selected need and formulary version.
- All four implementation files match the staging preview. The existing synthetic browser check covered seven consultation contexts. Rechecked 78 Node tests and exercised rendering, stock, alternatives, search, pricing and quantity limits with synthetic data.
- Verify the production deployment and the authenticated prescription handoff. An authenticated clinical order was not issued during these checks.

### 2026-12-02 - Clinical inbox chat outage resilience

- Source: Adi approved the coordinated outage release.
- Show a visible chat-unavailable warning with retry; retain unknown chat counts and available non-chat work.
- Verification: focused count tests, production build, and rendered outage/retry smoke.
- Remaining risk: live Stream recovery depends on the provider; authentication failures remain errors.


### 2026-10-29 - Patient chart deep links

- Source: Aditya requested direct patient-ID links to the doctor chart.
- Changed: both patient-ID paths open the existing doctor-scoped chart, with the destination preserved through sign-in and a clear missing-patient state.
- Verification: routing and redirect unit tests, synthetic browser checks, and production build. Production release requires approval through the separate Vercel-backed main branch.

### 2026-10-25 - MZFIX-FRONTEND expired WLP chart history

- Source: Aditya requested the frontend half of the expired-member clinical-history repair, with an isolated branch and PR only.
- Changed: the chart reads refill answers directly from its authorized chart response, renders every check-in and assessment, and keeps answers after the twelfth visible.
- Verification: synthetic EXPIRED-member browser regression covers three PRESCRIBED check-ins, dated older assessments, legacy measurements supplied without a health-profile row, and a denied response for an unrelated doctor. The original frontend fails four regression cases; the updated frontend passes all 67 tests. Full `npm test` and `npm run build` passed; lint retains three existing errors in unchanged inbox files. Screenshot: `output/expired-wlp-chart-history.png`.
- Follow-up: depends on the paired RealBackend `refills[].answers_json` and dated legacy `clinical.assessment.submissions` fields; no merge, deployment, production configuration change, or database write is authorized by this task.

### 2026-10-23 - Reissue demographics without a consultation record

- Source: Patient Hub reissue showed a missing-member error although the same member existed in both patient stores.
- Changed QuickWLP reissues to read the exact Patient Hub member instead of the consultation-only lead endpoint. New consultation prescribing retains its existing route. Missing member IDs fail closed without guessing.
- Verification: 61 Node tests and production build passed. Playwright exercised the actual prescribing view with synthetic responses: refill without consultation, missing DOB and same-member save, missing/inaccessible member, ordinary consultation route, and member switching. No prescription was submitted.
- Live read-only diagnosis: lead demographics returned 404 while exact-member demographics returned 200. User-confirmed DOB was separately saved through Ops member editing; prescription rows and member IDs were unchanged. Dashboard fix remains isolated and unreleased.

### 2026-10-22 - Keep booked QuickWLP consultations cancellable after start

- Source: Aditya requested removing the start-time cancellation cutoff for QuickWLP only, with commit, push to main and deployment authorized.
- Changed: Schedule keeps Cancel available for open QuickWLP consultations and allows confirmation after the start time; Rx retains both cutoff checks. Updated the browser regression for BOOKED consultations, closed statuses and confirmation across the start time.
- Verification: 58 unit tests, QuickWLP/Rx browser regression and production build passed. Full lint reports three existing errors in unchanged `clinicalInboxData.d.ts` and `useClinicalInbox.ts`; the build warns about bundle size.
- Release: use the existing main-branch Vercel deployment path; final commit and deployment evidence recorded in `~/BOTS_README.md`.

### 2026-10-12 - Request paid-order intake on WhatsApp

- Source: Aditya requested a doctor action to ask the customer for missing intake on their existing paid order.
- Changed: Patient details needed now has a Request details on WhatsApp button, saved send/receipt state, duplicate-click protection, and honest uncertain-send handling. Existing approval and reconciliation actions are unchanged.
- Verification: 58 existing tests, production build, and 8 local full-dashboard browser scenarios passed. Screenshots and results: `output/intake-whatsapp/`; repeat with `scripts/check-intake-whatsapp.mjs` using its documented isolated mock API settings.
- Release authorized on 12 October after Meta approved `rx_purchase_intake_request_v1`. Tests and production build rerun before commit. Requires paired backend and checkout paid-intake resume release before enabling; live deployment needs independent verification. No real send performed. Backend owns access, recipient, link and durable one-attempt guard; delivered/read require provider receipts.

### 2026-10-05 - Needs prescription sidebar shortcut

- Source: Aditya requested a separate sidebar count for pending prescriptions, followed by approval to commit and push to main.
- Changed: added the Needs prescription shortcut using the existing clinical-inbox task summary and category navigation; refill review remains separate.
- Verification: 53 tests and production build passed after merging current main. Local browser check with 11 synthetic prescription tasks confirmed the count and category navigation. Existing prescription-screen edits were preserved in the original checkout.
- Follow-up: Production deployment has not yet been verified.

### 2026-10-01 17:30 +04 - Questions patients asked TrueSight to pass on

- Source: Aditya. TrueSight tells patients "I've flagged this to <their doctor>", but 12 such questions were open (one urgent, a day overdue) with no doctor screen showing them.
- Changed: the clinical inbox shows a "Questions via TrueSight" group from RealBackend's `TRUESIGHT_QUESTION` tasks (category `truesight_question`) with Urgent / Overdue / acknowledgement chips, an AI-companion disclaimer, and Reply to patient, Acknowledge and Mark answered (confirmed) actions on `/doctor/truesight/questions/:id/acknowledge|resolve`. The task allowlist had silently dropped every TrueSight item.
- Verification: `npm test` 46/46, `npm run lint`, `npm run build`; local `VITE_SKIP_CLERK=1` run fed a real RealBackend clinical-inbox response for made-up members, screenshot taken, and both actions posted to the right endpoints with `doctor_id`.
- Also added the patient chart's TrueSight panel: a "What TrueSight holds" card on the five layers (Understand, Measure, Find, Help, Follow through; compact in the chat rail) and a "TrueSight conversation" thread above the patient timeline, both from `/doctor/truesight/patients/:id/summary|conversation`. They render nothing until RealBackend's `TRUESIGHT_DOCTOR_VIEW_ENABLED` is on, which waits for the patient notice. Verified with `test/truesightDoctorView.test.mjs` and local screenshots fed with made-up payloads.
- Follow-up: needs the paired RealBackend change live first. TrueSight symptom and supply signals (`treatment_safety`, `REVIEW_TRUESIGHT_SIGNAL`) are still filtered out and need their own review UI.

### 2026-10-05 - Shipping the TrueSight questions inbox

- Source: Aditya ("Questions inbox now"): ship the questions so doctors see them today; the conversation and summary stay off until members are told their care team can see them. 48 questions were open, 37 past their deadline.
- Changed: the 1 Oct work moved onto main b386d84 unchanged. The TrueSight panel renders nothing while RealBackend answers `available: false` (`TRUESIGHT_DOCTOR_VIEW_ENABLED` unset), so only the inbox group shows.
- Verification: `npm test` 55/55, `npm run build` (build:prod); RealBackend PR 7284 (questions routes and inbox tasks) goes live first.
- Follow-up: turning on the conversation and summary needs the member notice decided (new members and the 95 already onboarded).

### 2026-10-05 - Reverted the TrueSight questions inbox

- Source: Aditya ("revert the update on doctors dashboard about questions from people").
- Changed: reverted 613f466. The clinical inbox again shows only its earlier task types, so RealBackend's `TRUESIGHT_QUESTION` tasks are dropped by `isDoctorClinicalTask` and not shown; the patient chart's TrueSight panel is removed.
- Verification: `npm test`, `npm run build`.
- Follow-up: RealBackend still returns the questions in the clinical inbox response and keeps the question routes (unused by this app now).

### 2026-10-05 - Restored the TrueSight questions inbox

- Source: Aditya ("sorry ignore", then "Yes, put it back"): the revert was not wanted.
- Changed: the code from 613f466 is back as it was. The inbox shows "Questions via TrueSight"; the chart panel stays hidden while `TRUESIGHT_DOCTOR_VIEW_ENABLED` is off.
- Verification: `npm test`, `npm run build`.

### 2026-10-05 - Reverted the TrueSight questions inbox again

- Source: Aditya ("revert, revert from the push we made on the doctors dashboard").
- Changed: the app is back to b386d84, as before the first TrueSight push. RealBackend's `TRUESIGHT_QUESTION` tasks are dropped by `isDoctorClinicalTask` and not shown; the patient chart has no TrueSight panel.
- Verification: `npm test`, `npm run build`.
- Follow-up: RealBackend still returns the questions in the clinical inbox response and keeps the question routes (unused by this app).

### 2026-08-16 14:40 +04 - Restore post-call consultation completion

- Source: Dr. Marwa reported that `Record outcome` never appeared after Karina Manaf's Production consultation.
- Changed Schedule so a successful session launch advances the selected appointment to `Complete consultation`, and an overdue booked slot exposes completion even if the page was refreshed after the call.
- Verification: local mocked workflow confirmed overdue `BOOKED` → `Complete consultation` → completed → `Record outcome`, an active session changed `Join` to `Complete`, browser console stayed clean, and `npm run lint` plus `npm run build:prod` passed.
- Follow-up: Karina's clinical record remains unchanged; Dr. Marwa must complete it through the repaired dashboard before recording the outcome.

### 2026-08-15 22:20 +04 - All-time physician review rating

- Source: Keswin confirmed Doctor Dashboard must show each physician's all-time review rating rather than a 90-day window.
- Changed the dashboard to consume RealBackend's `response_count` field so the authenticated all-time average and review count can render in the account row and menu.
- Verification: paired RealBackend all-time/eligibility contract tests passed 12/12, backend typecheck passed, and frontend lint/build passed. Signed-in DEV Preview isolation remains pending.
- Follow-up: RealBackend owns genuine-patient eligibility and excludes staff/canary feedback; Production remains gated on authenticated DEV proof.

### 2026-08-15 20:10 +04 - Re-issue prescription price hydration

- Source: Keswin reported the DEV-backed re-issue review displayed AED 0 even though the current catalogue had non-zero prices.
- Changed re-issue prefilling to wait for the live catalogue, hydrate medication and needle prices from backend-owned product records, and fail closed with `Price unavailable` when any item cannot be priced.
- Verification: `npm run lint` and `npm run build` passed; read-only browser QA against RealBackend DEV rendered Mounjaro at AED 1,734, needles at AED 10, and the combined total at AED 1,744 with no console warnings. No prescription was submitted.
- Follow-up: authenticated DEV submission and persistence remain a separate authorized integration boundary.

### 2026-08-14 14:00 +04 - Doctor chat browser alerts

- Source: Keswin approved the lean first alert boundary for Doctor Dashboard chat: GetStream event, RealBackend verification, generic browser notification, and exact-chat deep link.
- Added an authenticated browser-push opt-in control, service worker, subscription sync/removal, and direct Patient Hub channel routing. Notifications deliberately exclude patient names, message text, and clinical details.
- Verification: `npm run build` passed; service-worker JavaScript checks passed; local Chrome QA confirmed the alert control, unavailable state, and direct Patient Hub URL routing. Focused RealBackend tests passed 12/12 and backend TypeScript passed in the paired clean worktree.
- Follow-up: RealBackend DEV now has the migration, VAPID keys, and an isolated GetStream DEV webhook. The frontend Preview and full browser delivery still need DEV proof; no Production release was applied. Local skip-Clerk still proxies Production by default, so use the authenticated Preview against RealBackend DEV for release QA.

### 2026-07-01 13:24 +04 - Medication fulfillment state rendering

- Source: Keswin reported Marwa Doctor Dashboard showed a cancelled/pending-payment Rx patient as paid awaiting delivery while Ops Portal did not list the patient in Rx Programs or Pharmacy Ops.
- Changed Patient Chart and Patients views to prefer backend `lifecycle` / `medication_fulfillment` payment and delivery state before falling back to older delivered-medication rows.
- Verification: `npm run build` passed.
- Follow-up: deploy Doctor Dashboard frontend so the live UI consumes the backend contract now live.

### 2026-06-24 20:53 +04 - Consultation outcome frontend

- Source: doctor-dashboard clinical workflow cleanup after backend introduced explicit consultation outcomes.
- Changed Schedule, Clinical Inbox, and Patient Hub to show `Record outcome` for completed follow-up consults that need an explicit clinical decision instead of incorrectly showing `Issue prescription`.
- Added a shared consultation outcome modal with outcome choices and internal note support.
- Verification: `npm run build:prod` passed; Playwright smoke confirmed the Clinical Inbox `Needs outcome` filter, `Record outcome` CTA, and modal render locally. `npm run lint` still fails on pre-existing `src/App.tsx` and `src/main.tsx` rules unrelated to this change.
- Follow-up: deploy requires backend outcome endpoint to be live.

### 2026-06-15 14:47 +04 - DAR-1766 empty appointment text

- Source: Linear DAR-1766 requested changing the empty appointment copy.
- Changed the appointments empty-state text to `No appointments scheduled for this date`.
- Verification: local `npm run build` passed.
- Follow-up: none.

### 2026-06-15 14:34 +04 - DAR-1765 appointments date navigation

- Source: doctor reported they could not prescribe for a yesterday client because the consultation had not been marked complete and the appointments view only showed today.
- Changed appointments so the default date is today, with previous-day, today, and next-day controls.
- Changed appointments API calls to use the selected date.
- Made `Complete Consultation` available for any non-completed appointment, not only upcoming video appointments with a meeting link.
- Verification: local `npm run build`, Mac mini `npm run build`, skip-Clerk screenshot attached to Linear, and browser check confirmed date changed from 2026-06-15 to 2026-06-14 with matching API request dates.
- Follow-up: consider broader week/month navigation only if doctors ask for it.

### 2026-06-15 14:34 +04 - DAR-1763 doctor dashboard chrome cleanup and UI review setup

- Source: Aditya requested removing visible doctor/account labels from Doctor Dashboard.
- Removed the top-right `mp_sami` session capsule.
- Removed the `For Doctors` capsule from the sidebar brand area.
- Added `VITE_SKIP_CLERK` support so automated screenshots can bypass Clerk and render the actual dashboard shell.
- Verification: `npm run build` passed locally and on the Mac mini; skip-Clerk dashboard screenshot was attached to Linear.

### 2026-12-29 - Direct Purchase review actions

- Source: Aditya Lifestyle RX task. New doctor decisions, inline missing DOB and endpoint isolation. Synthetic screenshot-only proof; no video. Hosted staging proof remains required before Done.

### 2026-12-29 — Lifestyle RX prescription edits

- Source: prescription edits task 4452ef154ee781fe9f41c8884540e8be. Feature PR target is deployment-disabled staging/lifestyle-rx; main is held.
- Added clinician correction/direct-issue controls and reasons (doctor), and read-only paid price-change alerts in pharmacy order details (Ops). No automatic financial action is offered.
- Verification is synthetic/local only; see docs/proof/lrx-rx-edits.md. ERX PDF dependency and hosted portal staging proof remain mandatory before Done. No real record or production release was changed.

- Prescription edits final local qualification: real signed-in Doctor/Ops portals, guarded backend and disposable synthetic PostgreSQL; 4/4 usage checks, 12 screenshots, immutable ERX versions. Transferable proof: https://github.com/unitedadi/doctor-dashboard/tree/proof/lrx-rx-edits . Hosted staging remains required before Done.

### 2026-12-30 15:52 GST — B. Health ingredients

- Samarth requested product ingredients in the prescribing list. Added searchable, expandable summaries for 90 packs in BHealthPicker with exact pack matching, source notes and scoped styles.
- Passed 117 tests, the production build and seven synthetic prescribing flows. Checked the Butyrate row visually and verified search reveals hidden text while preserving stock restrictions and selection.
- Recheck summaries when formulations change. Full allergen information stays on the pack. New or mismatched SKUs show an unavailable notice.
