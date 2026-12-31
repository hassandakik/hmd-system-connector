# Phase 3 — Authentication and security foundation

Status: implemented as an isolated, host-agnostic security library. No public MCP/HTTP endpoint, production database connection, actual employee enrollment, or business operation has been enabled. The package refuses a production environment setting. The ERP branch supplies the isolated host below. Production qualification remains outstanding for everything except the live read-only mode below.

## Host modes

`src/security/mode.mjs` names the two modes. A host must choose one; any other value is refused.

- `isolated`: every reviewed operation, for disposable databases. It refuses production settings.
- `live-read-only`: real data, look-ups only. The host is refused at start if any operation is not a plain view, if self-approval is allowed or if the identity port has no `listCompanies`. The kernel has no approval functions. Enrollment, consent, epochs, the kill switch, audit and rate limits work as in the isolated mode.

`hmd_companies` exists only in the live mode. It returns the number and name of each company the host says the person may open now, at most 1000, and writes one audit record.

Unknown credentials, and any request while the connector is switched off, are refused without an audit row: anyone can send them, and the log never shrinks. Every other refusal is recorded.

## Security boundary

The only trusted identity sources are the ERP's verified browser session and current canonical employee records. The AI client cannot supply its own employee identity, role, field permissions, company grants, approval decision, operation registry, or database transaction. Configure clients, operation contracts, policy and storage only in trusted server code.

The host uses these modules:

| Component | Implementation |
| --- | --- |
| Security kernel | `src/security/index.mjs` |
| Employee enrollment and current identity | `src/security/identity.mjs` |
| Authorization-code, token and revocation core | `src/security/oauth.mjs` |
| Human consent/approval proofs | `src/security/browser-proof.mjs` |
| Operation authorization and approval execution | `src/security/operations.mjs` |
| Canonical ERP service composition | `src/security/erp-ports.mjs` |
| Node cryptography | `src/security/node-crypto.mjs` |
| PostgreSQL transaction adapter | `src/security/postgres-store.mjs` |
| Proposed security-store schema (not applied) | `schema/security-store.sql` |
| Typed public interfaces | `src/security/*.d.mts` |

## 1. Employee enrollment

- An active HMD account is not sufficient: the employee must also be explicitly enrolled by an authenticated authorized ERP administrator.
- Enrollment requires a purpose-bound, single-use human browser proof. The actual administrative permission is resolved by the host.
- Every enrollment change rotates its epoch. Removal prevents future grants and immediately denies existing grants on their next use; re-enrollment does not revive old credentials.
- Every authorization, token exchange, refresh and operation rechecks the current ERP account and authorization epoch. The host must advance the ERP authentication epoch on password/session/account revocation events according to canonical ERP policy.
- The connector kill switch is checked before grants and operations. Turning it off pauses access; it does not itself permanently revoke every credential. Use enrollment/identity epochs or grant revocation for permanent invalidation.

## 2. OAuth-compatible security core

Support the authorization-code flow with mandatory S256 PKCE, exact registered HTTPS redirect URI, client binding, exact resource/audience, and a single non-privileged `hmd:access` scope. State is echoed exactly after successful human consent. It does not replace the host's CSRF and consent checks.

Pre-registered public clients use PKCE without client secrets; pre-registered confidential clients additionally authenticate with a high-entropy secret provisioned by the host, stored only as a digest. No password grant, implicit grant, raw ERP passwords, shared administrator token, or generic proxy is supported. The HTTP layer must validate URI syntax with a standard URL parser, decode OAuth form fields unambiguously, provide safe OAuth errors and redirects, and implement discovery and client registration mechanisms where required. Client interoperability and HTTP protocol conformance are not yet certified.

| Credential | Default life |
| --- | --- |
| One-time browser proof | 60 seconds |
| Authorization code | 2 minutes |
| Access token | 5 minutes |
| Refresh grant family | 7 days absolute |
| Operation approval | 15 minutes |

All lifetimes are bounded by server-side limits. Tokens and codes use 32 random bytes and SHA-256 lookup digests; raw credentials are returned only to the authorized client or trusted browser handler and are not stored in the security records or audit. Use HTTPS, no-store responses, redacted logs, request-size/rate limits and secure host configuration. Browser proofs are purpose/payload-bound, one-time on successful commit, short-lived, and cannot be accepted from an AI client as a substitute for a verified HMD browser session.

Authorization codes and refresh tokens are atomically consumed. A correctly bound reused authorization code or refresh token revokes its grant family. Revocation invalidates access and refresh credentials in the family. Tokens never extend past the family's absolute lifetime. The core deliberately does not trust bearer token role or company claims.

## 3. Operation permissions

Server-owned reviewed descriptors identify the exact resource, business action, contract version, risk classification, input parser and canonical executor. Unknown or unreviewed operations are rejected. Financial and bulk mutations, delete, reverse, void, import, repair, approval, finalization and settings changes cannot be declared ordinary writes. Reads and exports do not require extra approval unless their reviewed contract requires it; normal create/edit actions may execute only if explicitly reviewed and authorized.

The ERP service adapter requires all of: current company context, action/resource access, record/location scope, allowed input fields and business guards (including accounting and record-state restrictions). Read results pass through a positive host field-allowlist projection. Membership is resolved dynamically; new companies are not hard-coded and never become accessible merely because they exist.

Every real operation must obtain its own verified contract in the coverage matrix. No broad read, arbitrary SQL, raw HTTP execution or model-selected permission rule is registered. At this phase the actual operational registry remains empty.

## 4. Sensitive operation approval

