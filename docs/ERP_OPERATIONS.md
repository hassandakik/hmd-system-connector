# Owner Phase 2 — ERP business operations

The paired ERP branch implements the isolated ERP contracts below. A trusted test host must explicitly grant operations. The default registry is empty. The paired connector package is 0.34.0. See the [integration matrix](verification/ERP_INTEGRATION_0_34_0.json) and [package evidence](verification/PHASE14_PACKAGE.json). No public route or production grant was added.

| Domain | Descriptors | MCP tools | Supported operations |
| --- | ---: | ---: | --- |
| ERP queries | 54 | 54 | 32 lookups and 22 independently granted, paginated JSON exports |
| Purchasing | 4 | 6 | Ordinary and linked workbook preview, preparation and approved execution |
| Inventory | 20 | 28 | Tracking, stock and charge reads, tracking edits, transfers, adjustments, offloads, linked receipts and bounded reversals |
| Accounting | 17 | 23 | Statements, trial balance, vouchers, FX, reconciliation, journals, payments, receipts and approved reversals |

These 111 ERP tools are joined by 76 Factory and remaining module tools. The 16 separate bulk reporting descriptors are covered by [owner Phase 4](OWNER_REPORTS.md). Historical stage numbers in operation IDs are stable API identifiers.

## Lookup and export contract

Each read takes a company ID plus an input with limit from 1 through 100, offset from 0 through 1000000 and a closed filters object. An optional positive id selects a single row. Search matches literal text within the approved columns. The following suffixes follow the `hmd_erp_` prefix. Only names explicitly listed in `audit/isolated-erp-reads.json` support the additional `_export` suffix.

| Lookup | Required filter | Returned values |
| --- | --- | --- |
| customers, suppliers, banks, accounts | None | Active codes and names, with ledger type for accounts. No contact details, balances, account numbers or system ledgers |
| proformas | supplierId | References for the active supplier |
| rates | None | Recorded pair, date and exact rate |
| vouchers, optional, sales | None | Separate posted, optional and sales headers with recorded currency and total |
| daybook | date in YYYY-MM-DD | Posted ERP headers by voucher date |
| journal | voucherId | Posted entries with native and base amounts, exchange rate and convention |
| ledger | ledgerAccountId | Direct entries on the visible ledger, excluding derived balances |
| stock, aliases, locations | None | Active catalog, code mappings and locations |
| inventory | locationId | Stored on-hand quantities per item |
| containers, purchases | None | Container status, import date and order references |
| container_orders | containerId | Purchase orders attached to the specified container |
| purchase_lines | poId | Line quantities and current article codes |
| supplier_orders | supplierId | Purchase orders for one active supplier |
| container_lines | containerId | Article codes and quantities across purchase orders |
| item_inventory | stockItemId | On-hand quantities by active location |
| sale_lines | voucherId | Posted sales article codes and quantities |
| transfer_lines | transferId | Quantities and effective source and destination locations |
| adjustment_lines | adjustmentId | Quantities, location and adjustment type |
| item_purchases, item_sales, item_transfers, item_adjustments | stockItemId | Individual lines by item with parent IDs, without valuation or totals |
| transfers, adjustments | None | Posted movement references with active locations |

All reads require a live ERP membership, operation grant, applicable legacy page and field permissions, effective resource decisions and unrestricted location scope. Exports also require export rights and the relevant legacy export flags. Data is selected with explicit fields in the security transaction. Each result is compared to a fresh authorized page before projection. Incomplete currency evidence aborts the page. No live rates or inferred amounts fill missing history. The five old global search helpers remain disconnected.

## Purchasing and recovery

A single ordinary USD workbook can contain several POs for the same supplier and container. The ERP cent allocator splits each charge and discount by item value in workbook order. Each PO has its own lines, posting identity, balanced supplier voucher, goods-in-transit synchronization and audit record. Container charges and the import log are recorded once. Duplicate PO detection covers the complete workbook. All changes share the caller's transaction.

On a retry after restart, the security transaction locks the employee and company receipt for the original idempotency key. Current access and the exact stored fingerprint are required. The kernel returns that committed receipt without another posting. Uncommitted work needs a valid preview and independent approval. No expiry exception authorizes a new write.

## Evidence and boundaries

The ERP host fixture uses synthetic browser sessions, a migrated loopback database and the real OAuth and MCP handlers. The purchase fixture uses the public registry with synthetic identity. These fixtures exercise different boundaries. The historical audit remains pinned. The new mapping records source blobs separately so a page or route alone cannot authorize a tool.

The implemented scope excludes arbitrary page execution, unrestricted account access, guessed historical FX, multi-currency writes, parent-paid freight, implicit item creation, negative-quantity imports and special linked corrections or charged receipt reversals. Existing financial and stock guards continue to reject unsupported cases. These limits matter when evaluating full ERP parity. The Factory, Retail, POS and Properties workflows belong to owner Phase 3. Report generation, bulk delivery and automation belong to Phase 4. Full regression, client interoperability, independent sign-off and CI belong to Phase 5. Production rollout requires separate approval.
