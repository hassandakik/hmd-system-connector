# Changelog

## 0.41.0 - Live read-only mode

Add `live-read-only`, a second host mode for real ERP data next to the isolated test mode. It accepts plain page views only and refuses to start with a write, preview, export, bulk or financial operation, with self-approval or without a company list from the host. The approval functions do not exist in it. Add `hmd_companies`, so an assistant can find the company number every other tool needs, and a consent page for real data in English, Arabic and French. Unknown credentials and requests while the connector is switched off no longer add rows to the audit log, which never shrinks. A host behind its own proxy can name the caller for the rate limit with `resolvePeer`. The isolated mode still refuses production settings.

## 0.40.2 - Consent page in real browsers

Write the consent page with a same-origin referrer policy, so a browser sends its real origin with the form, and let the form end on the AI client's https address. The exact origin, session and one-time CSRF checks are unchanged, and every other response keeps no-referrer.

## 0.40.1 - Revoked refresh grants

Return invalid_grant for a revoked session family at the token endpoint. Keep resource authorization failures and temporary service failures separate. Verify both ERP business catalogs and the reviewed read projections before joint qualification.

## 0.40.0 - Foreign ledger reversals

Bind the original transaction currency, historical rate and exact base total to approved ledger voucher reversals.

## 0.39.0 - Foreign journal approvals

Support company-rate journals with independent approval and per-line base verification. Reject conversion differences that would require unapproved rounding lines.

## 0.38.0 - Payroll deductions

Add stock group, group article and item alias lookups with separate export grants. Support exact per-employee deductions in approved USD payroll drafts. Reject duplicate, unselected and nonpositive-net allocations. No payments are issued.

## 0.37.0 - Financial reports, export files and scheduled approvals

The isolated host supports all 22 canonical Report Builder sources, history and the published account-period workbook. Table exports support JSON, XLSX and PDF. Reviewers and requesters have separate private queues. The packaged worker prepares approval requests, sends count-only alerts and preserves occurrence keys across retries. No production jobs, public links or external notifications were enabled. See [report coverage](docs/OWNER_REPORTS.md).

## 0.36.0 - Isolated ERP module coverage

Add eight operations for customer proformas, consolidated invoices, rental positions, deposit receipts, payroll and page permissions. Extend existing operations with device evidence, multi-period landlord receipts, Retail pricing and split refunds, paired cash journals and LAN sale capture. See [module coverage](docs/MODULES.md) for supported cases and limits. All production grants remain disabled.

## 0.35.0 - Approved ERP extensions

Add historical-rate payments and receipts, ZMW purchase valuation, signed USD workbooks, explicit catalog additions, parent supplier payments and charged historical corrections. See [ERP operations](docs/ERP_OPERATIONS.md) for limits and required permissions. Production remains disabled.

## 0.34.0 - Scoped ERP details and Properties history

- Add isolated host policy coverage for ten lookups and five exports. Permit ledger-linked historical rent evidence without a cash account only when it carries no voucher. Keep posted receipts and reversals subject to account and voucher checks.

## 0.33.0 - Isolated module integration

- Align the Properties approval contract with the ERP landlord receipt. The original and reversing plans identify the rental income account. Old receipt previews cannot be reused. Production remains disabled.

## 0.32.1 - Isolated ERP dependencies and source verification

- Export the operation service and MCP registry for isolated ERP tests. Verify all 105 static source candidates, retaining the 39 changed hashes separately from the historical operation contracts.

## 0.32.0 - Canonical Retail sale history read

- Reconcile the ERP source audit, route inventory, navigation and permission evidence to merged ERP revision `418d18266cb5589e0a7fa67e9ab5d6961a37847f`; keep all connector operations disabled.

- Bind one completed USD Retail sale to the ERP's canonical sale-detail and exact return-history services through the public MCP registry.
- Require current Retail membership, assigned location, POS module/page, exact `retail.pos:view`, and separate `inventory.cost.view` named permission before exposing cost facts.
- Return only sale, shift, line, refund and restocked-cost totals; exclude customer, operator, notes, tender, media and source identities.
- Add the bounded PostgreSQL 18 sale-history scenario to the repeatable Phase 13 matrix; canceled, shiftless, empty, non-USD, oversized and inconsistent histories remain unavailable.

## 0.31.0 - Canonical Retail stock-count read

