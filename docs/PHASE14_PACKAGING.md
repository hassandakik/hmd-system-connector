# Phase 14 — isolated client packaging

For the current 0.39.0 isolated integration, see [report and worker contracts](OWNER_REPORTS.md). The earlier evidence below retains its original scope.

Version 0.33.0 was built and packed into a private tarball, installed into a fresh temporary Node project outside the repository, and imported through all 26 declared package entry points. The installed package preserved the default-empty foundation metadata and production-disabled boundaries. This was only a disposable local package test; nothing was installed into ChatGPT or a user workspace.

The original v0.12.1 pack attempt exposed that `dist/` was excluded by gitignore fallback. The v0.20.0 all-entry-point check then exposed that `src/reads/coverage.mjs` imported `audit/phase5-read-coverage.json` while the manifest omitted that runtime file. The package allowlist now includes the compiled root exports, runtime `.mjs`/`.d.mts` contracts and the exact Phase 5 coverage manifest. The refreshed v0.33.0 tarball contains 72 files (102,693 compressed bytes; 520,579 unpacked), passed isolated installation and imported every declared entry point in a fresh temporary project. Its SHA-256 is `f5fb8a8a5b13c96e3ff7f5ffc7e288f5da034f7a77a61efe21a5f888c079e93f`.

ChatGPT installation is not complete. Official eligibility requires an eligible Business or Enterprise/Edu workspace and the corresponding owner/admin or RBAC authorization. The current workspace tier, enrolled test identity, non-enrolled identity and revoked identity were not available for verification. No app was created, installed, published or upgraded.
