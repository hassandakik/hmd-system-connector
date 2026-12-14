# Existing AI tool reuse review — Phase 2

ERP source revision: `f97c2af3fff76080f9b1eaefb549faa21662d926`.

All 13 registry entries were compared against their implementation switch cases and the existing AI task/approval flow. This is a static reuse review, not a verified connector implementation or a report of exploitable production defects. Nothing is enabled by this review.

| Existing tool | Observed behavior | Source implementation | Reuse acceptance requirement |
|---|---|---|---|
| searchStockItems | Read candidate | searchStockItems in server/aiToolsHelpers.ts | Validate stock and selling-price visibility, cost-field suppression, location/record access and quantity reconciliation. |
| searchSuppliers | Read candidate | searchSuppliers in server/aiTools.ts | Resolve canonical shared supplier identity versus company-specific commercial records and balances; authorize returned contacts and financial fields. |
| searchCustomers | Read candidate | searchCustomers in server/aiTools.ts | Enforce company/customer scope and contact/financial field access. |
| searchLedgerAccounts | Read candidate | searchLedgerAccounts in server/aiTools.ts | Use canonical account visibility, company access, accounting field permissions and balance definitions. |
| searchVouchers | Read candidate | searchVouchers in server/aiToolsHelpers.ts | Enforce voucher-type and record permissions, financial field access and authoritative date/amount semantics. |
| validateItemCodes | Read candidate | runToolUnchecked in server/aiAgentTools.ts | Add strict bounded input schema, company item and alias resolution, and mapping rules; exact-code matching is not supplier alias import validation. |
| getBusinessAlerts | Read candidate | getBusinessSummary, getLowStockItems, getPricingHealth | Reconcile dashboard calculations and report permissions; restrict cost/profit visibility and company scope. |
| validateImportJob | Read candidate | runToolUnchecked in server/aiAgentTools.ts | Check job ownership and company/import permissions, bounded identifier, safe diagnostics and authoritative job status. |
| compareExcelFiles | Not implemented as a comparison | runToolUnchecked in server/aiAgentTools.ts | Returns AI Import page guidance, not a computed comparison. Implement and test real file parsing and comparison. |
| prepareVoucherDraft | Preview candidate | runToolUnchecked in server/aiAgentTools.ts | Use canonical voucher validation and posting services, exact accounting/currency/period checks and transaction-bound approval. |
| preparePurchaseOrderDraft | Preview candidate | runToolUnchecked in server/aiAgentTools.ts | Use authoritative PO and invoice import rules, supplier and item identities, currency, charges, totals, idempotency and posting verification. |
| preparePriceUpdateDraft | Preview candidate | runToolUnchecked in server/aiAgentTools.ts | Validate permitted stock items and price policy; use actual update service and exact bulk approval. |
| prepareStockAdjustmentDraft | Preview candidate | runToolUnchecked in server/aiAgentTools.ts | Validate stock/location, adjustment reasons, valuation, posting/reversal semantics and exact approval. |

## Reuse decisions

- Eight entries perform read or validation queries; one entry labeled read only directs the user to the AI Import page. Four return previews requesting approval.
- The existing task routes use authenticated company context and role checks. The chat access resolver fails closed and considers cost visibility. The connector must additionally apply canonical per-operation, per-record, company and field checks; the existing chat role/access model is not a substitute for those checks.
- The inspected draft execution stores a pending approval. The inspected approval handler updates approval/task state and continues the plan; it does not itself establish that a voucher, PO, price change or adjustment was actually posted. Do not claim or assume financial execution. Link approved operations to the canonical posting services and verify committed transaction results.
- The existing redaction and money helpers are reuse candidates. Test all output paths, including previews and exported documents. Use strict schemas and bounded queries, and validate the exact business action independently of the AI registry label.
- Require independent tests for company/record authorization, denied cost visibility, task ownership, expired or repeated approvals, transaction atomicity, duplicate prevention and observed posted results.

## Source evidence

| File | Blob |
|---|---|
| `server/aiAgentToolsModel.ts` | See audit/source-lock.json |
| `server/aiAgentTools.ts` | `22aa800eccf9aa10a4ab6116d360b1c6af357ec6` |
| `server/aiTools.ts` | `abef088d55876ee283ce30fe0d88656ed533ede3` |
| `server/aiToolsHelpers.ts` | `35265e45127072f76051e6f08a6caa61f7e0e7a0` |
| `server/chat/chatAccess.ts` | `2585887a6cd4940c917d0890057ab7c21d66dab8` |
| `server/chat/chatRedaction.ts` | `b6c27a018c8dda604f1f7960f1a7719c50da445e` |
| `server/routes/application-ai-lazy/aiAgentRoutesGenerateTaskPlan.ts` | `1ed04301b2284cb148fcd792bb320a47ec47244a` |
| `server/routes/application-ai-lazy/registerAiAgentRoutes.ts` | `e222dd3c95add2e650d81c758a8bdbbcebb2c35e` |
| `server/routes/application-ai-lazy/registerAiAgentTaskRoutes.ts` | `703b9d6bd40907324ad0d7cb5ff2090179413d62` |

The future read, purchasing, accounting and inventory phases own the canonical implementation and permission tests. Do not expose the existing task runner as a generic external MCP execution endpoint.
