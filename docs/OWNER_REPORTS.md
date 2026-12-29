# Owner Phase 4 — isolated reports and client integration

The ERP isolated host is the integration point. The connector library remains at 0.37.0. Use the paired repository scripts from this branch for scheduler and client checks. Do not register the lower-level report renderers as standalone read tools. The kernel rejects bulk reads.

## Access and delivery

The maximum catalog is 190 descriptors and 251 MCP tools, including 24 pairs for reports. Empty grants expose no tools. Select the minimum grants for each test host. Report history and 22 sources support JSON, Excel and PDF. Requests require explicit format selection and a new approval for a different format. The optional account-period binding also needs a pinned template, private store, account, company and USD period and returns XLSX. See [report limits](PHASE11_REPORTING.md).

1. Use the isolated ERP test host with a registered OAuth client, exact redirect URI, personal login, enrollment and PKCE. Keep production disabled. Set the report pilot flags only in the synthetic environment. PDF additionally requires exp_pdf. Both people require company-wide Admin or Developer access, the reviewed page and feature permissions, report use and cost rights. The independent approver also needs approval rights.
2. Connect an authenticated MCP client to the test issuer's /mcp endpoint. Pass its listTools interface and the expected host-wide report operation IDs to discoverExports in scripts/isolated-client.mjs. It checks every page for missing, duplicate or unexpected report tools and their approval schemas. Discovery does not grant execution rights.
3. Call hmd_report_history_prepare with companyId, a unique idempotencyKey and input containing format json, offset 0, limit 1 and empty filters. Have a different employee review the exact request and approve its fingerprint in ERP. Call hmd_report_history_execute with the same arguments plus approvalId. The response contains a receipt only.
4. From the requesting employee's ERP session, POST to /hmd/reports/{companyId}/{receiptId} with same-origin and session CSRF headers. The server checks the committed receipt, identity epochs, company and current grants. The attachment is private and must not be cached. Never send cookies or CSRF tokens to the model.
5. Exports expire after 15 minutes or host restart. The host holds at most 16 pending exports. A replay returns the original receipt. Obtain fresh approval for a new export after expiration. No public link, email or external file delivery is enabled.

## Selection contracts

All source requests use offset zero and a limit of 1 through 500. The canonical source engine rejects overflow. Narrow the selection instead of reading a truncated total. History can flag more records. Dates use ISO calendar format. Amounts retain canonical decimal text in the tabular workbook. The published USD account-period workbook keeps its own validated Excel renderer.

| Tool suffix after hmd_report_ | Required filters | Optional filters |
| --- | --- | --- |
| balances | accountKind, recordIds, asOf | from |
| statement | accountKind, one record ID in recordIds, asOf and a limit of at least two | from |
| voucher_lines, property_payments, sp_offloads | asOf | from, recordIds |
| fx_closing | asOf, accounts with accountKind and accountId, fxClosing with native currency or translated-usd mode | maxRateAgeDays inside translated-usd configuration |
| manual_inputs | asOf, manualInputs with templateId and typed entries | Entry units or currency depend on kind |
| intercompany_links | destinationCompanyId and explicit recordIds | Both people require the same report and permission grants in both ERP companies |
| Fourteen current-state sources | Empty object | recordIds |

The private ERP session can POST to /hmd/reports/{companyId}/pending for reviewer metadata or /hmd/reports/{companyId}/mine for the requesting employee. Use the same origin and CSRF protection as downloads. Append the returned next cursor to continue. Each page scans up to 25 candidates and can be empty after permission checks. Expired, consumed and revoked requests disappear. The reviewer still opens the exact approval before deciding. A queue entry never authorizes execution.

## Scheduled jobs

Provision the isolated schema from automation/postgres-schema on a new disposable database. Existing isolated fixtures need a nullable retry_at timestamptz and plan_hash text before upgrading. Use one dedicated job table per plan set. There is no automatic installation. The private automation/worker export provides startReportWorker and collectApprovedReport.

Supply an isolated configuration with productionEnabled false, a durable store, clock, connect and onError. Each plan fixes jobId, employeeId, companyId, operationId, mode, input, schedule and UTC nextRunAt. The worker registers the immutable plan digest. Restart with identical plans or use a new job ID for changed inputs. A cron schedule uses an IANA zone. For a rolling date choose period asOf, day or monthToDate and omit explicit dates. For a fixed selection omit period. Calendar dates derive from the scheduled occurrence, including on retry.

The owner session supplied by connect must be active and scoped to that employee and company. For alert mode provide notify and optionally minimumRows within the requested page limit. The callback receives a stable notificationId and count metadata. Deduplicate on that ID. No record content is sent. Failed attempts back off for 1, 2, 4 and 8 minutes with up to five attempts. Revocation disables the claim. A worker crash consumes an attempt. Use stop to drain the current tick.

Scheduled exports use prepare_sensitive only. The worker saves approvalId, expiry and occurrence. An independent employee reviews the exact request in ERP. The owner can then invoke collectApprovedReport with the original plan, occurrence, approval ID and same authorized session. Retrieve the receipt privately as above. No timer starts at import. Live provider delivery, installed clients and production operation remain unverified.
