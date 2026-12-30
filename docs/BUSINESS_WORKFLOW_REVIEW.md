# Proposed operations for separate review

These are proposals for the 26 entries with no verified ERP equivalent. Each row of the review register requires its own decision. No entry may be activated by editing this document or by granting a page permission.

## First release

All 26 are excluded from the first release. The ERP has no such function for any of them, so the connector has nothing to call. [release-exclusions.json](../audit/release-exclusions.json) gives the reason for each. They stay blocked. Building one means adding the function to the ERP first, then reviewing its design below and removing its exclusion.

## Shared execution rules

Resolve the employee and company from the authenticated session. Verify the exact resource and action in the register, page access, record scope, location and visibility of every displayed field. For deletion, enforce the page time limit against the persisted record date in the company timezone. Unknown dates or policies block the request. Never infer ownership from an input ID.

Preview the record revision and before/after values, including every linked change. Require a different authorized reviewer for each proposed write. A business approval must also be independent of the source record author. Bind approval to company, actor, record, revision, operation, totals, currency, reason and expiry. Recheck membership, permissions, locks, balances and dependencies inside the transaction. Reject stale approvals. A retry with the same key and request returns the original receipt. A changed request requires fresh approval.

Store the audit event, receipt and changes atomically. An unexpected readback rolls back the transaction. Publish notifications only after commit. Preserve posted records. Every correction is a new reviewed operation with its own permission checks.

## Workflow designs

| Design | Locked record and preconditions | Change and required readback | Recovery |
|---|---|---|---|
| voucher-approval | Pending voucher, author, all legs and attachments. Check open period, base and native balance, linked source and approval chain. | Record approval of the exact revision only. Confirm no posting, numbering or balance change. Optional vouchers remain optional. | Revoke unused approval on edit or withdrawal. |
| voucher-void | Unposted draft with no settlement, reconciliation, allocations or child journals. Refuse posted or managed entries. | Mark void, retain number and line history. Verify exclusion from pending lists and no accounting change. | Make a new draft linked to the void record. |
| pos-void | Unpaid, unposted sale in the same open shift. Lock till, reserved quantities, customer and location. Refuse any tender, receipt or stock issue. | Void the draft and release only its reservations. Confirm till, physical stock and customer balance unchanged. | Recreate draft after a fresh availability check. |
| container-approval | Submitted manifest, supplier, freight, weights, item rows and verification differences. Resolve exceptions first. | Approve the manifest revision. Verify no change to landed costs, inventory or journals. | Invalidate approval on any manifest or charge change. |
| container-void | Unreceived container. Reject linked trades, posted charges, goods movements or receipts. | Mark void and release unposted reservations. Verify supplier and stock balances and preserve shipment history. | Create a replacement referencing the voided manifest. |
| transit-delete | Single manually entered transit row, never a batch. Reject shared containers, accounting links, shipments or downstream use. | Soft-delete this row. Verify other import rows and all journal totals unchanged. | Restore after identifier and dependency checks. |
| transporter-create | Existing carrier and account. Accept a dated nonfinancial statement annotation with unique reference. Reject monetary fields. | Insert one annotation, read it back and compare opening, movement and closing totals. | Retire through transporter-delete. |
| transporter-delete | Annotation created by transporter-create. Refuse ledger entries, freight charges and generated statement lines. | Retire only the annotation and confirm statement balances unchanged. | Restore from audit history with a fresh approval. |
| payroll-approval | Pending run with fixed employees, attendance, deductions, currency and pay period. Check duplicates and net totals. | Approve the run revision. Verify no disbursement, payroll posting or employee balance change. | Withdraw before posting. Recalculate and reapprove after any change. |
| factory-finalize | Fully received factory manifest with reconciled actual quantities, resolved discrepancies and posted costs. Reject pending allocations. | Seal the reconciled revision and confirm the previously posted voucher and lot IDs are unchanged. Never repeat offload. | Reopen through a separately reviewed correction before dependent production. |
| product-delete | Product and variants with no historical movements, sales, receipts, online listings, reservations, open counts or transfers. | Set a deletion tombstone distinct from inactive. Preserve codes and barcode uniqueness. Verify absence from all pickers and no inventory write. | Restore the same identifiers after uniqueness checks. |
| contract-delete | Never-started rental draft. Refuse occupied units, billing rows, deposits, payments, transfers, vouchers or signed documents. | Tombstone the draft and verify unit occupancy, tenant history and ledger unchanged. | Restore only if no later lease overlaps. |
| property-approval | Pending payment proposal bound to unit, tenant, lease, month allocations, guarantee split, account and FX. Reject linked transfers. | Approve allocation details only. Confirm no receipt or rent recognition and unchanged deposit liability. | Withdraw before execution. Reapprove any changed allocation. |
| property-void | Unposted payment proposal with no linked voucher, transfer, guarantee movement or recognized rent. | Void proposal, free only provisional allocations and verify rent due and tenant deposit balances. | Prepare a replacement proposal from the current rental ledger. |

## Individual review register

| Page action | Required permission | Design | Activation |
|---|---|---|---|
| erp.vouchers.create:approve | erp.vouchers:approve | voucher-approval | Pending review |
| erp.vouchers.create:void | erp.vouchers:void | voucher-void | Pending review |
| erp.vouchers.optional:approve | erp.vouchers:approve | voucher-approval | Pending review |
| erp.sales.pos-edit:void | erp.sales:void | pos-void | Pending review |
| erp.containers:approve | erp.containers:approve | container-approval | Pending review |
| erp.containers:void | erp.containers:void | container-void | Pending review |
| erp.containers.detail:approve | erp.containers:approve | container-approval | Pending review |
| erp.containers.detail:void | erp.containers:void | container-void | Pending review |
| erp.containers.verification:approve | erp.containers:approve | container-approval | Pending review |
| erp.containers.git:delete | erp.containers:delete | transit-delete | Pending review |
| erp.daybook:approve | erp.vouchers:approve | voucher-approval | Pending review |
| erp.daybook:void | erp.vouchers:void | voucher-void | Pending review |
| erp.transporter-statement:create | erp.accounts:create | transporter-create | Pending review |
| erp.transporter-statement:delete | erp.accounts:delete | transporter-delete | Pending review |
| erp.payroll:approve | erp.payroll:approve | payroll-approval | Pending review |
| factory.containers:finalize | factory.containers:finalize | factory-finalize | Pending review |
| factory.containers:void | factory.containers:void | container-void | Pending review |
| factory.vouchers.create:approve | factory.accounting:approve | voucher-approval | Pending review |
| factory.vouchers.create:void | factory.accounting:void | voucher-void | Pending review |
| factory.daybook:approve | factory.accounting:approve | voucher-approval | Pending review |
| retail.products:delete | retail.stock_items:delete | product-delete | Pending review |
| properties.rentals:delete | properties.contracts:delete | contract-delete | Pending review |
| properties.daybook:approve | properties.payments:approve | property-approval | Pending review |
| properties.daybook:void | properties.payments:void | property-void | Pending review |
| properties.vouchers.create:approve | properties.payments:approve | property-approval | Pending review |
| properties.vouchers.create:void | properties.payments:void | property-void | Pending review |
