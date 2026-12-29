import { createPhase10Remaining, ERP_COMMIT } from "../../src/remaining/index.mjs";
import { requestFor, readResult, verifyEffect } from "../../src/remaining/contracts.mjs";
import { buildMcpRegistry } from "../../src/mcp/registry.mjs";
import { buildOperationRegistry } from "../../src/security/primitives.mjs";
import { createOperationService } from "../../src/security/operations.mjs";
import { createMemoryStore } from "./security-memory-store.mjs";
import { createErpSecurityPorts } from "../../src/security/erp-ports.mjs";

function remainingCases(){
 const yes=(v,m="assertion failed")=>{if(!v)throw Error(m)};
 const reject=async fn=>{let denied=false;try{await fn()}catch{denied=true}yes(denied,"expected denial")};
 const clone=x=>JSON.parse(JSON.stringify(x));
 const actor={employeeId:"staff",authEpoch:"a1",enrollmentEpoch:"e1",clientId:"client",familyId:"family",resource:"https://test.invalid/mcp"};
 const approver={...actor,employeeId:"owner"};
 const date="2026-12-14",reason="Synthetic fixture",rev="rev-1",proof="p".repeat(43);
 const common={companyId:7,revision:rev},periodRevision="period-1";
 const saleReq={locationId:2,shiftId:3,clientReference:"sale-1",currency:"USD",paymentAccountKind:"ledger",paymentAccountId:20,reason};
 const draftFields={locationId:2,items:[{stockItemId:11,quantity:"2",rate:"10",amount:"20"}],notes:"",total:"20"};
 const r={
 retail_item:{variantId:11,locationId:2},retail_sale:{saleId:21,locationId:2},pos_draft:{draftId:31,locationId:2},stock_count:{sessionId:41,locationId:2},
 rental_unit:{unitId:51,asOf:date},rental_payment:{paymentId:61},employee:{employeeId:71},customer:{partyId:81},supplier:{partyId:82},user_permissions:{userId:"member"},company:{},
 draft_create:{...draftFields,clientReference:"draft-1"},draft_update:{...draftFields,draftId:31,expectedRevision:rev},rental_note:{contractId:52,expectedRevision:rev,notes:"Verified note"},employee_department:{employeeId:71,expectedRevision:rev,department:"Operations"},
 retail_sale_post:{...saleReq,items:[{variantId:11,quantity:"2"}]},erp_pos_post:{...saleReq,items:[{stockItemId:11,quantity:"2"}]},
 retail_return:{saleId:21,locationId:2,shiftId:3,expectedRevision:rev,clientReference:"return-1",currency:"USD",items:[{saleItemId:22,quantity:"1"}],reason},
 draft_delete:{draftId:31,locationId:2,expectedRevision:rev,reason},count_finalize:{sessionId:41,locationId:2,expectedRevision:rev,countEvidenceId:proof,reason},
 rental_receive:{contractId:52,unitId:51,ledgerRowId:53,accountId:20,paymentDate:date,expectedRevision:rev,clientReference:"rent-1",currency:"USD",amount:"50",reason},
 rental_reverse:{paymentId:61,expectedRevision:rev,reason},customer_retire:{partyId:81,expectedRevision:rev,reason},supplier_retire:{partyId:82,expectedRevision:rev,reason},
 permission_revoke:{userId:"member",expectedRevision:rev,remove:["inventory.cost.view"],reason}
 };
 const reads=["retail_item","retail_sale","pos_draft","stock_count","rental_unit","rental_payment","employee","customer","supplier","user_permissions","company"];
 const writes=["draft_create","draft_update","rental_note","employee_department"];
 const sensitive=Object.keys(r).filter(k=>!reads.includes(k)&&!writes.includes(k));
 const j=(voucherKey,accountId,side,amount,accountKind="ledger")=>({voucherKey,accountKind,accountId,side,amount});
 const pair=(key,dr,cr,amount)=>[j(key,dr,"debit",amount),j(key,cr,"credit",amount)];
 const tender=(amount)=>({accountKind:"ledger",accountId:20,paymentKind:"cash",amount});
 const payment=()=>({...common,module:"properties",paymentId:61,contractId:52,unitId:51,ledgerRowId:53,accountId:20,paymentDate:date,currency:"USD",amount:"50",status:"POSTED",voucherId:62});
 function read(k){
  switch(k){
   case "retail_item":return {...common,variantId:11,locationId:2,productId:12,sku:"SKU-11",currency:"USD",availableQuantity:"10",unitPrice:"10",active:true};
   case "retail_sale":return {...common,saleId:21,locationId:2,shiftId:3,currency:"USD",status:"completed",total:"20",refunded:"0",lines:[{saleItemId:22,variantId:11,soldQuantity:"2",returnedQuantity:"0",paidAmount:"20",refundedAmount:"0",cost:"12",returnedCost:"0"}]};
   case "pos_draft":return {...common,...draftFields,draftId:31,ownerId:"staff",status:"draft"};
   case "stock_count":return {...common,sessionId:41,locationId:2,status:"review",lines:[{lineId:42,variantId:11,expectedQuantity:"10",countedQuantity:"9"}]};
   case "rental_unit":return {...common,module:"properties",unitId:51,contractId:52,asOf:date,currency:"USD",status:"ACTIVE",expected:"100",postedPaid:"50",scheduled:"0",outstanding:"50",notes:""};
   case "rental_payment":return payment();
   case "employee":return {...common,employeeId:71,code:"E-71",department:"Sales",active:true,employeeType:"Employee"};
   case "customer":return {...common,partyId:81,code:"C-81",name:"Synthetic customer",active:true,owned:true};
   case "supplier":return {...common,partyId:82,code:"S-82",name:"Synthetic supplier",active:true,owned:false};
   case "user_permissions":return {...common,userId:"member",role:"Manager",active:true,permissions:["inventory.cost.view","reports.builder.use"]};
   case "company":return {...common,name:"Synthetic company",companyType:"retail",active:true};
  }
 }
 function effect(k,input=r[k]){
  const base={...common,sourceKey:k+"-source"};
  switch(k){
   case "draft_create":return {...base,...draftFields,sourceKey:"draft:7:"+input.clientReference,ownerId:"staff",status:"draft",stockDigest:"stock-1",ledgerDigest:"ledger-1"};
   case "draft_update":return {...base,...draftFields,sourceKey:"draft-edit:7:31:"+rev,draftId:31,ownerId:"staff",status:"draft",stockDigest:"stock-1",ledgerDigest:"ledger-1"};
   case "rental_note":return {...base,sourceKey:"rental-note:7:52:"+rev,module:"properties",contractId:52,notes:input.notes,ledgerDigest:"ledger-1"};
   case "employee_department":return {...base,sourceKey:"employee-dept:7:71:"+rev,employeeId:71,department:input.department,payrollDigest:"payroll-1",accessDigest:"access-1"};
   case "retail_sale_post":case "erp_pos_post":return {...base,sourceKey:k+":7:"+input.clientReference,locationId:2,shiftId:3,operatorId:"staff",currency:"USD",subtotal:"20",discount:"0",tax:"0",total:"20",totalCost:"12",tender:tender("20"),shiftOpen:true,stockOverride:false,costVerified:true,ordinaryStock:true,revenueAccountId:21,cogsAccountId:22,inventoryAccountId:23,periodRevision,journals:[...pair("sale",20,21,"20"),...pair("cost",22,23,"12")],lines:[{[k==="retail_sale_post"?"variantId":"stockItemId"]:11,quantity:"2",unitPrice:"10",gross:"20",discount:"0",net:"20",cost:"12",beforeQuantity:"10",afterQuantity:"8"}]};
   case "retail_return":return {...base,sourceKey:"retail-return:7:21:"+input.clientReference,saleId:21,locationId:2,shiftId:3,operatorId:"staff",currency:"USD",totalRefund:"10",totalRestoredCost:"6",taxRefund:"0",tender:tender("10"),originalTender:tender("20"),previousTenderRefunded:"0",shiftOpen:true,costVerified:true,ordinaryStock:true,revenueAccountId:21,cogsAccountId:22,inventoryAccountId:23,periodRevision,journals:[...pair("refund",21,20,"10"),...pair("cost",23,22,"6")],lines:[{saleItemId:22,variantId:11,quantity:"1",soldQuantity:"2",previouslyReturned:"0",originalPaid:"20",previouslyRefunded:"0",originalCost:"12",previouslyReturnedCost:"0",refundAmount:"10",restoredCost:"6",beforeQuantity:"8",afterQuantity:"9"}]};
   case "draft_delete":return {...base,sourceKey:"draft-delete:7:31:"+rev,draftId:31,locationId:2,ownerId:"staff",before:"draft",after:"deleted",stockDigest:"stock-1",ledgerDigest:"ledger-1"};
   case "count_finalize":return {...base,sourceKey:"stock-count:7:41",sessionId:41,locationId:2,countEvidenceId:proof,before:"review",after:"finalized",costVerified:true,ordinaryStock:true,inventoryAccountId:23,varianceAccountId:24,periodRevision,lines:[{lineId:42,variantId:11,expectedQuantity:"10",countedQuantity:"9",liveBefore:"10",afterQuantity:"9",beforeValue:"60",afterValue:"54",movementDelta:"-1"}],journals:pair("count",24,23,"6")};
   case "rental_receive":return {...base,sourceKey:"rental-receipt:7:"+input.clientReference,module:"properties",contractId:52,unitId:51,ledgerRowId:53,accountId:20,paymentDate:date,currency:"USD",amount:"50",beforePaid:"0",afterPaid:"50",expected:"100",periodRevision,companyBusinessDate:date,incomeAccountId:25,after:"POSTED",linkedTransfer:false,journals:pair("rent",20,25,"50")};
   case "rental_reverse":return {...base,sourceKey:"rental-reverse:7:61",module:"properties",original:payment(),beforePaid:"50",afterPaid:"0",retiredVoucherId:62,originalVoucherRevision:"v-1",originalJournals:pair("rent",20,25,"50"),incomeAccountId:25,groupSize:1,periodRevision,linkedTransfer:false,after:"retired"};
   case "customer_retire":case "supplier_retire":return {...base,sourceKey:k+":7:"+input.partyId+":"+rev,partyId:input.partyId,owned:true,before:"active",after:"retired",balance:"0",dependentRecords:0,ledgerDigest:"ledger-1"};
   case "permission_revoke":return {...base,sourceKey:"perm-revoke:7:member:"+rev,userId:"member",role:"Manager",before:["inventory.cost.view","reports.builder.use"],after:["reports.builder.use"],protectedMember:false,beforeEpoch:"e1",afterEpoch:"e2",sessionsInvalidated:true};
  }
 }
 function fixture(selected=Object.keys(r)){
  const state={now:Date.parse(date+"T10:00:00Z"),member:true,field:true,action:true,guard:true,allowed:true,approver:true,subject:actor,blocked:false,mutate:null,mutateRead:null,postMismatch:false,fail:false,postCalls:0,project:"same",evidence:true};
  const hashes=new Map();let seq=0;const crypto={randomToken:()=>("r"+(++seq)).padEnd(43,"x"),sha256:v=>{if(!hashes.has(v))hashes.set(v,("h"+(++seq)).padEnd(43,"x"));return hashes.get(v)},equal:(a,b)=>a===b};
  const clock={now:()=>state.now},store=createMemoryStore();
  const bindings=selected.map(key=>{
   const b={key,reviewId:"review-1",authorize:async(ctx,a,c,req)=>state.allowed&&a.employeeId==="staff"&&c===7};
   if(reads.includes(key))return {...b,read:async()=>{const v=clone(read(key));if(state.mutateRead)state.mutateRead(v);return v}};
   return {...b,...(key==="count_finalize"?{verifyPhysicalCount:async(ctx,a,c,req)=>state.evidence&&a.employeeId==="staff"&&c===7&&req.countEvidenceId===proof}:{}),
    plan:async(ctx,a,c,req)=>{if(state.blocked)return {status:"blocked",code:"closed_period"};const e=clone(effect(key,req));if(state.mutate)state.mutate(e);return {status:"ready",effect:e}},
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
   const layer=createPhase10Remaining(config),registry=buildMcpRegistry(layer.tools,"0.10.0");
   const canonical={
    readEmployee:async(_,id)=>({employeeId:id,active:true,authEpoch:"a1"}),connectorEnabled:async()=>true,verifyBrowserProof:async()=>null,allowConnectorAdmin:async()=>false,
    resolveCompanyContext:async(_,id,c)=>state.member&&c===7?{employeeId:id,companyId:c,active:true,role:"Staff"}:null,
    allowResourceAction:async()=>state.action,allowRecordScope:async()=>true,allowInputFields:async()=>state.field,allowOperationalGuards:async()=>state.guard,
    allowSensitiveApproval:async()=>state.approver,allowApprovalPreviewFields:async()=>state.field,
    projectAuthorizedRead:async(_,a,i,v)=>state.project==="same"?v:state.project==="omit"?{status:v.status??"redacted"}:{...v,unexpected:"not permitted"}
   };
   const ports=createErpSecurityPorts(canonical);
   const policy={...ports.policy,async allowOperation(ctx,a,i){return layer.checkApprovalIntent(a,i)&&await ports.policy.allowOperation(ctx,a,i)},async projectRead(ctx,a,i,v){return layer.checkProjection(i,v,await ports.policy.projectRead(ctx,a,i,v))}};
   const op=createOperationService({clock,crypto,registry:buildOperationRegistry(registry.operations),policy,
    identityService:{assertEnabled:async()=>{},verifyBrowser:async()=>approver,active:async()=>approver},oauth:{authenticate:async(_,token)=>{if(token!=="token")throw Error("denied");return state.subject},validateActor:async(_,a)=>a},run:(_,fn)=>store.transaction(fn),ttl:{approvalMs:900000},allowSelfApproval:false});
   const call=(name,args)=>registry.call(op,"token","hmd_remaining_"+name,args);
   const read=(k,req=r[k],c=7)=>call(k,{companyId:c,input:req});
   const write=(k,req=r[k],key=k+"-1")=>call(k,{companyId:7,input:req,idempotencyKey:key});
   const preview=(k,req=r[k],c=7)=>call(k+"_preview",{companyId:c,input:req});
   const prepare=(k,v,key=k+"-1")=>call(k+"_prepare",{companyId:7,input:{previewId:v.previewId,plan:v.plan},idempotencyKey:key});
   const execute=(k,v,a,key=k+"-1")=>call(k+"_execute",{companyId:7,input:{previewId:v.previewId,plan:v.plan},idempotencyKey:key,approvalId:a.approvalId});
   const approve=async a=>{const view=await op.reviewApproval(a.approvalId,"proof");yes(view.fingerprint===a.fingerprint);await op.decideApproval({approvalId:a.approvalId,fingerprint:a.fingerprint,decision:"approve"},"proof")};
   return {layer,registry,read,write,preview,prepare,execute,approve,store};
  }
  return {state,config,mount};
 }
 async function mutations(key,mutators){for(const mutate of mutators){const e=clone(effect(key));mutate(e);await reject(()=>verifyEffect(key,e,7,r[key],actor))}}
 return [
 ["empty config, 25 contracts, 45 MCP definitions and real security registry risk checks",()=>{yes(fixture([]).mount().registry.toolCount===0);const m=fixture().mount();yes(m.registry.toolCount===45);yes(sensitive.length===10&&reads.length===11&&writes.length===4);yes(m.registry.operations.filter(x=>x.risk==="sensitive").length===10);yes(m.registry.operations.filter(x=>x.risk==="write").length===4)}],
 ["production, stale pin, unknown/duplicate binding and missing count evidence port denied",async()=>{for(const patch of [{productionEnabled:true},{erpCommit:"wrong"},{bindings:[{key:"unknown"}]}]){const f=fixture();await reject(()=>createPhase10Remaining({...f.config,...patch}))}const f=fixture();await reject(()=>createPhase10Remaining({...f.config,bindings:[f.config.bindings[0],f.config.bindings[0]]}));const b=fixture(["count_finalize"]);delete b.config.bindings[0].verifyPhysicalCount;await reject(()=>createPhase10Remaining(b.config))}],
 ["all eleven read contracts scoped and nonmutating",async()=>{const f=fixture(),m=f.mount();for(const k of reads)yes((await m.read(k)).data.companyId===7,k);yes(m.store.inspect().business.writes===0)}],
 ["cross-company, wrong target, missing permission, altered projection and unexpected fields denied",async()=>{const f=fixture(),m=f.mount();await reject(()=>m.read("retail_item",r.retail_item,8));await reject(()=>m.read("retail_sale",{...r.retail_sale,saleId:99}));f.state.member=false;await reject(()=>m.read("employee"));f.state.member=true;f.state.project="omit";await reject(()=>m.read("rental_unit"));f.state.project="extra";await reject(()=>m.read("user_permissions"));f.state.project="same";f.state.allowed=false;await reject(()=>m.read("supplier"))}],
 ["sales history preserves original/refunded totals, quantity and cost bounds",async()=>{for(const change of [v=>v.refunded="1",v=>v.lines[0].returnedQuantity="3",v=>v.lines[0].returnedCost="13",v=>v.lines[0].refundedAmount="21",v=>v.lines.push({...v.lines[0]})]){const v=read("retail_sale");change(v);await reject(()=>readResult("retail_sale",v,7,r.retail_sale))}}],
 ["accountless rent history is read only and never proves a cash receipt",async()=>{const p=payment();delete p.accountId;await reject(()=>readResult("rental_payment",p,7,r.rental_payment));p.status="HISTORICAL";await reject(()=>readResult("rental_payment",p,7,r.rental_payment));delete p.voucherId;yes(readResult("rental_payment",p,7,r.rental_payment).amount===p.amount);p.status="SCHEDULED";await reject(()=>readResult("rental_payment",p,7,r.rental_payment))}],
 ["rent balances exclude scheduled payments; posted payments require voucher evidence",async()=>{const v=read("rental_unit");v.scheduled="25";yes(readResult("rental_unit",v,7,r.rental_unit).outstanding==="50");v.outstanding="25";await reject(()=>readResult("rental_unit",v,7,r.rental_unit));const p=payment();delete p.voucherId;await reject(()=>readResult("rental_payment",p,7,r.rental_payment))}],
 ["employee and user reads reject sensitive data and unknown security permission",async()=>{const f=fixture(),m=f.mount();f.state.mutateRead=v=>v.salary="1000";await reject(()=>m.read("employee"));f.state.mutateRead=v=>v.permissions.push("unknown.admin");await reject(()=>m.read("user_permissions"));f.state.mutateRead=v=>v.permissions.push(v.permissions[0]);await reject(()=>m.read("user_permissions"))}],
 ["draft exact line arithmetic, no stock/ledger side effects and ownership",async()=>{for(const p of [{...r.draft_create,total:"19"},{...r.draft_create,items:[{stockItemId:11,quantity:"-1",rate:"10",amount:"10"}]},{...r.draft_create,items:[...r.draft_create.items,...r.draft_create.items]}])await reject(()=>requestFor("draft_create",p));await mutations("draft_update",[e=>e.ownerId="other",e=>e.items[0].rate="11",e=>e.locationId=3,e=>e.revision="wrong"]);await mutations("draft_delete",[e=>e.before="posted",e=>e.ownerId="other"])}],
 ["all four ordinary writes commit without extra approval, exact replay does not repost",async()=>{const f=fixture(),m=f.mount();for(const k of writes){yes((await m.write(k)).status==="committed",k);yes((await m.write(k)).replayed,k)}yes(m.store.inspect().business.writes===4)}],
 ["rental notes and employee department do not accept financial, credential or role edits",async()=>{await reject(()=>requestFor("rental_note",{...r.rental_note,rent:"1"}));await reject(()=>requestFor("employee_department",{...r.employee_department,monthlySalary:"100"}));await reject(()=>requestFor("employee_department",{...r.employee_department,role:"Admin"}));await mutations("employee_department",[e=>e.department="Other",e=>e.payrollDigest="",e=>delete e.accessDigest])}],
 ["POS sale denies duplicate items, negative quantity, currency, client prices and overrides",async()=>{for(const p of [{...r.retail_sale_post,items:[...r.retail_sale_post.items,...r.retail_sale_post.items]},{...r.retail_sale_post,items:[{variantId:11,quantity:"0"}]},{...r.retail_sale_post,items:[{variantId:11,quantity:"1.0001"}]},{...r.retail_sale_post,currency:"EUR"},{...r.retail_sale_post,items:[{variantId:11,quantity:"2",unitPrice:"1"}]},{...r.retail_sale_post,allowNegativeInventory:true}])await reject(()=>requestFor("retail_sale_post",p))}],
 ["both sale paths conserve stock and exact canonical price, tender, ledger and COGS",async()=>{for(const k of ["retail_sale_post","erp_pos_post"]){yes(verifyEffect(k,effect(k),7,r[k],actor).total==="20");await mutations(k,[e=>e.shiftOpen=false,e=>e.stockOverride=true,e=>e.costVerified=false,e=>e.ordinaryStock=false,e=>e.lines[0].afterQuantity="9",e=>e.lines[0].gross="19",e=>e.lines[0].discount="1",e=>e.tax="1",e=>e.total="19",e=>e.tender.accountId=99,e=>e.journals[1].accountId=99,e=>e.journals[3].amount="11.99",e=>e.operatorId="other"])} }],
 ["return bounded by original sale, proportional cumulative cents and original tender",async()=>{yes(verifyEffect("retail_return",effect("retail_return"),7,r.retail_return,actor).totalRefund==="10");await mutations("retail_return",[e=>e.lines[0].previouslyReturned="2",e=>e.lines[0].refundAmount="11",e=>e.lines[0].restoredCost="7",e=>e.lines[0].afterQuantity="8",e=>e.tender.accountId=99,e=>e.originalTender.accountId=99,e=>e.previousTenderRefunded="11",e=>e.shiftOpen=false,e=>e.journals[0].accountId=99]);await reject(()=>requestFor("retail_return",{...r.retail_return,items:[{saleItemId:22,quantity:"1",restock:false}]}))}],
 ["partial return cumulative rounding assigns the exact final cent",async()=>{const p={...r.retail_return,items:[{saleItemId:22,quantity:"1"}]};const e=effect("retail_return");Object.assign(e.lines[0],{soldQuantity:"3",previouslyReturned:"2",originalPaid:"10",previouslyRefunded:"6.67",originalCost:"6",previouslyReturnedCost:"4",refundAmount:"3.33",restoredCost:"2"});e.totalRefund="3.33";e.totalRestoredCost="2";e.tender=tender("3.33");e.originalTender=tender("10");e.previousTenderRefunded="6.67";e.journals=[...pair("refund",21,20,"3.33"),...pair("cost",23,22,"2")];yes(verifyEffect("retail_return",e,7,p,actor).totalRefund==="3.33");e.lines[0].refundAmount="3.34";await reject(()=>verifyEffect("retail_return",e,7,p,actor))}],
 ["physical count evidence port required; exact live revision and valuation",async()=>{const f=fixture(),m=f.mount();f.state.evidence=false;await reject(()=>m.preview("count_finalize"));f.state.evidence=true;const v=(await m.preview("count_finalize")).data;const a=await m.prepare("count_finalize",v);await m.approve(a);f.state.evidence=false;await reject(()=>m.execute("count_finalize",v,a));yes(m.store.inspect().business.writes===0);await mutations("count_finalize",[e=>e.lines[0].liveBefore="11",e=>e.lines[0].movementDelta="0",e=>e.lines[0].afterValue="61",e=>e.lines.push({...e.lines[0]}),e=>e.journals[0].accountId=99,e=>e.ordinaryStock=false])}],
 ["rental receipt cannot overpay, schedule, cross-link or change account/period",async()=>{await mutations("rental_receive",[e=>e.expected="49",e=>e.afterPaid="49",e=>e.companyBusinessDate="2026-12-13",e=>e.linkedTransfer=true,e=>e.accountId=99,e=>e.journals[1].accountId=99,e=>e.periodRevision=""]);await reject(()=>requestFor("rental_receive",{...r.rental_receive,amount:"0"}))}],
 ["rental reversal requires single local posted payment, exact original voucher and paid delta",async()=>{await mutations("rental_reverse",[e=>e.original.status="SCHEDULED",e=>e.original.companyId=8,e=>e.groupSize=2,e=>e.retiredVoucherId=99,e=>e.beforePaid="49",e=>e.linkedTransfer=true,e=>e.originalJournals[0].amount="49",e=>e.originalVoucherRevision=""]) }],
 ["party retirement is owned, zero balance, no dependencies and no hard delete",async()=>{for(const k of ["customer_retire","supplier_retire"])await mutations(k,[e=>e.owned=false,e=>e.balance="-0.01",e=>e.dependentRecords=1,e=>e.after="deleted",e=>e.partyId=99])}],
 ["permission revoke is exact subset only, no self/protected admin, epoch and sessions invalidated",async()=>{await reject(()=>requestFor("permission_revoke",{...r.permission_revoke,remove:["security.permissions.manage"]}));await reject(()=>requestFor("permission_revoke",{...r.permission_revoke,remove:["unknown"]}));await mutations("permission_revoke",[e=>e.after.push("files.download"),e=>e.after=[],e=>e.role="Admin",e=>e.protectedMember=true,e=>e.afterEpoch=e.beforeEpoch,e=>e.sessionsInvalidated=false,e=>e.userId="staff"]);const p={...r.permission_revoke,userId:"staff"};const e={...effect("permission_revoke"),userId:"staff",sourceKey:"perm-revoke:7:staff:"+rev};await reject(()=>verifyEffect("permission_revoke",e,7,p,actor))}],
 ["blocked preview does not issue approval reference and ten sensitive previews do not write",async()=>{const f=fixture(),m=f.mount();f.state.blocked=true;const v=(await m.preview("retail_sale_post")).data;yes(v.status==="blocked"&&!Object.hasOwn(v,"previewId"));f.state.blocked=false;for(const k of sensitive)yes((await m.preview(k)).data.status==="ready",k);yes(m.store.inspect().business.writes===0)}],
 ["all ten sensitive operations require independent approval and exact posting",async()=>{const f=fixture(),m=f.mount();for(const k of sensitive){const v=(await m.preview(k)).data;await reject(()=>m.execute(k,v,{approvalId:"q".repeat(43)}));const a=await m.prepare(k,v);await m.approve(a);yes((await m.execute(k,v,a)).status==="committed",k)}yes(m.store.inspect().business.writes===10)}],
 ["forged preview, modified plan, cross-operation and changed identity denied",async()=>{const f=fixture(),m=f.mount(),k="retail_sale_post",v=(await m.preview(k)).data;await reject(()=>m.prepare(k,{...v,previewId:"q".repeat(43)}));const x=clone(v);x.plan.effect.total="21";await reject(()=>m.prepare(k,x));await reject(()=>m.prepare("erp_pos_post",v));f.state.subject={...actor,familyId:"other"};await reject(()=>m.prepare(k,v));yes(f.state.postCalls===0)}],
 ["changed canonical plan, permission, approval, period or expired preview denies execution",async()=>{const f=fixture(),m=f.mount(),k="rental_receive",v=(await m.preview(k)).data,a=await m.prepare(k,v);await m.approve(a);f.state.mutate=e=>e.periodRevision="period-2";await reject(()=>m.execute(k,v,a));f.state.mutate=null;for(const flag of ["field","guard","action","allowed","approver","member"]){f.state[flag]=false;await reject(()=>m.execute(k,v,a));f.state[flag]=true}f.state.now=v.expiresAt;await reject(()=>m.execute(k,v,a));yes(f.state.postCalls===0)}],
 ["post read-back mismatch and failure roll back both financial and ordinary writes",async()=>{const f=fixture(),m=f.mount(),k="retail_return",v=(await m.preview(k)).data,a=await m.prepare(k,v);await m.approve(a);f.state.postMismatch=true;await reject(()=>m.execute(k,v,a));await reject(()=>m.write("draft_create"));yes(m.store.inspect().business.writes===0);f.state.postMismatch=false;f.state.fail=true;await reject(()=>m.execute(k,v,a));yes(m.store.inspect().business.writes===0);f.state.fail=false;yes((await m.execute(k,v,a)).status==="committed")}],
 ["idempotent replay and duplicate natural identity prevent repeat payment",async()=>{const f=fixture(),m=f.mount(),k="rental_receive",v=(await m.preview(k)).data,a=await m.prepare(k,v);await m.approve(a);yes((await m.execute(k,v,a)).status==="committed");yes((await m.execute(k,v,a)).replayed);const a2=await m.prepare(k,v,"other");await m.approve(a2);await reject(()=>m.execute(k,v,a2,"other"));yes(m.store.inspect().business.writes===1)}],
 ["entire sensitive preview must be authorized",async()=>{const f=fixture(),m=f.mount();f.state.project="omit";await reject(()=>m.preview("permission_revoke"));f.state.project="extra";await reject(()=>m.preview("retail_sale_post"));yes(f.state.postCalls===0)}]
 ];
}
export { remainingCases };
