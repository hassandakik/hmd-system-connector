# Phase 12 — automation and advanced workflows

For the current 0.37.0 isolated integration, see [report and worker contracts](OWNER_REPORTS.md). The earlier evidence below retains its original scope.

The isolated runner claims bounded due jobs from an injected durable store and rechecks the enrolled employee, company and active authorization on every run. Supported modes are read, alert and sensitive preparation. Sensitive automation may only prepare an approval request; it cannot approve or execute a write. Revoked or disabled owners fail closed and the job is disabled.

The injected PostgreSQL store now supplies durable `SKIP LOCKED` claims, leases and exact claim-token fencing. Completion calculates the next interval or bounded cron occurrence while the claimed row remains locked. Cron accepts only numeric or wildcard minute/hour/weekday fields, requires wildcard month/day-of-month, uses an IANA timezone, searches a bounded horizon and evaluates real UTC instants. A nonexistent spring-forward local time advances to the next valid occurrence; a repeated fall-back minute chooses the first instant after the prior run. Sub-minute intervals and unsupported cron syntax fail closed.

The repository-wide ERP static audit pin is `e82a2aa88b69db311f8878f76053e9295c320be7`; older operation-contract reviews remain separately pinned to ancestor `b22b2d1ce2e434656546a8f80a3966c745b8d647`. Both are distinct from current runtime and production truth. Durable interval and cron behavior has been verified on disposable migrated PostgreSQL. Production and external delivery remain disabled. Automation still cannot approve or execute a sensitive write.
