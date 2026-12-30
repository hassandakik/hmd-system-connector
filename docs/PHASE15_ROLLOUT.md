# Phase 15 — production rollout and rollback runbook

## Owner approval of read-only access — 2026-12-30

The owner asked for the read-only connector on the live ERP, switched on, and decided:

| Question | Decision |
| --- | --- |
| Companies | All of them. Each person reaches only the companies they already work in. This knowingly skips the one-company limit of stage 1. |
| Employees | The owner and staff an ERP administrator names one by one. Each signs in as themselves. |
| An administrator's own access | A second active administrator must turn it on. |
| Tools | Page views and the company list. No write, preview, export or schedule. |

The approval covers stage 2 reads only. Stages 3 and 4 are not authorized. The ERP page `docs/hmd-connector-live.md` holds the settings, the stop switch, the rollback and the approval record. The database tables ship in an earlier release than the activation, as gate 5 requires.

Known gaps at approval: a real ChatGPT workspace has not been tried, the 26 actions without an ERP function are excluded, and no restore rehearsal was run for this release. The connector writes only its own three tables.

Execution of any other stage is not authorized. Writes, approvals, exports and workspace publication must remain unavailable until the owner gives separate release approval after all gates below pass.

## Required release gates

1. Pin immutable connector and ERP commits and reproduce the complete Phase 13 qualification on isolated PostgreSQL from numbered migrations.
2. Resolve every Phase 2–10 canonical-binding gap or record an owner-reviewed exclusion; no candidate, interface or synthetic adapter counts as coverage.
3. Pass governed PR checks and exact-SHA certification in both repositories. ERP PR #4053's compatibility job alone is insufficient.
4. Verify eligible private ChatGPT workspace tier, administrator authorization, enrolled employee, non-enrolled employee and revoked employee. Confirm ERP-side approval and revocation independently of client prompts.
5. Record backup, restore rehearsal, database compatibility, connector package digest, kill switch owner and on-call owner. No migration or workspace upgrade may be bundled into activation.

## Controlled rollout

- Stage 0: endpoint absent; package and configuration reviewed only.
- Stage 1: isolated observe-only pilot, one company and named employees, read tools only, no external delivery.
- Stage 2: expand read coverage by reviewed module while monitoring authorization denials, latency, audit completeness and data parity.
- Stage 3: separately approve narrowly scoped ordinary writes after transaction, idempotency, concurrency and rollback evidence.
- Stage 4: separately approve each sensitive/financial operation including all bulk reports. Exact action, company, record, fields and idempotency key require independent human approval. Automation may prepare but never self-approve.

Stop expansion on any unexplained permission result, cross-company observation, stale identity acceptance, report mismatch, duplicate effect, unbalanced financial result, missing audit receipt, elevated error rate or compatibility drift.

## Rollback

1. Activate the connector kill switch and disable the private workspace app without deleting evidence.
2. Revoke connector token families and enrolled identities; stop schedulers and external delivery.
3. Preserve audit, approval, idempotency and delivery records. Do not retry ambiguous writes automatically.
4. Restore the prior pinned application artifact. Database rollback is permitted only through the ERP's reviewed migration/restore procedure; never reverse posted business entries by schema rollback.
5. Reconcile all in-flight operations and financial/stock effects before considering reactivation.

## Approval record required before execution

Record the exact connector SHA, ERP SHA, package digest, workspace, companies, employees, enabled tools, pilot window, approver, rollback owner and observation thresholds. Completion of development does not authorize rollout. Record the read-only release in the ERP page named above.

## Coverage plan Phase 6 rehearsal

The ERP helper in `server/services/hmdConnector/isolatedRollout.ts` has no listener and uses the existing test-only localhost database guard. Pass explicit grants to `createPilot(config, stage)`. Only its request handler is intended for the isolated fixture. Keep separate browser administration and uploads outside pilot traffic. Creating the helper does not mount it.

| Stage | Grant ceiling |
| --- | --- |
| observe | One company, view-only reads |
| reads | View-only reads across named companies |
| ordinary | Reviewed non-sensitive operations with existing permissions |
| sensitive | Reviewed grants with existing preview and human approval requirements |

The ceiling rejects incompatible grants instead of silently trimming them. A grant change invalidates prior credentials. Obtain new consent. Each instance is independent. Never switch stages by changing user roles.

### Monitoring and shutdown

Call `inspectPilot(pilot, limits, checks)` from `scripts/pilot-monitor.mjs` at each review interval in the isolated harness. Supply owner-defined cumulative maxima for denied, throttled and serverErrors and a positive maxMs. The snapshot counts completed HTTP responses and measures peak duration since startup. It contains no employee, payload or credential data. It is process-local and resets when a new instance starts.

All four checks must be true. Set scope only after verifying company and permission boundaries, audit after matching receipts, balance after financial and stock reconciliation, and duplicate after proving one effect per request. Missing evidence, malformed counters or a breached limit stop the instance. HTTP counters alone cannot prove application success.

Call `pilot.stop("operator")` for an immediate local stop. Confirm subsequent requests return 503 and the first stop reason persists. Drain and reconcile in-flight work before closing the pool. Stopping a process does not revoke remote grants or reverse transactions. No scheduled monitor, distributed switch, Render changes or production rollback were executed. Follow the rollback steps above for a separately authorized release.
