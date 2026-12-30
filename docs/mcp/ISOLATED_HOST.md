# Mounting the connector inside an isolated HMD service

This is a host integration contract, not a live installation. The connector package is private at npm level and currently hosted in a public Git repository; do not commit production credentials, customer data, real employee identifiers, database exports or secrets.

1. Prepare a disposable isolated HMD environment and approved transaction-store schema, roles and RLS. Do not automatically apply the draft SQL.
2. Import `createIsolatedErpMcpIntegration` from `hmd-system-connector/mcp/erp-host`. Set `environment: "isolated"` and `productionEnabled: false`. Supply an isolated host issuer and exact host/origin allowlists, pre-registered OAuth clients, and the trusted isolated database pool or transactional test store.
3. Supply canonical HMD identity, company membership, resource/action, record scope, input/field and operational guard services described in Phase 3's ERP host contract. Supply the browser host's actual session resolver, readSession, verifyHumanIntent and confirmConsent. The latter must verify real user interaction against the consent request and session, not merely trust an AI flag. Browser administration remains restricted to the existing HMD authenticated settings/approval flows.
4. Mount the returned handler on the exact reserved paths in the isolated service's reviewed routing/authentication boundary, before a body parser consumes the request stream. The adapter only falls through on unrelated paths and never accepts user-selected identity or forwarding headers as authority.
5. Start with an empty tool list. In the business-operation phases, add only reviewed tool definitions and strict schemas using canonical services. The assembly passes the same transaction context through permissions, approval consumption, posting and receipts.
6. Use `attachmentVault` only through trusted host adapters, with current authorization. The vault is temporary; it is not production upload storage or a client-visible file system.

Phase 4 did not change the main ERP repository, its routes, service settings, database or deploy configuration. The actual binding to the canonical ERP implementation, migration/tenant-policy review, native end-to-end tests, client registration/installation and deployment remain required. See Phase 13 and 14 acceptance gates.

`npm run test:mcp` contains fictional-data protocol and loopback HTTP tests. It starts an ephemeral localhost server in the test only, uses registered fictional callback URLs without following them, and creates no production connection.

## Phase 5 read layer (development)

Optionally supply the `reads` configuration with the audited ERP revision and an explicitly reviewed, trusted host binding list. See [Phase 5 read contracts](../PHASE5_READS.md). The default remains empty. Bind only canonical transaction-bound queries with explicit company and record scope before pagination, per-record checks, and positive field projections. Never construct bindings from AI input or auto-register routes; exports require export permission. The HMD service is still unmounted and no canonical read operation has been enabled.

## Phase 6 optional purchasing integration (development)

A reviewed host may supply `purchasing` with the pinned ERP revision, review ID and canonical service adapter, and must supply `authorizeAttachment` for the shared scoped vault. Without this configuration, the purchase tools are absent. The ERP development branch supplies a qualified bounded adapter for one ordinary single-company USD PO/container: safe literal XLSX decoding, current import authorization, read-only planning and atomic canonical voucher/GIT posting in the supplied transaction. Do not mount the legacy multi-transaction route or bypass the security kernel. Scope and remaining blockers are in [Phase 6 purchasing](../PHASE6_PURCHASING.md). No production endpoint is installed.

## Phase 7 optional tracking and inventory integration (development)

A reviewed host may supply `inventory` with the pinned ERP revision and an explicit per-operation binding list. An empty list adds no ordinary inventory tools. Supplying the optional `reviewId` and `linkedReceiptServices` adds the dedicated linked first-receipt tools; omitting them adds none. Every binding must enforce canonical operation and target authorization and use the same host transaction for planning, revision checks, posting and idempotent audit/receipt. Do not call ERP wrappers that open independent transactions. Preserve Phase 6 purchasing and Phase 5 read policy composition. See [Phase 7 scope and blockers](../PHASE7_INVENTORY.md).

## Phase 8 optional accounting integration (development)

A reviewed host may supply `accounting` with the pinned ERP revision and explicit per-operation bindings. No configuration or an empty list registers no accounting tools. Bind exact canonical account/financial permissions, current period guards and caller-owned transactions. Recompute actual persisted effects after posting; never echo the plan. Do not use generic voucher endpoints or direct SQL to bypass business services, and do not disable database locks. See [Phase 8 scope and blockers](../PHASE8_ACCOUNTING.md). Existing read, purchasing and inventory policies remain composed.

## Phase 9 optional Factory integration (development)

A reviewed host may supply `factory` with the pinned ERP revision and explicit per-operation bindings. Empty or omitted configuration registers no Factory tools. Require exact company/tab/action and target permissions, authoritative scan evidence, Beirut business date, canonical source identity, transaction-owned lifecycle and independent read-back. Do not supply simulated scan evidence or legacy wrappers as real adapters. Existing purchasing, inventory and accounting policy layers remain composed. See [Phase 9 scope and blockers](../PHASE9_FACTORY.md).

## Phase 10 optional Retail, POS and remaining modules (development)

A reviewed host may supply `remaining` with the pinned ERP revision and explicit binding list. Empty or omitted config adds no tools. Require actual transaction-bound canonical ERP policy, source identities, price and account evidence, physical count verification, receipt and exact actual effect read-back. The layer rejects unmodeled financial/access changes. Named permission revocation must use a reviewed atomic security-audit and immediate session/epoch revocation adapter; do not call legacy route wrappers. Existing earlier policy layers remain composed. See [Phase 10 scope and blockers](../PHASE10_REMAINING.md).
