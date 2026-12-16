# Phase 14 — isolated client packaging

Version 0.24.0 was built and packed into a private tarball, installed into a fresh temporary Node project, and imported through all 24 declared package entry points. The installed package preserved the default-empty foundation metadata and production-disabled boundaries.

The original v0.12.1 pack attempt exposed that `dist/` was excluded by gitignore fallback. The v0.20.0 all-entry-point check then exposed that `src/reads/coverage.mjs` imported `audit/phase5-read-coverage.json` while the manifest omitted that runtime file. The package allowlist now includes the compiled root exports, runtime `.mjs`/`.d.mts` contracts and the exact Phase 5 coverage manifest. The refreshed v0.24.0 tarball contains 69 files (94,165 compressed bytes; 472,957 unpacked), passed installation and imported every declared entry point in a fresh temporary project. Its SHA-256 is `e78cc43eaaee4609935d4f51ab4e2f36fe21f073436a4d2cec510bb02a806d20`.

ChatGPT installation is not complete. Official eligibility requires an eligible Business or Enterprise/Edu workspace and the corresponding owner/admin or RBAC authorization. The current workspace tier, enrolled test identity, non-enrolled identity and revoked identity were not available for verification. No app was created, installed, published or upgraded.
