# Isolated website and checkout — PASS (local usage)

Actual website http://127.0.0.1:3994/weight-loss-rx/wegovy → checkout iframe 3995 → simulated provider 3997 → actual local webhook/API 3991. No hosted alias or environment setting changed.

Steps: product (01), selection (02), synthetic sign-in (03), address (04), summary (05), explicitly SIMULATED payment (06), paid intake (07), pharmacy review submitted (08).

Final readback: synthetic order **DL-P02DU**, intent **chkint_MlcFCq1rXHYbhg**, customer engineer_dev_customer, status PAID, **AED 158.00** (129 basket + 29 shipping), **one order, one intent, one simulated charge**. Signed local webhook HTTP 200; intake HTTP 200. Exact rows and provider audit: database-readback.json. Database was automatically removed afterwards.

Purchase BFF/cart/checkout URL tests **23/23 PASS**. Full Vitest **1132 passed / 18 failed**; exact unchanged target 6209cb714991279c44a6798dedda5ac19f7b3a2c **1131 passed / the same 18 failed**, **zero new failures**. See vitest-base-comparison.json for every unchanged failing assertion. Full suite is not green; no failure was skipped or disabled. Checkout full suite 509/509 and typecheck pass.

Hosted dardoc-web-staging is NOT this copy. Aditya's final-check finding says its older Remix window.ENV.BASE_API_URL is https://api.dardoc.com. Treat that hosted copy as unsafe for test use. It was not changed or used. Source guards now reject production/shared endpoints on dedicated staging branches irrespective of build mode.

New PRs are open and unmerged: [RealBackend 9121](https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend/pullrequest/9121) → dev; [Doctor 45](https://github.com/unitedadi/doctor-dashboard/pull/45), [Ops 151](https://github.com/unitedadi/dardoc-ops-portal/pull/151), [checkout 74](https://github.com/unitedadi/dardoc-checkout/pull/74) → staging/lifestyle-rx; [website 303](https://github.com/unitedadi/dardoc-web-next/pull/303) → lifestyle-rx-staging. All source branches are codex/lrx-isolated-test-copy. No target branch was merged by this re-plan.

## Evidence files

- [01-product.png](01-product.png)
- [02-selected.png](02-selected.png)
- [03-checkout-sign-in.png](03-checkout-sign-in.png)
- [04-checkout.png](04-checkout.png)
- [05-summary.png](05-summary.png)
- [06-simulated-provider.png](06-simulated-provider.png)
- [07-paid-order.png](07-paid-order.png)
- [08-intake-submitted.png](08-intake-submitted.png)
- [database-readback.json](database-readback.json)
- [vitest-base-comparison.json](vitest-base-comparison.json)