- Bind one complete, bounded Retail stock-count session to the canonical ERP detail service through the public MCP registry.
- Recheck current active membership, Retail company type, active assigned location, legacy POS module/page access and the exact Permissions V2 `retail.stock_items:view` decision on every read.
- Expose only review/finalized sessions with 1–100 fully counted lines; incomplete, empty, oversized, canceled, foreign-company and foreign-location sessions fail closed without truncation.
- Qualify canonical service parity, stable revision/quantities, membership and named-permission revocation, company/location isolation and unchanged business state on freshly migrated disposable PostgreSQL 18.
- Extend the serial Phase 13 matrix to 16 applicable database suites while keeping stock-count creation, counting, finalization, history/variance exports and production disabled.

## 0.30.0 - Native PostgreSQL integration matrix

- Add a repeatable ERP-side Phase 13 harness that refuses non-loopback or non-PostgreSQL-18 targets, creates and drops one uniquely named database, applies all 84 ERP migrations plus the isolated connector security schema, and records exact repository revisions.
- Run all 15 existing canonical PostgreSQL integration suites serially with synthetic fixtures, preserving per-scenario pass/fail/skip outcomes instead of claiming whole-repository green.
- Requalify authorization, company/location isolation, approval-bound writes, revocation, replay, concurrency, rollback, inventory/GIT/voucher totals, POS non-posting, private XLSX parity and durable automation claims at the public connector entry points.
- Make the linked landed-cost fixture discriminating: 3 bales at 80.00 and 2 at 130.00 retain 500.00 goods, 15.00 GIT charges and 17.75 local charges, producing exact quantity-weighted allocations of 259.65 and 273.10.
- Record PostgreSQL 18 as the reviewed deployment target from repository source and keep PostgreSQL 16 Report Builder incompatibility explicit; no timeout was weakened and no production system was accessed.
- Refresh the private v0.30.0 tarball and import all 24 declared entry points from a fresh temporary project; no ChatGPT workspace installation or publication was performed.

## 0.29.0 - Canonical account-period report and private XLSX

- Distinguish existing Report Builder history metadata and fourteen current-state source bindings from a custom financial report run.
- Add one bounded `ledger_account_period` binding for a fixed reviewed company, ledger account, USD period, published template and definition digest.
- Invoke the real ERP Report Builder source, snapshot, worksheet renderer, quality gate, encrypted private artifact store and authorized download path.
- Copy only the verified immutable XLSX bytes into the connector's short-lived actor/company-scoped private vault; JSON-only bindings can no longer claim unrendered XLSX support.
- Verify independent accounting reconciliation, workbook parity, company isolation and immediate report-permission/file revocation on migrated disposable PostgreSQL 18.

## 0.28.0 - Canonical uncharged linked receipt reversal

- Add a separate Phase 7 preview and approval-controlled permanent reversal contract for one pristine uncharged committed historical linked receipt; do not reuse the first-receipt or ordinary offload schema.
- Bind the trade, relationship, receipt and location identities, exact original stock movement/value evidence, preserved Inventory/GIT voucher, compensating voucher and zero-charge restriction to the requester and exact human approval.
- Recheck current privileged membership in both Properties and destination ERP companies, execute only through the canonical `correctLinkedReceiptTx` historical lifecycle, and independently read back the immutable audit, reversal movements, balanced voucher pair and final inventory.
- Qualify altered approval, source/destination scope, requester and approver role revocation, forced atomic rollback, two-request one-winner concurrency, exact replay, original-voucher preservation and account-level Inventory/GIT net-zero parity through the public connector entry point after all 84 migrations on disposable PostgreSQL 16.
- Keep Excel-linked reversal, any receipt with posted local-charge payments, shortage/downstream-use, suspend/restore/date-corrected receipts, replacement, production activation, deployment, installation and external delivery unavailable and unclaimed.

## 0.27.0 - Approval-bound linked local offload charges

- Extend the dedicated linked-receipt contract with an optional exact local-charge list for the first confirmed Excel-linked destination receipt; keep the existing no-charge receipt shape supported.
- Bind every duties, transport and additional charge description, amount and destination paid-from account, the capitalized item allocation, separate Payment voucher effect and unchanged Inventory/GIT settlement to actor-specific human approval.
- Recheck current privileged membership in both companies and current destination charge accounts at execution, then delegate all business writes to the canonical `applyLinkedTradeReceiptTx` transaction service.
- Qualify exact 515.00 GIT settlement plus 17.75 local charges and 532.75 inventory, altered-plan/account/role denial, replay, concurrent one-winner execution, audit, and forced rollback/retry after all 84 migrations on disposable PostgreSQL.
- Keep shortage settlement, historical receiving, charged suspend/reversal/replacement/correction, production activation, deployment, installation and external delivery unavailable and unclaimed.

## 0.26.0 - Canonical linked destination receipt

