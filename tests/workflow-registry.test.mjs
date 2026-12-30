import test from "node:test";
import assert from "node:assert/strict";
import {proposals} from "../scripts/isolated-workflows.mjs";
import {workflowRegistry} from "../scripts/workflow-registry.mjs";

test("isolated workflow discovery requires explicit per-action grants",()=>{
  const host={environment:"isolated"};
  const grants=proposals.map(({id,permission})=>({id,permission}));
  assert.equal(workflowRegistry(host).registry.toolCount,0);
  assert.throws(()=>workflowRegistry(host,[grants[0],grants[0]]));
  assert.throws(()=>workflowRegistry(host,[{...grants[0],permission:"erp.vouchers:view"}]));
  assert.throws(()=>workflowRegistry({environment:"production"},grants));
  const {registry,rules}=workflowRegistry(host,grants);
  assert.equal(rules.length,52);
  for(const rule of rules.filter(r=>r.risk==="sensitive")){
    const preview=rules.find(r=>r.id===rule.id.replace(/\.post$/,".preview"));
    assert.deepEqual(preview,{...rule,id:preview.id,action:"view",risk:"read"});
    assert.equal(rule.requires,rule.action);
    assert.equal(rule.registration,"isolated");
  }
  assert.equal(registry.toolCount,78);
  let cursor;
  const names=new Set();
  do {
    const page=registry.list(cursor);
    for(const tool of page.tools)names.add(tool.name);
    cursor=page.nextCursor;
  }while(cursor);
  assert.equal(names.size,78);
  for(const {id} of grants){
    for(const suffix of ["preview","prepare","execute"])
      assert(names.has("hmd_"+id.replaceAll(/[.:-]/g,"_")+"_"+suffix));
  }
});
