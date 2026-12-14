# Phase 4 — Core MCP engine and isolated host integration

**Development version: 0.4.0.** Implemented a transport-independent MCP engine, native Node HTTP boundary, OAuth-compatible HTTP routes, isolated browser consent, bounded file-reference vault and trusted ERP assembly. No ERP production route, user, transaction or database migration has been created or enabled. The assembly rejects production mode, installs no listener, and defaults to zero operational tools.

## Protocol support

The server implements the synchronous, stateless JSON-response subset of Streamable HTTP, with authenticated MCP discovery, tool listing and calls. It targets:

- Modern 2026-07-28: per-request metadata and mirrored method/name/version headers, `server/discover`, complete result envelopes and structured tool content.
- Legacy 2025-11-25 and 2025-06-18: `initialize`, `notifications/initialized`, ping, tools/list and tools/call; stateless operation without a server-minted session ID.
- Legacy 2025-03-26: the same basic handshake and tool calls, with text content rather than requiring structured tool content.

References: [modern transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http), [modern discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover), [legacy transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports), [authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization). The implementation is a bounded custom protocol subset, not official SDK certification. Optional SSE streaming, resumability, server-initiated interactions, subscriptions, prompts/resources, long-running job cancellation, dynamic client registration and client-ID metadata-document retrieval are not advertised or implemented. Phase 13/14 must verify the supported client versions and any additional required protocol features.

## HTTP surface (isolated host only)

| Path | Method | Purpose |
| --- | --- | --- |
| /mcp | POST | Bearer-authenticated JSON-RPC |
| /.well-known/oauth-protected-resource/mcp | GET | Protected resource metadata |
| /.well-known/oauth-protected-resource | GET | Root metadata fallback |
| /.well-known/oauth-authorization-server | GET | OAuth server metadata |
| /oauth/authorize | GET | Validate registered client and render consent for an authenticated browser |
| /oauth/authorize | POST | Verify exact session, origin, one-time consent and CSRF; issue code only after human approval |
| /oauth/token | POST | Authorization-code + S256 PKCE exchange or refresh rotation |
| /oauth/revoke | POST | Client-authenticated revocation |

Public and confidential clients must be registered by trusted host code; authorization codes and tokens are resource-bound. Metadata and token responses use no-store. Redirect URIs are fixed, canonical HTTPS registrations, with no arbitrary redirect destinations. Browser consent does not authorize financial posting. Enrollment and approval decisions are never MCP tools or generic connector HTTP routes. Use HMD's existing authenticated browser/settings flow for these operations.

The Node boundary enforces exact host/origin policy, strict duplicate header and form-field handling, bounded body reads, UTF-8 decoding, content type and Accept validation, and per-peer/per-employee limits plus bounded concurrent requests. The JSON parser rejects duplicate/prototype keys, malformed values and excessive structure. It does not accept tokens from query strings or cookies. Rate limits and temporary consent/file state are process-local in this isolated implementation. Deployment requires coordinated storage/limits and reviewed proxy identity, TLS, browser sessions, CSRF, database statement deadlines and no-store/redaction policies.

## Explicit tool registry

`createIsolatedMcpHost` compiles a server-owned list of reviewed tool definitions into both the MCP registry and Phase 3 security kernel. There is no generic SQL, API proxy, filesystem, code execution, or client-selected operation ID. Input schemas use a bounded closed-object subset of JSON Schema (bounded strings, numbers, arrays, nested closed objects, boolean and null). The advertised schema is enforced before execution and again by the kernel's normalized operation parser.

Each request selects an explicit company ID and operation input. Ordinary writes additionally require an idempotency key. Sensitive operations expose separate prepare and execute tool names: preparation returns only an approval reference/fingerprint and expiry; execution requires the exact approved payload, company, idempotency key, and approval ID. The trusted browser approval path is independent. A committed result contains the canonical receipt and replay flag, never a fabricated success for an unposted draft. Read output is projected by canonical host permissions. Errors are bounded and sanitized.

The synthetic fixture registers three fictional operation contracts (one read, one ordinary write and one sensitive write), exposed as four tool names. This is test data only. The actual ERP operation registry remains empty until Phases 5–12 implement and review individual contracts.

## Trusted integration

`createIsolatedErpMcpIntegration` composes the security kernel, native Node crypto, optional injected PostgreSQL transaction store, canonical ERP service ports, browser proof and consent controllers, native HTTP adapter, and optional file vault. It returns a Node-compatible handler for mounting in the isolated HMD service, not a deployment. It requires real canonical adapters from the host and does not impersonate a browser session. Mount the handler only on the isolated host before competing body parsers, with exact connector routes and a reviewed ERP route-access boundary. Do not weaken the ERP's authorization middleware or bypass the existing route manifest. Phase 2's compatibility PR is still unmerged.

The file vault is an isolated, process-local, bounded temporary attachment interface for trusted code. It accepts bytes, not remote URLs or local paths, verifies filename/media type, basic signatures, size and SHA-256 digest, and binds references to the authenticated employee and company with expiry and fresh authorization. No generic upload endpoint or file retrieval tool is exposed. Actual client attachment ingestion, scanning, XLSX/CSV/PDF parsing, retention, durable storage and transaction-bound import/export operations belong to the subsequent business and verification phases. Signature checks alone are not content safety certification.

## Focused verification

See [machine-readable evidence](verification/PHASE4_MCP.json). Thirty-four synthetic integration cases and a separate mutable-identity file-scope test passed against the exact staged source bodies in isolated V8. Four additional native Node boundary tests passed over a real loopback connection with a mock host; the Node adapter source copies matched their Git blob hashes. The complete native end-to-end suite, actual isolated ERP database/session binding, final TypeScript build and official client interoperability have not yet been executed or certified.

Use `npm run test:mcp` for the native suite and `npm run verify` for the complete repository checks. Existing automatic workflows are unchanged; comprehensive CI and final security qualification are deferred to Phase 13. Do not enable production until all real host, permission, database, financial, client and deployment gates pass.