- Add a dedicated Phase 7 linked-receipt preview and approval-controlled posting contract; do not reuse the ordinary container-offload schema.
- Bind the exact trade/version, original source and destination purchase identities, destination warehouse and Inventory account, item allocations, 515.00 landed value, and balanced Inventory debit / GIT credit to the requester and idempotency key.
- Execute through the canonical ERP linked-receipt caller transaction with current privileged membership in both Properties and destination ERP companies, exact plan recomputation, immutable receipt items, canonical stock movement, audit, and independent accounting/inventory/provenance read-back.
- Qualify foreign-location refusal, requester and approver role revocation, altered-plan denial, replay, concurrent one-winner first receipt, and forced post-write rollback/retry through the public connector entry point after all 84 migrations on disposable PostgreSQL.
- Leave linked receipt reversal, replacement, correction, local-charge/shortage variants, historical receiving and all production activation unclaimed and disabled.
- Resolve the semver ReDoS dependency notice with the compatible 7.8.6 patch override; retain the separate glob notice because its available remediation requires incompatible major transitive changes.

## 0.25.0 - Canonical linked Properties purchase

- Add distinct preview and approval-controlled posting contracts for one Properties-to-ERP linked USD import with multiple source purchase orders and exactly one destination OTW purchase order.
- Bind current membership in both companies, the versioned `container_trade` policy, exact external/partner suppliers and existing source/destination stock mappings; reject catalog creation and unsupported shapes.
- Bind approval to the workbook digest, relationship version, mappings, exact charge allocation, source supplier-liability split and balanced destination GIT/supplier voucher.
- Execute through the canonical ERP linked-import caller transaction, with no offload, receipt, inventory quantity or unintended stock/alias write.
- Qualify altered/stale approval, role and same-company denial, exact 500.00 goods plus 10.00 freight and 5.00 documentation charges, replay, concurrent one-winner execution, forced rollback and retry through the public connector entry point on migrated disposable PostgreSQL.
- Reconcile current ERP main into the ERP development branch with all 84 shipped migrations unchanged; keep production, deployment, publication and external delivery disabled.

## 0.24.0 - Canonical POS draft lifecycle

- Bind bounded own-company, own-location USD POS draft create, read, exact-revision update and approval-controlled delete operations to canonical ERP caller-transaction services.
- Recheck active company membership, legacy and Permissions V2 Retail/POS authorization, individual overrides, location assignment, item ownership and draft ownership on every execution.
- Keep drafts off-ledger: no sale posting, inventory, voucher or voucher-entry mutation; pricing remains advisory and cannot authorize a later sale.
- Qualify tenant and location isolation, permission and approver-role revocation, altered approval denial, natural-source replay, concurrent one-winner update, transactional ERP audit and forced rollback through the public connector registry on migrated disposable PostgreSQL.
- Keep delegated and non-USD drafts, sales, returns, physical counts and the other remaining Phase 10 workflows blocked; production and external publication remain disabled.

## 0.23.0 - Canonical ordinary purchase import

- Bind the Phase 6 XLSX purchase-import contract to a bounded ERP service for one ordinary single-company USD purchase order per workbook.
- Decode one literal worksheet with archive expansion limits and reject formulas, hyperlinks, active content, external links, hidden/extra sheets and unsupported cell types.
- Recheck current `mod_inventory` and `act_import_data` access, company/supplier/item ownership, exact code/alias mappings, open period, account policy and natural import identities.
- Post the approved purchase, supplier liability, container, lines, charges, import log, ERP audit and perpetual-inventory GIT reclassification in the connector-owned transaction, with exact readback.
- Qualify altered approval, permission revocation, foreign-company supplier denial, replay, concurrent one-winner execution and forced post-write rollback through the public MCP registry on a freshly migrated disposable PostgreSQL database.
- Keep multi-PO, non-USD, linked-company, Factory-dispatch, Properties, return/backfill and production workflows blocked.

## 0.22.0 - Canonical accounting mutations

- Bind all six Phase 8 mutation contracts at ERP runtime candidate `fd9c4e302f1ec0ef20432ae887dbeee7904d4162`: ordinary USD journal, receipt and payment posting, append-only exact voucher reversal, and cash/bank reconciliation match and void.
- Route business writes only through canonical ERP transaction services, binding approval to exact accounts, direction, cents, currency, dates, source identity, revision, period state and independently read-back effects.
- Recheck active company membership, system-writer role and accounting/financial-field permissions at execution; reject foreign-company, customer-ledger alias, altered, stale, closed-period, dependent-workflow and unsupported shapes.
- Qualify public-entry-point rollback, concurrent one-winner execution, replay prevention, role revocation, exact original preservation, reconciliation ledger invariance and canonical business/security audits on migrated disposable PostgreSQL.
- Reconcile the Phase 10 POS draft source record to the byte-identical contract-review/static/runtime blob; this removes the stale audit mismatch but does not create a POS binding.
- Keep specialized and multi-currency accounting, production, deployment, external delivery and client publication disabled.

