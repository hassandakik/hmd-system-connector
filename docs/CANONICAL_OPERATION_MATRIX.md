# Canonical ERP operation matrix

This matrix separates connector contracts from callable ERP bindings. `verified-read` and `verified-mutation` mean the connector entry point exercised the real canonical ERP service on isolated migrated PostgreSQL with current authorization and revocation. `adapter-required` means only the closed connector contract exists. It is not enabled or complete. No write below is registered in production.

Current runtime ERP evidence revision: `e82a2aa88b69db311f8878f76053e9295c320be7`. Static route-audit revision remains `b22b2d1ce2e434656546a8f80a3966c745b8d647`; it is not runtime truth.

| Phase/domain | Operation | Kind | Canonical disposition |
| --- | --- | --- | --- |
| 5 / cross-domain reads | ERP logistics, SP logistics, Factory tracking, agent adjustments | read/export | `verified-read` through the Report Builder source engine; closed projections, repeatable-read transaction, current membership and role revocation |
| 5 / inventory | ERP containers, Factory containers, stock item master | read/export | `verified-read` with one synthetic row per source through the connector entry point |
| 5 / purchasing | Supplier Partner containers, prepayments | read/export | `verified-read` adapter batch; current-state register only, not purchase posting parity |
| 5 / logistics | Transporter due dates, allocations | read/export | `verified-read` adapter batch; stored registers only |
| 5 / Retail | Completed sales | read/export | `verified-read` adapter batch; gross completed-sale register only |
| 5 / Properties | Property contracts | read/export | `verified-read` adapter batch; current contract records only |
| 5 / Factory | Bale records | read/export | `verified-read` adapter batch; current non-deleted records only |
| 6 / purchasing | purchase import preview; purchase import post | read, sensitive | `adapter-required`; XLSX decoding, supplier/alias policy, natural import identity and atomic canonical posting remain unbound |
| 7 / inventory | tracking_read; tracking_update | read, write | `verified-read` / `verified-mutation`; company-owned stored metadata only, complete tracking/lifecycle revision, row lock, current role recheck, preserved status/fees, audit, rollback and replay prevention verified on migrated PostgreSQL |
| 7 / inventory | stock_read; offload_charges_read | read | `verified-read`; exact company/item/location/container projection, current active membership, explicit `mod_inventory` permission, POS exclusion and revocation verified on migrated PostgreSQL |
| 7 / inventory | stock_transfer; transfer_reverse | sensitive | `verified-mutation`; exact preview and separate human approval, execution-time actor/company/role recheck, locked plan recomputation, canonical ERP caller transaction, nonnegative stock, durable natural identity, audit, forced rollback, persisted read-back, replay prevention and exact reversal verified on migrated PostgreSQL |
| 7 / inventory | stock_adjust | sensitive | `verified-mutation`; same-day ordinary-company subset, canonical average-cost planner, exact stock and balanced perpetual-journal approval, current actor/company/role recheck, locked recomputation, canonical movement/journal/value evidence, forced rollback, persisted read-back, concurrent one-winner execution and replay prevention verified on migrated PostgreSQL |
| 7 / inventory | adjustment_reverse | sensitive | `verified-mutation`; exact persisted non-legacy stock/value and original Inventory ledger evidence, voucher retirement and residual-journal policy bound to approval; optional/migrated/deleted/dependent shapes blocked; canonical exact-value service, rollback, read-back, audit and replay prevention verified on migrated PostgreSQL |
| 7 / inventory | container_offload; offload_reverse | sensitive | `verified-mutation`; conservative first same-day ordinary USD receipt with explicit pre-existing charge accounts, exact landed stock and balanced stock-in/charge-voucher approval, canonical lifecycle, downstream reversal guards, exact voucher-set retirement, rollback, one-winner concurrency, replay prevention and persisted read-back verified; replacement/correction and linked/intercompany/specialized workflows remain blocked |
| 8 / accounting | statement; trial_balance; voucher_read; fx_rate_read; reconciliation_read | read | `adapter-required`; Report Builder financial sources are intentionally not substituted for these distinct contracts |
| 8 / accounting | journal_post; receipt_post; payment_post; voucher_reverse; reconciliation_match; reconciliation_void | sensitive | `adapter-required` |
| 9 / Factory | attendance_read | read | `verified-read`; one company-owned worker/date through the canonical attendance sheet, with current membership and role revocation |
| 9 / Factory | production_read; bale_read; pressing_read; dispatch_read; invoice_preview_read; sacks_read; bonus_read | read | `adapter-required`; bale export does not complete these workflow reads |
| 9 / Factory | attendance_set | write | `verified-mutation`; same-day Beirut only, exact revision, current actor/company recheck, worker lock, canonical caller transaction, persisted read-back, audit, rollback and replay prevention verified on migrated PostgreSQL |
| 9 / Factory | pressing_confirm | write | `adapter-required`; independently verified physical scan evidence remains unbound |
| 9 / Factory | production_end; bale_batch_create; pressing_finalize; dispatch_ride; invoice_generate; sacks_move; bonus_pay | sensitive | `adapter-required` |
| 10 / Retail and POS | retail_item; retail_sale; pos_draft; stock_count; draft_create; draft_update | read, write | `adapter-required` |
| 10 / Retail and POS | retail_sale_post; erp_pos_post; retail_return; draft_delete; count_finalize | sensitive | `adapter-required` |
| 10 / Properties | rental_unit; rental_payment; rental_note | read, write | `adapter-required`; contract export is not rental ledger parity |
| 10 / Properties | rental_receive; rental_reverse | sensitive | `adapter-required` |
| 10 / masters | employee; customer; supplier; company; employee_department | read, write | `adapter-required` |
| 10 / masters | customer_retire; supplier_retire | sensitive | `adapter-required` |
| 10 / security | user_permissions; permission_revoke | read, sensitive | `adapter-required`; administrator authority, protected-member policy, audit and durable epoch invalidation required |

The broad read adapter is deliberately limited to 14 `current-state` Report Builder sources. It rejects offset pagination, arbitrary SQL, routes, fields, period/financial sources and any production configuration. Each request constructs a fresh canonical worker grant, performs source authorization before the repeatable-read transaction, and rechecks current authorization per returned record. All 14 bindings were exercised with non-empty synthetic fixtures through the connector entry point after all 84 migrations, then each was denied after current role revocation. Source-specific ERP descriptor semantics remain part of the contract; exports must not be interpreted as posting, valuation, settlement or workflow parity.
