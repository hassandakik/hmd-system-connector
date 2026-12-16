# Architecture and boundaries

## Target (runtime integration not implemented)

Compatible AI client -> authenticated MCP endpoint inside the existing ERP service -> explicit tool registry -> ERP identity and permission checks -> approval/validation and existing business services -> ERP database. Keep the connector code in its own repository and integrate a pinned, tested revision into the existing service. No separate permanent service is required by the plan. Transport, SDK selection, authentication and actual integration contracts are deferred to their respective phases.

Selected employees use individual ERP identities; all current and future companies are discoverable only within their actual permissions. Tool availability never grants additional permissions. Reads and ordinary allowed writes do not require extra ERP approval; sensitive, financial, destructive, permission-changing and bulk operations require server-side approval tied to exact action, target, payload and actor, with expiry, replay protection and reauthorization at execution. Client confirmation is separate. Use transactional rollback, idempotency, audit events and explicit operation outcomes. Do not promise physical deletion where ERP retention rules require reversals or soft deletion.

## Environments and deployment

Start with synthetic data and isolated infrastructure. Production activation is disabled until authentication, access checks, contract tests, accounting integrity, load tests, employee installation eligibility and rollback are verified. Apply rate limits, bounded queues, cancellation, observability and a kill switch. Store secrets only in protected environment configuration. Scheduled jobs have an owner, scoped permission, job history and approval enforcement; revocation must stop future runs. External results are untrusted; avoid sending unnecessary ERP data to AI clients. Cross-repository compatibility must be enforced with CI using pinned revisions; Phase 2 defines the authoritative contract inventory and subsequent implementation activates the gate.

Phase 1 has no server, database client, MCP tool, network access or operational credentials. Its source validates a seed inventory only; it is not an authorization system.

## Implemented Phase 3 security foundation

See [security design](SECURITY.md). The isolated security library implements grant lifecycle, explicit enrollment, browser consent/approval proofs, strict operation policy, canonical ERP ports and transaction-bound approvals/idempotency. Node crypto and an injected PostgreSQL store adapter are provided, but actual ERP host binding, reviewed migration, permission projection and OAuth/MCP transport are not installed. Phase 4 must bind these components only in an isolated environment; Phase 13 includes full deferred verification. No production endpoint or registered ERP action exists.

## Implemented Phase 4 MCP foundation

The isolated core now exposes a stateless JSON-response MCP transport with modern/legacy protocol handling, an explicit reviewed tool registry, OAuth-compatible metadata/token endpoints and browser consent. The Node host assembly connects the Phase 3 security ports and a host-owned transaction store; it installs no listener and has no production mode. An optional isolated attachment vault is bounded and scoped. Actual HMD host adapters, routes, database policy and tool implementations are not mounted. See docs/MCP_ENGINE.md and docs/mcp/ISOLATED_HOST.md.

## Phase 5 scoped read foundation

The isolated assembly can accept explicit, pinned read bindings. Audited page/action metadata is a candidate allowlist only; canonical permission and service checks, per-row authorization and positive field projection are still mandatory. The real ERP operation bindings and actual comparison evidence remain incomplete. See docs/PHASE5_READS.md. No production activation.

## Phase 6 purchase import foundation

The optional isolated purchasing layer accepts scoped attachments, validates an ordinary USD purchase document, checks a canonical plan and issues an ephemeral exact-preview reference. The existing security kernel controls human approval and idempotent receipt; posting revalidates all data and uses a transaction-bound ERP adapter. The qualified first adapter handles one ordinary single-company USD PO/container, canonical supplier liability and GIT accounting only. It does not invoke the legacy multi-transaction route. Specialized workflows remain blocked. See docs/PHASE6_PURCHASING.md.

## Phase 7 tracking and inventory foundation

Optional isolated bindings expose bounded reads, a revision-checked ordinary tracking edit, sensitive ordinary inventory preview/approval/execute tools, and a separately configured linked first-receipt contract. Stock plans carry exact before/after quantities and values, journals, and original movement/voucher retirement evidence. The linked plan carries immutable trade, relationship, source/destination PO, warehouse/account, landed allocation and GIT settlement identity; optional local charges additionally carry exact destination paid-from accounts, capitalized allocation and one Payment voucher effect per charge. The connector checks structural invariants and exact revalidation; the trusted host must enforce authoritative business rules, locks, natural identities, all accounting effects and the caller transaction. Bounded real adapters exist only on the development branch; no production endpoint is installed. See docs/PHASE7_INVENTORY.md.

## Phase 8 accounting foundation

Optional isolated bindings expose exact bounded financial reads and approval-controlled posting/reversal/reconciliation. The connector validates statement and trial-balance arithmetic, fixed-scale balanced journals and exact plan/source identity, compares independently reported persisted effects with the approved plan, and aborts on mismatch. The host must use authoritative account attribution, permissions, period locks, transaction and business workflows; no real bindings or production endpoint installed. See docs/PHASE8_ACCOUNTING.md.

## Phase 9 Factory foundation

Optional isolated Factory bindings expose scoped reads, independently evidenced physical pressing confirmation, same-day attendance and approval-controlled production closure, pending bale creation, pressing finalization, dispatch, invoicing, sacks stock movement and bonus payout. Validate exact quantities/values, identities, state transitions and actual persisted effects; trusted canonical services must enforce the complete Factory lifecycle and caller-transaction boundary. No real ERP binding or production mount. See docs/PHASE9_FACTORY.md.

## Phase 10 remaining modules foundation

Optional explicit remaining-module bindings cover narrow Retail/ERP POS, draft, refund, stock count, Properties, HR/party and named permission operations. Enforce exact actor/company/location and canonical stock/payment/ledger effects, physical count evidence, current approvals and independent transactional read-back. Named permission revocation is a restricted non-escalating contract, not a general admin tool. The page/action disposition records all original audit actions with no verified operational coverage. Actual adapters remain unbound and production disabled. See docs/PHASE10_REMAINING.md.
