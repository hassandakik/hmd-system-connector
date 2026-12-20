# Changelog

## 0.4.9 - ERP page removal evidence

- Reproduced the static inventory at ERP main `c3075cd073182cd25f30f5bada7c5667e4dc8aad` (ERP 3.22.8, PR #4109). The ERP removed the unused Account Transfer and Bale Ledger pages and the `/git`, `/mock-git`, `/containers-otw` and `/mock-containers-otw` aliases; the Containers OTW page catalog entry now lists `/`. Main also added the `/properties/transaction-journal` navigation path and moved `GET /labels/hmd-:slug.jpg` behind a session, active-company scope and `mod_factory`. All 2,651 operations remain disabled; no runtime permissions changed.

## 0.4.8 - EUR wallet route evidence

- Reproduced the static inventory at ERP `2f8c3f082e3175656060af091492ee77fba01884` after integrating the EUR wallet funding route from main. The new route remains unclassified pending review. All 2,651 operations remain disabled.

## 0.4.7 - Shared stock and retail route evidence

- Reproduced the ERP #3992 static inventory at `6ed6d61af30f66edfd226453a2dffbd27171a7dd` after integrating main. The shared stock POST and two retail online order routes are unclassified pending review. All 2,650 operations remain disabled. No runtime permissions changed.

## 0.4.6 - Factory Bale Ledger navigation evidence

- Reproduced the static inventory at ERP `9e9e4c2db4cfd8269784acd88616e7d7e2665f4a` after the Factory Bale Ledger shortcut and offline validation updates in ERP #3992. All 2,647 operations remain disabled. The 15 new report routes still await review.

## 0.4.5 - Navigation and offline report audit

- Refresh static evidence against ERP `1e4ca1b858165ad184bbf316371d6adbddbbc3c0` for PR #3992 after integrating offline mode. The 15 added GET routes remain unclassified and disabled pending review. No runtime permissions or tools changed.

## 0.4.4 - ERP navigation audit refresh

- Reproduce the static ERP inventory at `371213a8b22ecd969d1cfc2b0f3a9edcc4b04f12` for ERP PR #3992. Refresh navigation source hashes and update the static evidence references. The operation inventory remains disabled and unchanged in scope.

## 0.4.3 - ERP audit evidence refresh

- Refresh the pinned ERP static evidence to `019a3d7d16b4183f8d6c3ca66a47a2d6510fb7f3` (ERP main 3.10.1, which merged ERP PR #3957) so the ERP-side compatibility gate reconciles with current ERP main. Regenerated with the existing deterministic builders; `npm run audit:erp` reproduces it.
- Only source hashes change: `server/aiTools.ts` (a non-null assertion replaced by an explicit null check), `server/routes.ts` (the three request-entry registrations moved into one helper, same order), and both route manifests (`GET /api/containers/:id` now records its named handler `getContainerDetail`; same guards). The route inventory, page and tool catalog, navigation, operation backlog and reconciled deltas (11 additions, 70 guard replacements, zero unexplained differences) are unchanged. The tracked tree grows to 14,456 blobs.
- No operation, permission mapping or tool is enabled. Production is disabled.

## 0.4.2 - ERP audit evidence refresh

- Refresh the pinned ERP static evidence to `e82a2aa88b69db311f8878f76053e9295c320be7` (ERP 3.7.0) so the ERP-side compatibility gate (ERP PR #3929) reconciles with current ERP main. Regenerated with the existing deterministic builders; `npm run audit:erp` reproduces it.
- Inventory 3 new API routes (2,629 → 2,632 access records; 2,618 → 2,621 registrations): the Ignore Proforma approval read and request routes, `GET`/`POST /api/factory/customer-orders/:id/ignore-proforma`, and the signed-link Shared Online Retail catalog route, `GET /shared-stock/data`. They are unclassified, disabled and require business-action or exclusion review. The literal frontend path `/global-ledger` is no longer referenced (272 → 271 unique literal paths). Reconciled route deltas are unchanged (11 additions, 70 guard replacements, zero unexplained differences).
- No operation, permission mapping or tool is enabled. The isolated CI run evidence, runtime registration trace and semantic contracts still refer to the earlier ERP revision and remain pending. Production is disabled.

## 0.4.1 - ERP audit evidence refresh

- Refresh the pinned ERP static evidence to `b22b2d1ce2e434656546a8f80a3966c745b8d647` so the ERP-side compatibility gate (ERP PR #3929) reconciles with current ERP main. Regenerated with the existing deterministic builders; `npm run audit:erp` reproduces it.
- Inventory 7 new Global Ledger API routes (2,622 → 2,629 access records; 2,611 → 2,618 registrations) and the new `/global-ledger` and `/properties/global-ledger` frontend paths. The new routes are unclassified, disabled and require business-action or exclusion review; reconciled route deltas are unchanged (11 additions, 70 guard replacements, zero unexplained differences).
- No operation, permission mapping or tool is enabled. The isolated CI run evidence, runtime registration trace and semantic contracts still refer to the earlier ERP revision and remain pending. Production is disabled.

## 0.4.0 - Core MCP engine and isolated host assembly

- Implement modern and legacy Streamable HTTP JSON-response protocol handling, discovery, deterministic tool listing, reviewed registry and bounded schema/JSON validation.
- Implement OAuth metadata, authorization/consent, token and revocation HTTP routes backed by the Phase 3 kernel; enforce exact redirects, one-time browser consent, headers, origin/host, request limits and sanitized errors.
- Add Node HTTP and wire adapters, explicit sensitive prepare/execute dispatch, scoped temporary attachment vault, trusted isolated ERP assembly, typed package exports and native test suite.
- 39 focused checks passed: 35 synthetic source-level cases and four native Node boundary tests. Full native end-to-end tests, actual canonical HMD binding and Phase 13 certification remain pending. Production is disabled.

## 0.3.0 - Authentication and security foundation

- Implement explicit employee enrollment, short-lived S256 PKCE authorization codes, opaque access and refresh tokens, family revocation, refresh replay protection and identity/enrollment epochs.
- Implement trusted canonical ERP permission ports, strict reviewed operation descriptors, human browser proofs, sensitive approval binding, atomic idempotent execution, read projection and sanitized audit events.
- Add a Node cryptographic adapter, injected PostgreSQL transaction adapter, un-applied schema proposal, typed integration contracts and focused tests.
- 45 focused synthetic cases passed against exact staged sources; native cryptographic algorithm checks passed. Real host and database binding, final native repository checks and comprehensive certification remain pending. Production is disabled.

## 0.2.4 - Verified complete runtime registration trace

- Record verified source callsites for 2,622 of 2,622 runtime registrations, across 1,007 registration files, with zero guard-chain mismatches.
- Record 46 passing isolated tests and the repeated standalone frontend permission audit failure.
- Preserve artifact provenance and SHA-256. No tools enabled, no production changes; final semantic and permission acceptance remain open.

## 0.2.3 - Existing AI tool reuse review

- Review all 13 existing AI tools and their task/approval execution source.
- Document actual query, preview and placeholder behavior and canonical service/permission acceptance requirements.
- No operational or production change; Phase 2 final acceptance remains open.

## 0.2.2 - Isolated ERP verification and runtime source tracing

- Record the 45 passing isolated ERP tests, reproduced source audit, 2,309 literal registration candidates and the 30 frontend permission audit findings.
- Resolve the reviewed Properties dynamic route aliases from their explicit source definitions.
- Add an isolated registration tracer to capture source callsites for generated Express route paths.
- Propose the ERP-side pinned compatibility gate in draft PR #3929; no production changes.
- Semantic operation review and final acceptance remain open.

## 0.2.1 - Phase 2 reconciliation and operation inventory

- Refresh the ERP pin after checking 32 distinct source hashes; reconcile all reviewed route additions and guard replacements with zero unexplained differences.
- Enumerate every route and page action in a fail-closed operation review backlog, with exact candidate links where declared upstream.
- Add pinned isolated source scanning, reproducible reconciliation checks, negative tests and an ERP verification workflow.
- Phase 2 final semantic mapping and acceptance remain open; production access stays disabled.

## 0.2.0 - Phase 2 static ERP audit baseline

- Pin the ERP revision; inventory both route manifests, page/action catalog, navigation and existing AI tool registry.
- Add reproducible read-only inventory tooling, evidence and negative validation tests.
- Record unresolved manifest drift, semantic mappings and runtime verification. No operations enabled.

## 0.1.0 - Phase 1 foundation

- Initialize a private npm package, strict TypeScript build, pinned development dependency and Node 22/24 CI.
- Add architecture, security boundaries, roadmap, agent instructions, coverage seed and progress tracking.
- Add fail-closed foundation metadata, coverage validation, unit tests and consistency checks.
- No MCP endpoint, authentication, ERP operations, production deployment or plugin installation is enabled.