1. Authenticate the employee and validate the exact operation input using the server-owned schema.
2. Verify current company, action, record and field authorization.
3. Store a pending approval containing the normalized operation, employee, client/grant family, company, contract version, idempotency key, fingerprint and expiry.
4. Only a verified ERP browser session may review the exact payload or approve/reject it; the host checks the approver's independent company/approval and preview-field permissions.
5. Recheck the requester, grant family, operation schema/version, company/action/record/field permissions, fingerprint, approver identity, and approver authorization at execution.
6. Consume the approval, execute the canonical ERP service, persist the idempotency receipt and audit record in the same transaction.

Self-approval is disabled by default. A future administrator may explicitly configure it only where the host's independent approval policy permits it (for example an owner reviewing their own authorized action). A draft or approval is not proof that a financial operation has posted.

## 5. Transactional persistence

The PostgreSQL adapter accepts a host-managed pool, uses parameterized statements, READ COMMITTED transactions, row-level locks and unique keys, and exposes the same transaction context to trusted canonical business services. Missing-row races are arbitrated by unique keys; a losing transaction must roll back its business effect. The host must perform or lock canonical identity, company membership, permission and record checks within the same transaction, using the ERP's established tenant/RLS rules. This contract is mandatory; the mock tests alone do not prove it.

Do not execute irreversible network side effects from a write handler. Future external side effects need an appropriately scoped transactional outbox. Do not auto-retry a business transaction if the database commit response is uncertain; reconcile by reauthenticating and submitting the same idempotency key. A completed matching operation returns its stored receipt only, not an unfiltered prior response.

The SQL file is a migration proposal, not a deployed migration. It enables RLS and revokes PUBLIC access, but does not provision or grant a service role. Review the schema, tenant isolation, least-privilege service access, append-only audit enforcement, approval data protection and retention/pruning of expired records before any real database use. The test memory store is synthetic-only and is not exported as a production adapter.

## 6. Audit and privacy

Record successful enrollment, grant/rotation/revocation, approval and execution events within their transaction, with trusted employee, company, client, operation, fingerprints and receipts as applicable. Kernel transaction denials attempt a separate sanitized audit event. Pre-transaction malformed input and host HTTP events require the host's redacted security logging; do not claim comprehensive audit coverage yet. Do not log raw bearer credentials, code verifiers, browser proofs or full financial payloads in audit messages. Approval previews require protected storage, field checks and retention controls.

## 7. Verification and next integration

Focused source-level tests: 45/45 passed (29 kernel cases, 9 adapter cases, 7 browser-proof cases). The native Node cryptography algorithm passed the RFC 7636 known-answer vector and token shape/equality checks locally. The full native repository test run, TypeScript build, actual PostgreSQL qualification, canonical HMD adapter wiring and end-to-end OAuth/MCP checks remain unverified. Run `npm run test:security` for focused Node tests and `npm run verify` for the complete connector check; comprehensive CI is deferred to Phase 13 by the owner, not removed or weakened.

Phase 4 mounts the transport and host integration in an isolated ERP environment. Phase 13 must resolve the carried-forward Phase 2 findings and validate actual HMD identity, permission, approval, persistence, concurrency, threat model, and release compatibility. Phase 14 verifies client installation; Phase 15 requires explicit approval and production rollout gates.

See [ERP host integration contract](security/ERP_HOST_INTEGRATION.md) and [verification evidence](verification/PHASE3_SECURITY.json).

## Isolated ERP host

The paired ERP branch supplies `createIsolatedHmdHost` under `server/services/hmdConnector`. It accepts test processes and disposable loopback database names only. It opens no listener and mounts no application routes. Provision the ERP migrations and security schema first. The 0.33.0 package keeps this host isolated. Package verification does not authorize workspace access.

- Supply registered OAuth clients, a trusted issuer, a live enable switch and explicit employee/company operation lists. Empty grants register zero tools. The registry lists the union of configured tools. Each invocation independently checks the caller, company and live rights.
- Use a fresh ERP password or passkey session. Master logins, elevated factory overrides, expired sessions and missing session markers cannot consent or confirm. The stored session is read again for each proof. OAuth tokens have their own revocable lifetime. Changes to the user row or configured grants invalidate existing token identity epochs.
- Enrollment requires a different administrator with authority in every target company. The browser adapter requires same-origin POST, an exact body and CSRF protection. Approval decisions also require review of the exact fingerprint in the same session within five minutes. Restarting the process discards reviews and previews.
- Operation checks use the pinned database transaction, active membership, ERP legacy and effective permissions, current overrides, explicit grants and canonical service restrictions. Restricted cost visibility blocks whole results. Linked operations require grants on both sides. The in-memory vault accepts scoped purchase attachments only.
- See [owner Phase 4](OWNER_REPORTS.md) for the current catalog and approval-gated report adapter. Direct bulk reads remain forbidden.

### Permission evidence

`audit/isolated-page-permissions.json` maps all 340 actions across 94 audited pages to their ERP resource and action. Direct page dispatch is denied throughout. The independent `audit/isolated-operation-policy.json` lists the required action for each descriptor, including the write permission required to preview it. Neither inventory authorizes a route or establishes business parity. The static baseline and production enabled count in ERP_COVERAGE.json remain unchanged.

Run `node scripts/isolated-permissions.mjs ../ERP-FACTORY-SYSTEM` to compare the ERP policy copy and page inventory. Without a path it prints the page map for review. Four focused connector tests passed in `tests/isolated-policy.test.mjs`. Two ERP tests passed in `tests/hmd-connector-isolated-host.database.test.ts` using disposable PostgreSQL 18 and synthetic browser sessions. They exercise registry assembly, authorization code exchange with PKCE, attendance access, revocation, scoped ERP queries, independent approval of draft deletion and exact receipt recovery after journal posting. They do not certify all business operations, actual login screens, client interoperability or production rollout.
