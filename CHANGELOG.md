# Changelog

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
