# HMD SYSTEM AI Connector

Private-access ERP connector foundation, developed in this repository and intended to run inside the existing HMD application service. The package is not published to npm. Phase 1 contains no live integration, credentials, financial records, MCP transport or executable ERP actions.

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
