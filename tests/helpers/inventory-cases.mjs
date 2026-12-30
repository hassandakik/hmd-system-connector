import { createPhase7Inventory, ERP_COMMIT } from "../../src/inventory/index.mjs";
import { requestFor, verifyEffect } from "../../src/inventory/contracts.mjs";
import { buildMcpRegistry } from "../../src/mcp/registry.mjs";
import { createOperationService } from "../../src/security/operations.mjs";
import { createMemoryStore } from "./security-memory-store.mjs";
import { createErpSecurityPorts } from "../../src/security/erp-ports.mjs";

function inventoryCases(){
 const yes=(v,m="assertion failed")=>{if(!v)throw Error(m)};
 const reject=async fn=>{let denied=false;try{await fn()}catch{denied=true}yes(denied,"expected denial")};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const actor={employeeId:"staff",authEpoch:"a1",enrollmentEpoch:"e1",clientId:"client",familyId:"family",resource:"https://test.invalid/mcp"};
 const approver={...actor,employeeId:"owner"};
 const date="2026-12-14",reason="Synthetic test";
 const requests={
  tracking_read:{containerId:31},stock_read:{stockItemId:11,locationId:2},offload_charges_read:{containerId:31},
  tracking_update:{containerId:31,expectedRevision:"rev-1",patch:{eta:"2027-01-10",transporter:"Synthetic transport"}},
  stock_transfer:{sourceLocationId:2,destinationLocationId:3,businessDate:date,items:[{stockItemId:11,quantity:"3.000"}],reason},
  stock_adjust:{stockItemId:11,locationId:2,direction:"add",quantity:"2.000",businessDate:date,reason},
  container_offload:{containerId:31,locationId:2,businessDate:date,currency:"USD",duties:"2.00",dutiesAccountId:21,transportFees:"0",officeCharges:"0",transferCharges:"0",additionalCharges:[],reason},
  offload_reverse:{containerId:31,offloadId:42,businessDate:date,reason},
  transfer_reverse:{voucherId:72,businessDate:date,reason},
  adjustment_reverse:{voucherId:73,businessDate:date,reason}
 };
 const tracking={companyId:7,containerId:31,revision:"rev-1",status:"OTW",eta:"2027-01-01",transporter:"Old",trackingLocation:"Port"};
 const stock=(locationId,beforeQuantity,afterQuantity,beforeValue,afterValue)=>({stockItemId:11,locationId,beforeQuantity,afterQuantity,beforeValue,afterValue});
 const original=(locationId,quantityDelta,valueDelta)=>({stockItemId:11,locationId,quantityDelta,valueDelta});
 const journal=amount=>[{voucherKey:"j1",accountId:20,side:"debit",amount},{voucherKey:"j1",accountId:21,side:"credit",amount}];
 const retire=voucherId=>({voucherId,revision:"posted-1"});
 const effect=(key)=>{
  const e={companyId:7,revision:"r1",sourceRevision:"source-1",stock:[],originalStock:[],journals:[],retirements:[],originalRetirements:[]};
  if(key==="stock_transfer")e.stock=[stock(2,"10","7","100","70"),stock(3,"2","5","20","50")];
  if(key==="stock_adjust"){e.stock=[stock(2,"10","12","100","120")];e.journals=journal("20.00")}
  if(key==="container_offload"){e.stock=[stock(2,"10","14","100","142")];e.journals=journal("42.00")}
  if(key==="offload_reverse"){e.stock=[stock(2,"14","10","142","100")];e.originalStock=[original(2,"4","42")];e.retirements=[retire(71)];e.originalRetirements=[retire(71)]}
  if(key==="transfer_reverse"){e.stock=[stock(2,"7","10","70","100"),stock(3,"5","2","50","20")];e.originalStock=[original(2,"-3","-30"),original(3,"3","30")];e.retirements=[retire(72)];e.originalRetirements=[retire(72)]}
  if(key==="adjustment_reverse"){e.stock=[stock(2,"12","10","120","100")];e.originalStock=[original(2,"2","20")];e.retirements=[retire(73)];e.originalRetirements=[retire(73)]}
  return e;
 };
 function fixture(selected=Object.keys(requests)){
  const state={now:1000,allowed:true,member:true,field:true,approver:true,action:true,guard:true,subject:actor,revision:"r1",blocked:false,corrupt:null,partial:false,leak:false,fail:false,postCalls:0,trackingStatus:"OTW"};
  const hashes=new Map();let seq=0;const crypto={randomToken:()=>("r"+(++seq)).padEnd(43,"x"),sha256:v=>{if(!hashes.has(v))hashes.set(v,("h"+(++seq)).padEnd(43,"x"));return hashes.get(v)},equal:(a,b)=>a===b};
  const clock={now:()=>state.now},store=createMemoryStore();
  const bind=key=>{
   const b={key,reviewId:"review-1",authorize:async(ctx,a,c,r)=>state.allowed&&a.employeeId==="staff"&&c===7};
   if(key==="tracking_read")return {...b,read:async()=>({...tracking})};
   if(key==="stock_read")return {...b,read:async()=>({companyId:7,stockItemId:11,locationId:2,revision:"rev-1",quantity:"10.000",value:"100.00"})};
   if(key==="offload_charges_read")return {...b,read:async()=>({companyId:7,containerId:31,revision:"rev-1",currency:"USD",duties:"2.00",totalCharges:"2.00"})};
   if(key==="tracking_update")return {...b,readTracking:async ctx=>ctx.tracking??tracking,updateTrackingTx:async(ctx,a,c,r)=>{ctx.writes++;ctx.tracking={...(ctx.tracking??tracking),...r.patch,status:state.trackingStatus,revision:"rev-2"};return {receiptId:"tracking-receipt",tracking:ctx.tracking}}};
   return {...b,plan:async(ctx,a,c,r)=>{
    if(state.blocked)return {status:"blocked",code:"dependent_movements"};
    const e=effect(key);e.revision=state.revision;if(state.corrupt)state.corrupt(e);
    return {status:"ready",effect:e};
   },applyTx:async(ctx,a,c,p,idem)=>{
    yes(c===7&&p.companyId===7&&p.operation===key);state.postCalls++;
    if(ctx[key])throw Error("synthetic natural key already applied");
    ctx[key]=true;ctx.writes++;if(state.fail)throw Error("synthetic failed transaction");
    return {receiptId:key+"-receipt"};
   }};
  };
  const config={environment:"isolated",productionEnabled:false,erpCommit:ERP_COMMIT,bindings:selected.map(bind),clock,crypto};
  function mount(){
   const layer=createPhase7Inventory(config),registry=buildMcpRegistry(layer.tools,"0.7.0");
   const canonical={
    readEmployee:async(_,id)=>({employeeId:id,active:true,authEpoch:"a1"}),connectorEnabled:async()=>true,verifyBrowserProof:async()=>null,allowConnectorAdmin:async()=>false,
    resolveCompanyContext:async(_,id,c)=>state.member&&c===7?{employeeId:id,companyId:c,active:true,role:"Staff"}:null,
    allowResourceAction:async()=>state.action,allowRecordScope:async()=>true,allowInputFields:async()=>state.field,allowOperationalGuards:async()=>state.guard,
    allowSensitiveApproval:async()=>state.approver,allowApprovalPreviewFields:async()=>state.field,
    projectAuthorizedRead:async(_,a,i,v)=>{if(state.leak)return {...v,password:"synthetic"};if(state.partial){if(i.operationId.endsWith(".preview"))return {status:v.status};const {value,...other}=v;return other}return v}
   };
   const ports=createErpSecurityPorts(canonical);
   const policy={...ports.policy,async allowOperation(ctx,a,i){return layer.checkApprovalIntent(a,i)&&await ports.policy.allowOperation(ctx,a,i)},async projectRead(ctx,a,i,v){return layer.checkProjection(i,v,await ports.policy.projectRead(ctx,a,i,v))}};
   const op=createOperationService({clock,crypto,registry:new Map(registry.operations.map(x=>[x.id,x])),policy,
    identityService:{assertEnabled:async()=>{},verifyBrowser:async()=>approver,active:async()=>approver},oauth:{authenticate:async(_,token)=>{if(token!=="token")throw Error("denied");return state.subject},validateActor:async(_,a)=>a},run:(_,fn)=>store.transaction(fn),ttl:{approvalMs:900000},allowSelfApproval:false});
   const call=(name,args)=>registry.call(op,"token","hmd_inventory_"+name,args);
   const read=(k,r=requests[k],c=7)=>call(k,{companyId:c,input:r});
   const edit=(r=requests.tracking_update,key="tracking-1")=>call("tracking_update",{companyId:7,input:r,idempotencyKey:key});
   const preview=(k,r=requests[k],c=7)=>call(k+"_preview",{companyId:c,input:r});
   const prepare=(k,v,key=k+"-1")=>call(k+"_prepare",{companyId:7,input:{previewId:v.previewId,plan:v.plan},idempotencyKey:key});
   const execute=(k,v,a,key=k+"-1")=>call(k+"_execute",{companyId:7,input:{previewId:v.previewId,plan:v.plan},idempotencyKey:key,approvalId:a.approvalId});
   const approve=async a=>{const view=await op.reviewApproval(a.approvalId,"proof");yes(view.fingerprint===a.fingerprint);await op.decideApproval({approvalId:a.approvalId,fingerprint:a.fingerprint,decision:"approve"},"proof")};
   return {layer,registry,read,edit,preview,prepare,execute,approve,store};
  }
  return {state,config,mount};
 }
 const sensitive=Object.keys(requests).filter(x=>x.endsWith("reverse")||["stock_transfer","stock_adjust","container_offload"].includes(x));
 return [
 ["empty configuration has no tools; full isolated catalog has 22 conditional tools",()=>{yes(fixture([]).mount().registry.toolCount===0);const m=fixture().mount();yes(m.registry.toolCount===22);yes(m.registry.operations.filter(x=>x.risk==="sensitive").length===6);yes(m.registry.operations.filter(x=>x.risk==="write").length===1)}],
 ["reject production, stale ERP pin, duplicate and unknown binding",async()=>{for(const patch of [{productionEnabled:true},{erpCommit:"stale"},{bindings:[{key:"unknown"}]}]){const f=fixture();await reject(()=>createPhase7Inventory({...f.config,...patch}))}const f=fixture();await reject(()=>createPhase7Inventory({...f.config,bindings:[f.config.bindings[0],f.config.bindings[0]]}))}],
 ["reads are scoped and preserve canonical field projection",async()=>{const f=fixture(),m=f.mount();let v=await m.read("tracking_read");yes(v.data.containerId===31&&v.data.eta==="2027-01-01");f.state.partial=true;v=await m.read("stock_read");yes(v.data.quantity==="10.000"&&!Object.hasOwn(v.data,"value"));f.state.leak=true;await reject(()=>m.read("stock_read"));yes(m.store.inspect().business.writes===0)}],
 ["wrong company, foreign record and missing permissions deny reads",async()=>{const f=fixture(),m=f.mount();await reject(()=>m.read("tracking_read",requests.tracking_read,8));await reject(()=>m.read("tracking_read",{containerId:32}));f.state.member=false;await reject(()=>m.read("stock_read"));f.state.member=true;f.state.allowed=false;await reject(()=>m.read("stock_read"))}],
 ["ordinary tracking edit needs no approval, validates exact patch, and replays",async()=>{const f=fixture(),m=f.mount();const a=await m.edit();yes(a.status==="committed"&&!a.replayed);yes(m.store.inspect().business.tracking.eta==="2027-01-10");yes((await m.edit()).replayed&&m.store.inspect().business.writes===1);await reject(()=>m.edit(requests.tracking_update,"tracking-2"))}],
 ["tracking forbids status/offload/fee injection, invalid dates and empty patch",async()=>{const f=fixture(),m=f.mount();for(const patch of [{status:"OFFLOADED"},{offloadDate:date},{dutyFee:"1.00"},{transportFee:"1.00"},{eta:"2026-02-30"},{},{trackingLink:"https://example.invalid"}])await reject(()=>m.edit({...requests.tracking_update,patch}));yes(m.store.inspect().business.writes===0)}],
 ["tracking status mutation and stale revision roll back",async()=>{const f=fixture(),m=f.mount();f.state.trackingStatus="OFFLOADED";await reject(()=>m.edit());yes(m.store.inspect().business.writes===0);f.state.trackingStatus="OTW";await reject(()=>m.edit({...requests.tracking_update,expectedRevision:"stale"}));yes(m.store.inspect().business.writes===0)}],
 ["transfer rejects same location, duplicate items, negative/over-precision quantities and overrides",async()=>{for(const patch of [{destinationLocationId:2},{items:[...requests.stock_transfer.items,...requests.stock_transfer.items]},{items:[{stockItemId:11,quantity:"-1"}]},{items:[{stockItemId:11,quantity:"0.0001"}]},{allowNegativeInventory:true}])await reject(()=>requestFor("stock_transfer",{...requests.stock_transfer,...patch}))}],
 ["transfer checks quantity conservation, value conservation and stock shortage",async()=>{for(const mutate of [e=>e.stock[1].afterQuantity="6",e=>e.stock[1].afterValue="49",e=>e.stock[0].afterQuantity="-1",e=>e.stock[1].locationId=4,e=>e.companyId=8]){const e=effect("stock_transfer");mutate(e);await reject(()=>verifyEffect("stock_transfer",e,7,requests.stock_transfer))}}],
 ["adjustment rejects valuation override, wrong item, quantity or direction",async()=>{await reject(()=>requestFor("stock_adjust",{...requests.stock_adjust,rate:"12"}));for(const mutate of [e=>e.stock[0].stockItemId=12,e=>e.stock[0].afterQuantity="11",e=>e.stock[0].afterValue="90"]){const e=effect("stock_adjust");mutate(e);await reject(()=>verifyEffect("stock_adjust",e,7,requests.stock_adjust))}}],
 ["offload validates charges, account presence, location, USD and no replacement",async()=>{for(const patch of [{dutiesAccountId:undefined},{duties:"-1"},{transportFees:"1"},{currency:"ZMW"},{mode:"replace-only"}]){const r={...requests.container_offload,...patch};if(r.dutiesAccountId===undefined)delete r.dutiesAccountId;await reject(()=>requestFor("container_offload",r))}const e=effect("container_offload");e.stock[0].locationId=3;await reject(()=>verifyEffect("container_offload",e,7,requests.container_offload))}],
 ["journal must balance; nonzero inventory value must have financial evidence",async()=>{for(const mutate of [e=>e.journals[1].amount="19.99",e=>e.journals=[],e=>e.journals[0].amount="0"]){const e=effect("stock_adjust");mutate(e);await reject(()=>verifyEffect("stock_adjust",e,7,requests.stock_adjust))}}],
 ["reversals require exact original movement quantity, value and voucher identity",async()=>{for(const k of ["offload_reverse","transfer_reverse","adjustment_reverse"]){yes(verifyEffect(k,effect(k),7,requests[k]).companyId===7);for(const mutate of [e=>e.originalStock[0].valueDelta="999",e=>e.originalStock[0].quantityDelta="0",e=>e.originalRetirements[0].revision="different",e=>e.stock[0].afterQuantity="-1"]){const e=effect(k);mutate(e);await reject(()=>verifyEffect(k,e,7,requests[k]))}}}],
 ["blocked dependent movements return no approval reference; previews post nothing",async()=>{const f=fixture(),m=f.mount();f.state.blocked=true;const blocked=(await m.preview("offload_reverse")).data;yes(blocked.status==="blocked"&&!Object.hasOwn(blocked,"previewId"));f.state.blocked=false;for(const k of sensitive){const v=(await m.preview(k)).data;yes(v.status==="ready"&&v.plan.operation===k)}yes(m.store.inspect().business.writes===0)}],
 ["all six sensitive operations require approval and post exact plan",async()=>{const f=fixture(),m=f.mount();for(const k of sensitive){const v=(await m.preview(k)).data;await reject(()=>m.execute(k,v,{approvalId:"q".repeat(43)}));const a=await m.prepare(k,v);await m.approve(a);const r=await m.execute(k,v,a);yes(r.status==="committed"&&!r.replayed)}yes(m.store.inspect().business.writes===6)}],
 ["forged or modified preview and cross-operation substitution denied",async()=>{const f=fixture(),m=f.mount(),v=(await m.preview("stock_transfer")).data;await reject(()=>m.prepare("stock_transfer",{...v,previewId:"q".repeat(43)}));const changed=clone(v);changed.plan.effect.revision="r2";await reject(()=>m.prepare("stock_transfer",changed));await reject(()=>m.prepare("offload_reverse",v));yes(f.state.postCalls===0)}],
 ["changed state, permissions, actor identity and expiry deny approval or posting",async()=>{const f=fixture(),m=f.mount(),k="stock_adjust",v=(await m.preview(k)).data,a=await m.prepare(k,v);await m.approve(a);f.state.revision="r2";await reject(()=>m.execute(k,v,a));f.state.revision="r1";f.state.allowed=false;await reject(()=>m.execute(k,v,a));f.state.allowed=true;f.state.field=false;await reject(()=>m.execute(k,v,a));f.state.field=true;f.state.subject={...actor,familyId:"other"};await reject(()=>m.execute(k,v,a));f.state.subject=actor;f.state.now=v.expiresAt;await reject(()=>m.execute(k,v,a));yes(f.state.postCalls===0)}],
 ["canonical projection refuses incomplete or augmented exact preview",async()=>{const f=fixture(),m=f.mount();f.state.partial=true;await reject(()=>m.preview("stock_adjust"));f.state.partial=false;f.state.leak=true;await reject(()=>m.preview("stock_adjust"))}],
 ["approved transaction rollback, retry and duplicate natural-key rejection",async()=>{const f=fixture(),m=f.mount(),k="stock_transfer",v=(await m.preview(k)).data,a=await m.prepare(k,v);await m.approve(a);f.state.fail=true;await reject(()=>m.execute(k,v,a));yes(m.store.inspect().business.writes===0);f.state.fail=false;yes((await m.execute(k,v,a)).status==="committed");yes((await m.execute(k,v,a)).replayed);const a2=await m.prepare(k,v,"different-key");await m.approve(a2);await reject(()=>m.execute(k,v,a2,"different-key"));yes(m.store.inspect().business.writes===1)}],
 ["approver permission revocation and missing action permission deny posting",async()=>{const f=fixture(),m=f.mount(),k="container_offload",v=(await m.preview(k)).data,a=await m.prepare(k,v);await m.approve(a);f.state.approver=false;await reject(()=>m.execute(k,v,a));f.state.approver=true;f.state.action=false;await reject(()=>m.execute(k,v,a));yes(f.state.postCalls===0)}]
 ];
}
export { inventoryCases };
