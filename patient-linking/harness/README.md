# Recorded local-only harness

These are the exact wrapper/scenario/orchestration files used for the final run. They contain no saved credentials. They generate local authentication/signing material in memory.

Use pinned RealBackend and doctor UI checkouts recorded in ../code-tested.json and locked npm dependencies. Place both .mjs files under RealBackend/scripts/devtest/. The recorded Python driver uses this task's /workspace/patient-linking-work layout; adjust its three local checkout/output paths for another machine. The scenario runner also accepts PROOF_OUTPUT and PROOF_DOCTOR_UI. Run the Python driver from the RealBackend root. It verifies container ownership, invokes the existing schema-only bootstrap and seed, runs the actual API/UI journey and removes only the labelled synthetic containers in finally.

Do not point any setting at shared Dev, staging, production, an external provider or a real database. Do not expand the worker allowlist. Payment sessions use the existing backend fixture mode. A fresh empty Mongo directory and zero vertical orders are required. The base seed remains idempotent; the additional proof fixtures deliberately require fresh stores. The driver only replaces its own labelled synthetic containers. The final evidence index explicitly records the positive UAE-format coverage gap; the raw runner's passing formatting variants do not close that gap.
