# Development progress

## ERP pending bales and saved proforma drafts (ERP-only exclusion) — 2027-01-02

Three ERP routes are recorded in audit/pending-bales-exclusion.json: listing and saving bales that wait to be stocked, and keeping a person's own proforma drafts in step between computers. They stay outside the connector runtime and tool registry. No connector tool, package, permission or production access changes.

## ERP AI assistant dates — 2027-01-02

The ERP's own AI assistant now dates "today", "this month" and voucher drafts by the company's business day instead of the UTC day. audit/ai-assistant-business-day.json records the reviewed bytes of its two sources. Tool names, inputs, access and approvals are unchanged; no connector tool, package, permission or production access changes.

## Split voucher schedules (ERP-only exclusion) — 2026-12-31

The three interactive split voucher plan routes are recorded in audit/split-voucher-exclusions.json. They remain outside the connector runtime and tool registry. The ERP compatibility check must reconcile the exact route and access manifest additions against the prior transfer confirmation review. No package, permission, production access or tool activation changes.

## v0.41.0 live read-only mode — 2026-12-30

The owner approved read-only access to the live ERP for named people (docs/PHASE15_ROLLOUT.md). `live-read-only` is a second host mode that refuses to start with anything except plain page views. `hmd_companies` tells the assistant which companies the person may ask about.

558 connector tests passed, 8 of them new for this mode. In the paired ERP branch an end-to-end test signs in, consents, connects and reads all 52 page views over HTTP, as a database login that company row security applies to. It also covers a removed role, removed access, the switch and an administrator's own access. The 0.41.0 matrix passed all 20 applicable suites on PostgreSQL 18.7 after 130 migrations (docs/verification/ERP_INTEGRATION_0_41_0.json). All data was made up.

An independent review of the ERP branch found that the pages ticked for each person were ignored, that made-up credentials filled the audit log, that switching off could wait behind look-ups, and that one company's administrator could switch the connection on for all. All four are fixed and tested.

The ERP's three administration routes for this feature are a reviewed non-tool exclusion (audit/connector-administration-exclusion.json).

Not verified: a real ChatGPT workspace, real Claude against the live ERP, and load with many people. Live writes, approvals, exports and schedules stay off.

## v0.40.2 consent page, one main line and first-release scope — 2026-12-30

The consent page now works in a real browser. It was written with `no-referrer` and `form-action 'self'`, so a browser posted it with `Origin: null` and could not return to the AI client. The origin, session and CSRF checks are unchanged.

The former main line (static audit 0.4.4 to 0.4.9) is merged with the current line. The audit evidence keeps the current line's bytes, which the ERP compatibility check pins.

The 26 actions without an ERP function are excluded from the first release in audit/release-exclusions.json. `check-business-pair` reports them as excluded and fails again if a blocker changes or a new hold appears. Nothing was enabled.

The 0.40.2 matrix passed all 20 applicable suites on PostgreSQL 18.7 after 129 migrations (docs/verification/ERP_INTEGRATION_0_40_2.json). The remaining ERP connector suites passed too. In Chromium against the read-only test service with made-up data, the previous headers gave 403 on consent and never returned to the client. The new page returned a code, and the token listed 35 read-only tools. The client address was a local stand-in. Real Claude and ChatGPT sign-in is still unverified, and production stays off.

## 26 proposed actions through the isolated MCP registry — 2026-12-29

Each proposal has a closed preview, preparation and approved execution path under scripts/workflow-registry.mjs. Grants default to empty. The host must supply exact per-action permissions and transactional record services. Projections are checked before transition and before readback comparison. Preview fingerprints bind employee, client, session family, company, request and the complete record transition.

Windows Node 25.2.1 ran 313 selected tests with no failures or skips. All 26 actions also passed tests/workflow-postgres.mjs using PGlite 0.6.1 (PostgreSQL 19 WASM). This uses the connector PostgreSQL security store, synthetic grants and synthetic records in one serialized session. It checks denial, stale state, rollback of receipts and approval consumption, replay and a second company. It cannot certify independent concurrent database connections or live ERP behavior.

To repeat with an already installed PGlite 0.6.1, run from the connector root:

```sh
node --input-type=module -e "import {PGlite} from '@electric-sql/pglite'; import {runDatabaseCases} from './tests/workflow-postgres.mjs'; await runDatabaseCases(PGlite)"
```

Reviewed ERP 3c8d6ca0fcc1c4c752826be3782873b9c94f97de businessWrites, isolatedRegistry and isolatedPolicy. The new isolated descriptors use the business preview/post naming convention but are not in the ERP grant catalog. All 26 review holds remain pending. Required next steps include implementing and reviewing ERP transaction services, applying actual role, record, field and location policy, and rerunning with native ERP fixtures. Neither the packaged connector nor production was activated.

## Isolated transition tests for the 26 review holds — 2026-12-29

The 14 proposed designs now have an isolated state transition harness using the connector security kernel with injected synthetic business records. The 26 action cases exercise independent approval, tenant and grant denial, stale revisions, altered readback and transaction rollback, duplicate retry and changed-key payload rejection. Run node --test tests/isolated-workflows.test.mjs. The isolated harness is outside the published package and cannot issue ERP grants.

Selected local tests on Windows Node 25.2.1 passed 298/298, including these cases. Compared the two ERP catalogs and tracked sources with f383a9f85d7c9e399c5b03469fe9bd2b573cb2e8. The pair check still fails on all 26 pending reviews. A synthetic host does not establish canonical ERP behavior, real authorization, database certification, or native tool availability. No production registry change.

## 0.40.1 isolated refresh response and read review — 2026-12-29

