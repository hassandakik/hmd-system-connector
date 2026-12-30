import {test} from "node:test";
import assert from "node:assert/strict";
import {isolatedWorkflows,proposals} from "../scripts/isolated-workflows.mjs";
import {exercise} from "./helpers/workflow-cases.mjs";

test("isolated host only",()=>{
  assert.equal(proposals.length,26);
  assert.throws(()=>isolatedWorkflows({environment:"production"}));
});
for(const p of proposals)test(p.id+" exact approval, rollback, scope and retry",()=>exercise(p));
