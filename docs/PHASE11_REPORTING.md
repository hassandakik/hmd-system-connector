# Phase 11 — reporting and business intelligence

For the current 0.37.0 isolated integration, see [report and worker contracts](OWNER_REPORTS.md). The earlier evidence below retains its original scope.

The repository-wide static audit and separately reviewed Phase 11 canonical report binding are both pinned to ERP `e82a2aa88b69db311f8878f76053e9295c320be7`. Older Phase 6–10 operation-contract reviews remain separately pinned to ancestor `b22b2d1ce2e434656546a8f80a3966c745b8d647`; neither pin is runtime or production truth.

The optional reporting layer registers no tools by default. A trusted isolated host may bind a reviewed canonical report service with a closed filter schema, bounded pagination, positive row projection, per-record authorization, export permission, immutable source revision and service provenance. Bindings are JSON-only unless they explicitly declare a rendered format, supply an authorized download service and receive an isolated private file vault. The connector never fabricates rendered output.

Existing evidence has three distinct scopes:

- `hmd_report_history` reads canonical Report Builder run metadata; it does not generate or download a report.
- Fourteen current-state bindings read named canonical Report Builder sources; they deliberately exclude financial/period sources and do not imply workbook parity.
- `hmd_report_account_period` is the first generated financial-report binding. It is fixed to one reviewed owner company, ledger account, USD period, published template and definition digest. The ERP service reads the canonical `account-balances` source, captures an independent repeatable-read snapshot, renders and quality-checks the workbook, stores it encrypted, and rechecks current permission on download. The connector validates the immutable artifact metadata and copies the exact XLSX into its actor/company-scoped short-lived vault.

The migrated PostgreSQL proof uses synthetic February 2026 entries only and reconciles opening 100.25 + debit 40.10 - credit 15.05 = closing 125.30 independently from the workbook. It also proves workbook parity, foreign-company denial, current `reports.builder.use` revocation and denial of the already-issued private connector file after revocation.

Production remains disabled. This is not general financial BI: other account kinds, currencies, arbitrary periods/templates, consolidated companies, CSV/PDF, scheduled or external delivery and production installation remain unverified and unavailable.