Compared ERP c11eb976b37356e9f461bdb2a668386e80c2c04a with connector d9121d09650445646a0ce48380d8c6bb795ab3e6 plus this patch. The erpPayrollRuns, factoryBales and factoryWorkers declarations are unchanged in the changed schema files. Reviewed the six dependent projections and pinned the query implementation separately from the shared historical catalogs. Both read and write catalogs match. The pair check reported 137 bindings, 11 schema files, zero changed projections and 26 pending actions. It still exits nonzero for these holds.

Windows Node 25.2.1, partial local modules from the ERP 0.40.0 archive with updated connector OAuth HTTP source and selected tests: 271 passed, zero failed or skipped. Revoked refresh families now return invalid_grant over HTTP and remain denied on resource calls. No supported Node build, complete ERP checkout, PostgreSQL qualification, hosted CI or production access. The ERP package remains pinned independently.

## Paired source review and isolated session checks — 2026-12-29

ERP main 3ea5acfa88e60ceee667baee781280f1e6dddc48 with its vendored 0.40.0 package and selected tests from connector 394441df899dc80a996a26a5c8ecf10e7a4dc45c plus new regression cases. On Windows Node 25.2.1 (outside supported 22/24), 268 tests passed with synthetic data. This was a partial local run. No hosted CI, full build, PostgreSQL matrix or client qualification claimed.

Run `node scripts/check-business-pair.mjs ../ERP-FACTORY-SYSTEM` against clean LF sources. The route digest and page catalog passed. The command intentionally returned nonzero for 26 pending reviews and six read/export bindings across changed ERP payroll, Factory payroll and raw stock mix schemas. Review projections before refreshing evidence. The offline draft checker covers 14 designs and cannot authorize writes. The client test covers expiry, rotation, replay isolation and revocation using two synthetic clients. No production change or milestone promotion.

## Evidence refresh against ERP main — 2026-12-25

Merged the route-guard tightening and page-removal reviews with the module coverage branch, then refreshed 46 paired ERP source hashes. The reviewed differences are shared company, refusal-reply, fingerprint and required-text helpers, extracted functions, the shared voucher version check and a daybook edit that now saves its entry in the edit's own transaction. No binding, permission or operation policy changed. 475 connector tests passed. The PostgreSQL suites run in the paired ERP pull request. Production stays off.

## Isolated financial and linked access checks — 2026-12-24

Eligible supplier-paid USD orders in transit accept a complete list of existing line IDs for quantity and rate corrections. Offloaded receipts remain locked against cost changes. The three Factory journal reversal actions check recorded native and base amounts for CDF, CFA, ZMW, EUR and AUD. Both participants in linked purchases and receipts need unrestricted access in both companies. The 26 review holds and production switch remain off.

## Isolated purchase order corrections — 2026-12-23

An open order with one matching active offload can be renumbered under the existing approval process. The ERP locks the receipt and rejects charge changes and cross-company links. For eligible posted orders the original voucher description must match before it can be updated. Inventory and account amounts remain unchanged. The permission regression test compares every write binding with the ERP grant registry. All 26 review workflows remain disabled.

## Phase 1 business permissions — 2026-12-23

Of the 163 business actions, 126 have endpoint candidates and 11 have export data sources only. The remaining 26 have explicit blockers. All 125 distinct registrations are checked against the ERP access manifest. Run `node scripts/business-permissions.mjs ../ERP-FACTORY-SYSTEM` to validate the catalog and manifest. Without a path the command reads JSON on stdin containing companyId, userId and responses from page_permissions, then reports ERP resource decisions. Missing evidence stays unknown. These decisions cannot authorize execution. No change to the installed package or production registry.

## Business action routing review — 2026-12-23

The offline resolver checks 163 business actions separately from seven maintenance exclusions. It identifies candidate routes for 69 actions across 88 distinct registrations. Run `node scripts/business-routes.mjs ../ERP-FACTORY-SYSTEM/config/route-access-manifest.json` to check the paired manifest. The digest includes route guards, roles, scope and policies. These routes do not provide runtime tools or permissions. The remaining 94 actions have no explicit mapping in this review. The package stays at v0.40.0.

## Historical ledger reversals — 2026-12-23

The v0.40.0 isolated matrix passed all 20 applicable PostgreSQL 18 suites. The PostgreSQL 16 report builder is excluded. The tests reverse ZMW ledger payments and receipts after a rate change, plus CDF, CFA, XOF, EUR and AUD ledger journals. Foreign non-ledger legs, linked rental postings and unbound page operations remain unavailable.

## Journal and permission review — 2026-12-23

The isolated v0.39.0 PostgreSQL 18 matrix passed 20 suites and skipped the PostgreSQL 16 report builder. It predates the follow-up custom export restriction. Foreign journals require an approved company rate and balanced native and base entries. Exact foreign reversal and linked rental posting remain outside this contract. The action review tracks 170 denied entries, including seven maintenance exclusions. Three match a reviewed page and route. Matching does not provide a connector handler.

## Foreign payment and receipt checks — 2026-12-23

The isolated host compares XOF approvals with the canonical CFA storage code for both voucher headers and entries. Exact rate, approval, native amounts and base amounts are still required. A disposable PostgreSQL test exercises both directions for ZMW, CDF, CFA, XOF, EUR and AUD. This does not enable foreign journals or linked rental posting.

## Recorded currency pairs and mirrored POS checks — 2026-12-23

The paired host reads non-USD pairs only when the company recorded the exact direction on or before the requested date. No reciprocal, triangulation or posting rate is inferred. Linked POS requires voucher access and the named inventory cost permission on both sides. Foreign-currency posting and general linked workflow parity remain open.
 
