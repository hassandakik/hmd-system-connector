# HMD SYSTEM AI Connector

Private-access ERP connector foundation, developed in this repository and intended to run inside the existing HMD application service. The package is not published to npm. The host chooses the isolated test mode or, since 0.41.0, a live mode that can only look things up (docs/PHASE15_ROLLOUT.md). Phase 1 contains no live integration, credentials, financial records, MCP transport or executable ERP actions.

See [module coverage](docs/MODULES.md) and [reports and scheduled jobs](docs/OWNER_REPORTS.md) for the 0.37.0 isolated host, approvals and evidence requirements.

## Development

Use Node.js 22 or 24 and npm. Run `npm ci`, then `npm run verify` (strict typecheck, build, tests and project consistency checks). `npm run build` emits the library to `dist/`. The CI workflow runs the same checks on both supported Node major versions.

## Project records

- [Architecture and security boundaries](docs/ARCHITECTURE.md)
- [Development roadmap](docs/ROADMAP.md)
- [Phase progress](PROGRESS.md)
- [ERP coverage seed](ERP_COVERAGE.json)
- [Agent instructions](AGENTS.md) and [Claude instructions](CLAUDE.md)
- [Changelog](CHANGELOG.md) and [version](VERSION)

The coverage seed is a list of proposed module families, not evidence of API coverage. Phase 2 must discover actual pages, actions and permissions. No operation is enabled by this foundation. Never commit production data, credentials, exports, real user identifiers or deployment configuration containing secrets.

## Phase 2 audit baseline

See [audit report](docs/ERP_AUDIT.md), [coverage](ERP_COVERAGE.json), [route inventory](audit/routes.json), [page and tool catalog](audit/catalog.json), [navigation evidence](audit/navigation.json) and [source lock](audit/source-lock.json). Run `npm run audit:erp -- /path/to/erp-git-checkout` to reproduce the snapshot from the pinned revision; no ERP code is executed. The inventory is static, not production authorization. Phase 2 verification remains open; no MCP tools are enabled.

## Reconciled audit and source candidate mapping

The 11 additions and 70 guard replacements are exactly accounted for by upstream reviewed deltas. See [reconciliation](audit/reconciliation.json) and [operation backlog](audit/operations.json). Run `npm run audit:source-map -- /path/to/pinned/erp /new/report.json` to scan exact literal callsites on a clean checkout. The isolated ERP audit workflow reproduces the evidence and runs upstream registration/permission checks without production credentials. Phase 2 acceptance still requires verified results and semantic review. No operation is enabled.

## Isolated verification evidence

