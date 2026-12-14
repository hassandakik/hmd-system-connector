# Cross-repository compatibility gate (design, not activated)

Use immutable ERP and connector commits for contract qualification; never import mutable main during a production build. The existing HMD service owns runtime business logic and security and will integrate a pinned connector package revision. No separate permanent Render service.

Phase 2 snapshot references both route manifests and the business permission catalog. Before tool implementation, create reviewed operation records with stable operation ID, owning module, route/service references, resource/action, company/record and field scope, risk class, input/output schema versions, approval/idempotency requirements, test IDs, owner and status. Internal webhooks, auth/session lifecycle, maintenance and UI-only operations are exclusion candidates, not automatically exposed or approved. Default deny.

Proposed ERP CI: regenerate authoritative route/access manifests using ERP-owned checks; compare against pinned connector inventory; detect added, deleted or changed routes, permission rules, page actions and operation contracts. Require a matching connector change or explicitly reviewed exception and compatible pinned revision. Never substitute a guessed HTTP verb for a business action. A source pin bump alone cannot clear an unresolved mismatch.

Proposed connector CI: reproduce inventory from a matching checkout using audit:erp, run schema and permission contract tests against an isolated ERP, then run per-operation read/write/approval/negative-company and field tests. Fail on missing reviewed coverage or incompatible schemas. Use least-privilege read access to both repositories; no secrets in public CI logs or artifacts. Publish versioned, immutable build artifacts only after tests pass. Record hashes and rollout/rollback evidence.

Current status: design only; ERP CI, Render configuration and production deployment are unchanged. Exact CI job wiring, repository access and authenticated integration tests need review after manifest discrepancies and operation mappings are resolved.
