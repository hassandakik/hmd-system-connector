# Private client installation and acceptance

Status on 2026-12-22 for the coverage branches

| Evidence | ChatGPT | Claude |
| --- | --- | --- |
| Private staging issuer verified | Pending | Pending |
| Registered OAuth client and exact callback | Pending | Pending |
| Installed and connected in test workspace | Pending | Pending |
| Enrolled, unenrolled and revoked identities tested | Pending | Pending |
| Approved write, replay and independent audit readback | Pending | Pending |

The ERP host is mounted only in the isolated database fixture. A package install alone cannot satisfy any of these rows. Keep production off.

## Package and staging

Run `node --test tests/hmd-connector-private-install.node.test.mjs` from the ERP root. It checks the development dependency, verifies the archive against the lock, installs offline in a temporary project, loads every export and checks production refusal.

Use the isolated host contract in [ISOLATED_HOST.md](mcp/ISOLATED_HOST.md). Use a separate disposable database and real staging browser authentication. Register each client separately with its own exact callback and an explicit host allowlist. Never use a production issuer or import a staff session. From the connector checkout run `node scripts/private-client-check.mjs "$STAGING_MCP_URL"` with the HTTPS endpoint ending in /mcp. This sends only three unauthenticated GET requests. It checks issuer binding, PKCE, OAuth endpoints and the bearer challenge. It cannot certify sign-in.

## Repeat independently for each client

1. In the approved private test workspace, add the staging endpoint with OAuth. Complete consent as an enrolled test employee. Verify the displayed company and tool scope. Do not publish.
2. Compare the actual tool list to an independently approved list of names and readOnly booleans. When an authenticated MCP SDK session is available, import checkTools from scripts/private-client-check.mjs and pass the session and list. This checks pagination and schemas. Record native client evidence separately.
3. Verify a scoped read against a known fixture. Confirm denied company and hidden-cost reads return no protected data. Verify an unenrolled identity cannot obtain access.
4. Prepare an isolated journal. Confirm no posting before human approval. Reject self-approval, altered input and stale approval. Approve a fresh request in the ERP browser and execute twice with the same key. Verify one posting, balanced entries and the matching audit event.
5. Revoke access, retry the existing session and verify denial. Remove the private app, revoke the test grants and confirm both access and refresh fail. Leave the other client's independent grant unchanged until its own test finishes.

Retain only client name, tested commit, timestamp, redacted result and reviewer reference. Never retain credentials, tokens, raw sessions or business records. Leave a row pending if evidence is missing.
