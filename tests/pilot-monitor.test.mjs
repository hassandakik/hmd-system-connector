import test from "node:test";
import assert from "node:assert/strict";
import { inspectPilot } from "../scripts/pilot-monitor.mjs";

const limits = { denied: 1, serverErrors: 0, throttled: 1, maxMs: 250 };
const checks = { scope: true, audit: true, balance: true, duplicate: true };
function pilot(changes) {
  const state = { ...limits, completed: 10, stopped: null, ...changes };
  return {
    snapshot: () => Object.freeze({ ...state }),
    stop: (reason) => {
      state.stopped ??= reason;
    },
  };
}
test("monitor keeps threshold equality and latches each breach", () => {
  assert.equal(inspectPilot(pilot(), limits, checks).stopped, null);
  for (const [key, reason] of Object.entries({
    denied: "scope",
    serverErrors: "errors",
    throttled: "errors",
    maxMs: "latency",
  })) {
    const p = pilot({ [key]: limits[key] + 1 });
    assert.equal(inspectPilot(p, limits, checks).stopped, reason);
    assert.equal(inspectPilot(p, limits, {}).stopped, reason);
  }
});
test("missing evidence, invalid counters or absent thresholds stop the pilot", () => {
  for (const key of Object.keys(checks)) {
    assert.equal(
      inspectPilot(pilot(), limits, { ...checks, [key]: undefined }).stopped,
      key,
    );
  }
  for (const value of [NaN, -1, 0, 1.5])
    assert.equal(
      inspectPilot(pilot({ completed: value }), limits, checks).stopped,
      "errors",
    );
  assert.equal(inspectPilot(pilot(), undefined, checks).stopped, "errors");
});
