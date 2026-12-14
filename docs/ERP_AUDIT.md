# Phase 2 — pinned static ERP inventory

ERP revision: `13a13b444bafe3f48b7167d2074d1790124e4eed`. Evidence comes from immutable repository files, not a live database or production probing. Six core and eighteen navigation/catalog source hashes plus eleven selected permission source references are recorded under audit/ (some overlap). The generated core and navigation inventories were validated against retrieved files. This is a static implementation baseline, not an exhaustive handler or runtime certification.

| Metric | Count |
|---|---:|
| Registered route snapshot | 2,611 |
| Access-rule snapshot / union records | 2,622 |
| Unique registered method/path pairs | 2,544 |
| Middleware mounts | 89 |
| Shared route guard-chain differences | 70 |
| Access-only / registration-only | 11 / 0 |
| Cataloged business pages | 94 |
| Cataloged page-path entries | 216 |
| Cataloged page/action entries | 340 |
| Frontend literal Route path occurrences | 308 |
| Distinct literal Route paths in selected entry files | 270 |
| Dynamic Route path occurrences in selected entry files | 1 |
| Factory canonical page keys | 62 |
| Properties navigation paths | 38 |
| ERP feature keys | 21 |
| Factory permission keys found in selected catalog | 84 |
| V2 policy actions / resources | 13 / 33 |
| V2 candidate route/action keys | 116 |
| Existing AI registry entries | 13 |
| Enabled connector operations | 0 |

## Evidence and scope

- The route inventory is the union of both existing ERP manifests, numbered by registration occurrence; duplicate method/path registrations remain distinct. Guard chains are compared but not copied. Recorded auth, company scope and permission keys are evidence only; none authorizes a connector call.
- The frontend catalog declares 43 ERP, 36 Factory, 5 POS/Retail, 8 Properties and 2 Supplier Partner business pages. Navigation extracts include additional literal paths and Factory/Properties catalogs; they overlap and must not be summed into a total page count. Dynamic paths and aliases require resolution. The UI catalog is not a server authorization policy.
- The candidate route review is explicitly candidate-only upstream. It is not a verified mapping for every route. POST may be an export/read, edit, finalize or reversal; HTTP method alone cannot define intent.
- Existing AI Command Center registry: 9 read and 4 draft entries. All 13 names have corresponding executor switch cases. Reuse only after evaluating exact permissions, company/record scope, field/cost visibility, validations, transaction behavior and approval enforcement.
- Identified permission architecture sources include effective permission evaluator, role permissions, Factory page/action/field catalogs, ERP write guards, AI access and redaction. Legacy and V2 effective behavior is configuration-dependent; do not assume a role or permission merely from source names.
- The source tree comprises 14,085 tracked blobs, including 2,129 under server/routes and 1,709 under server/services. These include tests and non-runtime files, not verified handlers.
- The seed families remain review_required; they do not constitute a one-to-one mapping of modules or all calculations. No operation is exposed; no production data or credentials are used.

## Outstanding acceptance work

1. Reconcile 11 access-only records and 70 changed guard strings against actual route registration at the pinned revision; determine intended versions and regenerate upstream manifests with their owning tests. Do not edit ERP in this audit.
2. Resolve dynamic frontend paths, catalog aliases, routes outside selected entry files, page-only presentation operations and new pages missing from the upstream catalog.
3. For each applicable action, map actual request handler and canonical business service, exact read/write/sensitive classification, company and record scope, field/export permissions, input/output schemas, posting/reversal and idempotency requirements, or propose an explicitly reviewed non-tool exclusion. Identify authoritative calculation services for reports.
4. Run the ERP's route, access, frontend catalog and relevant contract tests on an isolated checkout; verify actual registration and effective permissions. No production data.
5. Activate the compatibility gate described in COMPATIBILITY_GATE.md in both repositories in a reviewed change.

## Reproduction and verification

Run `npm run audit:erp -- /path/to/erp-git-checkout` with the pinned commit available locally. The script checks source blob hashes, reproduces core and navigation evidence, and checks tracked file counts using Git objects. It does not execute ERP code or contact the ERP service. `npm run verify` checks internal consistency and rejects enabling unaudited records. Core build and validation plus six negative checks were executed against the retrieved source; navigation build and validation plus a negative count check were also executed. Full Node CI and isolated upstream ERP checks have not been confirmed. A further source retrieval returned a ref-not-found error; do not assume the pinned revision is still available remotely until verified. Upstream drift reconciliation and complete semantic review are required before accepting Phase 2 as fully complete.
