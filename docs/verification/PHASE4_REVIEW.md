# Phase 4 verification on the paired coverage branches

This review uses synthetic data and the private 0.37.0 package. No deployment, production database access or client installation is covered.

## Transaction and load checks

The isolated host sends eight concurrent journal executes with one approval and one idempotency key. The test requires one new receipt, seven replays of that receipt, a replay after a host restart, one posting request and two matching $10 ledger entries. A modified plan must yield no receipt.

The stock test checks a conflicting revision and an execution race. After +2 and −1 units at $5, it independently queries the movement table and voucher lines. Opening 10 units worth $50 plus the two movements must reconcile to 11 worth $55. The movement source numbers must each identify a balanced two-line journal for the corresponding absolute value.

A fresh isolated MCP host processed 64 company reads in eight waves of eight on localhost under one employee token. In a focused run, 60 succeeded, four returned HTTP 429 with Retry-After 60 and no result. Successful reads took 89 ms at p50 and 154 ms at p95, with 63 accepted reads per second over the burst. The test asserts response content and counts. Timing is observational. This exercise does not establish sustained multi-tenant capacity or a distributed rate limit. The actor counter is local to a host instance.

## Security and coverage limits

The connector verification checks origin, CSRF, PKCE, revoked tokens, cross-company access, forged previews and operation substitution. The ERP fixture checks cost access before and after revocation, separate human review and approval, and denial after company role removal. These tests cover specific controls and do not certify a production deployment.

Run `node scripts/coverage-review.mjs` to regenerate the catalog comparison. The checked-in audit contains 340 page actions, all denied direct invocation. The 54 explicit read bindings map to 30 distinct actions. For 170 actions no isolated operation shares the exact resource and required permission. Even where permission keys overlap, multiple pages may reuse them and the operations can cover different workflows. The catalog base predates the paired verification trees. Full semantic parity remains unverified.

Broader linked rentals, tenant prepaid conversion, hardware and LAN behavior, and live scheduling still require separate evidence. Preserve production defaults and approval gates. See PHASE4_MATRIX.json for the tested revisions and the PostgreSQL version exclusion.

## Attendance update

After incorporating ERP change #3880, all 20 applicable suites passed again. See PHASE4_ATTENDANCE_MATRIX.json. The twelve reviewed additions in audit/attendance-exclusions.json are eight terminal protocol routes and four settings or machine-review routes. They remain outside the tool catalog. The paired ERP checker verifies the current manifests and reconstructs both historical hashes to detect any other change.

## Verification after the architecture changes

PHASE4_REFACTOR_MATRIX.json records the final transaction and policy code with 101 migrations. All 20 applicable suites passed. The ERP architecture comparison against a2c45b5d reported zero new findings after separating checks from transaction orchestration. Server type checking, lint of the changed services and company-scope validation passed. Repository-wide query review still reported 12 unresolved high-severity findings outside the connector. These results do not establish repository-wide CI success.
