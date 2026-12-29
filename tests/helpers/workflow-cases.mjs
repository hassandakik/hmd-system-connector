import {sample} from "./workflow-samples.mjs";
import assert from "node:assert/strict";
import {createFixture} from "./security-fixtures.mjs";
import {createSecurityKernel} from "../../src/security/index.mjs";
import {createNodeSecurityCrypto} from "../../src/security/node-crypto.mjs";
import {workflowRegistry} from "../../scripts/workflow-registry.mjs";
import {reviewDraft} from "../../scripts/review-draft.mjs";

const cases={
  "voucher-approval":["pending","approved"],"voucher-void":["draft","void"],
  "pos-void":["draft","void"],"container-approval":["submitted","approved"],
  "container-void":["unreceived","void"],"transit-delete":["manual","deleted"],
  "transporter-create":["carrier","carrier"],"transporter-delete":["annotation","retired"],
  "payroll-approval":["pending","approved"],"factory-finalize":["received","sealed"],
  "product-delete":["unused","deleted"],"contract-delete":["draft","deleted"],
  "property-approval":["pending","approved"],"property-void":["proposal","void"]
};
export async function exercise(p,store){
  const f=createFixture(createNodeSecurityCrypto());
  if(store)Object.assign(f.store,store);
  const {accessToken}=await f.login();
  const [start,end]=cases[p.design];
  const links=[{ownerId:1,companyId:7,provisional:true},{ownerId:2,companyId:7,provisional:true}];
  const record={companyId:7,id:1,author:"author",revision:4,status:start,reservations:links,allocations:links,
    annotations:[],ledger:"123.45",stock:"9.00",currency:"USD",optional:true,linkedIds:[4,8],...sample(p.design)};
  await f.store.transaction(async tx=>{tx.context.record=record});
  const evidence=Object.fromEntries(reviewDraft(p.id,{}).missing.map(k=>[k,true]));
  let fail=false,grant=true,review=true;
  const host={environment:"isolated",
    authorize:async(_,user,company,op,id)=>grant&&user==="worker"&&company===7&&op.id===p.id&&id===1,
    canReview:async(_,user,company,op)=>review&&user==="admin"&&company===7&&op.permission===p.permission,
    lock:async tx=>({record:tx.record,evidence}),
    apply:async(tx,company,op,actor,current)=>{
      tx.record=current.after;
      tx.writes++;
      if(fail)tx.record.ledger="0.00";
      return "receipt-1";
    },
    readBack:async tx=>tx.record};
  if(store?.host)Object.assign(host,store.host(p,evidence,()=>({fail,grant,review})));
  const {registry,policy}=workflowRegistry(host,[{id:p.id,permission:p.permission}]);
  const kernel=createSecurityKernel({...f.config,operations:registry.operations,policy:{...f.config.policy,...policy}});
  const name="hmd_"+p.id.replaceAll(/[.:-]/g,"_");
  const call=(suffix,args)=>registry.call(kernel,accessToken,name+suffix,args);
  const data={recordId:1,reason:"Synthetic review"};
  if(p.design==="transporter-create")data.annotation={date:"2026-12-01",reference:"R1",text:"Loading note"};
  const preview=await call("_preview",{companyId:7,input:data});
  const {fingerprint}=preview.data;
  assert.deepEqual(preview.data,{recordId:1,revision:4,from:start,to:end,fingerprint});
  await assert.rejects(call("_preview",{companyId:8,input:data}),{code:"access_denied"});
  const req={operationId:"business."+p.id.replace(":",".")+".post",companyId:7,input:{data,fingerprint},idempotencyKey:"test-1"};
  await assert.rejects(kernel.requestApproval(accessToken,{...req,companyId:8}),{code:"access_denied"});
  await assert.rejects(kernel.requestApproval(accessToken,{...req,input:{...req.input,grant:true}}),{code:"invalid_request"});
  await assert.rejects(kernel.execute(accessToken,req),{code:"approval_required"});
  const args={companyId:7,input:req.input,idempotencyKey:req.idempotencyKey};
  const pending=await call("_prepare",args);
  assert.equal(pending.status,"approval_required");
  const decision={approvalId:pending.approvalId,fingerprint:pending.fingerprint,decision:"approve"};
  const decide=user=>kernel.decideApproval(decision,f.proof(user,"approval_decision",decision));
  await assert.rejects(decide("worker"),{code:"access_denied"});
  await decide("admin");
  const execute=()=>call("_execute",{...args,approvalId:pending.approvalId});
  grant=false;
  await assert.rejects(execute(),{code:"access_denied"});
  grant=true;
  review=false;
  await assert.rejects(execute(),{code:"access_denied"});
  review=true;
  evidence.locksClear=false;
  await assert.rejects(execute(),{code:"access_denied"});
  evidence.locksClear=true;
  await f.store.transaction(async tx=>{tx.context.record.revision++});
  await assert.rejects(execute(),{code:"access_denied"});
  await f.store.transaction(async tx=>{tx.context.record.revision--});
  fail=true;
  await assert.rejects(execute(),{code:"approval_conflict"});
  assert.deepEqual((await f.store.inspect()).business,{writes:0,record});
  fail=false;
  const results=await Promise.all([execute(),execute()]);
  assert.equal(results.filter(r=>r.replayed).length,1);
  const expected={...record,status:end,revision:5};
  if(end==="approved")expected.approvedRevision=4;
  if(["pos-void","container-void"].includes(p.design))expected.reservations=links.slice(1);
  if(p.design==="property-void")expected.allocations=links.slice(1);
  if(p.design==="transporter-create")expected.annotations=[data.annotation];
  assert.deepEqual((await f.store.inspect()).business,{writes:1,record:expected});
  const conflict={...req,input:{...req.input,data:{...data,reason:"Changed"}}};
  await assert.rejects(kernel.execute(accessToken,conflict,pending.approvalId),{code:"idempotency_conflict"});
}
