# Phase 10 — Retail, POS and remaining modules (implementation in progress)

ERP audit pin: `f97c2af3fff76080f9b1eaefb549faa21662d926`. Development v0.24.0. Production remains disabled. A bounded own-USD POS-draft lifecycle is now wired and qualified only on a disposable migrated PostgreSQL database; no production endpoint, employee enrollment, production migration or deployment has been made. Phase 10 full acceptance is not complete; earlier broad phases remain open.

## Delivered isolated contracts

The private package export `hmd-system-connector/remaining` and optional `remaining` configuration on `createIsolatedErpMcpIntegration` accept 25 independently configured contracts. Omitting config or supplying an empty binding list registers no tools. The host must independently implement and review the exact canonical service, source pin, permission, row/field, transaction and workflow parity before binding. A review ID, matching revision, fixture or route candidate is not proof.

| Contract | Initial scope | Risk |
| --- | --- | --- |
| retail_item | One authorized retail variant/location | Read |
| retail_sale | One authorized sale and prior refund history | Read |
| pos_draft | One authorized unposted draft | Read |
| stock_count | One bounded stock-count session | Read |
| rental_unit | One Properties unit/as-of posted versus scheduled amounts | Read |
| rental_payment | One Properties payment and posting state | Read |
| employee | Minimal local ERP employee metadata | Read |
| customer | Minimal customer identity | Read |
| supplier | Minimal supplier identity, mark inherited as nonowned | Read |
| user_permissions | Exact named security permissions of one company member | Read |
| company | Minimal selected company identity | Read |
| draft_create | Own unposted POS draft | Ordinary |
| draft_update | Own draft, expected revision | Ordinary |
| rental_note | Local Properties contract note only | Ordinary |
| employee_department | Local employee department, no access/payroll effects | Ordinary |
| retail_sale_post | Ordinary local USD retail sale | Sensitive/financial |
| erp_pos_post | Ordinary local USD ERP POS sale | Sensitive/financial |
| retail_return | Exact restocked return and original tender refund | Sensitive/financial |
| draft_delete | Exact own unposted draft deletion | Sensitive |
| count_finalize | Independently verified complete ordinary count | Sensitive/financial/bulk |
| rental_receive | One local due USD rental receipt | Sensitive/financial |
| rental_reverse | Exact single posted local rental payment group retirement | Sensitive/financial |
| customer_retire | Owned zero-balance dependent-free customer retirement | Sensitive |
| supplier_retire | Owned zero-balance dependent-free supplier retirement | Sensitive |
| permission_revoke | Exact non-escalating named permission removal | Sensitive |

Read and ordinary write tools are `hmd_remaining_<key>`; sensitive operations add `_preview`, `_prepare`, `_execute`, up to 45 MCP definitions. All require individual identity/enrollment, explicit company, canonical action, record, field and operational policy and exact binding-specific authorization. Complete financial/evidence projections are mandatory. No raw route, SQL, arbitrary patches, passwords or generic administration. Route-only candidates (including draft deletion and employee department editing) need exact actual permission and page mapping before binding.

## Retail and ERP POS

The ordinary subset is USD, owned single location, real open assigned shift, real actor, canonical price, one cash/ledger or bank tender, positive quantities (three fractional digits maximum) and cents. Request contains only item IDs/quantities, location/shift, stable client reference, tender account and reason. No client prices, discount, tax, negative stock, card, credit, split payment, sack custody or special workflow. Host checks canonical current pricing/promotion/discount policy, account eligibility and exact inventory rows; if actual pricing/tax/stock workflow is outside this model, deny rather than bypass or misprice. Verify exact stock decreases, line arithmetic and debit/credit balance, gross/net/COGS totals, tender debit, revenue credit, COGS debit and inventory credit; no other modeled account effects. Host supplies canonical account identities, verified valuation and source records. Journal parity must be established against ERP, not inferred from these checks.

Return request contains exact sale line IDs and positive quantities, not replacement price, refund amount/account or restock override. Require historical original quantities, paid/refunded amounts, original cost/returned cost, exact remaining bounds, cumulative proportional cent allocation with final remainder, exact stock restoration, original tender account and cumulative refund cap, and exact reversal of modeled revenue/cash and cost/inventory sides. Host verifies live sale, original tender and persisted refund history, canonical rounding, eligible ordinary stock and actual return/refund policy. The connector's conservative rounding rule is not a proof of ERP's historical pricing; unsupported differences deny. Cancellation, no-restock refunds, damaged goods, discount/tax/FX and alternate tender paths remain blocked.

Draft arithmetic is exact but off-ledger: 1–100 positive lines, amounts/total and owner/location/revision. Draft pricing is advisory and never authorizes a later sale; any posting must use a distinct canonical sale plan and approval. Draft deletion is sensitive. Draft and note writes must preserve independently verified stock/ledger digests. A verified physical count requires an independent host `verifyPhysicalCount` port, complete canonical reviewed line set, exact live stock equal to approved expected stock, counted/after quantity and signed movement, verified before/after value, balanced exact inventory/variance journals and no other modeled effects. The host must lock all rows and consume the independent evidence atomically. No AI-created physical counts; no clamp, stale snapshot or unverified value.

## Properties, HR, parties and administration