## 0.21.0 - Canonical accounting reads and current ERP audit

- Reconcile owner main's deterministic v0.4.2 ERP audit refresh at immutable ERP `e82a2aa88b69db311f8878f76053e9295c320be7`; all 15 Phase 8 reviewed candidate source blobs are unchanged from the older contract-review pin.
- Regenerate Phase 5 coverage against that pin, retaining both new Ignore Proforma routes as authenticated but blocked candidates across the six affected Factory pages; no operation is enabled.
- Bind all five Phase 8 read contracts to canonical ERP services at runtime candidate `229354155e1ce233cef20d84f2ee1d3ecfed51d5`: bounded posted statements, complete trial balance, ordinary USD vouchers, exact recorded FX and cash/bank reconciliation state.
- Enforce current company membership, `mod_accounting`, source-specific financial-field permissions, POS/Create Only exclusion, foreign-company denial and immediate permission revocation.
- Qualify deterministic statement pagination and page-opening arithmetic, trial-balance parity without a plug, balanced voucher attribution, exact-pair FX, matched reconciliation evidence and fail-closed unsupported shapes through the public connector entry point on migrated disposable PostgreSQL.
- Keep all six Phase 8 financial mutations, broader/multi-currency workflows, production, deployment and external publication disabled.

## 0.20.0 - Approval-bound container charges

- Extend the conservative first ordinary USD `container_offload` binding to explicit duties, transport, office, transfer and additional charges using only pre-existing active company accounts.
- Bind approval to the exact landed stock value, split stock-in journal and each balanced charge voucher; recheck every account before the canonical caller-owned lifecycle writes.
- Extend `offload_reverse` to bind and retire the exact stock-in and charge voucher set, with persisted charge-total parity and independent read-back.
- Qualify account revocation, altered approval, forced rollback, concurrent one-winner execution, replay prevention and no duplicate stock or charge work on disposable migrated PostgreSQL.
- Keep replacement/correction, linked/intercompany and other specialized lifecycle contracts blocked pending dedicated connector schemas and reviewed accounting semantics; production remains disabled.

## 0.19.0 - Canonical inventory reads and container offload lifecycle

- Bind `stock_read` and `offload_charges_read` to real company-scoped PostgreSQL reads with current active membership, explicit `mod_inventory` permission, POS exclusion and immediate revocation checks.
- Bind the conservative first ordinary USD `container_offload` subset to the canonical caller-owned lifecycle with exact stock and balanced perpetual-journal approval, locked recomputation, audit, forced rollback, concurrent one-winner execution and replay prevention.
- Bind `offload_reverse` to the complete caller-owned exact-value reversal lifecycle, including downstream guards, stock evidence, voucher retirement, container state, perpetual-ledger synchronization and independent read-back.
- Qualify all ten Phase 7 contracts through the public connector entry point on PostgreSQL 18 after all 84 migrations; nonzero connector-supplied charges, linked/specialized workflows and broader permission equivalence remain blocked.
- Keep production, external delivery and client publication disabled.

## 0.18.0 - Exact stock-adjustment reversal

- Bind `adjustment_reverse` to the ERP's caller-owned stock-adjustment deletion service for exact, non-legacy Production, Consumption and Mixed voucher lifecycles.
- Plan persisted `value_moved`, current nonnegative stock/value, original voucher Inventory entries, residual journal policy and exact voucher retirement before separate human approval.
- Lock and recompute the entire approved image, reject optional/migrated/deleted/legacy/dependent shapes, reverse through the canonical exact-value service, and read back stock, lifecycle retirement and any residual journal on the connector transaction.
- Qualify cross-company denial, altered approval, current role revocation, forced post-write rollback, exact voucher retirement, durable movement/audit and replay prevention on PostgreSQL 18 after all 84 migrations.
- Keep four Phase 7 contracts and broader permission/workflow parity open; production remains disabled.

## 0.17.0 - Canonical stock adjustment

- Bind `stock_adjust` to the ERP's caller-owned quick-adjustment service with a new canonical non-mutating planner that uses the same quantity and average-cost rules as execution.
- Restrict the initial binding to current-day, ordinary-company adjustments with no negative stock and, for nonzero value, active perpetual inventory plus existing exact Inventory and Inventory Adjustment accounts.
- Bind separate human approval to the exact stock and balanced journal effect, then lock and recompute it before canonical movement, journal, inventory-value evidence and ERP audit commit on the connector transaction.
- Qualify company isolation, altered/stale payload denial, current role revocation, forced post-write rollback, one-winner concurrent execution and replay without duplicate movement or journal on PostgreSQL 18 after all 84 migrations.
- Keep the other five Phase 7 contracts and broader permission/workflow parity open; production remains disabled.

