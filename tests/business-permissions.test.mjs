import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inspectPermissions,verifyCatalog} from "../scripts/business-permissions.mjs";
const read=name=>JSON.parse(readFileSync(new URL("../audit/"+name+".json",import.meta.url)));
const rows=read("business-routes").rows;
const actor={companyId:42,userId:"staff-1"};
const catalog=read("catalog");
const used=new Set(rows.map(x=>x.id.split(":")[0]));
const responses=catalog.pages.filter(x=>used.has(x.id)).map(p=>({
  ...actor,pageId:p.id,resource:p.resource,revision:"revision-1",
  actions:p.actions.map(action=>({action,allowed:true}))
}));
test("all 163 actions require exact page and resource evidence",()=>{
  verifyCatalog(catalog);
  const allowed=inspectPermissions({...actor,responses});
  assert.equal(allowed.length,163);
  assert(allowed.every(r=>r.resourceDecision==="allowed"&&!r.executable));
  assert(inspectPermissions({...actor,responses:[]}).every(r=>r.resourceDecision==="unknown"&&!r.executable));
  const denied=responses.map(p=>({...p,actions:p.actions.map(a=>({...a,allowed:false}))}));
  assert(inspectPermissions({...actor,responses:denied}).every(r=>r.resourceDecision==="denied"));
  assert.equal(allowed.filter(r=>r.kind==="unbound").length,26);
  assert.equal(allowed.filter(r=>r.kind==="export_source").length,11);
});
test("rejects substituted identities, resources, duplicate actions and duplicate pages",()=>{
  const first=responses[0];
  for(const patch of [{companyId:23},{userId:"staff-2"},{resource:"factory.bales"},{pageId:"erp.repair"},
    {actions:[first.actions[0],first.actions[0]]}])
    assert.throws(()=>inspectPermissions({...actor,responses:[{...first,...patch}]}));
  assert.throws(()=>inspectPermissions({...actor,responses:[first,first]}));
});
test("exports require view and export on the same page",()=>{
  const p=responses.find(x=>x.pageId==="factory.daybook");
  const result=inspectPermissions({...actor,responses:[{...p,actions:[{action:"view",allowed:false},{action:"export",allowed:true}]}]});
  assert.equal(result.find(x=>x.id==="factory.daybook:export").resourceDecision,"denied");
  assert.equal(result.find(x=>x.id==="factory.vouchers.create:export").resourceDecision,"unknown");
});
test("every unbound action has a separate pending review with a defined workflow",()=>{
  const doc=readFileSync(new URL("../docs/BUSINESS_WORKFLOW_REVIEW.md",import.meta.url),"utf8");
  const register=doc.split("\n").filter(line=>line.endsWith("| Pending review |")).map(line=>line.split(" | "));
  assert.deepEqual(register.map(([id,permission])=>[id.slice(2),permission]),rows.filter(r=>r.blocker).map(r=>[r.id,r.permission]));
  for(const [,,design] of register)assert(doc.includes("| "+design+" |"));
  assert.equal(new Set(register.map(r=>r[2])).size,14);
});
