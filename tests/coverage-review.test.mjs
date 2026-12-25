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

test("operation prerequisites distinguish previews, exports and conditional approval", () => {
  const report = reviewCoverage();
  const ops = new Map(report.operations.map(row => [row.id, row]));
  assert.equal(ops.size, report.summary.isolatedOperations);
  const preview = ops.get("phase10.remaining.draft_delete.preview");
  assert.deepEqual(preview.requiredGrants, ["retail.pos:delete", "retail.pos:view"]);
  assert.equal(preview.approvalGrantIfRequested, "retail.pos:approve");
  assert.equal(preview.reviewedRead, null);
  const customers = ops.get("phase5.hmd_erp_customers_export");
  assert.deepEqual(customers.features, ["page_customers", "exp_excel"]);
  assert.deepEqual(customers.requiredGrants, ["erp.customers:export", "erp.customers:view"]);
  assert.equal(customers.reviewedRead, "GET /api/customers#1");
});
