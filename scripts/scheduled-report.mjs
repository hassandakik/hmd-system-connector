import { createHash } from "node:crypto";
import policy from "../audit/isolated-operation-policy.json" with { type: "json" };

export function reportArgs(plan, occurrence) {
  const { companyId, jobId, operationId, mode } = plan;
  const time = Date.parse(occurrence);
  if (
    !Number.isFinite(time) ||
    mode !== "prepare_sensitive" ||
    !policy.operations.some(
      (r) =>
        r.id === operationId &&
        r.registration === "isolated" &&
        r.risk === "sensitive" &&
        r.id.startsWith("phase11.report."),
    )
  )
    throw Error("Invalid report occurrence");
  const input = structuredClone(plan.input);
  if (plan.period) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: plan.schedule.timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(time);
    const values = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const day = values.year + "-" + values.month + "-" + values.day;
    if (
      !["asOf", "day", "monthToDate"].includes(plan.period) ||
      !input.filters ||
      Object.hasOwn(input.filters, "from") ||
      Object.hasOwn(input.filters, "asOf")
    )
      throw Error("Invalid report period");
    input.filters.asOf = day;
    if (plan.period !== "asOf")
      input.filters.from = plan.period === "day" ? day : day.slice(0, 8) + "01";
  }
  return {
    companyId,
    input,
    idempotencyKey: createHash("sha256")
      .update(JSON.stringify([jobId, companyId, operationId, occurrence]))
      .digest("hex"),
  };
}

// Interactive owner action only. Never called by a worker or by the reviewer.
export async function collectApprovedReport(
  plan,
  occurrence,
  approvalId,
  session,
) {
  if (
    session?.active !== true ||
    session.employeeId !== plan.employeeId ||
    session.companyId !== plan.companyId ||
    typeof approvalId !== "string" ||
    !/^[-_a-zA-Z0-9]{43}$/.test(approvalId)
  )
    throw Error("Report denied");
  const args = reportArgs(plan, occurrence);
  const result = await session.callTool({
    name: plan.operationId.slice("phase11.report.".length) + "_execute",
    arguments: { ...args, approvalId },
  });
  const data = result?.structuredContent;
  if (
    result?.isError !== false ||
    data?.status !== "committed" ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
      data.receiptId,
    )
  )
    throw Error("Report unavailable");
  return { receiptId: data.receiptId, companyId: plan.companyId };
}
