# Phase 14 — isolated client packaging

Version 0.31.0 was built and packed into a private tarball, installed into a fresh temporary Node project outside the repository, and imported through all 24 declared package entry points. The installed package preserved the default-empty foundation metadata and production-disabled boundaries.

The original v0.12.1 pack attempt exposed that `dist/` was excluded by gitignore fallback. The v0.20.0 all-entry-point check then exposed that `src/reads/coverage.mjs` imported `audit/phase5-read-coverage.json` while the manifest omitted that runtime file. The package allowlist now includes the compiled root exports, runtime `.mjs`/`.d.mts` contracts and the exact Phase 5 coverage manifest. The refreshed v0.31.0 tarball contains 72 files (102,499 compressed bytes; 519,352 unpacked), passed installation and imported every declared entry point in a fresh temporary project. Its SHA-256 is `b15d81d2c9e52d4d463eae2c30a56ae6dd3c26d8affc2e7019b61607e0ab2cfa`.

ChatGPT installation is not complete. Official eligibility requires an eligible Business or Enterprise/Edu workspace and the corresponding owner/admin or RBAC authorization. The current workspace tier, enrolled test identity, non-enrolled identity and revoked identity were not available for verification. No app was created, installed, published or upgraded.