Properties contracts are local to the Properties module only. Reads distinguish posted, scheduled and historical amounts. Outstanding equals expected less posted paid; scheduled values never reduce it. Receipt is one positive USD amount against one due ledger row, no overpayment, scheduled/future posting, prepayment, guarantee, auto-transfer, shared or linked workflow. Exact paid delta, canonical company business date/open period, receivable/cash accounting and source identity required. Reverse only one verified local posted payment group, match the original revision, exact amount, original voucher and balanced original accounts, paid-total delta and canonical retirement; no generic voucher deletion. The authoritative service retires a group and recomputes ledger totals, so full source/dependency verification and any additional effects must be checked before binding. Note-only changes must preserve the ledger digest.

Employee reads expose only employee ID, code, department, active flag and type; no salary, contact, document or credential data. Department changes require canonical HR permission, exact revision and unchanged payroll/access digest. Employee department is a route-only candidate because the audited payroll page does not provide an explicit edit action; keep unbound until V2/legacy equivalence is established. Customer/supplier master reads must honor the canonical local/inherited supplier policy. Retirement is limited to owned, active, zero-balance, dependency-free records via canonical retirement; no hard deletion or history destruction.

Named permission read/revoke are not general role management or effective-permission export. The known eight named security permissions are pinned to the ERP catalog; revocation may remove existing names only, never security.permissions.manage, never grant, change role or target self/privileged/protected members. Exact before/after set, verified changed authorization epoch, immediate durable company-session invalidation and security audit are required. The host must enforce active Admin/Developer and security.permissions.manage, independently authorized human approval, current target membership/role and all protected-member/last-admin safeguards. The legacy named-permission route performs replacement, audit and session invalidation in separate steps; it must not be reused directly. No grant, password, role/account lifecycle, company mutation/reset/delete, remote support or repair tools.

## Transaction and approval boundaries

Sensitive plans are read-only and issue ephemeral references (128 entries, 15 minutes), bound to exact actor/auth/enrollment/client/family, company, review version, operation and normalized request/effect. The security kernel separately records human approval for exact plan and idempotency key. Execution reauthorizes and recomputes canonical plan in the same transaction and compares exact equality. Ordinary writes still require canonical authorization, exact plan, revision and idempotent receipt without extra approval. `applyTx` must return `{receiptId,effect}` with independently observed actual persisted effects, never echo the plan. The connector compares verified read-back with the planned effect and aborts before commit on any mismatch. Digests denote actual unchanged business state, not arbitrary labels; effect revision fields denote verified preconditions. Host must lock all dependent rows, preserve actual source/period/role/field rules, reserve durable natural identities across actors and keys, write all modeled and additional canonical side effects, audit, approval consumption and receipt in one transaction. No independent wrappers, fake evidence, or direct SQL/HTTP bypass. Logical connector source keys must map to canonical durable identities; expired preview blocks replay/execution, uncertain outcomes require durable receipt reconciliation before new approval.

## Full inventory disposition and source review

`audit/phase10-remaining.json` records 25 contracts and 27 distinct audited route candidates with 35 pinned source blobs. Renewed reconciliation confirms the POS draft record is the same currency-aware blob at the immutable contract-review pin, static-audit pin and current feature runtime; all 35 Phase 10 source records now match their declared review pin. This provenance repair does not verify a binding. `audit/phase10-page-disposition.json` reconciles all 94 original audited pages and all 340 original page/actions without dropping a row: 31 have a narrow Phase 10 candidate association, 102 earlier unbound candidate associations, 54 report/export deferrals and 153 no reviewed contract. The related earlier resource/action links are not semantic proof; all 340 page/action records remain enabled=false and verified=false. No page/action record is asserted as live coverage by that disposition file; the four bounded POS-draft operation bindings are recorded separately. Full audit of the original 2,622 routes remains the Phase 2 baseline, not a verified operation inventory. Candidate routes and page actions are different grains.

The ERP development branch now exposes caller-transaction draft persistence while preserving the existing browser storage surface. `pos_draft`, `draft_create`, `draft_update` and `draft_delete` are bound for own active USD drafts at an authorized location. Authorization rechecks active membership, legacy module/page and individual overrides, enforced V2 `retail.pos` decisions, location assignment and company-local active items. Create reserves its natural source, update/delete lock the exact revision, deletion requires separate exact approval, all mutations read back the stored state, and stock/ledger digests must remain unchanged. PostgreSQL qualification proves tenant/location/item/owner isolation, requester and approver revocation, V2 denial, replay, concurrent one-winner update, audit and forced rollback. Draft pricing remains advisory and never authorizes sale posting.

The pinned source also exposes caller-transaction Retail pricing/posting/return functions, customer/supplier retirement, and rental group retirement. ERP POS creation, stock-count finalization, rental payment allocation, metadata wrappers and security permission/session flows still require reviewed integration/refactoring. Physical count evidence, authoritative sale/return/rent/valuation parity and the other 21 contracts remain pending. All specialized flows listed in the audit (including Supplier Partner, linked rentals, payroll and full admin/master-data lifecycle) remain blocked.

## Verification

The original focused connector execution remains 26/26 against the actual MCP/security registries and transactional memory services. The new ERP fixture adds 2/2 public-entry PostgreSQL cases; combined with the existing POS-draft currency suite, 5/5 focused ERP tests passed. ERP application TypeScript passed; the test-type ratchet remained exactly 722 errors in 251 files; source-size, raw-SQL and direct stock/ledger writer gates passed. All 84 migrations were current. See docs/verification/PHASE10_REMAINING.json and docs/verification/PHASE10_POSTGRES.json. Comprehensive CI and the other Phase 10 operations remain open; automatic workflows and production remain unchanged.
