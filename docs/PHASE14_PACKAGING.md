# Phase 14 — isolated client packaging

Version 0.12.1 was built and packed into a private tarball, installed into a fresh temporary Node project, and imported through the package root, `hmd-system-connector/reports`, and `hmd-system-connector/automation`. The installed package preserved the default-empty tool registry and rejected production automation configuration.

The first pack attempt exposed that `dist/` was excluded by gitignore fallback. The package allowlist now includes compiled root exports and runtime `.mjs`/`.d.mts` contracts. The corrected tarball contained 61 files, was 69.0 kB compressed and 288.2 kB unpacked, and passed the isolated entry-point check.

ChatGPT installation is not complete. Official eligibility requires an eligible Business or Enterprise/Edu workspace and the corresponding owner/admin or RBAC authorization. The current workspace tier, enrolled test identity, non-enrolled identity and revoked identity were not available for verification. No app was created, installed, published or upgraded.
