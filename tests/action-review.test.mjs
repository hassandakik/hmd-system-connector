import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {actionReview} from "../scripts/action-review.mjs";
const snapshot = JSON.parse(readFileSync(new URL("../audit/action-review.json",import.meta.url)));
const review = actionReview();
test("all outstanding page actions are reviewed without automatic grants",()=>{
  assert.deepEqual(review,snapshot);
  assert.equal(new Set(review.rows.map(r=>r.id)).size,170);
  assert.equal(review.productionEnabled,false);
});
for(const row of review.rows) test("no implicit grant for "+row.id,()=>{
  assert.equal(row.enabled,false);
  assert.equal(row.reviewed.length>0,row.status==="page_and_route_match");
  if(row.permission.startsWith("system.maintenance:") || row.id.endsWith(":repair"))
    assert.equal(row.status,"excluded");
});
