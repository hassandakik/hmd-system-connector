import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {businessRoutes,accessDigest} from "../scripts/business-routes.mjs";

const read=name=>JSON.parse(readFileSync(new URL("../audit/"+name+".json",import.meta.url)));
const rows=businessRoutes();
test("business actions retain exact identities and never become runtime grants",()=>{
  assert.deepEqual(rows,read("business-routes").rows);
  assert.deepEqual(rows.map(x=>x.id),read("action-review").rows.filter(x=>x.status!=="excluded").map(x=>x.id));
  assert.equal(rows.filter(x=>x.candidates.length).length,137);
  assert(rows.every(x=>!x.enabled));
  assert(rows.find(x=>x.id==="factory.inventory:create").candidates.every(r=>r.companyScope==="pinned-company"));
  assert.equal(rows.find(x=>x.id==="erp.vouchers.create:void").candidates.length,0);
});
test("reject missing, public, duplicate, disabled or company-unscoped evidence",()=>{
  const routes=read("routes");
  const id="POST /api/ledger-accounts#1";
  const selected=routes.find(r=>r.id===id);
  for(const patch of [{auth:"public"},{registered:false},{companyScope:"none"},{enabled:true},{guardComparison:"mismatch"}])
    assert.throws(()=>businessRoutes(routes.map(r=>r.id===id?{...r,...patch}:r)));
  assert.throws(()=>businessRoutes(routes.filter(r=>r.id!==id)));
  const live=routes.map(r=>({...r,permission:r.permissions}));
  const before=accessDigest(live);
  assert.throws(()=>accessDigest([...live,selected]));
  assert.throws(()=>accessDigest([...live,{...selected,id:"POST /api/ledger-accounts#999"}]));
  assert.notEqual(accessDigest(live.map(r=>r.id===id?{...r,roles:{}}:r)),before);
});