## Factory label artwork company (static evidence) — 2026-12-29

ERP PR #4395 reads the private artwork printed on bale labels (`GET /labels/hmd-:slug.jpg`) from the pinned Factory company instead of the active company, and sends the request through the ERP access boundary. The change is recorded in `audit/label-artwork-company.json`. The ERP compatibility check undoes exactly this one value and requires the access manifest bytes recorded by the POS temporary PDF review; the earlier checks then run unchanged. Static evidence only: no package file, operation, grant or production setting changed, so there are no package changes.

## Removed POS temporary PDF route (static evidence) — 2026-12-27

The ERP removed `GET /api/pos/temp-pdf/:id`, which handed out PDFs kept in one server's memory; nothing stored a file there any more. The removal is recorded in `audit/pos-temp-pdf-removal.json`. The ERP compatibility check puts exactly this route back and requires the manifest bytes recorded by the staff chat file review (access manifest) and the print settings review (route manifest); the earlier checks then run unchanged. The original inventory keeps the route, because it describes the ERP revision it was taken from. Static evidence only: no package file, operation, grant or production setting changed, so there are no package changes.

## ERP stock transfer confirmation (static evidence) — 2026-12-30

ERP PR #4467 records three routes and eight longer guard chains that reached ERP main in #4451, #4460 and #4462, in `audit/transfer-confirmation-review.json`. None is a connector tool and nothing is enabled. A stock transfer that would leave its source short is now refused with 409 `TRANSFER_CONFIRM_SHORTAGE` until a person confirms that exact shortage. A connector operation that posts a transfer must pass that question to the person and never confirm it by itself. Three changed routes are candidates of business actions: transfer edit, voucher finalize and transfer approve. Their company scope, roles and permissions are unchanged; the record binds the previous and the new digest.

## Staff chat file exclusion (static evidence) — 2026-12-27

ERP PR #4325 adds one signed-in route that opens a file sent in staff chat. It is recorded as a reviewed, disabled exclusion in `audit/chat-attachment-exclusion.json`: the file is private to the two members of staff in the chat, never an AI tool. The ERP compatibility check removes exactly this route and requires the manifest bytes recorded by the company reach review; the earlier checks then run unchanged. Static evidence only: no package file, operation, grant or production setting changed, so this exclusion adds no package changes.

## Account two-step sign-in exclusion (static evidence) — 2026-12-23

ERP PR #4211 adds six signed-in routes to manage two-step sign-in from My Settings (status, set up, confirm, new recovery codes, turn off) and an admin reset of another user's authenticator. They are recorded as a reviewed, disabled exclusion in `audit/account-two-factor-exclusions.json`: account security steps for the signed-in person or an admin in the browser, never AI tools. The ERP compatibility check undoes exactly these six additions and requires the manifest bytes recorded by the two-step sign-in review; the earlier checks then run unchanged. Static evidence only: no package file, operation, grant or production setting changed, so this exclusion adds no package changes.

## Two-step sign-in exclusion (static evidence) — 2026-12-23

ERP PR #4182 adds three public two-step sign-in routes and tightens four passkey guards. They are recorded as a reviewed, disabled exclusion in `audit/sign-in-exclusions.json`: auth lifecycle steps for the signed-in person, never AI tools. The ERP compatibility check undoes exactly these seven changes and requires the manifest bytes recorded by the newer Factory Intelligence review (access manifest) and the attendance review (route manifest); the Factory Intelligence and attendance checks then run unchanged. Static evidence only: no package file, operation, grant or production setting changed, so this exclusion adds no package changes.

## Factory Intelligence exclusion (static evidence) — 2026-12-23

ERP PR #4183 adds 18 routes for ten optional, read-only Factory analysis pages. They are recorded as a reviewed, disabled exclusion in `audit/factory-intelligence-exclusions.json`: the figures are estimates or simulations for an owner in the ERP, never AI tools. The ERP compatibility check removes exactly these routes, requires the previously reviewed manifest bytes, and accepts exact new hashes for the two page-registration sources it touches. Static evidence only: no package file, operation, grant or production access changed, and authenticated behavior was not tested here.

Update 2026-12-24: the ERP removed two of these pages, Break-even Calculator and Labor Cost per KG (ERP commits `6681fec02e` and `af726f120e`). The page-registration file loses exactly those two routes, so its reviewed hash was renewed; eight pages remain. The 18 API routes, the page access registry and all grants are unchanged.

## Isolated custom permission review — 2026-12-22

The paired ERP host resolves custom types per company and request. Reviewed customer, supplier and stock projections can satisfy masked reads. An export also requires its export feature. Operations without equivalent record and time checks remain denied for explicit business restrictions, including posting previews. The coverage review lists base grants for each operation and conditional approval separately. Additional role, company, location, field, transaction and input checks still apply. Shared grants never establish workflow parity.

## Rental billing on the isolated host — 2026-12-22

The [PostgreSQL matrix](docs/verification/RENTAL_BILLING.json) passed all 20 applicable suites with PostgreSQL 16 excluded. The rental unit read shares the ERP schedule for unposted due months and includes payments allocated to future months as advances. The tested local trees correspond to ERP 01215e5c21406ece2c4ff58cbce1f421f1915e0a and connector 955e0d32fe30612dce8acbb65b2776130c8d1531. Linked financial posting and live client qualification remain open.

## Linked property reads on the v0.38.0 host

