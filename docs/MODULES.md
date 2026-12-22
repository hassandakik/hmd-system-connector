# Owner Phase 3 — isolated module integration

Version 0.34.0 pairs the 17 Factory contracts and 25 remaining contracts with the isolated ERP host. The 42 operations consist of 19 reads, 6 ordinary writes and 17 sensitive workflows. Each sensitive workflow has a read-only preview and separate preparation and execution steps. The 59 module descriptors contribute 76 tools when all reviewed grants are selected. The Phase 3 catalog had 139 descriptors and 172 tools. Empty grants still expose zero tools. Production remains disabled.

## Boundaries

The technical stage audits in this folder and the historical JSON inventories retain their original ERP pins. The current isolated policy, source hashes and tests describe the later module bindings. A policy entry sets an upper bound. It never grants a page or a company by itself.

| Workflow | Supported operation and restrictions |
| --- | --- |
| Production and bales | Read a session, find one exact reference, inspect pressing batches and close an existing nonempty production day. Create 1–100 pending labels under a locked company sequence. Printing and notifications stay outside the connector. |
| Pressing | Record a single independently verified scan for the current operator and assignment. Finalization requires confirmed bales, an open priced mix, pre-existing zero-value ERP mirrors, active inventory cutover and no earlier daily journal. The posting must match the exact WIP and finished goods transfer. Extra movements or unvalued residual stock abort the transaction. |
| Dispatch | Read batches, close a nonempty loading ride and invoice an ordinary local USD batch. The invoice reconciles active scans, sold bales, customer debit, revenue, cost and stock. Proforma and trip consolidation workflows stay outside this path. |
| Factory supplies and workers | Read sheets and sacks, move exact pieces or whole packs, preserve movement evidence, use same-day attendance, and pay an approved positive daily USD bonus through the ERP payout service. |
| Retail | Read the variant list price and quantity at a location, completed sale history and complete count sessions. Post a whole-unit ordinary cash sale or refund previously unreturned whole lines to the original tender in the same open shift. Stock, cost and both sides of the journal must reconcile. Tax, promotions, overrides, special sack valuation and multiple tenders are excluded. |
| Stock count | Finalize a complete reviewed session independently counted by a different member. Reject later movements, missing lines, stale quantities and offsetting variances that a single net journal cannot prove. |
| POS | Own draft read, create, edit and approved deletion remain separate from posting. ERP posting requires an ordinary USD cash shift, positive verified unit costs, canonical list prices and the separate COGS journal. Intercompany, offline and supplier-partner paths are excluded. |
| Properties | Read a local unit, due balances and payment status, and edit only the contract note. Allocate one due USD payment and retire one verified modern posted group. The ERP debits cash and credits rental income. The approval field is now incomeAccountId. Ledger-linked historical payments can be read without a cash account or voucher. Voided rows do not contribute to balances. Linked, scheduled, historical, guarantee and multi-row postings are excluded. |
| Employees and parties | Read minimal employee metadata, edit the department, look up local parties and retire only owned zero-balance records without dependencies. The synchronized supplier master must retire with the supplier. |
| Administration | Read company metadata and named permissions. Only a security manager can remove existing permissions from a nonprotected member. The change invalidates matching company sessions and changes the isolated authentication epoch. No grants or role edits. |

## Authority and physical evidence

The new company-wide bindings require an unassigned Admin or Developer, live membership, explicit enrollment and operation grants, effective action and feature permissions. Cost-sensitive paths also check named cost access. A separate authorized reviewer must approve the exact sensitive plan. The host rechecks live rights and the service rebuilds the plan on the transaction that performs the write. The audit source key and committed receipt protect against duplicate execution.

The isolated host accepts a trusted PhysicalEvidence provider. It must look up an opaque identifier under a database lock and consume it once in the same transaction. A scan binds the employee, company, machine, assignment, reference, revision, request UUID and capture time. Count evidence binds the employee, company, location, session, revision and independent counter. No MCP tool issues or signs evidence. Without a provider both operations refuse execution. The tests use a synthetic transaction-local evidence table. No real device or physical count was certified.

## Development evidence and remaining gates

Run the Factory, remaining and isolated policy cases with the Node test runner. The paired check in scripts/isolated-permissions.mjs compares both policy copies and the ERP source hashes. The ERP module database suite exercises the real adapters using synthetic PostgreSQL data. The separate isolated host suite exercises browser authorization, MCP, consent, scope and replay. Direct adapter scenarios do not by themselves prove a browser approval journey for each operation.

The [0.33.0 integration matrix](verification/ERP_INTEGRATION_0_33_0.json) records 19 passing suites on disposable PostgreSQL 18 after reconciliation with ERP main through `f06a38ec5`. The PostgreSQL 16 compatibility suite is excluded on this target. The [package report](verification/PHASE14_PACKAGE.json) identifies the archive used by ERP. See [Phase 4](OWNER_REPORTS.md) for report integration.

These results cover isolated execution. Release still requires CI at the final revisions, independent review and workspace qualification under the [rollout gates](PHASE15_ROLLOUT.md).

On 2026-12-18 the 54 focused connector cases, 13 ERP PostgreSQL cases (11 module and 2 isolated host), and 4 matrix-planning cases passed locally. The host cases include a company read and immediate loss of sacks access after revoking the named cost permission. The paired source check matched 32 ERP files plus the existing read evidence. These are development results only.