## 0.16.0 - Canonical container tracking metadata

- Bind `tracking_read` and ordinary `tracking_update` to a new ERP caller-owned service restricted to ETA, transporter, number plate, tracking location, border date and documents-sent date.
- Hash the complete live tracking/lifecycle/fee snapshot into the revision, lock the company-owned container, reject closed/offloaded records and stale/no-op writes, preserve status and all fee/lifecycle fields, read back the exact result, and audit atomically.
- Qualify foreign-company denial, role revocation, stale and altered payloads, replay prevention, forced post-write rollback and retry through the public connector entry point on PostgreSQL 18 after all 84 migrations.
- Keep the other six Phase 7 contracts and broader permission/V2 parity open; production and provider refresh remain disabled.

## 0.15.0 - Canonical Factory attendance

- Bind `attendance_read` and same-day Beirut `attendance_set` to the ERP's canonical attendance sheet and caller-owned batch service.
- Recheck active Admin/Developer company membership, preserve company/worker scope and inactive-worker rules, lock per worker, compare an exact source revision, read back the persisted row, and audit within the connector security transaction.
- Qualify the public MCP registry path on PostgreSQL 18 after all 84 migrations, including cross-company denial, current role revocation, stale and altered payload denial, replay prevention, forced post-write rollback, retry, and durable business audit evidence.
- Keep the remaining fifteen Phase 9 contracts, broader permission-role equivalence, historical attendance and production/payroll parity open; production remains disabled.

## 0.14.0 - First canonical ERP mutations

- Bind approved stock transfer creation and exact transfer reversal to the ERP's transaction-owned canonical services on isolated migrated PostgreSQL.
- Recheck current active company membership at execution, lock and recompute the immutable approved stock/value plan, disable negative stock, verify persisted effects, and commit ERP audit, approval consumption and connector receipt atomically.
- Qualify missing approval, altered payload, role revocation, forced post-write rollback, durable ERP and connector idempotency, exact reversal, and public MCP registry entry points with synthetic fixtures only.
- Repair the isolated security-store SQL proposal so a fresh PostgreSQL installation parses and enforces its closed namespaces and key formats.

## 0.13.1 - Bounded timezone-aware cron

- Add a closed five-field cron subset with IANA timezone evaluation, minute granularity, bounded search and explicit rejection of unsupported day/month or step syntax.
- Calculate the next durable run in the fenced completion transaction for both intervals and cron schedules.
- Verify spring-forward gaps and fall-back repeated local times, while retaining the no-write and no-external-delivery automation defaults.

## 0.13.0 - Durable isolated automation qualification

- Add an explicit PostgreSQL automation schema and injected store with `FOR UPDATE SKIP LOCKED`, durable leases and exact claim-token fencing.
- Pass the claim token through completion, failure and revocation disablement so a stale worker cannot commit another worker's outcome.
- Verify competing claims, interval advancement, stale-token refusal and durable disablement after current authorization revocation on disposable migrated PostgreSQL.
- Exercise all 14 current-state canonical ERP bindings with non-empty synthetic fixtures and immediate role-revocation denial; sensitive writes and production remain disabled.

## 0.12.1 - Canonical PostgreSQL report and automation qualification

- Pin Phase 11 separately to ERP `e82a2aa88b69db311f8878f76053e9295c320be7` while preserving the repository-wide static audit at `b22b2d1ce2e434656546a8f80a3966c745b8d647`.
- Verify the connector report operation through the ERP-owned Report Builder authorization and history service on disposable migrated PostgreSQL 18.
- Record immediate permission and role revocation plus canonical scheduled-worker concurrency and rollback evidence; generated XLSX download and Phase 5-10 bindings remain open.
- Include compiled root exports and runtime module contracts in isolated installation tarballs; the first pack check exposed the missing `dist/` artifact before release.

## 0.12.0 - Phase 12 isolated automation foundation (development; phase not complete)

- Add a durable-store scheduler boundary for authorized reads, alerts and sensitive-action preparation only.
- Recheck owner identity, company and active access on every run; disable revoked jobs and never approve or execute a sensitive write.

## 0.11.0 - Phase 11 isolated reporting foundation (development; phase not complete)

- Add explicit, optional report bindings with bounded filters, row schemas, per-record authorization, export permissions and source provenance.
- Reject production, cross-company results, unauthorized rows, duplicate records, unbounded output and reports without canonical source revisions.
- Keep actual ERP report services, rendered-file parity and PostgreSQL integration pending; no operation is enabled by default.