The [PostgreSQL matrix](docs/verification/LINKED_RENTAL_READS.json) passed all 20 applicable suites with PostgreSQL 16 excluded. The isolated modules suite checked the landlord’s own unit and transferred payment, rejection of linked writes and unsupported currencies. Published trees corresponding to the local revisions are ERP e81617fa0db55ccf651a78dfb2c1c2c8f734bd70 and connector c4b16755f2f4062910e291775d7cbb71f3cf36e7. No package schema or permission changes. Linked posting, full parity and production qualification remain open.

## v0.38.0 — Inventory queries and payroll deductions

The [isolated matrix](docs/verification/ERP_INTEGRATION_0_38_0.json) passed all 20 applicable suites after 101 migrations. The isolated host has 196 operations, including 60 explicit ERP reads. The added tools use existing page grants. Full parity remains unverified. Production and native client activation remain off.

## Coverage plan Phase 6 launch preparation

[Isolated rollout controls](docs/PHASE15_ROLLOUT.md) and the [pilot matrix](docs/verification/PHASE6_PILOT_MATRIX.json) cover read-only staging, fresh consent, revoked membership and latched shutdown. All 20 applicable suites passed. PostgreSQL 16 remains excluded. Full parity, private client acceptance, repository certification, backup and restore evidence and launch approval remain open. No production activation.

## Coverage plan Phase 5 private clients

The locked 0.37.0 archive loaded all 27 exports offline. Discovery and tool-list checks are available. [Native client acceptance](docs/PRIVATE_CLIENT_ACCEPTANCE.md) remains pending for both ChatGPT and Claude. Production remains disabled.

## Coverage plan Phase 4 verification

286 connector tests and 20 applicable synthetic ERP suites passed. One PostgreSQL version case was excluded. See [review](docs/verification/PHASE4_REVIEW.md), [matrix](docs/verification/PHASE4_MATRIX.json) and [page audit](audit/coverage-review.json). Full workflow parity and repository-wide CI remain open. No rollout or change to the original 15 milestone count.

## 0.37.0 - Financial reports, export files and scheduled approvals

The isolated host supports all 22 canonical Report Builder sources, history and the published account-period workbook. Table exports support JSON, XLSX and PDF. Reviewers and requesters have separate private queues. The packaged worker prepares approval requests, sends count-only alerts and preserves occurrence keys across retries. No production jobs, public links or external notifications were enabled. See [report coverage](docs/OWNER_REPORTS.md).

## 0.36.0 - Isolated ERP module coverage

Add eight operations for customer proformas, consolidated invoices, rental positions, deposit receipts, payroll and page permissions. Extend existing operations with device evidence, multi-period landlord receipts, Retail pricing and split refunds, paired cash journals and LAN sale capture. See [module coverage](docs/MODULES.md) for supported cases and limits. All production grants remain disabled.

## 2026-12-22 isolated ERP extensions

Add historical-rate payments and receipts, ZMW purchase valuation, signed USD workbooks, explicit catalog additions, parent supplier payments and charged historical corrections. See [ERP operations](docs/ERP_OPERATIONS.md) for limits and required permissions. Production remains disabled.

## 2026-12-22 paired host update

ERP base 5a48dff5, connector evidence base 060f63c4. This earlier verification used v0.34.0. The host gained ten explicitly granted lookups and five exports, bringing the isolated registry to 170 descriptors. See docs/ERP_OPERATIONS.md for the required keys. All 54 ERP read bindings were exercised through the isolated host. The two host and twelve module tests passed on disposable PostgreSQL 18.7. Voided rent payments are excluded and accountless ledger-linked history is readable without authorizing cash actions. Production grants remain empty. Specialized writes, physical provider certification and workspace qualification are still outside this evidence.

