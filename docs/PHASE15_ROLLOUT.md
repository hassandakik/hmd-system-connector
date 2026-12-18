# Phase 15 — production rollout and rollback runbook (preparation only)

Execution is not authorized. Production endpoint, credentials, database, deployment settings and workspace publication must remain unavailable until an owner gives separate release approval after all gates below pass.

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

Record the exact connector SHA, ERP SHA, package digest, workspace, companies, employees, enabled tools, pilot window, approver, rollback owner and observation thresholds. Completion of development does not authorize rollout.
