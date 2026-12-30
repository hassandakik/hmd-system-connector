import test from "node:test";
import assert from "node:assert/strict";
import { createPhase12Automation } from "../src/automation/index.mjs";
const pin = "b22b2d1ce2e434656546a8f80a3966c745b8d647",
  job = {
    jobId: "job-1",
    claimToken: "claim-12345678901234567890123456789012",
    companyId: 7,
    ownerEmployeeId: "employee-1",
    operationId: "report-1",
    mode: "read",
    schedule: { kind: "interval", expression: "PT1H", timeZone: "UTC" },
    enabled: true,
    maxAttempts: 3,
    nextRunAt: "2026-01-01T00:00:00Z",
  };
const fixture = (patch = {}) => {
  const calls = [],
    store = {
      claimDue: async () => [job],
      complete: async (...x) => calls.push(["complete", ...x]),
      fail: async (...x) => calls.push(["fail", ...x]),
      disable: async (...x) => calls.push(["disable", ...x]),
    };
  return {
    calls,
    runner: createPhase12Automation({
      environment: "isolated",
      productionEnabled: false,
      erpCommit: pin,
      store,
      authorize: async () => ({
        active: true,
        companyId: 7,
        employeeId: "employee-1",
      }),
      executeRead: async () => ({ ok: true }),
      prepareSensitive: async () => ({ approvalRequired: true }),
      sendAlert: async () => ({ sent: true }),
      clock: { now: () => 0 },
      ...patch,
    }),
  };
};
test("automation defaults isolated and completes authorized read", async () => {
  const f = fixture();
  assert.deepEqual(await f.runner.runDue(), [
    { jobId: "job-1", status: "completed" },
  ]);
  assert.equal(f.calls[0][0], "complete");
});
test("revocation disables job and fails closed", async () => {
  const f = fixture({ authorize: async () => ({ active: false }) });
  assert.deepEqual(await f.runner.runDue(), [
    { jobId: "job-1", status: "failed" },
  ]);
  assert.deepEqual(
    f.calls.map((x) => x[0]),
    ["disable"],
  );
});
test("production and write execution adapters are not accepted", () =>
  assert.throws(() =>
    createPhase12Automation({
      environment: "production",
      productionEnabled: true,
      erpCommit: pin,
    }),
  ));
test("malformed durable schedules are disabled without starving the next eligible job", async () => {
  const actions = [];
  const bad = {
    ...job,
    jobId: "invalid",
    schedule: { ...job.schedule, expression: "PT0H" },
  };
  const { runner } = fixture({
    store: {
      claimDue: async () => [bad, job],
      disable: async (id) => actions.push(["disable", id]),
      complete: async (id) => actions.push(["complete", id]),
      fail: assert.fail,
    },
  });
  await runner.runDue();
  assert.deepEqual(actions, [
    ["disable", "invalid"],
    ["complete", job.jobId],
  ]);
});
