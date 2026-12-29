import { reportArgs } from "./scheduled-report.mjs";
// Trusted server adapter. Never install a scheduler or a credential on import.
import { createHash } from "node:crypto";
import { createPhase12Automation } from "../src/automation/index.mjs";
import policy from "../audit/isolated-operation-policy.json" with { type: "json" };

export function isolatedJobs({
  environment,
  productionEnabled,
  store,
  clock,
  plans,
  connect,
  notify,
}) {
  const bindings = new Map();
  for (const plan of structuredClone(plans)) {
    const { jobId, operationId, mode, companyId, employeeId, input } = plan;
    const rule = policy.operations.find(
      (r) => r.id === operationId && r.registration === "isolated",
    );
    const report =
      operationId.startsWith("phase11.report.") &&
      rule?.risk === "sensitive" &&
      mode === "prepare_sensitive";
    const read =
      operationId.startsWith("phase5.") &&
      rule?.risk === "read" &&
      rule.action === "view" &&
      ["read", "alert"].includes(mode);
    if (
      bindings.has(jobId) ||
      (mode === "alert" &&
        (!Number.isSafeInteger(input?.limit) ||
          !Number.isSafeInteger(plan.minimumRows ?? 1) ||
          (plan.minimumRows ?? 1) < 1 ||
          (plan.minimumRows ?? 1) > input?.limit)) ||
      (!report && !read) ||
      !Number.isSafeInteger(companyId) ||
      companyId < 1 ||
      !employeeId ||
      !input
    )
      throw Error("Invalid job plan");
    bindings.set(jobId, {
      ...plan,
      name: report
        ? operationId.slice("phase11.report.".length) + "_prepare"
        : operationId.slice("phase5.".length),
    });
  }
  async function authorize(job) {
    const plan = bindings.get(job.jobId);
    if (
      !plan ||
      (job.planHash ?? null) !== (plan.planHash ?? null) ||
      plan.companyId !== job.companyId ||
      plan.employeeId !== job.ownerEmployeeId ||
      plan.mode !== job.mode ||
      plan.operationId !== job.operationId
    )
      return null;
    try {
      return await connect(plan.employeeId, plan.companyId);
    } catch {
      throw Error("session_unavailable");
    }
  }
  async function invoke(job, session) {
    const plan = bindings.get(job.jobId);
    const args =
      job.mode === "prepare_sensitive"
        ? reportArgs(plan, job.nextRunAt)
        : { companyId: job.companyId, input: structuredClone(plan.input) };
    try {
      const response = await session.callTool({
        name: plan.name,
        arguments: args,
      });
      const data = response.structuredContent;
      if (response.isError !== false) throw Error();
      if (job.mode === "prepare_sensitive") {
        if (
          data.status !== "approval_required" ||
          !/^[-_a-zA-Z0-9]{43}$/.test(data.approvalId) ||
          !Number.isSafeInteger(data.expiresAt) ||
          data.expiresAt <= clock.now()
        )
          throw Error();
        return {
          status: data.status,
          occurrence: job.nextRunAt,
          approvalId: data.approvalId,
          expiresAt: data.expiresAt,
        };
      }
      if (
        data.status !== "read" ||
        data.data.companyId !== job.companyId ||
        !Array.isArray(data.data.rows)
      )
        throw Error();
      const count = data.data.rows.length;
      if (job.mode === "alert" && count >= (plan.minimumRows ?? 1))
        await notify({
          notificationId: createHash("sha256")
            .update(JSON.stringify([job.companyId, job.jobId, job.nextRunAt]))
            .digest("hex"),
          employeeId: job.ownerEmployeeId,
          companyId: job.companyId,
          jobId: job.jobId,
          occurrence: job.nextRunAt,
          count,
        });
      return { count, hasMore: data.data.hasMore === true };
    } catch {
      throw Error("job_unavailable");
    }
  }
  return createPhase12Automation({
    environment,
    productionEnabled,
    erpCommit: "b22b2d1ce2e434656546a8f80a3966c745b8d647",
    store,
    clock,
    authorize,
    executeRead: invoke,
    sendAlert: invoke,
    prepareSensitive: invoke,
  });
}
