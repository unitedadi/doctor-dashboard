# Old Ops links — PASS

Signed in as Engineer Ops Test (dev), against the actual local API and invented records. Both reported bugs were fixed in the feature branch targeting staging/lifestyle-rx, not main.

- retention-filters.png: /lifestyle-rx/retention keeps 2026-12-01..2026-12-29, owner ops-engineer@example.com and treatment peptides at /rx-programs-v2.
- customer-only.png: customer-only /lifestyle-rx bookmark lands on /rx-programs-v2 with engineer_dev_customer and period retained; never redirects to the customer page.
- root.png, filtered-bookmark.png and deep-case.png: root, queue/model/program/ownership/date and case/customer deep links map to V2.
- current-link-unchanged.png: an existing V2 URL/query stays exactly unchanged.
- dashboard.png, bookings.png, customer.png: corresponding signed-in pages load.

navigation.json records exact input and output paths. Focused redirect regressions and full Ops node tests pass; full integrated suite is 418/418. No redirect test was skipped or disabled.

New PRs are open and unmerged: [RealBackend 9121](https://dev.azure.com/ado-dardoc/RealBackend/_git/RealBackend/pullrequest/9121) → dev; [Doctor 45](https://github.com/unitedadi/doctor-dashboard/pull/45), [Ops 151](https://github.com/unitedadi/dardoc-ops-portal/pull/151), [checkout 74](https://github.com/unitedadi/dardoc-checkout/pull/74) → staging/lifestyle-rx; [website 303](https://github.com/unitedadi/dardoc-web-next/pull/303) → lifestyle-rx-staging. All source branches are codex/lrx-isolated-test-copy. No target branch was merged by this re-plan.

## Evidence files

- [bookings.png](bookings.png)
- [current-link-unchanged.png](current-link-unchanged.png)
- [customer-only.png](customer-only.png)
- [customer.png](customer.png)
- [dashboard.png](dashboard.png)
- [deep-case.png](deep-case.png)
- [filtered-bookmark.png](filtered-bookmark.png)
- [navigation.json](navigation.json)
- [retention-filters.png](retention-filters.png)
- [root.png](root.png)
