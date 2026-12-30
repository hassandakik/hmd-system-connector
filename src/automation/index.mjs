import {
  mcpAssert,
  mcpFields,
  mcpCopy,
  mcpFreeze,
  mcpId,
  mcpText,
} from "../mcp/common.mjs";
import { nextScheduleTime } from "./schedule.mjs";
const PIN = "b22b2d1ce2e434656546a8f80a3966c745b8d647";
const allowed = new Set(["read", "alert", "prepare_sensitive"]);
function validateJob(value) {
  const job = mcpFreeze(mcpCopy(value, 64000));
  mcpFields(
    job,
    [
      "jobId",
      "claimToken",
      "companyId",
      "ownerEmployeeId",
      "operationId",
      "mode",
      "schedule",
      "enabled",
      "maxAttempts",
      "nextRunAt",
    ],
    ["planHash"],
  );
  if (job.planHash != null)
    mcpAssert(
      typeof job.planHash === "string" && /^[a-f0-9]{64}$/.test(job.planHash),
      "invalid_automation_job",
    );
  mcpAssert(
    mcpId(job.jobId) &&
      mcpId(job.claimToken) &&
      Number.isSafeInteger(job.companyId) &&
      job.companyId > 0 &&
      mcpId(job.ownerEmployeeId) &&
      mcpId(job.operationId) &&
      allowed.has(job.mode) &&
      typeof job.enabled === "boolean" &&
      Number.isSafeInteger(job.maxAttempts) &&
      job.maxAttempts >= 1 &&
      job.maxAttempts <= 5 &&
      typeof job.nextRunAt === "string",
    "invalid_automation_job",
  );
  mcpFields(job.schedule, ["kind", "expression", "timeZone"]);
  mcpAssert(
    ["interval", "cron"].includes(job.schedule.kind) &&
      mcpText(job.schedule.expression, 100) &&
      mcpText(job.schedule.timeZone, 100),
    "invalid_automation_job",
  );
  try {
    nextScheduleTime(job.schedule, 0);
  } catch {
    mcpAssert(false, "invalid_automation_job");
  }
  return job;
}
function createPhase12Automation(config) {
  mcpFields(config, [
    "environment",
    "productionEnabled",
    "erpCommit",
    "store",
    "authorize",
    "executeRead",
    "prepareSensitive",
    "sendAlert",
    "clock",
  ]);
  mcpAssert(
    config.environment === "isolated" &&
      config.productionEnabled === false &&
      config.erpCommit === PIN &&
      config.store &&
      ["claimDue", "complete", "fail", "disable"].every(
        (k) => typeof config.store[k] === "function",
      ) &&
      typeof config.authorize === "function" &&
      typeof config.executeRead === "function" &&
      typeof config.prepareSensitive === "function" &&
      typeof config.sendAlert === "function" &&
      typeof config.clock.now === "function",
    "invalid_automation_host",
  );
  async function runDue(limit = 20) {
    mcpAssert(
      Number.isSafeInteger(limit) && limit >= 1 && limit <= 100,
      "invalid_automation_limit",
    );
    const claimed = await config.store.claimDue(config.clock.now(), limit);
    mcpAssert(
      Array.isArray(claimed) && claimed.length <= limit,
      "invalid_automation_store",
    );
    const results = [];
    for (const raw of claimed) {
      let job;
      try {
        job = validateJob(raw);
      } catch {
        if (
          typeof raw?.jobId !== "string" ||
          typeof raw?.claimToken !== "string"
        )
          throw Error("invalid_automation_store");
        await config.store.disable(raw.jobId, raw.claimToken);
        results.push({ jobId: raw.jobId, status: "failed" });
        continue;
      }
      try {
        if (!job.enabled) throw Error("disabled");
        const access = await config.authorize(job);
        if (
          !access ||
          access.active !== true ||
          access.companyId !== job.companyId ||
          access.employeeId !== job.ownerEmployeeId
        )
          throw Error("revoked");
        let result;
        if (job.mode === "read") result = await config.executeRead(job, access);
        else if (job.mode === "alert")
          result = await config.sendAlert(job, access);
        else result = await config.prepareSensitive(job, access); // preparation only: never approve or execute
        await config.store.complete(job.jobId, job.claimToken, result);
        results.push({ jobId: job.jobId, status: "completed" });
      } catch (error) {
        if (["revoked", "disabled"].includes(error?.message))
          await config.store.disable(job.jobId, job.claimToken);
        else
          await config.store.fail(job.jobId, job.claimToken, "job_unavailable");
        results.push({ jobId: job.jobId, status: "failed" });
      }
    }
    return Object.freeze(results);
  }
  return Object.freeze({
    environment: "isolated",
    productionEnabled: false,
    runDue,
  });
}
export { createPhase12Automation, validateJob };
