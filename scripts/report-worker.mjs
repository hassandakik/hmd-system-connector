import { createHash } from "node:crypto";
import { canonical } from "../src/security/index.mjs";
import { validateJob } from "../src/automation/index.mjs";
export { collectApprovedReport } from "./scheduled-report.mjs";
import { reportArgs } from "./scheduled-report.mjs";
import { isolatedJobs } from "./isolated-jobs.mjs";

// Explicit trusted startup only. Use one dedicated store per worker configuration.
// Duplicate processes may share the same plans because claims are fenced in SQL.
export async function startReportWorker(options) {
  const { pollMs = 30000, batch = 10, onError, store, plans } = options;
  if (
    !Number.isSafeInteger(pollMs) ||
    pollMs < 1000 ||
    pollMs > 3600000 ||
    !Number.isSafeInteger(batch) ||
    batch < 1 ||
    batch > 100 ||
    typeof onError !== "function" ||
    !Array.isArray(plans) ||
    !plans.length ||
    plans.length > 100 ||
    typeof store?.register !== "function" ||
    typeof options.connect !== "function" ||
    plans.some(
      (x) => x.mode === "alert" && typeof options.notify !== "function",
    )
  )
    throw Error("Invalid isolated worker");
  const prepared = structuredClone(plans).map((plan) => {
    const {
      jobId,
      companyId,
      employeeId,
      operationId,
      mode,
      schedule,
      nextRunAt,
      maxAttempts = 3,
    } = plan;
    if (
      !Number.isSafeInteger(Date.parse(nextRunAt)) ||
      !nextRunAt.endsWith("Z")
    )
      throw Error("UTC start required");
    validateJob({
      jobId,
      companyId,
      ownerEmployeeId: employeeId,
      operationId,
      mode,
      schedule,
      nextRunAt,
      maxAttempts,
      enabled: true,
      claimToken: "validation",
    });
    if (mode === "prepare_sensitive") reportArgs(plan, nextRunAt);
    const planHash = createHash("sha256").update(canonical(plan)).digest("hex");
    return { ...plan, maxAttempts, planHash };
  });
  const runner = isolatedJobs({ ...options, plans: prepared });
  for (const plan of prepared) await store.register(plan);
  let timer,
    active,
    closed = false;
  async function tick() {
    if (closed) return;
    if (active) return active;
    clearTimeout(timer);
    active = runner.runDue(batch);
    try {
      return await active;
    } finally {
      active = null;
      if (!closed) schedule();
    }
  }
  function schedule() {
    timer = setTimeout(
      () => tick().catch(() => onError("worker_unavailable")),
      pollMs,
    );
  }
  schedule();
  return Object.freeze({
    tick,
    async stop() {
      closed = true;
      clearTimeout(timer);
      await active;
    },
  });
}
