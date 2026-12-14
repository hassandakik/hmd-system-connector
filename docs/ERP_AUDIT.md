# Phase 2 — ERP audit and reconciliation

ERP revision: `f97c2af3fff76080f9b1eaefb549faa21662d926`. The 32 distinct previously audited source blobs are unchanged from the initial pin. The full tracked tree has 14,094 blobs. No production database, secret, ERP user, or transaction was accessed.

## Inventory and confirmed static reconciliation

| Measure | Count |
| --- | ---: |
| Baseline route registrations | 2,611 |
| Access manifest / union route records | 2,622 |
| Explicitly reviewed route additions | 11 |
| Explicitly reviewed guard replacements | 70 |
| Unexplained route differences after reviewed deltas | 0 |
| Cataloged pages | 94 |
| Cataloged page actions | 340 |
| Existing AI registry entries | 13 |
| Distinct literal UI paths in selected files | 270 |
| Factory page keys | 62 |
| Properties navigation paths | 38 |
| Route records with existing resource/action candidates | 137 |
| Route records without a declared candidate action | 2,485 |
| Page actions with resource/action candidate links | 105 |
| Page actions without such links | 235 |
| Enabled operations | 0 |

The prior 81 apparent discrepancies are not unexplained drift: the ERP's `config/ratchets.json` contains the exact reviewed additions and replacements. Comparing occurrence counts and full registration order after those deltas passed against the pinned source. This proves static manifest reconciliation, not live handler behavior.

`audit/operations.json` contains every numbered route, every cataloged page/action, and the existing AI registry entries. Resource/action links are exact upstream candidate matches; they are not proof that a page actually invokes a given handler. Action categories are conservative planning labels, not permission or approval decisions. All rows remain disabled. Unclassified routes are not implicitly reads, writes, or exclusions.

`scripts/audit-erp.mjs` reproduces the inventories, source pin, and reconciliation using immutable Git objects. `scripts/audit-source-map.mjs` scans a clean pinned checkout for literal route callsites, named handlers, inline call candidates, local imports, and page API references. Computed paths and dynamic registrations require additional review. Source candidates remain distinct from verified service contracts.

## Verification status

- Phase 1 CI succeeded: https://github.com/hassandakik/hmd-system-connector/actions/runs/49269723205
- Initial Phase 2 CI succeeded: https://github.com/hassandakik/hmd-system-connector/actions/runs/49271447161
- Exact reviewed-delta reconciliation and operation inventory generation passed on the retrieved pinned sources; seven negative validation cases rejected malformed inputs.
- New isolated ERP audit workflow added. Its run and actual ERP tests must be verified before claiming success. The workflow checks out the pinned public ERP source with read-only permissions and no production credentials, uses the ERP's existing no-database route access checks, and retains candidate-only source evidence.
- The original additional retrieval error was caused by an incorrectly shortened commit ref in a follow-up call; the new pin and source hashes were checked.

## Remaining acceptance criteria

1. Confirm isolated runtime registration, access declarations, frontend permission catalog, and source scan results.
2. Resolve dynamic UI paths, aliases, missing catalog entries, and ambiguous or nonliteral route registrations.
3. Complete the handler/business-service, schema, company/record/field permission, risk, approval, and idempotency mapping for applicable actions; explicitly document and review non-tool exclusions. A candidate link is not a verified contract.
4. Enable a reviewed compatibility gate on the ERP side. The connector now has a pinned verification workflow; it does not yet block unrelated ERP changes.
5. Do not enable MCP or production access until the appropriate authentication, operation implementation, security and rollout gates have passed.

Phase 2 is still open for final acceptance. The reconciled static inventory and operation backlog are implemented; no ERP production deployment or ERP repository change has been made.
