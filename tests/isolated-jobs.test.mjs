import assert from "node:assert/strict";
import test from "node:test";
import { isolatedJobs } from "../scripts/isolated-jobs.mjs";
const report = "phase11.report.hmd_report_history";
function fixture(mode, operationId, overrides = {}) {
  const plan = {
    jobId: "job",
    companyId: 1,
    employeeId: "staff",
    operationId,
    mode,
    input: { limit: 2 },
  };
  const job = {
    jobId: "job",
    claimToken: "claim",
    companyId: 1,
    ownerEmployeeId: "staff",
    operationId,
    mode,
    schedule: { kind: "interval", expression: "PT1H", timeZone: "UTC" },
    enabled: true,
    maxAttempts: 2,
    nextRunAt: "2026-01-01T00:00:00Z",
  };
  const calls = [],
    saved = [],
    alerts = [];
  const runner = isolatedJobs({
    environment: "isolated",
    productionEnabled: false,
    plans: [plan],
    clock: { now: () => 0 },
    store: {
      claimDue: async () => [job],
      complete: async (...args) => saved.push(args[2]),
      fail: async () => {},
      disable: async () => {},
    },
    connect: async (employeeId, companyId) => ({
      employeeId,
      companyId,
      active: true,
      callTool: async (tool) => {
        calls.push(tool);
        return {
          isError: false,
          structuredContent:
            mode === "prepare_sensitive"
              ? {
                  status: "approval_required",
                  approvalId: "x".repeat(43),
                  expiresAt: 999,
                }
              : {
                  status: "read",
                  data: { companyId, rows: [{ secret: true }], hasMore: false },
                },
        };
      },
    }),
    notify: async (a) => alerts.push(a),
    ...overrides,
  });
  return { runner, calls, saved, alerts, job };
}
test("scheduled export only prepares with a stable key across retries", async () => {
  const { runner, calls, saved, job } = fixture("prepare_sensitive", report);
  await runner.runDue();
  job.claimToken = "retry";
  await runner.runDue();
  assert.equal(calls[0].name, "hmd_report_history_prepare");
  assert.deepEqual(calls[0], calls[1]);
  assert.equal(saved[0].status, "approval_required");
  job.nextRunAt = "2026-01-01T01:00:00Z";
  await runner.runDue();
  assert.notEqual(
    calls[2].arguments.idempotencyKey,
    calls[0].arguments.idempotencyKey,
  );
});
test("alerts and read receipts omit rows", async () => {
  for (const mode of ["alert", "read"]) {
    const { runner, alerts, saved } = fixture(mode, "phase5.hmd_erp_customers");
    await runner.runDue();
    assert.deepEqual(saved, [{ count: 1, hasMore: false }]);
    assert.equal(alerts.length, mode === "read" ? 0 : 1);
    assert(!JSON.stringify(alerts).includes("secret"));
  }
});
test("no direct export, company substitution or sensitive execution", async () => {
  assert.throws(() => fixture("read", report));
  assert.throws(() =>
    fixture("prepare_sensitive", "phase8.accounting.journal_post.post"),
  );
  const { runner, job, calls } = fixture("prepare_sensitive", report);
  job.companyId = 2;
  assert.equal((await runner.runDue())[0].status, "failed");
  assert.equal(calls.length, 0);
});
import { discoverExports } from "../scripts/isolated-client.mjs";
import { buildMcpRegistry } from "../src/mcp/registry.mjs";
test("client discovers paired approval schemas across pages and rejects extra exports", async () => {
  const registry = buildMcpRegistry(
    [
      {
        name: "hmd_report_history",
        description: "Report history",
        inputSchema: {
          type: "object",
          properties: {},
          additionalProperties: false,
          required: [],
        },
        operation: {
          reviewed: true,
          id: report,
          risk: "sensitive",
          parseInput: (x) => x,
          execute() {
            throw Error();
          },
        },
      },
    ],
    "test",
    1,
  );
  const client = { listTools: async ({ cursor }) => registry.list(cursor) };
  assert.deepEqual(await discoverExports(client, [report]), [
    "hmd_report_history_execute",
    "hmd_report_history_prepare",
  ]);
  await assert.rejects(discoverExports(client, []));
  await assert.rejects(
    discoverExports(
      { listTools: async () => ({ tools: [], nextCursor: "loop" }) },
      [],
    ),
  );
});

