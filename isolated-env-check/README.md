# Isolated environment qualification — PASS for local synthetic testing

Final results.json/full-walkthrough.json: **6/6 browser groups PASS**, **539 browser responses**, **191 backend requests**, **zero delivered external responses**. Request logs contain only method, path, origin and HTTP status, never headers/bodies/tokens. Network capture proves all application calls go to loopback; the server preload refuses remote sockets/fetch and redirects, browser CSP restricts test copies, and the browser driver also aborts nonloopback requests.

| Piece | Safe test state | Served target / evidence |
|---|---|---|
| RealBackend | READY | 127.0.0.1:3991; real routes; source-shas.json, results.json |
| Fake database | READY | fresh schema-only PostgreSQL + Mongo per run, invented records, idempotent seed twice, count checks before sign-in |
| Doctor | READY | 3992 → local API 3991; signed-in inbox/chart/note/prescription screenshots |
| Ops | READY | 3993/3996 → local server proxy → API 3991; role guards and queue/pause screenshots |
| Website | READY | 3994 BFF → API 3991; local checkout origin 3995 |
| Checkout | READY | 3995 → API 3991; claimed intent, authenticated patient, paid order and intake |
| Payments | READY as SIMULATION | 3997 only; signed webhook, one charge, anchored pause/resume; not real-provider qualification |
| Test sign-in | READY | flag off by default; server-only secret, fixed synthetic users, production/hosted/shared endpoint refusal |

The apps were stopped after proof. cleanup.json confirms all 3991..3997 ports closed and zero run databases left. README instructions recreate the copy. Nothing requires shared Dev access for this local functional proof.

All five READMEs on codex/lrx-isolated-test-copy contain **Dev/test environment**: start/seed, identities, Clerk-free local sign-in, payment simulation, URLs, test Ops and guards. Secret name DEVTEST_SIGN_IN_SECRET; value comes from a local process secret manager or runner memory, never a file/public bundle. No Dev Key Vault or secret store was accessed.

GitHub CI: Doctor 52528357029 / 52528357069 / 52528357224 SUCCESS; Ops 52528814844 / 52528814771 / 52528814789 SUCCESS; checkout 52528393537 SUCCESS; website 52528413907 SUCCESS. github-ci.json has details. RealBackend normal pre-merge validation **24254 SUCCESS**, PR merge snapshot ff747e9df943863d5bba02edc2de2204d2fcf3f0. Its policy can expire/requeue as dev advances; no merge is performed. Website's full suite retains 18 base failures; this is not production release qualification.

Hosted old Remix dardoc-web-staging remains NOT READY: owner-reported production API runtime config, unchanged. Owner: storefront/Vercel maintainers in the later combined-release work. No shared alias/settings/env changes are authorized here. Real Stripe provider qualification would require a separately authorized genuine test key from the payment owner; simulation already satisfies this task's fallback.

Earlier work before this re-plan: RealBackend 9072/9075/9079/9081 merged into dev; 9065/9073/9074/9076/9077 were already on dev. Fast Dev 24085/24090/24097/24100 failed; last previously observed Dev health was 14868180228a4bd5c7cc739d0f8a8ba2743e1e1b (run 24078), historical only and not rechecked through shared Dev. This re-plan queued no Fast Dev and no 105. Prior GitHub staging PRs Doctor38/Ops143/checkout73/web302 merged; original production PRs Doctor36/37, Ops140/141/142, checkout72, web300/301 remain open/unmerged and held. Hold9052 remains respected.

Production, shared Dev data, shared environments, firewalls, secrets, aliases, messages and Notion were untouched by this isolated re-plan. No release occurred. No videos were made or published.

New PRs are open and unmerged: [RealBackend 9121](https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend/pullrequest/9121) → dev; [Doctor 45](https://github.com/unitedadi/doctor-dashboard/pull/45), [Ops 151](https://github.com/unitedadi/dardoc-ops-portal/pull/151), [checkout 74](https://github.com/unitedadi/dardoc-checkout/pull/74) → staging/lifestyle-rx; [website 303](https://github.com/unitedadi/dardoc-web-next/pull/303) → lifestyle-rx-staging. All source branches are codex/lrx-isolated-test-copy. No target branch was merged by this re-plan.

## Evidence files

- [ado-policy.json](ado-policy.json) — final required policy state.

- [ado-pr-status.json](ado-pr-status.json)
- [backend-test.log](backend-test.log)
- [checkout-test.log](checkout-test.log)
- [cleanup.json](cleanup.json)
- [doctor-test.log](doctor-test.log)
- [full-walkthrough.json](full-walkthrough.json)
- [github-ci.json](github-ci.json)
- [github-pr-status.json](github-pr-status.json)
- [ops-test.log](ops-test.log)
- [payment-safety-test.log](payment-safety-test.log)
- [results.json](results.json)
- [source-shas.json](source-shas.json)
- [test-summary.json](test-summary.json)
