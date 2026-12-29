import test from "node:test";
import assert from "node:assert/strict";
import {reviewDraft} from "../scripts/review-draft.mjs";
import inventory from "../audit/business-routes.json" with {type:"json"};

for(const row of inventory.rows.filter(r=>r.blocker)) {
  test(row.id+" requires every draft condition and never authorizes dispatch",()=>{
    const initial=reviewDraft(row.id,{});
    assert.equal(initial.permission,row.permission);
    assert(initial.missing.length>13);
    const all=Object.fromEntries(initial.missing.map(key=>[key,true]));
    assert.deepEqual(reviewDraft(row.id,all),{...initial,missing:[]});
    for(const key of initial.missing) {
      for(const value of [false,undefined,"true",1]) {
        const result=reviewDraft(row.id,{...all,[key]:value});
        assert.deepEqual(result.missing,[key]);
        assert.equal(result.executable,false);
      }
    }
    assert.deepEqual(reviewDraft(row.id,Object.create(all)),initial);
  });
}
test("unlisted operations cannot use draft review",()=>{
  assert.throws(()=>reviewDraft("erp.accounts:create",{}),/Unknown/);
});