## 0.10.0 - Phase 10 isolated Retail, POS and remaining modules foundation (development; phase not complete)

- Add 25 explicit contracts, 11 reads, four ordinary writes and ten sensitive operations (45 conditional MCP definitions, absent by default). Include Retail/ERP POS, drafts, exact refunds, verified physical counts, Properties rental receipts and retirement, employee/party metadata and restricted named-permission revocation.
- Require canonical scope, exact stock/price/tender/accounting effects, original-sale and payment evidence, balanced entries, nonfinancial draft and metadata invariants, exact approved plan, independent read-back, atomic natural identity and receipts. No grant, role change, unsupported workflow or production activation.
- Record all 94 original pages and 340 action dispositions, distinguishing narrow candidates, earlier unbound work, reporting deferrals and blocked unmapped operations. No actual operation verified or enabled.
- Final focused V8 suite 26/26 passed; fixed shared test fixture mutation in initial run. Native Node/TypeScript, actual HMD adapters and DB parity remain pending; comprehensive Phase 13 CI deferred and automatic workflows unchanged.

## 0.9.0 - Phase 9 isolated Factory foundation (development; phase not complete)

- Add seventeen explicit Factory contracts: eight reads, two ordinary writes and seven sensitive operations, up to 31 conditional MCP definitions, absent by default.
- Validate exact production/session identity, pending bale count and sequence, independent physical pressing scan, mix mass and WIP value conservation, dispatch scan sets, invoice and COGS totals, sacks movement/log quantities, same-day Beirut attendance and immutable approved USD bonus payments.
- Require exact actor-bound approval for sensitive/bulk operations, revalidation and actual-effect read-back within caller-owned transaction. Keep unsupported, historical, correction and linked workflows blocked.
- Record source/route candidates and 23 passing focused synthetic cases. Actual Factory adapters, business/permission parity, real database and native Node/TypeScript verification remain pending. Comprehensive CI deferred to Phase 13. No production or ERP database changes.

## 0.8.0 - Phase 8 isolated accounting foundation (development; phase not complete)

- Add eleven explicit revision-pinned financial contracts: five reads and six approval-controlled mutations, up to 23 conditional MCP tools, absent by default.
- Validate statement running balances, trial-balance totals and actual differences, exact recorded FX pair/date, positive cent-scale balanced journals and receipt/payment direction, source identity, original-voucher exact reversals, and exact signed cash/bank matching.
- Require exact actor-bound financial plan, period/revision revalidation and actual-effect read-back comparison in caller-owned transaction. Reconciliation metadata must not post ledger entries. Preserve existing phase approval and permission composition.
- Add source/route candidate audit and 19 passing synthetic cases. Native Node/TypeScript, canonical ERP bindings, valuation/accounting parity, broader FX workflows and comprehensive Phase 13 CI remain pending. No production or ERP database changes.

## 0.7.0 - Phase 7 isolated tracking and inventory foundation (development; phase not complete)

- Add ten explicit revision-pinned operation contracts: three reads, one ordinary metadata edit and six approval-controlled inventory mutations. Up to 22 conditional MCP definitions, absent by default.
- Validate closed inputs and projected outputs; restrict tracking edits, check exact decimal transfer conservation, adjustment direction, offload location, journal balance, original stock deltas and reversal voucher identity. Revalidate exact actor-bound plans before caller-transaction posting.
- Add per-operation ERP source/route candidate audit and documented exclusions. Canonical services, exact business/permission parity, real database tests and specialized operations remain pending.
- 20 focused synthetic cases passed in the final run; fixed a preview variable shadowing bug found in the initial run. Native Node, TypeScript and comprehensive Phase 13 CI remain pending. No production or ERP database changes.

## 0.6.0 - Phase 6 isolated purchase import foundation (development; phase not complete)

- Add strict CSV and bounded literal workbook-matrix normalization for ordinary USD purchases, exact decimal totals and charge reconciliation, code/alias mapping coverage and balanced journal validation.
- Add optional pinned purchasing host adapter, scoped attachment previews, exact actor-bound ephemeral approval payload, canonical read projection, revalidation and financial approval/receipt boundary; no live tools or database writes enabled.
- Record pinned ERP import route/source evidence and block legacy multi-transaction posting and specialized workflows until reviewed canonical services exist.
- 18 focused synthetic cases passed, including approval tampering, transactional rollback and replay. Native XLSX integration, ERP parity, canonical adapters and comprehensive Phase 13 CI remain pending.

## 0.5.0 - Phase 5 scoped read foundation (development; phase not complete)

