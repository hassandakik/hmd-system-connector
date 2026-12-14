# Release roadmap and exit gates

1. Foundation: scaffold, locked dependencies, build/tests, CI, documentation, agent rules, progress and coverage seed.
2. ERP audit: enumerate actual pages/actions, routes, services, permission mappings and existing AI tools; reconcile inventory and document gaps/exceptions; define pinned integration and cross-repo gate.
3. Authentication: individual employee enrollment, OAuth-compatible authorization, token lifetime/revocation, company and action access tests, approval model.
4. MCP engine: supported transport, schema-validated explicit tools, structured errors, file handling, rate limits and disabled-by-default integration.
5. Reads: verified, scoped module queries and export access; compare against authoritative ERP values.
6. Purchasing: import preview, supplier rules, totals, aliases, unmapped items, idempotency and approved posting.
7. Tracking/inventory: ETA, transport, duties, offloads, location moves, adjustments and reversals; transactional checks.
8. Accounting: statements, posting, receipts/payments, FX and reconciliation; balance and reversal invariants.
9. Factory: production, bales, pressing, dispatch, invoices, sacks, attendance and bonuses; compare to ERP.
10. Retail/POS/remaining modules: sales, drafts, returns, properties, HR, admin and discovered gaps; permission and accounting checks.
11. Reports: exact authoritative calculations, exports, filters, provenance and scoped access.
12. Automation: persistent jobs, schedules, retry policies, alerts, ownership, approval queues and revocation tests.
13. Qualification: complete isolated integration, negative permissions, concurrent writes, financial/stock invariants, load, audit, rollback and coverage sign-off.
14. Client packaging: test installation and employee access in eligible ChatGPT workspace and compatible MCP clients; no public listing without approval.
15. Rollout: pinned deployment, read pilot, controlled writes, monitored expansion, rollback, compatibility enforcement and release sign-off.

Do not count a planned module as implemented. Each phase requires verifiable evidence and a documented disposition of blockers. Full production release is not authorized by completion of an individual development phase.
