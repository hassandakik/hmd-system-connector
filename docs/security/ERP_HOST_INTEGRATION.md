# Canonical ERP host integration contract

This is an implementation boundary, not proof that a real HMD employee can already log in with the connector.

ERP source review: `de7a40b10376d08ef6273fa8b98def70988feaa5`.

| Host responsibility | Canonical ERP evidence / integration requirement |
| --- | --- |
| Verified employee session | `server/auth.ts` (`requireLogin`, `requireAuth`, `requirePasswordConfirmation`). Use the actual authenticated browser flow, not an invented Express session or a supplied user ID. |
| Current employee and revocation epoch | Canonical employee/user status, session invalidation and auth-revocation storage. The host must derive an authoritative epoch and lock/validate it with the security transaction. |
| Company access | `server/security/companyAccessBoundary.ts` (`getAccessibleCompanyIds`, `assertCompanyAccess`, `assertCompaniesAccess`). Resolve company membership dynamically; do not trust client claims. |
| Operational company context | `server/services/security/activeCompanyPermissionContext.ts` resolves canonical company roles, assigned location, POS, deletion and other restrictions. Its browser Request contract must be adapted to trusted authenticated actor + explicit company without fabricating or changing browser sessions. |
| Effective resource/action decision | `shared/effectivePermissions.ts` combines membership, hard restrictions, legacy and active V2 policy. Use the canonical evaluator together with all relevant route/action and record-state checks. |
| Permission keys and field/export checks | `server/lib/permissionMiddleware.ts` and `server/chat/chatAccess.ts` are source references, not sufficient permission grants. Resolve effective permissions and build a positive output field projection. |
| Actual action rules | Existing canonical services, reviewed operation contracts, tenant-bound database transactions, validation and accounting/stock posting invariants. Never call a generic internal HTTP route or raw SQL from an AI-supplied operation name. |

## Trusted assembly

1. Provision a disposable isolated ERP database and install the reviewed security schema and narrowly scoped role policies. Never auto-apply the draft SQL.
2. Provide the ERP-owned PostgreSQL pool to `createPostgresSecurityStore`, use `createNodeSecurityCrypto` and a server clock.
3. Bind `createBrowserProofService` to the actual ERP session and human consent/confirmation checks. Use its `consume` method as the canonical `verifyBrowserProof` service, accepting the same security transaction. Do not expose proof issuance, enrollment management, or approval decisions as MCP tools.
4. Compose the canonical host service methods using `createErpSecurityPorts`; bind the kernel to exact registered clients and an isolated HTTPS resource. Start with no operational descriptors until each is reviewed and tested.
5. Bind standard HTTP OAuth/MCP routes in Phase 4; enforce session/CSRF, URI parsing, TLS, no-store, bounded parsing, client provisioning, rate limits and resource metadata. The security kernel is transport-independent.
6. Verify the canonical service adapter cannot read or write across companies, bypass field or role restrictions, use stale access, or post twice. For financial mutations, establish the same transaction boundary for approval, ERP posting and rollback.

## Required real-environment tests

Use disposable PostgreSQL and synthetic employees/companies with allowed and denied roles. Verify actual enrollment/revocation, role changes, company assignment and record/field restrictions, identity epoch changes, one-time consent proof, code/refresh replay including concurrent transactions, kill switch, expired approvals, changed approver rights, idempotency races, ambiguous commit reconciliation, and rollback of all linked inventory/accounting effects. Confirm RLS, role grants, audit immutability, secret redaction and data retention. The comprehensive CI/security qualification is deferred to Phase 13; no live credential, database migration or connector endpoint has been created by Phase 3.
