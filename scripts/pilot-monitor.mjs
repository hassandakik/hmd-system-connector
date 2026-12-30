// Local rehearsal only. HTTP counters cannot detect a bad ledger or an MCP
// error in a successful HTTP response. The reviewer supplies separate checks.
export function inspectPilot(pilot, limits, checks) {
  const sample = pilot.snapshot();
  if (sample.stopped !== null) return sample;
  const counts = ["completed", "denied", "throttled", "serverErrors", "maxMs"];
  const valid = (n) => Number.isSafeInteger(n) && n >= 0;
  const integrity = ["scope", "audit", "balance", "duplicate"];
  const failure = integrity.find((key) => checks?.[key] !== true);
  if (failure) pilot.stop(failure);
  else if (
    !counts.every((key) => valid(sample[key])) ||
    !counts.slice(1).every((key) => valid(limits?.[key])) ||
    !limits.maxMs ||
    sample.denied + sample.throttled + sample.serverErrors > sample.completed
  )
    pilot.stop("errors");
  else if (sample.maxMs > limits.maxMs) pilot.stop("latency");
  else if (sample.denied > limits.denied) pilot.stop("scope");
  else if (
    sample.serverErrors > limits.serverErrors ||
    sample.throttled > limits.throttled
  )
    pilot.stop("errors");
  return pilot.snapshot();
}