import { startReportWorker } from "../scripts/report-worker.mjs";
import {
  reportArgs,
  collectApprovedReport,
} from "../scripts/scheduled-report.mjs";
const monthly = {
  jobId: "close",
  mode: "prepare_sensitive",
  operationId: "phase11.report.hmd_report_voucher_lines",
  employeeId: "staff",
  companyId: 1,
  schedule: { kind: "cron", expression: "1 0 * * *", timeZone: "Asia/Beirut" },
  period: "monthToDate",
  nextRunAt: "2026-12-31T22:01:00.000Z",
  input: { format: "xlsx", limit: 100, offset: 0, filters: {} },
};
test("worker serializes ticks, binds local reporting date and leaves approval to ERP", async () => {
  let registered,
    calls = 0,
    prepared,
    completed;
  const opts = {
    environment: "isolated",
    productionEnabled: false,
    plans: [monthly],
    clock: { now: () => 100 },
    onError: assert.fail,
    store: {
      register: async (p) => {
        registered = p;
      },
      claimDue: async () => [
        {
          jobId: "close",
          companyId: 1,
          ownerEmployeeId: "staff",
          mode: monthly.mode,
          operationId: monthly.operationId,
          schedule: monthly.schedule,
          enabled: true,
          maxAttempts: 3,
          nextRunAt: monthly.nextRunAt,
          claimToken: "fresh",
          planHash: registered.planHash,
        },
      ],
      complete: async (_id, _token, result) => {
        completed = result;
      },
      fail: assert.fail,
      disable: assert.fail,
    },
    connect: async () => ({
      active: true,
      companyId: 1,
      employeeId: "staff",
      callTool: async (t) => {
        calls++;
        prepared = t;
        return {
          isError: false,
          structuredContent: {
            status: "approval_required",
            approvalId: "x".repeat(43),
            expiresAt: 500,
          },
        };
      },
    }),
  };
  const worker = await startReportWorker(opts);
  await Promise.all([worker.tick(), worker.tick()]);
  await worker.stop();
  await worker.tick();
  assert.equal(calls, 1);
  assert.equal(prepared.name, "hmd_report_voucher_lines_prepare");
  assert.deepEqual(prepared.arguments.input.filters, {
    asOf: "2027-01-01",
    from: "2027-01-01",
  });
  assert.deepEqual(monthly.input.filters, {});
  assert.equal(completed.occurrence, monthly.nextRunAt);
  const receiptId = "5784ddbf-7a85-45e1-b328-8c3b2e32ed0d";
  const session = {
    employeeId: "staff",
    companyId: 1,
    active: true,
    async callTool(t) {
      assert.equal(t.name, "hmd_report_voucher_lines_execute");
      assert.deepEqual(t.arguments, {
        ...prepared.arguments,
        approvalId: completed.approvalId,
      });
      return {
        isError: false,
        structuredContent: { status: "committed", receiptId },
      };
    },
  };
  await assert.rejects(
    collectApprovedReport(monthly, monthly.nextRunAt, completed.approvalId, {
      ...session,
      companyId: 2,
    }),
  );
  assert.equal(
    (
      await collectApprovedReport(
        monthly,
        monthly.nextRunAt,
        completed.approvalId,
        session,
      )
    ).receiptId,
    receiptId,
  );
  assert.throws(() =>
    reportArgs(
      { ...monthly, operationId: "phase8.accounting.payment_post.post" },
      monthly.nextRunAt,
    ),
  );
  await assert.rejects(startReportWorker({ ...opts, productionEnabled: true }));
});
test("alert thresholds never deliver customer rows and retries keep a single occurrence ID", async () => {
  const plan = {
    jobId: "job",
    companyId: 1,
    employeeId: "staff",
    mode: "alert",
    operationId: "phase5.hmd_erp_customers",
    minimumRows: 2,
    input: { limit: 2 },
  };
  const small = fixture(plan.mode, plan.operationId, { plans: [plan] });
  await small.runner.runDue();
  assert.equal(small.alerts.length, 0);
  const retry = fixture(plan.mode, plan.operationId);
  await retry.runner.runDue();
  await retry.runner.runDue();
  assert.equal(retry.alerts[0].notificationId, retry.alerts[1].notificationId);
  assert.match(retry.alerts[0].notificationId, /^[a-f0-9]{64}$/);
});
test("changed plan fingerprints stop work before a session opens", async () => {
  const plan = {
    jobId: "job",
    companyId: 1,
    employeeId: "staff",
    mode: "alert",
    operationId: "phase5.hmd_erp_customers",
    input: { limit: 2 },
    planHash: "a".repeat(64),
  };
  const f = fixture(plan.mode, plan.operationId, { plans: [plan] });
  f.job.planHash = "b".repeat(64);
  assert.deepEqual(await f.runner.runDue(), [
    { jobId: "job", status: "failed" },
  ]);
  assert.deepEqual(f.calls, []);
});