- Add explicit, isolated, source-pinned read binding assembly, bounded closed schemas, per-row authorization, read projection validation and canonical permission rechecks.
- Preserve a fail-closed candidate matrix for 94 view and 48 export actions across 30 resources; do not auto-register ERP routes or old AI helpers.
- 15 focused synthetic V8 cases passed. Native tests, actual ERP service binding, per-operation semantic review and authoritative data parity remain pending. Production remains disabled.

## 0.4.9 - ERP page removal evidence

- Reproduced the static inventory at ERP main `c3075cd073182cd25f30f5bada7c5667e4dc8aad` (ERP 3.22.8, PR #4109). The ERP removed the unused Account Transfer and Bale Ledger pages and the `/git`, `/mock-git`, `/containers-otw` and `/mock-containers-otw` aliases; the Containers OTW page catalog entry now lists `/`. Main also added the `/properties/transaction-journal` navigation path and moved `GET /labels/hmd-:slug.jpg` behind a session, active-company scope and `mod_factory`. All 2,651 operations remain disabled; no runtime permissions changed.

## 0.4.8 - EUR wallet route evidence

- Reproduced the static inventory at ERP `2f8c3f082e3175656060af091492ee77fba01884` after integrating the EUR wallet funding route from main. The new route remains unclassified pending review. All 2,651 operations remain disabled.

## 0.4.7 - Shared stock and retail route evidence

- Reproduced the ERP #3992 static inventory at `6ed6d61af30f66edfd226453a2dffbd27171a7dd` after integrating main. The shared stock POST and two retail online order routes are unclassified pending review. All 2,650 operations remain disabled. No runtime permissions changed.

## 0.4.6 - Factory Bale Ledger navigation evidence

- Reproduced the static inventory at ERP `9e9e4c2db4cfd8269784acd88616e7d7e2665f4a` after the Factory Bale Ledger shortcut and offline validation updates in ERP #3992. All 2,647 operations remain disabled. The 15 new report routes still await review.

## 0.4.5 - Navigation and offline report audit

- Refresh static evidence against ERP `1e4ca1b858165ad184bbf316371d6adbddbbc3c0` for PR #3992 after integrating offline mode. The 15 added GET routes remain unclassified and disabled pending review. No runtime permissions or tools changed.

## 0.4.4 - ERP navigation audit refresh

- Reproduce the static ERP inventory at `371213a8b22ecd969d1cfc2b0f3a9edcc4b04f12` for ERP PR #3992. Refresh navigation source hashes and update the static evidence references. The operation inventory remains disabled and unchanged in scope.

## 0.4.3 - ERP audit evidence refresh

- Refresh the pinned ERP static evidence to `019a3d7d16b4183f8d6c3ca66a47a2d6510fb7f3` (ERP main 3.10.1, which merged ERP PR #3957) so the ERP-side compatibility gate reconciles with current ERP main. Regenerated with the existing deterministic builders; `npm run audit:erp` reproduces it.
- Only source hashes change: `server/aiTools.ts` (a non-null assertion replaced by an explicit null check), `server/routes.ts` (the three request-entry registrations moved into one helper, same order), and both route manifests (`GET /api/containers/:id` now records its named handler `getContainerDetail`; same guards). The route inventory, page and tool catalog, navigation, operation backlog and reconciled deltas (11 additions, 70 guard replacements, zero unexplained differences) are unchanged. The tracked tree grows to 14,456 blobs.
- No operation, permission mapping or tool is enabled. Production is disabled.

## 0.4.2 - ERP audit evidence refresh

- Refresh the pinned ERP static evidence to `e82a2aa88b69db311f8878f76053e9295c320be7` (ERP 3.7.0) so the ERP-side compatibility gate (ERP PR #3929) reconciles with current ERP main. Regenerated with the existing deterministic builders; `npm run audit:erp` reproduces it.
- Inventory 3 new API routes (2,629 → 2,632 access records; 2,618 → 2,621 registrations): the Ignore Proforma approval read and request routes, `GET`/`POST /api/factory/customer-orders/:id/ignore-proforma`, and the signed-link Shared Online Retail catalog route, `GET /shared-stock/data`. They are unclassified, disabled and require business-action or exclusion review. The literal frontend path `/global-ledger` is no longer referenced (272 → 271 unique literal paths). Reconciled route deltas are unchanged (11 additions, 70 guard replacements, zero unexplained differences).
- No operation, permission mapping or tool is enabled. The isolated CI run evidence, runtime registration trace and semantic contracts still refer to the earlier ERP revision and remain pending. Production is disabled.

## 0.4.1 - ERP audit evidence refresh

- Refresh the pinned ERP static evidence to `b22b2d1ce2e434656546a8f80a3966c745b8d647` so the ERP-side compatibility gate (ERP PR #3929) reconciles with current ERP main. Regenerated with the existing deterministic builders; `npm run audit:erp` reproduces it.
- Inventory 7 new Global Ledger API routes (2,622 → 2,629 access records; 2,611 → 2,618 registrations) and the new `/global-ledger` and `/properties/global-ledger` frontend paths. The new routes are unclassified, disabled and require business-action or exclusion review; reconciled route deltas are unchanged (11 additions, 70 guard replacements, zero unexplained differences).
- No operation, permission mapping or tool is enabled. The isolated CI run evidence, runtime registration trace and semantic contracts still refer to the earlier ERP revision and remain pending. Production is disabled.

## 0.4.0 - Core MCP engine and isolated host assembly

- Implement modern and legacy Streamable HTTP JSON-response protocol handling, discovery, deterministic tool listing, reviewed registry and bounded schema/JSON validation.
- Implement OAuth metadata, authorization/consent, token and revocation HTTP routes backed by the Phase 3 kernel; enforce exact redirects, one-time browser consent, headers, origin/host, request limits and sanitized errors.
- Add Node HTTP and wire adapters, explicit sensitive prepare/execute dispatch, scoped temporary attachment vault, trusted isolated ERP assembly, typed package exports and native test suite.
- 39 focused checks passed: 35 synthetic source-level cases and four native Node boundary tests. Full native end-to-end tests, actual canonical HMD binding and Phase 13 certification remain pending. Production is disabled.

## 0.3.0 - Authentication and security foundation

- Implement explicit employee enrollment, short-lived S256 PKCE authorization codes, opaque access and refresh tokens, family revocation, refresh replay protection and identity/enrollment epochs.
- Implement trusted canonical ERP permission ports, strict reviewed operation descriptors, human browser proofs, sensitive approval binding, atomic idempotent execution, read projection and sanitized audit events.
- Add a Node cryptographic adapter, injected PostgreSQL transaction adapter, un-applied schema proposal, typed integration contracts and focused tests.
- 45 focused synthetic cases passed against exact staged sources; native cryptographic algorithm checks passed. Real host and database binding, final native repository checks and comprehensive certification remain pending. Production is disabled.

## 0.2.4 - Verified complete runtime registration trace

- Record verified source callsites for 2,622 of 2,622 runtime registrations, across 1,007 registration files, with zero guard-chain mismatches.
- Record 46 passing isolated tests and the repeated standalone frontend permission audit failure.
- Preserve artifact provenance and SHA-256. No tools enabled, no production changes; final semantic and permission acceptance remain open.

## 0.2.3 - Existing AI tool reuse review

- Review all 13 existing AI tools and their task/approval execution source.
- Document actual query, preview and placeholder behavior and canonical service/permission acceptance requirements.
- No operational or production change; Phase 2 final acceptance remains open.

## 0.2.2 - Isolated ERP verification and runtime source tracing

- Record the 45 passing isolated ERP tests, reproduced source audit, 2,309 literal registration candidates and the 30 frontend permission audit findings.
- Resolve the reviewed Properties dynamic route aliases from their explicit source definitions.
- Add an isolated registration tracer to capture source callsites for generated Express route paths.
- Propose the ERP-side pinned compatibility gate in draft PR #3929; no production changes.
- Semantic operation review and final acceptance remain open.

## 0.2.1 - Phase 2 reconciliation and operation inventory

- Refresh the ERP pin after checking 32 distinct source hashes; reconcile all reviewed route additions and guard replacements with zero unexplained differences.
- Enumerate every route and page action in a fail-closed operation review backlog, with exact candidate links where declared upstream.
- Add pinned isolated source scanning, reproducible reconciliation checks, negative tests and an ERP verification workflow.
- Phase 2 final semantic mapping and acceptance remain open; production access stays disabled.

## 0.2.0 - Phase 2 static ERP audit baseline

- Pin the ERP revision; inventory both route manifests, page/action catalog, navigation and existing AI tool registry.
- Add reproducible read-only inventory tooling, evidence and negative validation tests.
- Record unresolved manifest drift, semantic mappings and runtime verification. No operations enabled.

## 0.1.0 - Phase 1 foundation

- Initialize a private npm package, strict TypeScript build, pinned development dependency and Node 22/24 CI.
- Add architecture, security boundaries, roadmap, agent instructions, coverage seed and progress tracking.
- Add fail-closed foundation metadata, coverage validation, unit tests and consistency checks.
- No MCP endpoint, authentication, ERP operations, production deployment or plugin installation is enabled.