[Verified run evidence](audit/verification-evidence.json) records 45 passed upstream tests, the literal source scan and the failed standalone frontend permission audit. The test-only registration tracer in the isolated workflow records actual source frames for generated route paths; its new run is not yet verified. The ERP-side compatibility gate is proposed in [draft PR #3929](https://github.com/hassandakik/ERP-FACTORY-SYSTEM/pull/3929), not active on main.

[Existing AI tool reuse review](docs/EXISTING_AI_TOOL_REVIEW.md) covers all 13 current registry entries and identifies preview/placeholder behavior before external reuse.

[Verified runtime route trace](docs/verification/PHASE2_RUNTIME_TRACE.json) captures the actual registration callsites of all 2,622 routes, including all paths not found by the initial literal scan. The independent frontend permission audit remains failing; Phase 2 acceptance remains open.

## Phase 3 — security foundation (v0.3.0)

The private package exports `hmd-system-connector/security`, `/security/node-crypto`, `/security/postgres`, `/security/erp-ports`, and `/security/browser-proof` with typed contracts. The security kernel supports isolated employee enrollment, authorization-code + S256 PKCE, rotating/revocable opaque credentials, company/action/record/field checks through trusted ERP ports, human approval proofs, atomic approval execution and idempotent receipts. It does not install an OAuth or MCP endpoint and refuses production mode. No actual ERP operation is registered and no SQL migration has been applied.

Read [security design](docs/SECURITY.md), [canonical ERP host integration](docs/security/ERP_HOST_INTEGRATION.md) and [verification evidence](docs/verification/PHASE3_SECURITY.json). Run `npm run test:security` for the focused native suite. Comprehensive CI is deferred to Phase 13; existing automatic workflows and safety gates remain unchanged.

## Phase 4 — isolated MCP engine (v0.4.0)

The package exports `hmd-system-connector/mcp`, `/mcp/erp-host`, `/mcp/node-http`, `/mcp/node-wire`, `/mcp/schema`, `/mcp/browser-consent` and `/mcp/isolated-files`. The transport supports a bounded modern and legacy MCP JSON-response subset, OAuth metadata and PKCE endpoints, explicit reviewed tool registration, strict input validation, separate sensitive prepare/execute tools, authenticated browser consent, rate limits, and company/employee-scoped temporary attachment references. The trusted assembly defaults to an empty operation list and rejects production mode.

Read [MCP engine](docs/MCP_ENGINE.md), [isolated HMD mount contract](docs/mcp/ISOLATED_HOST.md), and [verification evidence](docs/verification/PHASE4_MCP.json). Use `npm run test:mcp` for the native tests. No real ERP service, browser identity, migration, operation or client installation is enabled. Full certification is deferred to Phase 13; existing CI workflows are unchanged.

## Phase 5 — scoped read layer (v0.5.0 development)

The package exports `hmd-system-connector/reads` for explicit source-reviewed read bindings with bounded paging, canonical row authorization and closed output validation. See [read implementation and blockers](docs/PHASE5_READS.md), [candidate coverage](audit/phase5-read-coverage.json) and [focused evidence](docs/verification/PHASE5_READS.json). No real operation has been bound or enabled; comprehensive CI remains deferred to Phase 13.

## Phase 6 — purchasing and Excel import (bounded canonical binding)

The package exports `hmd-system-connector/purchasing` for isolated ordinary and linked USD purchase pipelines with literal XLSX rows, preview reconciliation, exact approval, revalidation and atomic posting. The ERP development branch qualifies one ordinary single-company PO/container path and a separate Properties-to-ERP linked path with multiple source POs, existing supplier stock mappings and exactly one destination OTW PO. Package defaults remain empty and production-disabled; non-USD, implicit catalog creation, Factory dispatch, offload/correction and repair workflows remain blocked. See [scope and blockers](docs/PHASE6_PURCHASING.md), [source evidence](audit/phase6-purchasing.json), [ordinary verification](docs/verification/PHASE6_PURCHASING.json) and [linked PostgreSQL evidence](docs/verification/PHASE6_LINKED_POSTGRES.json).

## Phase 7 — tracking and inventory foundation (v0.7.0 development)

The package exports `hmd-system-connector/inventory` for isolated, explicit stored tracking/stock/offload-charge reads, revision-checked tracking metadata edits and exact approval-controlled stock transfers, adjustments, offloads and reversals. See [scope and blockers](docs/PHASE7_INVENTORY.md), [source evidence](audit/phase7-inventory.json), [focused contract tests](docs/verification/PHASE7_INVENTORY.json), [general PostgreSQL evidence](docs/verification/PHASE7_POSTGRES.json), [linked-receipt evidence](docs/verification/PHASE7_LINKED_RECEIPT_POSTGRES.json), and [permanent linked-reversal evidence](docs/verification/PHASE7_LINKED_REVERSAL_POSTGRES.json). The ten original contracts produce up to 22 conditional tools; the separately configured first-receipt and permanent-reversal contracts add three each and remain absent by default. All twelve have bounded real ERP bindings verified through the public connector entry point on disposable migrated PostgreSQL. Ordinary offload remains limited to a first same-day USD receipt with pre-existing charge accounts. The linked receipt supports a pristine first Excel-linked Properties-to-ERP GIT settlement with optional exact destination duties, transport and additional local charges paid through pre-existing eligible destination accounts and capitalized into stock. The permanent reversal supports only a pristine uncharged committed historical direct-GIT receipt, preserving the original voucher and posting exact compensating stock and ledger effects. Excel-linked reversal, charged or lifecycle-corrected reversal, shortage, replacement and broader correction paths remain blocked; broader permission and specialized parity remain open.

## Phase 8 — accounting and financial operations foundation (v0.8.0 development)

The package exports `hmd-system-connector/accounting` for isolated statement pages, trial balance, ordinary USD voucher detail, recorded FX and reconciliation reads; approval-controlled ordinary USD journals, receipts, payments, append-only exact voucher reversal and exact cash/bank reconciliation match/void. See [scope and blockers](docs/PHASE8_ACCOUNTING.md), [source evidence](audit/phase8-accounting.json) and [focused tests](docs/verification/PHASE8_ACCOUNTING.json). Eleven contracts produce up to 23 conditional tools. All eleven have fail-closed canonical ERP bindings verified through the public connector entry point on migrated disposable PostgreSQL. The mutation subset is ordinary local USD only; multi-currency, specialized/linked workflows, statement import/export and broader reporting parity remain open.

The isolated host covers report history, 22 canonical sources and a separate published workbook. The private automation/worker export supports scheduled approval preparation and count-only alerts. The first bounded generated report is a fixed reviewed USD ledger-account period report. Its ERP adapter runs the canonical source and published template through the snapshot, renderer, quality gate, encrypted private store and authorized XLSX download path, then places the exact bytes in the connector's short-lived actor/company-scoped vault. See [scope and remaining blockers](docs/PHASE11_REPORTING.md) and [PostgreSQL evidence](docs/verification/PHASE11_FINANCIAL_REPORT_POSTGRES.json).

## Phase 9 — Factory operations foundation (v0.9.0 development)

The package exports `hmd-system-connector/factory` for isolated production, bale, pressing, dispatch, invoice, sheets/sacks, attendance and bonus contracts. See [scope and blockers](docs/PHASE9_FACTORY.md), [source evidence](audit/phase9-factory.json), [focused contract tests](docs/verification/PHASE9_FACTORY.json), and [PostgreSQL attendance evidence](docs/verification/PHASE9_POSTGRES.json). Seventeen contracts produce up to 31 conditional tools. `attendance_read` and same-day `attendance_set` have real ERP bindings verified through the public connector entry point on disposable migrated PostgreSQL; the other fifteen contracts and broader permission parity remain open.

## Phase 10 — Retail, POS and remaining modules

The package exports `hmd-system-connector/remaining` for isolated Retail/ERP POS sales, drafts, returns, stock counts, Properties rental, employee/party and restricted administration contracts. See [scope and blockers](docs/PHASE10_REMAINING.md), [source evidence](audit/phase10-remaining.json), [complete page-action disposition](audit/phase10-page-disposition.json), [focused contract tests](docs/verification/PHASE10_REMAINING.json) and [PostgreSQL draft evidence](docs/verification/PHASE10_POSTGRES.json). Four POS-draft contracts plus bounded stock-count and completed USD sale-history reads now have canonical ERP bindings verified through the public connector entry point on migrated disposable PostgreSQL. Drafts never post, and the sale read minimizes output while requiring explicit cost permission. The other 19 contracts and broader Phase 10 parity remain open; package defaults and production registration remain disabled.

## Phase 13 — native PostgreSQL qualification

The ERP development branch provides a repeatable, fail-closed Phase 13 runner for 17 PostgreSQL-backed connector suites, including bounded canonical Retail stock-count and exact minimized sale-history reads. It accepts only an explicitly confirmed loopback PostgreSQL 18 admin database, creates and drops one unique database, applies all 84 ERP migrations and the connector security schema, runs suites serially, and records exact ERP/connector commits, trees, per-scenario results and output digests. PostgreSQL 16 Report Builder incompatibility remains one explicit skip. This does not claim whole-repository or client certification. See [matrix evidence](docs/verification/PHASE13_POSTGRES_MATRIX.json).
