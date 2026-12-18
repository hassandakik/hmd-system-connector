# Owner Phase 4 — isolated reports and client integration

The ERP isolated host is the integration point. The connector library remains at 0.33.0. Use the paired repository scripts from this branch for scheduler and client checks. Do not register the lower-level report renderers as standalone read tools. The kernel rejects bulk reads.

## Access and delivery

The maximum catalog is 155 descriptors and 204 MCP tools, including 16 pairs for reports. Empty grants expose no tools. Select the minimum grants for each test host. Report history and the 14 current-state sources return JSON. The optional account-period binding also needs a pinned template, private store, account, company and USD period and returns XLSX. See [report limits](PHASE11_REPORTING.md).

1. Use the isolated ERP test host with a registered OAuth client, exact redirect URI, personal login, enrollment and PKCE. Keep production disabled. Set the report pilot flags only in the synthetic environment. Both people require company-wide Admin or Developer access, the reviewed page and feature permissions, report use and cost rights. The independent approver also needs approval rights.
2. Connect an authenticated MCP client to the test issuer's /mcp endpoint. Pass its listTools interface and the expected host-wide report operation IDs to discoverExports in scripts/isolated-client.mjs. It checks every page for missing, duplicate or unexpected report tools and their approval schemas. Discovery does not grant execution rights.
3. Call hmd_report_history_prepare with companyId, a unique idempotencyKey and input containing format json, offset 0, limit 1 and empty filters. Have a different employee review the exact request and approve its fingerprint in ERP. Call hmd_report_history_execute with the same arguments plus approvalId. The response contains a receipt only.
4. From the requesting employee's ERP session, POST to /hmd/reports/{companyId}/{receiptId} with same-origin and session CSRF headers. The server checks the committed receipt, identity epochs, company and current grants. The attachment is private and must not be cached. Never send cookies or CSRF tokens to the model.
5. Exports expire after 15 minutes or host restart. The host holds at most 16 pending exports. A replay returns the original receipt. Obtain fresh approval for a new export after expiration. No public link, email or external file delivery is enabled.

## Scheduled jobs

Use isolatedJobs in scripts/isolated-jobs.mjs with environment isolated, productionEnabled false, the [durable store](PHASE12_AUTOMATION.md), a millisecond clock, approved plans and trusted connect and notify callbacks. Each plan fixes jobId, employeeId, companyId, operationId, mode and input. On each due claim connect must return the owner's current authenticated MCP session with active, employeeId, companyId and callTool. Never use a shared privileged token. Call runDue from the isolated worker. No timer starts on import.

Read jobs store page counts only. Alert jobs notify the owner of nonempty pages using count metadata only. Deduplicate notifications by company, job and occurrence. Reports allow prepare_sensitive only. Retries use a stable occurrence key. No job approves or executes a report. Recheck the result with the enrolled, unenrolled and revoked identities before any rollout.

The database fixtures and client simulations do not establish an installed ChatGPT app, live scheduler, notification provider or production readiness. Phase 5 retains the complete matrix, packaging, CI and workspace qualification.
