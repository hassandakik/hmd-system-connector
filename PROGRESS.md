# Development progress

Target: v1.0.0. Current development version: v0.4.3.

Progress counts delivered development milestones out of 15, not production readiness or effort. Deferred verification is explicitly carried forward. Comprehensive CI and final certification are deferred to Phase 13 by the owner; existing safety and release gates remain intact.

| Phase | Development status |
| --- | --- |
| 1. Project foundation | Implemented; initial CI passed |
| 2. Complete ERP audit | Runtime inventory delivered; remaining semantic mapping, frontend audit and compatibility PR deferred |
| 3. Authentication and security | Isolated security foundation implemented; 45 focused cases passed; canonical HMD binding and real database verification pending |
| 4. Core MCP engine | Protocol/HTTP/OAuth/registry/isolated assembly implemented; 39 focused cases passed; full native suite, canonical HMD binding and client conformance pending |
| 5. Universal read access | Next — reviewed company, inventory, supplier/customer, tracking, accounting and other module read contracts |
| 6. Purchasing and Excel imports | Pending |
| 7. Tracking and inventory | Pending |
| 8. Accounting and financial operations | Pending |
| 9. Factory operations | Pending |
| 10. Retail, POS and remaining modules | Pending |
| 11. Reporting and business intelligence | Pending |
| 12. Automation and advanced workflows | Pending |
| 13. Security and comprehensive testing | Pending — full CI, all deferred verification, real-db and security/client protocol checks |
| 14. Plugin packaging and installation | Pending — actual client provisioning and installation |
| 15. Production rollout | Pending |

Development milestones delivered: 4/15 (26.7%). Final acceptance is not implied.

Phase 2 evidence: 2,622/2,622 registered routes traced, 1,007 source registration files, zero guard-chain mismatches, 46 isolated tests passed. Frontend standalone audit failed with 30 findings across 26 pages and 94 files; semantic operation contracts remain incomplete. ERP compatibility gate is PR #3929. v0.4.3 refreshed the static ERP evidence to `019a3d7d16b4183f8d6c3ca66a47a2d6510fb7f3` (2,632 access records; the 7 Global Ledger routes from v0.4.1 and 3 new routes from v0.4.2 are recorded as unclassified, disabled and awaiting review); the runtime trace and isolated test evidence above still refer to `f97c2af3fff76080f9b1eaefb549faa21662d926`.
ERP PR #3995 refreshes static evidence to `62ea7eaa47872e478ae2bbae47695e285e109a8a` and tracks the extracted POS redirect. No operations enabled.

Phase 3: 45 focused synthetic cases passed; native crypto algorithm checks passed. Actual ERP identity and permission adapters, DB migration and real DB verification are not complete.

Phase 4: 34 synthetic OAuth/MCP integration cases and one mutable-identity file-scope case passed against exact staged sources in V8. Four native Node wire/HTTP boundary tests passed over a real loopback connection using a mock host. Total focused checks: 39 passed, zero failures. Native Node full end-to-end suite, final TypeScript build, real canonical HMD integration and client interoperability are not verified. See docs/MCP_ENGINE.md and docs/verification/PHASE4_MCP.json.

Production endpoint: not installed. Actual ERP tools registered: 0. Actual employees enrolled: 0 by this work. Production or ERP database changes: none. No migration applied. Continue the next development phase without waiting for comprehensive CI; never bypass or represent a failed or unrun check as passed.

ERP PR #4021 updates the static review of Factory routing and existing assistant handlers at `975c44b949055633eafccf0822dd731ce623a55a`. No connector operation or production access enabled.

ERP PR #4021 at `42b423a84ab2b9256fc9a03a9a6eb7b16e10d768` extracts the existing permission override decisions. User, role, create-only and legacy precedence are unchanged. No connector operation or production access enabled.
