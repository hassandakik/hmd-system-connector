import { createPhase9Factory, ERP_COMMIT } from "../../src/factory/index.mjs";
import { requestFor, readResult, verifyEffect } from "../../src/factory/contracts.mjs";
import { buildMcpRegistry } from "../../src/mcp/registry.mjs";
import { createOperationService } from "../../src/security/operations.mjs";
import { createMemoryStore } from "./security-memory-store.mjs";
import { createErpSecurityPorts } from "../../src/security/erp-ports.mjs";

function factoryCases(){
 const yes=(v,m="assertion failed")=>{if(!v)throw Error(m)};
 const reject=async fn=>{let denied=false;try{await fn()}catch{denied=true}yes(denied,"expected denial")};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const actor={employeeId:"staff",authEpoch:"a1",enrollmentEpoch:"e1",clientId:"client",familyId:"family",resource:"https://test.invalid/mcp"};
 const approver={...actor,employeeId:"owner"};
 const date="2026-12-14",reason="Synthetic fixture",rev="rev-1",scan="s".repeat(43);
 const common={companyId:7,revision:rev},bales=[{baleId:1,reference:"B-100",productId:5,weightKg:"25.125"},{baleId:2,reference:"B-101",productId:5,weightKg:"24.875"}];
 const rides=[{rideId:10,status:"DISPATCHED",baleIds:[1,2]}];
 const invoiceLines=bales.map(b=>({baleId:b.baleId,productId:b.productId,weightKg:b.weightKg,amount:"40.00",cost:"25.00"}));
 const jr=(key,dr,cr,amount)=>[{voucherKey:key,accountId:dr,side:"debit",amount},{voucherKey:key,accountId:cr,side:"credit",amount}];
 const requests={
  production_read:{date},bale_read:{reference:"B-100"},pressing_read:{pressingBatchId:6},dispatch_read:{batchId:8},invoice_preview_read:{batchId:8},sacks_read:{itemId:15},attendance_read:{workerId:19,date},bonus_read:{workerId:19,date},
  production_end:{date,expectedRevision:rev,reason},bale_batch_create:{productId:5,quantity:2,weightPerBaleKg:"25.000",clientReference:"batch-1",reason},
  pressing_confirm:{reference:"B-100",assignmentId:3,machineId:4,expectedRevision:rev,scanEvidenceId:scan},
  pressing_finalize:{pressingBatchId:6,mixBatchId:7,locationId:9,baleIds:[1,2],date,expectedRevision:rev,reason},
  dispatch_ride:{batchId:8,rideId:10,expectedRevision:rev,reason},invoice_generate:{batchId:8,date,expectedRevision:rev,reason},
  sacks_move:{itemId:15,direction:"OUT",pieces:20,packs:2,expectedRevision:rev,reason},
  attendance_set:{workerId:19,date,status:"Present",expectedRevision:rev,notes:""},
  bonus_pay:{workerId:19,productionDate:date,paymentDate:date,reviewId:20,expectedRevision:rev,expectedAmount:"12.50",cashAccountId:21,currency:"USD",reason}
 };
 const read=k=>{
  switch(k){
   case "production_read":return {...common,date,status:"open",baleCount:2,totalWeightKg:"50"};
   case "bale_read":return {...common,...bales[0],status:"PENDING_PRESSING",pressingBatchId:6};
   case "pressing_read":return {...common,pressingBatchId:6,status:"PENDING",pendingBales:clone(bales),finalizedCount:0};
   case "dispatch_read":return {...common,batchId:8,status:"DRAFT",customerId:12,rides:clone(rides)};
   case "invoice_preview_read":return {...common,batchId:8,customerId:12,currency:"USD",lines:clone(invoiceLines),total:"80",totalCost:"50"};
   case "sacks_read":return {...common,itemId:15,pieces:100,packs:10,pcsPerPack:10,unitPrice:"1.25"};
   case "attendance_read":return {...common,workerId:19,date,status:"Present",active:true};
   case "bonus_read":return {...common,workerId:19,date,reviewId:20,status:"approved",currency:"USD",amount:"12.50"};
  }
 };
 const effect=(k,r=requests[k])=>{
  switch(k){
   case "production_end":return {...common,sourceKey:"production-end:7:"+r.date,date:r.date,before:"open",after:"ended",baleCount:2,totalWeightKg:"50"};
   case "bale_batch_create":return {...common,sourceKey:"bale-batch:7:"+r.clientReference,productId:r.productId,quantity:2,weightPerBaleKg:"25",totalWeightKg:"50",status:"PENDING_PRESSING",sequenceStart:100,sequenceEnd:101,referenceNumbers:["B-100","B-101"]};
   case "pressing_confirm":return {...common,sourceKey:"pressing-scan:7:"+scan,reference:"B-100",baleId:1,assignmentId:3,machineId:4,operatorId:"staff",scanEvidenceId:scan,status:"PRESSING_COMPLETED",inventoryFinalized:false};
   case "pressing_finalize":return {...common,sourceKey:"pressing-finalize:7:6:"+rev,pressingBatchId:6,mixBatchId:7,locationId:9,date,bales:clone(bales),mixBeforeKg:"100",mixAfterKg:"50",totalWeightKg:"50",remainingPending:0,batchAfter:"FINALIZED",currency:"USD",wipRelieved:"50",finishedGoodsAdded:"50",journals:jr("wip-1",31,32,"50")};
   case "dispatch_ride":return {...common,sourceKey:"dispatch-ride:7:10:"+rev,batchId:8,rideId:10,before:"LOADING",after:"DISPATCHED",baleIds:[1,2]};
   case "invoice_generate":return {...common,sourceKey:"dispatch-invoice:7:8",batchId:8,date,customerId:12,currency:"USD",rides:clone(rides),lines:clone(invoiceLines),total:"80",totalCost:"50",customerDebit:"80",batchAfter:"INVOICED",balesAfter:"SOLD",journals:[...jr("sale",31,32,"80"),...jr("cost",33,34,"50")]};
   case "sacks_move":return {...common,sourceKey:"sacks-move:7:15:"+rev,itemId:15,direction:"OUT",beforePieces:100,afterPieces:80,beforePacks:10,afterPacks:8,pcsPerPack:10,unitPrice:"1.25",logPieces:20,logPacks:2};
   case "attendance_set":return {...common,sourceKey:"attendance:7:19:"+r.date+":"+rev,workerId:19,date:r.date,before:"Absent",after:r.status,active:true,notes:r.notes};
   case "bonus_pay":return {...common,sourceKey:"factory-target-bonus-review:7:20:paid",workerId:19,productionDate:date,paymentDate:date,reviewId:20,cashAccountId:21,expenseAccountId:22,currency:"USD",amount:"12.50",before:"approved",after:"paid",payrollConflict:false,journals:jr("bonus",22,21,"12.50")};
  }
 };
 const sensitive=["production_end","bale_batch_create","pressing_finalize","dispatch_ride","invoice_generate","sacks_move","bonus_pay"],ordinary=["pressing_confirm","attendance_set"],reads=Object.keys(requests).filter(k=>!sensitive.includes(k)&&!ordinary.includes(k));
 function fixture(selected=Object.keys(requests)){
  const state={now:Date.parse(date+"T10:00:00Z"),member:true,field:true,action:true,guard:true,allowed:true,approver:true,subject:actor,blocked:false,mutate:null,mutateRead:null,postMismatch:false,fail:false,postCalls:0,project:"same",evidence:true};
  const hashes=new Map();let seq=0;const crypto={randomToken:()=>("r"+(++seq)).padEnd(43,"x"),sha256:v=>{if(!hashes.has(v))hashes.set(v,("h"+(++seq)).padEnd(43,"x"));return hashes.get(v)},equal:(a,b)=>a===b};
  const clock={now:()=>state.now},store=createMemoryStore();
  const bindings=selected.map(key=>{
   const b={key,reviewId:"review-1",authorize:async(ctx,a,c,r)=>state.allowed&&a.employeeId==="staff"&&c===7};
   if(reads.includes(key))return {...b,read:async()=>{const v=read(key);if(state.mutateRead)state.mutateRead(v);return v}};
   return {...b,...(key==="pressing_confirm"?{verifyPhysicalScan:async(ctx,a,c,r)=>state.evidence&&a.employeeId==="staff"&&c===7&&r.scanEvidenceId===scan}:{}),
    plan:async(ctx,a,c,r)=>{if(state.blocked)return {status:"blocked",code:"invalid_state"};const e=effect(key,r);if(state.mutate)state.mutate(e);return {status:"ready",effect:e}},
    applyTx:async(ctx,a,c,p,idem)=>{
     yes(c===7&&p.companyId===7&&p.operation===key);state.postCalls++;
     const source=p.effect.sourceKey;if(!ctx.effects)ctx.effects={};if(ctx.effects[source])throw Error("duplicate source");
     const e=clone(p.effect);if(state.postMismatch)e.sourceKey="different";
     ctx.effects[source]=e;ctx.writes++;if(state.fail)throw Error("synthetic failure");
     return {receiptId:key+"-receipt",effect:clone(ctx.effects[source])};
    }};
  });
  const config={environment:"isolated",productionEnabled:false,erpCommit:ERP_COMMIT,bindings,clock,crypto};
  function mount(){
   const layer=createPhase9Factory(config),registry=buildMcpRegistry(layer.tools,"0.9.0");
   const canonical={
    readEmployee:async(_,id)=>({employeeId:id,active:true,authEpoch:"a1"}),connectorEnabled:async()=>true,verifyBrowserProof:async()=>null,allowConnectorAdmin:async()=>false,
    resolveCompanyContext:async(_,id,c)=>state.member&&c===7?{employeeId:id,companyId:c,active:true,role:"Staff"}:null,
    allowResourceAction:async()=>state.action,allowRecordScope:async()=>true,allowInputFields:async()=>state.field,allowOperationalGuards:async()=>state.guard,
    allowSensitiveApproval:async()=>state.approver,allowApprovalPreviewFields:async()=>state.field,
    projectAuthorizedRead:async(_,a,i,v)=>state.project==="same"?v:state.project==="omit"?{status:v.status??"redacted"}:{...v,unexpected:"not permitted"}
   };
   const ports=createErpSecurityPorts(canonical);
   const policy={...ports.policy,async allowOperation(ctx,a,i){return layer.checkApprovalIntent(a,i)&&await ports.policy.allowOperation(ctx,a,i)},async projectRead(ctx,a,i,v){return layer.checkProjection(i,v,await ports.policy.projectRead(ctx,a,i,v))}};
   const op=createOperationService({clock,crypto,registry:new Map(registry.operations.map(x=>[x.id,x])),policy,
    identityService:{assertEnabled:async()=>{},verifyBrowser:async()=>approver,active:async()=>approver},oauth:{authenticate:async(_,token)=>{if(token!=="token")throw Error("denied");return state.subject},validateActor:async(_,a)=>a},run:(_,fn)=>store.transaction(fn),ttl:{approvalMs:900000},allowSelfApproval:false});
   const call=(name,args)=>registry.call(op,"token","hmd_factory_"+name,args);
   const read=(k,r=requests[k],c=7)=>call(k,{companyId:c,input:r});
   const write=(k,r=requests[k],key=k+"-1")=>call(k,{companyId:7,input:r,idempotencyKey:key});
   const preview=(k,r=requests[k],c=7)=>call(k+"_preview",{companyId:c,input:r});
   const prepare=(k,v,key=k+"-1")=>call(k+"_prepare",{companyId:7,input:{previewId:v.previewId,plan:v.plan},idempotencyKey:key});
   const execute=(k,v,a,key=k+"-1")=>call(k+"_execute",{companyId:7,input:{previewId:v.previewId,plan:v.plan},idempotencyKey:key,approvalId:a.approvalId});
   const approve=async a=>{const view=await op.reviewApproval(a.approvalId,"proof");yes(view.fingerprint===a.fingerprint);await op.decideApproval({approvalId:a.approvalId,fingerprint:a.fingerprint,decision:"approve"},"proof")};
   return {layer,registry,read,write,preview,prepare,execute,approve,store};
  }
  return {state,config,mount};
 }
 return [
 ["empty configuration, 31 conditional tools and correct risk classification",()=>{yes(fixture([]).mount().registry.toolCount===0);const m=fixture().mount();yes(m.registry.toolCount===31);yes(m.registry.operations.filter(x=>x.risk==="sensitive").length===7);yes(m.registry.operations.filter(x=>x.risk==="write").length===2);yes(m.registry.operations.filter(x=>x.financial===true).length===4)}],
 ["production, stale ERP pin, unknown and duplicate binding denied",async()=>{for(const patch of [{productionEnabled:true},{erpCommit:"wrong"},{bindings:[{key:"unknown"}]}]){const f=fixture();await reject(()=>createPhase9Factory({...f.config,...patch}))}const f=fixture();await reject(()=>createPhase9Factory({...f.config,bindings:[f.config.bindings[0],f.config.bindings[0]]}))}],
 ["all eight read contracts scoped and nonmutating",async()=>{const f=fixture(),m=f.mount();for(const k of reads)yes((await m.read(k)).data.companyId===7,k);yes(m.store.inspect().business.writes===0)}],
 ["wrong company, record, unauthorized fields and malformed read projection denied",async()=>{const f=fixture(),m=f.mount();await reject(()=>m.read("production_read",requests.production_read,8));await reject(()=>m.read("bale_read",{reference:"B-999"}));f.state.member=false;await reject(()=>m.read("bonus_read"));f.state.member=true;f.state.project="omit";await reject(()=>m.read("invoice_preview_read"));f.state.project="extra";await reject(()=>m.read("attendance_read"));f.state.project="same";f.state.allowed=false;await reject(()=>m.read("sacks_read"))}],
 ["bale read cannot substitute barcode, wrong batch state or invalid weight",async()=>{const r=read("bale_read");r.reference="B-999";await reject(()=>readResult("bale_read",r,7,requests.bale_read));const b=read("pressing_read");b.status="FINALIZED";await reject(()=>readResult("pressing_read",b,7,requests.pressing_read));r.reference="B-100";r.weightKg="0";await reject(()=>readResult("bale_read",r,7,requests.bale_read))}],
 ["duplicate bale scan, invalid invoice read totals and attendance status rejected",async()=>{for(const [k,mutate] of [["dispatch_read",x=>x.rides.push({...x.rides[0],rideId:11})],["invoice_preview_read",x=>x.total="79.99"],["invoice_preview_read",x=>x.lines[1].baleId=1],["attendance_read",x=>x.active=false]]){const x=read(k);mutate(x);await reject(()=>readResult(k,x,7,requests[k]))}}],
 ["production closure requires positive production evidence and exact revision/source",async()=>{for(const mutate of [x=>x.baleCount=0,x=>x.totalWeightKg="0",x=>x.revision="wrong",x=>x.sourceKey="wrong"]){const e=effect("production_end");mutate(e);await reject(()=>verifyEffect("production_end",e,7,requests.production_end,actor))}}],
 ["bale creation enforces integer count, positive exact weights, sequence and unique labels",async()=>{for(const patch of [{quantity:0},{quantity:101},{quantity:2.5},{weightPerBaleKg:"0"},{weightPerBaleKg:"1.0001"},{weightPerBaleKg:"-2"}])await reject(()=>requestFor("bale_batch_create",{...requests.bale_batch_create,...patch}));for(const mutate of [e=>e.sequenceEnd=102,e=>e.referenceNumbers[1]="B-100",e=>e.totalWeightKg="49.999",e=>e.productId=6]){const e=effect("bale_batch_create");mutate(e);await reject(()=>verifyEffect("bale_batch_create",e,7,requests.bale_batch_create,actor))}}],
 ["pressing scan requires dedicated physical evidence, real actor and no finalization",async()=>{const f=fixture(),m=f.mount();f.state.evidence=false;await reject(()=>m.write("pressing_confirm"));f.state.evidence=true;for(const mutate of [e=>e.operatorId="other",e=>e.inventoryFinalized=true,e=>e.assignmentId=99]){f.state.mutate=mutate;await reject(()=>m.write("pressing_confirm"))}f.state.mutate=null;await reject(()=>m.write("pressing_confirm",{...requests.pressing_confirm,deviceCapturedAt:"2026-12-14T00:00:00Z"}));yes((await m.write("pressing_confirm")).status==="committed");yes((await m.write("pressing_confirm")).replayed);yes(m.store.inspect().business.writes===1)}],
 ["pressing finalization matches exact bales, mix kg, WIP value and journals",async()=>{const k="pressing_finalize";yes(verifyEffect(k,effect(k),7,requests[k],actor).batchAfter==="FINALIZED");for(const mutate of [e=>e.bales[1].baleId=1,e=>e.bales[1].baleId=3,e=>e.mixAfterKg="50.001",e=>e.finishedGoodsAdded="49.99",e=>e.journals[0].amount="49.99",e=>e.remainingPending=1]){const e=effect(k);mutate(e);await reject(()=>verifyEffect(k,e,7,requests[k],actor))}}],
 ["dispatch exact ride and nonempty unique bale set",async()=>{const k="dispatch_ride";for(const mutate of [e=>e.baleIds=[],e=>e.baleIds=[1,1],e=>e.rideId=99,e=>e.before="CANCELLED"]){const e=effect(k);mutate(e);await reject(()=>verifyEffect(k,e,7,requests[k],actor))}}],
 ["invoice requires all dispatched rides, exact sold bales, customer debit, cost and balanced journals",async()=>{const k="invoice_generate";for(const mutate of [e=>e.rides[0].status="LOADING",e=>e.lines[1].baleId=3,e=>e.customerDebit="79.99",e=>e.totalCost="49.99",e=>e.journals[2].amount="49.99",e=>e.balesAfter="IN_STOCK"]){const e=effect(k);mutate(e);await reject(()=>verifyEffect(k,e,7,requests[k],actor))}}],
 ["sacks reject clamped deductions, incorrect pack arithmetic or mismatched movement log",async()=>{const k="sacks_move";for(const mutate of [e=>e.beforePieces=10,e=>e.afterPieces=0,e=>e.afterPacks=9,e=>e.logPieces=19,e=>e.logPacks=1,e=>delete e.beforePacks]){const e=effect(k);mutate(e);await reject(()=>verifyEffect(k,e,7,requests[k],actor))}}],
 ["same-day attendance only, no credentials, inactive worker cannot be present",async()=>{const f=fixture(),m=f.mount(),k="attendance_set";for(const d of ["2026-12-13","2026-12-15","2026-02-30"])await reject(()=>m.write(k,{...requests[k],date:d}));await reject(()=>m.write(k,{...requests[k],adminPassword:"synthetic"}));f.state.mutate=e=>e.active=false;await reject(()=>m.write(k));f.state.mutate=null;yes((await m.write(k)).status==="committed");yes(m.store.inspect().business.writes===1)}],
 ["Beirut midnight date boundary is enforced",async()=>{const f=fixture(),m=f.mount();f.state.now=Date.parse("2026-12-13T22:30:00Z");yes((await m.write("attendance_set")).status==="committed");const f2=fixture(),m2=f2.mount();f2.state.now=Date.parse("2026-12-14T22:30:00Z");await reject(()=>m2.write("attendance_set"))}],
 ["bonus requires immutable reviewed amount, no payroll conflict, exact cash/expense sides",async()=>{const k="bonus_pay";for(const mutate of [e=>e.payrollConflict=true,e=>e.amount="12.49",e=>e.reviewId=21,e=>e.journals[0].accountId=99,e=>e.journals[0].amount="12.49",e=>e.before="paid"]){const e=effect(k);mutate(e);await reject(()=>verifyEffect(k,e,7,requests[k],actor))}await reject(()=>requestFor(k,{...requests[k],paymentDate:"2026-12-13"}))}],
 ["blocked plan cannot issue preview; all seven sensitive previews have no writes",async()=>{const f=fixture(),m=f.mount();f.state.blocked=true;const v=(await m.preview("production_end")).data;yes(v.status==="blocked"&&!Object.hasOwn(v,"previewId"));f.state.blocked=false;for(const k of sensitive)yes((await m.preview(k)).data.status==="ready",k);yes(m.store.inspect().business.writes===0)}],
 ["all seven sensitive operations require approval and commit exact plan",async()=>{const f=fixture(),m=f.mount();for(const k of sensitive){const v=(await m.preview(k)).data;await reject(()=>m.execute(k,v,{approvalId:"q".repeat(43)}));const a=await m.prepare(k,v);await m.approve(a);yes((await m.execute(k,v,a)).status==="committed",k)}yes(m.store.inspect().business.writes===7)}],
 ["forged preview, modified plan and cross-operation substitution denied",async()=>{const f=fixture(),m=f.mount(),k="bonus_pay",v=(await m.preview(k)).data;await reject(()=>m.prepare(k,{...v,previewId:"q".repeat(43)}));const x=clone(v);x.plan.effect.amount="13";await reject(()=>m.prepare(k,x));await reject(()=>m.prepare("sacks_move",v));yes(f.state.postCalls===0)}],
 ["changed canonical plan, role, field, approver or actor epoch denies posting",async()=>{const f=fixture(),m=f.mount(),k="production_end",v=(await m.preview(k)).data,a=await m.prepare(k,v);await m.approve(a);f.state.mutate=e=>e.totalWeightKg="51";await reject(()=>m.execute(k,v,a));f.state.mutate=null;for(const flag of ["field","guard","action","allowed","approver"]){f.state[flag]=false;await reject(()=>m.execute(k,v,a));f.state[flag]=true}f.state.subject={...actor,familyId:"other"};await reject(()=>m.execute(k,v,a));f.state.subject=actor;f.state.now=v.expiresAt;await reject(()=>m.execute(k,v,a));yes(f.state.postCalls===0)}],
 ["post read-back mismatch rolls back sensitive and ordinary writes",async()=>{const f=fixture(),m=f.mount(),k="invoice_generate",v=(await m.preview(k)).data,a=await m.prepare(k,v);await m.approve(a);f.state.postMismatch=true;await reject(()=>m.execute(k,v,a));await reject(()=>m.write("attendance_set"));yes(m.store.inspect().business.writes===0);f.state.postMismatch=false;yes((await m.execute(k,v,a)).status==="committed")}],
 ["transaction failure, idempotent replay and duplicate source",async()=>{const f=fixture(),m=f.mount(),k="bonus_pay",v=(await m.preview(k)).data,a=await m.prepare(k,v);await m.approve(a);f.state.fail=true;await reject(()=>m.execute(k,v,a));yes(m.store.inspect().business.writes===0);f.state.fail=false;yes((await m.execute(k,v,a)).status==="committed");yes((await m.execute(k,v,a)).replayed);const a2=await m.prepare(k,v,"other");await m.approve(a2);await reject(()=>m.execute(k,v,a2,"other"));yes(m.store.inspect().business.writes===1)}],
 ["preview projection must authorize the entire plan",async()=>{const f=fixture(),m=f.mount();f.state.project="omit";await reject(()=>m.preview("bonus_pay"));f.state.project="extra";await reject(()=>m.preview("pressing_finalize"));yes(f.state.postCalls===0)}]
 ];
}
export { factoryCases };
