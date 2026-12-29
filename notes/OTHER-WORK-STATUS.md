# Lifestyle RX work status at the requested stop

CI and hosted work stopped on Aditya's instruction. No further CI was queued, no release105 was run, no main branch was pushed/merged, and no production data/configuration/secret/alias was changed by this thread. No Notion or messaging was used. Latest usage proof is local, all synthetic; no new video is published.

## Changes already merged

| Repository / PR | Target / state | Resulting SHA |
|---|---|---|
| [RealBackend9075](https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend/pullrequest/9075) | dev, completed; retry work + corrected Tabby fixture | d8cd21b0273a6950789b1afce4146e4b8cce9842 |
| [RealBackend9079](https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend/pullrequest/9079) | dev, completed; isolated environment, seed, simulation, sign-in, guards, README | 716b40e36125cee940010530533d054ea03d05e2 |
| [RealBackend9072](https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend/pullrequest/9072) | dev, completed; earlier notes | 27d2974a083a959e1089bb7de9f80b78fd82bcc8 |
| [RealBackend9081](https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend/pullrequest/9081) | dev, completed; numeric timing diagnostics only | 92a7da41ec95442c110d910b7d0e26da9cdb82fd |
| [doctor38](https://github.com/unitedadi/doctor-dashboard/pull/38) | staging/lifestyle-rx, merged | 4fe3922ed3c5b8cc6d416c5aa722c415f1b8e258 |
| [Ops143](https://github.com/unitedadi/dardoc-ops-portal/pull/143) | staging/lifestyle-rx, merged | 09f769f0662b51bbf1b880fc0ebcab8180769c2b |
| [checkout73](https://github.com/unitedadi/dardoc-checkout/pull/73) | staging/lifestyle-rx, merged | 8171acb20e9c73507f771faaa113c4892a2f1b21 |
| [web302](https://github.com/unitedadi/dardoc-web-next/pull/302) | lifestyle-rx-staging, merged | 6209cb714991279c44a6798dedda5ac19f7b3a2c |

Normal required admission builds approved:24084 (9075),24087 (9079),24096 (9072),24099 (9081). No policies bypassed.

## Fast Dev / deployed runtime

Automatic Fast Dev93 runs24085,24090,24097 and24100 failed; no new Dev runtime was qualified. Baseline24081 had missing directory mocks;24094 after another actor's unrelated repair still failed the shard-budget assertion. Latest observed24100 on92a7da4 failed `test/vitestShards.test.ts`:3.5365848083333344 exceeds3.53; its affected shard had155 passing/1 failing files,1680 passing/1 failing tests. Budget, test inventory and release gates were not weakened. Diagnostic9081 only exposes numeric timing rows. The complete latest timing measurements do not justify reducing weights merely to pass.

Last observed https://api-staging.dardoc.com/health:HTTP200,ok=true,release_candidate=false,SHA14868180228a4bd5c7cc739d0f8a8ba2743e1e1b (prior successful Fast Dev24078). This is the last read before the stop, not a fresh runtime verification after it. No new hosted portal URL was deployed. Local API3991, doctor3992 and Ops3993 were stopped after usage capture; these loopback URLs are not remotely reachable.

## Original production PRs / holds

All remain unmerged to main: [doctor36](https://github.com/unitedadi/doctor-dashboard/pull/36),[doctor37](https://github.com/unitedadi/doctor-dashboard/pull/37),[Ops140](https://github.com/unitedadi/dardoc-ops-portal/pull/140),[Ops141](https://github.com/unitedadi/dardoc-ops-portal/pull/141),[Ops142](https://github.com/unitedadi/dardoc-ops-portal/pull/142),[checkout72](https://github.com/unitedadi/dardoc-checkout/pull/72),[web300](https://github.com/unitedadi/dardoc-web-next/pull/300),[web301](https://github.com/unitedadi/dardoc-web-next/pull/301). Doctor36 and Ops140 were applied only to local files for this newly requested proof, with no source push/merge. Backend9073/9076 were not merged or modified by this thread; remote state was not re-queried after the stop.9074/9077 and9065 were reported already on dev by the owner.9052 remains held and untouched. Unrelated9080 was not edited/merged by this thread.

PR300's account-verification issue was legitimately resolved by authenticated GitHub API commit4180032420a7b5deacd4bbcf610ce108f353c8cf. Its Vercel status became success, "Canceled by Ignored Build Step". This is not a usable preview or a deployment claim; the existing ignore rule was not weakened.

## Payments and verification

Payment mode: fixture-driven stateful simulation, not real Stripe test mode. Accessible ADO variable-group/service-endpoint listings were empty and93 had no attached variable groups. Key Vault was not accessible under the provided credential host/audience restrictions. No claim is made that a test key cannot exist elsewhere. No live key was used.

- PASS local notes:114 retained entries, four sources, follow-up completion200, refresh/reopen and two-profile isolation. Latest screenshots/results in notes/.
- PASS local appointments: doctor four types +doctor/date filters; Ops six manual rows/counts and intersections. Latest proof in appt-types/.
- PASS lower-level pause30/30 and simulator6/6; Ops actual-component usage covers1/2month pause,3month refusal,Paused label,resume/history,inactive medication-link refusal/renewal alternative. Simulator skips Jan31 invoice for1month (nextFeb28), or Jan31+Feb28 for2months (nextMar31), atAED99.00; auto-resume/history preserve the anchor. These are not real Stripe invoices or integrated provider/backend/UI qualification.
- PASS retry/auth40/40, patient-linking/Direct Purchase persistence33/33, checkout58/58; broader original payment/auth139/139. Simulator timeout/retry retains one charge and one order. Hosted Direct Purchase and real paid doctor approval remain incomplete.
- Tabby failure reproduced500 vertical_order_items_missing; fixture order corrected to fulfillment_required=false, matching its items. Same case200 and full providerWebhooks16/16, no skips. Production missing-item guard unchanged.
- Doctor111/111 +development build; Ops390/390; backend auth/key guard10/10, notes PostgreSQL5/5, paired earlier notes journey6/6. Website focused19/19 +typecheck. Full website suite remains red: feature1131pass/18fail tests and134pass/37fail files; unchanged base1123pass/18fail andsame37failedfiles (same failure identifiers). No new failure hidden by the baseline.
- Real local Ops sign-in/read200,unsigned401; new policy3/3, typecheck and390regressions pass. This additional local Ops implementation and directory/recording helpers remain uncommitted workspace changes after the stop, not published application code. The proof branch contains evidence only.

## README locations

Heading **Dev/test environment** in each root README.md:

- RealBackend, branchdev: [README](https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend?path=/README.md&version=GBdev).
- doctor-dashboard, staging/lifestyle-rx: [README](https://github.com/unitedadi/doctor-dashboard/blob/staging/lifestyle-rx/README.md#devtest-environment).
- dardoc-ops-portal, staging/lifestyle-rx: [README](https://github.com/unitedadi/dardoc-ops-portal/blob/staging/lifestyle-rx/README.md#devtest-environment).
- dardoc-web-next, lifestyle-rx-staging: [README](https://github.com/unitedadi/dardoc-web-next/blob/lifestyle-rx-staging/README.md#devtest-environment).
- Bonus checkout README: staging/lifestyle-rx.

README covers owned schema-only bootstrap, idempotent synthetic seed, identities, simulation and guards. Only secret name DEVTEST_SIGN_IN_SECRET is documented; no value. Hosted secret-store binding is not provisioned. Published Ops README still calls out the full-portal login gap; the subsequent local implementation/proof did not get a source PR before the stop.

## Remaining blockers

1. Fixed full-CI shard-budget failure prevents the merged Dev source reaching traffic. Requires legitimate performance/scheduling repair and all normal gates, not lowered/forged estimates.
2. Hosted dataset/outbound/provider isolation not verified. Need authorized Dev-only control-plane/secret-store and database metadata access, or a newly isolated hosted dataset. Shared Dev was neither seeded nor exposed through test sign-in.
3. Hosted doctor/Ops, real Stripe TEST key wiring/invoices, storefront-through-checkout purchase and paid doctor approval remain unverified. checkout-dev is configured for staging, but its root attempted a production-www fallback, blocked by the constrained browser; source also has production rewrites. No hosted payment was submitted. Old dardoc-web-staging alias belongs to another Remix project and was left alone.
4. Approval uses a doctor-specific review routing policy; synthetic paid-review workflow requires further isolated fixture/routing qualification. Persistence/link tests alone do not establish UI approval.
5. Latest local Ops login/extra directory/usage helpers are not committed application changes. They need a separate reviewed nonproduction PR if resumed.

Overall: local notes and appointment usage PASS. The complete Lifestyle RX change is NOT yet qualified as ready for production release. Production untouched; no105.
