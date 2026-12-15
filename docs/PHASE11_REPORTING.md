# Phase 11 — reporting and business intelligence

The repository-wide static audit and separately reviewed Phase 11 canonical report binding are both pinned to ERP `e82a2aa88b69db311f8878f76053e9295c320be7`. Older Phase 6–10 operation-contract reviews remain separately pinned to ancestor `b22b2d1ce2e434656546a8f80a3966c745b8d647`; neither pin is runtime or production truth.

The optional reporting layer registers no tools by default. A trusted isolated host may bind a reviewed canonical report service with a closed filter schema, bounded pagination, positive row projection, per-record authorization, export permission, immutable source revision and service provenance. JSON, CSV, XLSX and PDF are format requests only; the connector does not fabricate rendered output or claim parity with ERP exports.

Production remains disabled. Canonical ERP report bindings, aggregate authorization before calculation, rendered-file verification, PostgreSQL integration and Phase 13 qualification remain required.