## Owner plan for the remaining work

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Security and core engine | Implemented in isolation. See the [host and permission evidence](docs/SECURITY.md#isolated-erp-host). |
| 2 | ERP business operations | Implemented the [isolated ERP contracts](docs/ERP_OPERATIONS.md). Broad parity and specialized workflows remain unqualified. |
| 3 | Factory, Retail, POS and Properties | Implemented [50 bounded module workflows](docs/MODULES.md) in isolation. Physical evidence uses synthetic events on PostgreSQL. Full qualification remains in Phase 5. |
| 4 | Reports, automation and ChatGPT | Implemented [approved report delivery, scheduled jobs and client discovery](docs/OWNER_REPORTS.md) in isolation. Live installation remains unverified. |
| 5 | Verification and CI | The [0.37.0 matrix](docs/verification/ERP_INTEGRATION_0_37_0.json) passed all 20 applicable suites on PostgreSQL 18.7 after 99 migrations. The unsupported PostgreSQL 16 target is excluded. All 285 connector tests passed. [Package checks](docs/PHASE14_PACKAGING.md) passed. Final hosted checks and workspace qualification remain separate gates. |

The original technical stage numbers below identify historical milestones, package namespaces and evidence. The five phases above govern sequencing. No production tools are enabled.

## Technical milestone history

Target: v1.0.0. Current development version: v0.37.0 (Phases 5–14 in progress).

Progress counts delivered development milestones out of 15, not production readiness or effort. Deferred verification is explicitly carried forward. Comprehensive CI and final certification are deferred to Phase 13 by the owner; existing safety and release gates remain intact.

| Phase | Development status |
| --- | --- |
| 1. Project foundation | Implemented; initial CI passed |
| 2. Complete ERP audit | Runtime inventory delivered; frontend audit repaired on ERP PR #4053, semantic mapping still open |
| 3. Authentication and security | Isolated security foundation implemented; 45 focused cases passed; canonical HMD binding and real database verification pending |
| 4. Core MCP engine | Protocol/HTTP/OAuth/registry/isolated assembly implemented; 39 focused cases passed; full native suite, canonical HMD binding and client conformance pending |
| 5. Universal read access | 22 scoped ERP lookups and 17 paginated export tools exercised in isolation. The original 142 page/action candidates remain unavailable for direct dispatch. |
| 6. Purchasing and Excel imports | Ordinary multi-PO import and separate linked Properties-to-ERP multi-source-PO import have bounded canonical PostgreSQL bindings; broader currencies and workflows pending |
| 7. Tracking and inventory | Ten ordinary contracts plus dedicated linked first-receipt and uncharged historical-reversal contracts have canonical isolated PostgreSQL bindings; broader permissions and lifecycle parity remain open |
| 8. Accounting and financial operations | All eleven contracts have canonical isolated PostgreSQL bindings; ordinary USD mutations have exact approval, rollback, concurrency, replay and read-back evidence; broader accounting scope remains pending |
| 9. Factory operations | 20 isolated bindings including pressing, dispatch and bonus posting. Device certification and broader workflows remain open. |
| 10. Retail, POS and remaining modules | 30 isolated bindings including cash sale, return, count finalization, local landlord rent, parties, employees and permission revocation. See [scope](docs/MODULES.md). |
| 11. Reporting and business intelligence | All 22 canonical sources exercised on synthetic PostgreSQL fixtures. Table exports and history support Excel and PDF. The pinned template retains validated XLSX delivery. |
| 12. Automation and advanced workflows | Durable isolated worker, local calendar windows, bounded retries, alert thresholds and private approval queues. Live scheduler and provider qualification remain deferred. |
| 13. Security and comprehensive testing | Repeatable native matrix passes 17/17 applicable canonical PostgreSQL suites after all 84 migrations on disposable PostgreSQL 18; one PostgreSQL 16 compatibility case is explicitly skipped; broader ERP/client/load/security certification remains pending |
| 14. Plugin packaging and installation | v0.32.0 private tarball passed disposable local installation and all 24 entry-point imports with production disabled; no ChatGPT/workspace installation occurred and eligible workspace/identity matrix verification remains pending |
| 15. Production rollout | Observe-only pilot, controlled expansion and rollback runbook prepared; execution not authorized |

Development milestones delivered: 4/15 (26.7%). Final acceptance is not implied.

Historical Phase 2 evidence: 2,622/2,622 registered routes traced, 1,007 source registration files, zero guard-chain mismatches, 46 isolated tests passed. Frontend standalone audit failed with 30 findings across 26 pages and 94 files; semantic operation contracts remain incomplete. ERP compatibility gate is PR #3929. v0.4.3 refreshed the static ERP evidence to `418d18266cb5589e0a7fa67e9ab5d6961a37847f` (2,632 access records; the 7 Global Ledger routes from v0.4.1 and 3 new routes from v0.4.2 are recorded as unclassified, disabled and awaiting review); the runtime trace and isolated test evidence above still refer to `f97c2af3fff76080f9b1eaefb549faa21662d926`.

Phase 3: 45 focused synthetic cases passed; native crypto algorithm checks passed. Actual ERP identity and permission adapters, DB migration and real DB verification are not complete.

Phase 4: 34 synthetic OAuth/MCP integration cases and one mutable-identity file-scope case passed against exact staged sources in V8. Four native Node wire/HTTP boundary tests passed over a real loopback connection using a mock host. Total focused checks: 39 passed, zero failures. Native Node full end-to-end suite, final TypeScript build, real canonical HMD integration and client interoperability are not verified. See docs/MCP_ENGINE.md and docs/verification/PHASE4_MCP.json.

Phase 5: 15 focused synthetic V8 cases passed against staged source; zero failures. Native Node focused suite, TypeScript and comprehensive CI not verified in this turn. Candidate matrix includes 94 views and 48 exports across 30 resources; no real service bound. See docs/PHASE5_READS.md and docs/verification/PHASE5_READS.json. Phase 5 is not counted as delivered until canonical bindings and parity/permission evidence are complete.

Phase 6: 19 focused package cases pass. The ordinary binding remains one single-company USD PO/container. A separate linked binding now accepts a synthetic Properties-to-ERP USD workbook with multiple source POs, existing supplier-specific mappings and one destination OTW PO. Through the public registry and connector security transaction on PostgreSQL 18 after all 84 migrations, the linked proof exercises current membership in both companies, exact active relationship/version and suppliers, exact 500.00 goods plus 10.00 freight and 5.00 documentation charges, source supplier liability split, destination GIT/supplier balance, no offload/receipt/catalog change, altered/stale approval denial, role/same-company denial, replay, concurrent one-winner execution, forced rollback and retry. Both paths use canonical ERP caller-transaction services rather than the legacy multi-transaction route. Non-USD/historical FX, new catalog mappings, Factory dispatch, offload/correction, returns and repair remain blocked, so Phase 6 is bounded rather than generally complete. See docs/PHASE6_PURCHASING.md, audit/phase6-purchasing.json, docs/verification/PHASE6_PURCHASING.json and docs/verification/PHASE6_LINKED_POSTGRES.json.

Phase 7: the original 20 focused synthetic cases, three dedicated linked-receipt cases and four permanent-reversal cases are green. The ten ordinary contracts and two dedicated linked contracts now have real ERP bindings. The first-receipt slice remains a pristine Excel-linked Properties-to-ERP USD/GIT trade with optional exact destination local-charge Payment vouchers. The new reversal is a separate, stricter contract for a committed historical direct-GIT receipt that has no local charges, lifecycle corrections, downstream use or sale. It binds the original receipt, stock movement/value images and preserved Inventory/GIT voucher plus its exact compensating voucher to actor-specific approval. Public registry qualification on PostgreSQL 16 after all 84 migrations proves dual-company scope and role revocation, altered-plan denial, exact 100.00 stock/GIT compensation, original-voucher preservation, account-level net-zero parity, identical replay, two-request one-winner concurrency and atomic forced rollback before retry. Excel-linked reversal, any receipt with posted local-charge payments, shortage, replacement, broader correction/suspend parity, broader permission equivalence and durable uncertain-commit reconciliation remain outstanding, so Phase 7 is not fully accepted. See `docs/verification/PHASE7_POSTGRES.json`, `docs/verification/PHASE7_LINKED_RECEIPT_POSTGRES.json` and `docs/verification/PHASE7_LINKED_REVERSAL_POSTGRES.json`.

Phase 8: the original 19 focused synthetic cases remain green and all eleven contracts now have real fail-closed ERP bindings. The read fixture on PostgreSQL 18 after all 84 migrations exercises deterministic statements, complete trial balance, balanced ordinary USD vouchers, recorded FX and reconciliation state. A separate public-registry mutation fixture exercises ordinary USD journal/receipt/payment posting, append-only exact reversal, and reconciliation match/void through canonical caller-transaction services. Exact approval binds accounts, direction, cents, currency, business/effective date, source identity, revision and period state; execution rechecks current company membership, role and financial permissions. Qualification proves foreign-company and altered-payload denial, current-role revocation, closed-period refusal, forced rollback, one-winner concurrency, replay without duplicate work, independent voucher/reconciliation read-back, original preservation, ledger invariance and durable ERP/connector audit. Three native accounting suites passed 29/29 and the two database slices passed 1/1 independently. Multi-currency/specialized/linked workflows, statement import/export, uncertain-commit reconciliation and broader report parity remain open. See docs/PHASE8_ACCOUNTING.md, audit/phase8-accounting.json and docs/verification/PHASE8_ACCOUNTING.json. Phase 8 is not accepted; production unchanged.

Phase 9: the original 23 focused synthetic cases remain green. Two of seventeen contracts now have real ERP bindings: `attendance_read` and ordinary same-day Beirut `attendance_set` use the canonical attendance sheet and caller-owned batch service. Public registry qualification on PostgreSQL 18 after all 84 migrations proves synthetic before/after rows, current active Admin/Developer membership, foreign-company denial, role revocation, exact revision checking, inactive-worker protection, transactional business audit, sequential replay without duplicate work, altered replay denial, forced post-write rollback and successful retry. The binding deliberately excludes historical/future edits, Admin-password handling and broader roles until permission equivalence is reviewed. Fifteen Phase 9 contracts, physical-scan evidence, stock/cost/invoice/payroll parity and real concurrent-write qualification remain open, so Phase 9 is not complete. See docs/PHASE9_FACTORY.md, audit/phase9-factory.json, docs/verification/PHASE9_FACTORY.json and docs/verification/PHASE9_POSTGRES.json.

Phase 10: the original 26/26 focused synthetic contract cases remain green. Six of 25 contracts now have bounded canonical ERP bindings: `pos_draft`, `draft_create`, `draft_update`, approval-controlled `draft_delete`, read-only `stock_count`, and read-only `retail_sale`. The sale binding exposes one completed USD 1–100-line sale through the canonical detail and exact persisted return-history services after current active membership, Retail company, assigned location, legacy POS page/module, exact V2 `retail.pos:view`, and separate `inventory.cost.view` checks. Its closed projection contains exact quantity/paid/refunded/original-cost/restocked-cost facts and excludes customer, operator, notes, tender, media and sack-source identities. PostgreSQL 18 public-registry proof covers exact literal and canonical parity, company/location isolation, V2, named-cost, legacy and membership revocation, unsupported shiftless/empty histories and unchanged business state; the same scenario passed in the clean 17-suite serial matrix. Draft behavior remains non-posting. Sale/return posting, stock-count mutation/history/export, delegated/non-USD drafts and the other 19 Phase 10 contracts remain unbound or incomplete. All 94 audited pages and 340 page/actions retain explicit dispositions; production enablement remains zero. See docs/PHASE10_REMAINING.md, audit/phase10-remaining.json, audit/phase10-page-disposition.json, docs/verification/PHASE10_REMAINING.json, docs/verification/PHASE10_POSTGRES.json, docs/verification/PHASE10_RETAIL_STOCK_COUNT_POSTGRES.json, docs/verification/PHASE10_RETAIL_SALE_POSTGRES.json and docs/verification/ERP_AUDIT_COMPATIBILITY.json. Phase 10 and earlier broad phases remain open; milestone count unchanged.

Phase 13: the ERP-side runner created one unique loopback PostgreSQL 18.7 database, applied all 84 registered ERP migrations plus the isolated connector security schema, and ran 17 canonical database suites serially against exact ERP `f45abb45cccbb0e780b363c01f34dde99d04513f` / connector `a6912899ebdd88b6d02d566c8932c851b1fae7e7` revisions. All 17 applicable suites passed, including complete bounded Retail stock-count and exact minimized Retail sale/refund reads, and the runner dropped its database; the PostgreSQL 16 Report Builder case is one explicit skip because `transaction_timeout` is absent and PostgreSQL 16 is not the reviewed deployment target. The linked fixture still distinguishes quantity-weighted charges from value weighting: 3 bales at 80.00 and 2 at 130.00 produce exact posted allocations of 259.65 and 273.10, total 532.75. A deliberate temporary value-weight mutation produced 255.72/277.03 and failed the plan assertion before the real source was restored. This is bounded canonical integration evidence, not whole-repository, browser, load, client-installation or production certification. See `docs/verification/PHASE13_POSTGRES_MATRIX.json`.

Production endpoint: not installed. Production tools registered and employees enrolled by this work: 0. Non-production canonical coverage now includes two bounded Phase 6 purchasing paths, all ten ordinary Phase 7 bindings plus dedicated linked first-receipt and uncharged historical-reversal contracts, all eleven Phase 8 bindings, two Phase 9 attendance bindings, four bounded Phase 10 draft bindings, report history metadata, fourteen current-state report sources and one fixed USD ledger-account period report with private XLSX output. Production or shared ERP database changes: none; all 84 migrations and synthetic fixtures were confined to disposable loopback PostgreSQL containers. Continue the next development phase without waiting for comprehensive CI; never bypass or represent a failed or unrun check as passed.

The frontend permission audit now passes for 94 pages and 216 paths. The additional changed source prevents deletion of inherited Mali USD payments.

Current static evidence uses ERP `2e63b1275e4b4c48cfbe9d805d231a32b54f21c2`. The 105 original contract records remain pinned to `b22b2d1ce2e434656546a8f80a3966c745b8d647`. Of these, 66 still match and 39 changed, including two accounting candidates. The isolated source audit now compares every new blob against a separate explicit list. No change grants operational access or updates prior runtime certification.

The v0.32.1 package passed fresh installation, 26 imports, empty defaults and production refusal. ERP_INTEGRATION_0_32_1.json records a repeat disposable PostgreSQL 18.7 run after 92 migrations, with 17 passes and the PostgreSQL 16 compatibility skip. Published equivalent commits have identical Git trees to the local test revisions. Full repository and workspace qualification remain open.

## Isolated business reads

The ERP host adds 32 bounded projections in audit/business-reads.json. Enroll each employee and company with the explicit phase5.<name> operation only after reviewing the fields and scope. These tools require live page and feature access, unrestricted location and cost visibility, and an eligible Admin or Developer role. Exports require view and export. Raw page IDs remain denied. Run node scripts/isolated-permissions.mjs ../ERP-FACTORY-SYSTEM to verify both source and binding copies. These bindings do not authorize writes or activate the 26 proposed workflows.

## Ledger write tools on isolated hosts

For individual business-writes.json entries, grant business.<resource>.<action>.preview and .post together. The page resource and live permission can differ, especially for Properties. Both employees must be unrestricted company administrators with the mapped rights, and the second also needs approval rights. The preview binds the exact request and account summary to the session for 15 minutes. The supported operations are creating a zero-opening account with an explicit code, renaming an eligible account and retiring an eligible unused account. Existing ERP approval, audit and replay checks still apply. These do not activate any of the 26 held workflows.

Seven optional voucher actions are scoped to USD ledger journals on ERP, Properties and Factory pages. Three Factory actions reverse posted USD ledger journals through the central reversal engine. Both require separate approval and at most 20 lines. No stock, POS, subledger or foreign lines are accepted. The isolated host test exercises ledger creation over MCP, approval by another administrator and idempotent replay.

Four additional pages can post USD ledger journals through the central posting engine. Eight can change an optional journal description and nine can soft-delete an eligible optional journal. Linked effects, hidden ledgers and non-ledger lines are outside these tools. The database suite verifies rollback, action grants, stale state, intercompany link refusal and persisted effects. These are limited subsets of the page actions.

Six rental unit actions use properties.units rights plus ERP or Factory company and feature checks. Unit deletion deactivates the unit and an active contract prevents it. Edits cover unit notes. Three ERP party actions create a customer with a linked zero-opening ledger or change an active customer or supplier phone through the existing transaction services. All require a separate approver and the exact employee-company grant.

Isolated order tools support same-company supplier proforma headers and notes, draft Factory order dates, and verification of pending orders without a location on two pages. Verification creates the daybook entry on the same transaction and does not deliver files or messages. Existing location-specific delivery workflows remain outside this grant.

Five further actions cover date-specific hourly pressing targets, empty draft order soft-deletion from two pages, and worker creation and deletion. The worker flow starts without pay rates. Permanent deletion is limited to same-day connector-created records without pay rates, bale, attendance, payroll, bonus, advance or deduction history. All operations require the isolated preview and separate approval flow.

Factory loading grants cover opening an explicitly numbered trip and setting initial article targets. The ERP host locks the order and checks loaded quantities, rejects pre-existing targets or scans, and records dispatch events within the caller transaction. These tools do not assert physical scans or close trips.
Stock writes cover zero opening stock creation and import (up to 20 rows) and unused item deletion outside LAN primary mode. 62 write bindings. Review holds unchanged.
Factory daybook edits and deletion apply only to zero-value container document events with a matching company. The original document remains untouched. 64 write bindings.
Open trips support one barcode capture or removal of one active scan with reason. The connector relies on the submitting employee to provide the physical barcode. 66 write bindings.
68 isolated writes. Loading proforma relinking shows the count of cleared expected lines. Trip closure checks the ERP scan fingerprint and discrepancy approval. Both call shared ERP transactions. No production delivery or activation.
71 isolated writes. Pre-stock weight corrections reject linked invoices, orders and loads. Pre-stock deletion uses the queue lock and physical deletion service. Customer proforma header changes synchronize reservations. Line repricing remains outside this binding.
76 isolated writes. Both Factory creation pages post goods with confirmed dated FX and existing import cost account, no broker or freight. Pending duty confirmation recalculates through the ERP transaction. Edits cover origin, destination and notes. Deletion excludes stock, charges and posted vouchers.
Owner exception to the admin-only isolated tools: enrolled Owners can request pre-stock bale deletion subject to effective permissions and independent administrator approval. Owner views are limited to Factory container status, mixing, loading and scans. No account or voucher deletion, export, approval or other write is added for Owners.
83 isolated writes. Sales Tools transfer approval requires both sales and stock-transfer access. Both transfer paths use the ERP stock lifecycle and exclude charges. OTW loaded items use the ERP barcode rules. Manual priced imports post through the ERP engine. Removal is limited to empty OTW containers and empty unposted orders with another order retained.
86 isolated write bindings. USD openings for existing suppliers use ERP moving averages. Deletion excludes used, commissioned or mixed balances. Raw material imports accept up to 20 new container rows using exact supplier names. All three check the stock import cutoff.
90 isolated writes. Mix creation consumes costed on-hand supplier rows using locked rates. Edits cover metadata. Cancellation and unpaid invoice reversion exclude proforma, charge and dispatch links. Notifications are not sent from this isolated host.
94 isolated writes. Payroll generation requires reviewed per-worker net, bonuses and advances and rolls back on mismatch. Draft edits cover deductions and overtime. Relabel applies the reviewed label sequence. Reversal requires unused stock and calls the existing Factory financial reversal service.

Added three approval-bound writes (97 total) for zero-stock retail products, standalone Factory USD journal voids and independent USD Properties leases without guarantees. No changes to review holds or production activation.

100 writes. GIT imports one structured tracking row for a domestic company-owned unlinked OTW container with create and edit checks. PO edits cover only renumbering empty open USD orders. Closing stock uses ERP historical quantities, cutover check and per-item audit. Closing and retail pricing require explicit cost access.

### Isolated business action coverage

The 163 action register has 105 isolated writes, 32 read/export bindings and 26 disabled workflow proposals. Raw route identities never grant runtime access. The paired ERP tests exercise each write on disposable data with a resolved company membership. An isolated binding may cover a subset of an ERP form. These counts do not certify production or custom role parity.

Isolated sales support multiple lines, stock aliases, bank and customer accounts, and USD, CDF, CFA and ZMW conversions. Transfer approval requires the assigned destination and a second administrator. No outbound delivery or automatic activation.

The ledger-v2 plans include scoped transport charges, supplier-paid USD purchase adjustments on eligible orders, retail variants with opening stock and independent leases with guarantees. Linked and offloaded orders require separate handling. Custom roles have eleven verified write mappings and create-only users have six verified creates. Recheck grants at posting and reject unverified operations. Keep all 26 review workflows disabled.

Reviewed 3.38.3 reversal guard. Direct reversal now rejects stock transfer order charges as well as charge corrections. Refreshed the paired source fingerprint without changing the route scope.

The permission inventory and ERP source pins cover the refactored write plans and rollback fixtures. Historical property reversal suites use separate disposable databases. All 26 review-only workflows remain disabled.

## Linked receipt historical replay diagnostic exclusion (static evidence) — 2026-12-29

A private, default-disabled GET diagnostic for an exact linked receipt and partial return is recorded in audit/partial-return-replay-preview-exclusion.json. The ERP verifies the exact route rule and undoes this one row before all earlier compatibility evidence checks. It adds no tool, grants, write operation, package release or production activation. Static exclusion only; historical correction remains blocked pending exact evidence and implementation.

## Stock Summary & Profitability exclusion (static evidence) — 2026-12-31

The ERP report page and its three read-only GET routes are recorded in audit/stock-summary-exclusion.json for ERP PR #4503. The ERP verifies the exact routes and file fingerprints before its earlier compatibility evidence checks. It adds no tool, grants, write operation, package release or production activation.

On 2027-01-01 the page was limited to ERP companies. Its factory route and factory access entry were removed, so the record no longer lists the factory access source, and holds the new bytes of the factory route file.

# Static audit history from the former main line

## v0.4.4 static audit update

Reproduced the static inventory with `npm run audit:erp` against ERP `371213a8b22ecd969d1cfc2b0f3a9edcc4b04f12` for ERP PR #3992. The 2,632 route records and 271 distinct literal UI paths in the selected sources are unchanged from v0.4.3. Esc and Back change browser history only. No new connector action or permission is needed. No tool is enabled. Earlier runtime and frontend findings remain open, and this update adds no completed development phase.

## v0.4.5 static audit update

ERP `1e4ca1b858165ad184bbf316371d6adbddbbc3c0` has 2,647 route records after integrating 15 offline report routes. Static reconciliation found zero unexplained differences. The selected frontend files still contain 271 distinct literal paths. All operations remain disabled pending review and rollout approval.

## 0.4.6

Reproduced the static inventory at ERP `9e9e4c2db4cfd8269784acd88616e7d7e2665f4a` after the Factory Bale Ledger shortcut and offline validation updates in ERP #3992. All 2,647 operations remain disabled. The 15 new report routes still await review.

## 0.4.9

Reproduced the static inventory at ERP `c3075cd073182cd25f30f5bada7c5667e4dc8aad` (ERP main 3.22.8) after the ERP removed the Account Transfer and Bale Ledger pages and four duplicate Containers OTW aliases. The Properties Transaction Journal path and the now-authenticated Factory label banner route from main are recorded. All 2,651 operations remain disabled.

## 0.4.8

Reproduced the static inventory at ERP `2f8c3f082e3175656060af091492ee77fba01884` after integrating the EUR wallet funding route from main. The new route remains unclassified pending review. All 2,651 operations remain disabled.

## 0.4.7

Reproduced the ERP #3992 static inventory at `6ed6d61af30f66edfd226453a2dffbd27171a7dd` after integrating main. The shared stock POST and two retail online order routes are unclassified pending review. All 2,650 operations remain disabled. No runtime permissions changed.
