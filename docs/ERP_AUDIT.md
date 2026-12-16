# Phase 2 — ERP audit and reconciliation

ERP revision: `846336b12a51102c6fea84f048323f665d1a3147` (draft ERP PR #4017, static evidence refreshed in v0.4.4). The full tracked tree has 14,496 blobs. Runtime trace and isolated test results below were recorded at `f97c2af3`. No production database, secret, ERP user, or transaction was accessed.

## Inventory and confirmed static reconciliation

| Measure | Count |
| --- | ---: |
| Baseline route registrations | 2,621 |
| Access manifest / union route records | 2,633 |
| Explicitly reviewed route additions | 12 |
| Explicitly reviewed guard replacements | 70 |
| Unexplained route differences after reviewed deltas | 0 |
| Cataloged pages | 94 |
| Cataloged page actions | 340 |
| Existing AI registry entries | 13 |
| Distinct literal UI paths in selected files | 271 |
| Factory page keys | 62 |
| Properties navigation paths | 39 |
| Route records with existing resource/action candidates | 139 |
| Route records without a declared candidate action | 2,494 |
| Page actions with resource/action candidate links | 111 |
| Page actions without such links | 229 |
| Enabled operations | 0 |

The 82 apparent discrepancies are not unexplained drift: the ERP's `config/ratchets.json` contains the exact reviewed additions and replacements. Comparing occurrence counts and full registration order after those deltas passed against the pinned source. This proves static manifest reconciliation, not live handler behavior.

`audit/operations.json` contains every numbered route, every cataloged page/action, and the existing AI registry entries. Resource/action links are exact upstream candidate matches; they are not proof that a page actually invokes a given handler. Action categories are conservative planning labels, not permission or approval decisions. All rows remain disabled. Unclassified routes are not implicitly reads, writes, or exclusions.

`scripts/audit-erp.mjs` reproduces the inventories, source pin, and reconciliation using immutable Git objects. `scripts/audit-source-map.mjs` scans a clean pinned checkout for literal route callsites, named handlers, inline call candidates, local imports, and page API references. Computed paths and dynamic registrations require additional review. Source candidates remain distinct from verified service contracts.

## Online Retail guest checkout exclusion

The signed-token POST /shared-stock/data route accepts guest order details and invokes the ERP reservation transaction. It does not represent an employee action or grant connector authorization. It is deliberately excluded from connector tool registration. Phase 2 ordering remains disabled in production until separate phone verification and rollout. The generated operations inventory retains its conservative unclassified and disabled state.

## Verification status

- Phase 1 CI succeeded: https://github.com/hassandakik/hmd-system-connector/actions/runs/49269723205
- Initial Phase 2 CI succeeded: https://github.com/hassandakik/hmd-system-connector/actions/runs/49271447161
- Exact reviewed-delta reconciliation and operation inventory generation passed on the retrieved pinned sources; seven negative validation cases rejected malformed inputs.
- Isolated run 49273640473 reproduced the pinned source inventory and reconciliation, generated the source candidate artifact, and passed the 30 route access/operational-permission tests and 15 route-registration/frontend-catalog tests (45 total). The standalone frontend permission audit failed with 30 findings across 26 catalog pages and 94 distinct files. These are static audit findings, not confirmed unauthorized server writes. See audit/verification-evidence.json for the verified evidence.
- The original additional retrieval error was caused by an incorrectly shortened commit ref in a follow-up call; the new pin and source hashes were checked.

## Remaining acceptance criteria

1. The isolated runtime registration, access declaration and catalog tests passed. Review and resolve the standalone frontend permission audit findings; run the new registration tracer and inspect source evidence.
2. The single dynamic Route occurrence in the previously selected frontend sources expands three legacy Properties rental aliases; their definitions are recorded in audit/resolved-navigation-aliases.json. Other missing catalog entries and ambiguous/nonliteral route source candidates still require review.
3. Complete the handler/business-service, schema, company/record/field permission, risk, approval, and idempotency mapping for applicable actions; explicitly document and review non-tool exclusions. A candidate link is not a verified contract.
4. ERP draft PR #3929 proposes the compatibility gate within the existing aggregate PR context. It passed the initial source-hash and reviewed-delta check, but remains unmerged; verify PR CI and follow ERP release governance.
5. Do not enable MCP or production access until the appropriate authentication, operation implementation, security and rollout gates have passed.

Phase 2 is still open for final acceptance. The reconciled static inventory and operation backlog are implemented. ERP CI changes exist only on an unmerged draft PR; no production changes or deployment have been made.

## Runtime source tracing extension

The first AST scan found candidate callsites for 2,309/2,622 registrations and API references for 87/94 catalog pages. To avoid guessing paths generated by shared route factories, an isolated Vitest probe now captures tracked source frames from the actual Express route registration process and compares all numbered registrations and guard chains to the upstream access manifest. It never invokes handlers, connects to a database, or enables operations. Its results must be inspected before claiming complete source-callsite coverage. Even a complete registration trace is not a verified business-service or operation permission contract.

## Existing AI tool review

All 13 existing AI registry entries have now been inspected against their executor and task/approval flow. See [EXISTING_AI_TOOL_REVIEW.md](EXISTING_AI_TOOL_REVIEW.md). This closes the registry source-review item, not the complete business-service mapping or runtime authorization certification.

## Verified runtime registration trace

Isolated run [49276139851](https://github.com/hassandakik/hmd-system-connector/actions/runs/49276139851) passed all 46 route/access/catalog/trace tests. The downloaded `erp-runtime-route-trace` artifact was independently inspected: 2,622 unique runtime route IDs, all 2,622 associated with pinned registration source frames across 1,007 files, no guard-chain mismatches, and no enabled operations. This closes the route registration source discovery item, including the 313 initially unresolved literal paths. The independent frontend audit repeated 30 findings across 26 catalog pages and 94 files, so the overall isolated job remains failed. [Machine-readable provenance](verification/PHASE2_RUNTIME_TRACE.json) records the artifact ID, content digest, counts and limitations. Full business-service mapping, per-operation permissions, standalone frontend findings and ERP-side PR acceptance are not certified by this trace.

## Online Retail staff order management exclusion

The guest catalog now requires phone verification before checkout. The new
`GET /api/retail/online-orders` and `POST /api/retail/online-orders/:id/decision`
registrations are human-only staff flows: the read contains customer contact
and address details, and the write changes a reservation approval state.
Both enforce the current Retail company and canonical company-wide Owner/Admin
role. Staff decision confirmation is handled in the ERP UI. These are reviewed
non-tool exclusions: no customer PII read or decision operation is registered
or enabled in the connector. No production authorization is implied by static
evidence.

Phase 6 adds a human-confirmed online reservation fulfillment mode to the
existing Retail POS sale endpoint. The optional onlineOrderId field is not
part of any enabled connector operation. The mode is restricted to company-wide
Owner/Admin, uses exact held location quantities and normal sale settlement,
and links the sale to customer/order evidence. No connector tool is enabled.
