import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { reviewCoverage } from "../scripts/coverage-review.mjs";

test("catalog evidence stays reproducible and cannot authorize direct page access", () => {
  const result = reviewCoverage();
  assert.deepEqual(result, JSON.parse(readFileSync(new URL("../audit/coverage-review.json", import.meta.url))));
  assert.equal(result.parityVerified, false);
  assert.ok(result.rows.every(row => row.decision === "deny"));
  assert.ok(result.rows.some(row => row.sharedPrerequisites.length && !row.explicitReads.length));
  assert.ok(result.rows.some(row => row.explicitReads.includes("hmd_erp_customers") && row.id === "erp.parties:view"));
});
