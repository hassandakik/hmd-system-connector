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
