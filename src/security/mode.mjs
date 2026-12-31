/**
 * The two ways a trusted host may run the connector.
 *
 * "isolated" is the test mode: every reviewed operation, on a disposable database.
 * "live-read-only" serves real data and can only look things up. A host that
 * registers anything except a plain view is refused when it starts, and the
 * approval functions do not exist. There is no mode for live writes.
 */
export const ISOLATED = "isolated";
export const LIVE_READ_ONLY = "live-read-only";

/** Returns whether the mode is live, or null when the mode is not a known one. */
export function liveMode(environment) {
  return environment === ISOLATED ? false : environment === LIVE_READ_ONLY ? true : null;
}

/** A live host may hold only operations that show a page. Exports count as more than a view. */
export function viewOnly(operation) {
  return operation.risk === "read" && operation.action === "view" && operation.financial === false && operation.bulk === false;
}
