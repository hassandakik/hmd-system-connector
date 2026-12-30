import { createPhase6Purchasing, ERP_COMMIT } from "../../src/purchasing/index.mjs";
import { normalizePurchaseSheet, decodeCsvText } from "../../src/purchasing/rows.mjs";
import { buildMcpRegistry } from "../../src/mcp/registry.mjs";
import { createOperationService } from "../../src/security/operations.mjs";
import { createMemoryStore } from "./security-memory-store.mjs";
import { createErpSecurityPorts } from "../../src/security/erp-ports.mjs";

function purchasingCases(){
 const yes=v=>{if(!v)throw Error("assertion failed")};
 const equal=(a,b)=>yes(JSON.stringify(a)===JSON.stringify(b));
 const reject=async fn=>{let denied=false;try{await fn()}catch{denied=true}yes(denied)};
 const header=["PO_Number","Container_Number","Supplier_Code","Item_Barcode","Item_Name","Quantity","Rate","Currency","Freight","Discount"];
 const data=()=>[header.slice(),["PO1","CONT-1","SUP1","00042","Synthetic, item","2.500","1.2345","USD","1.00","0.10"],["PO2","CONT-1","SUP1","00043","Other","1","2","USD","",""]];
 const fileId="f".repeat(43),sha="s".repeat(43);
 const req={fileId,containerNumber:"CONT-1",supplierId:3,importDate:"2026-12-14",currency:"USD"};
 const actor={employeeId:"staff",authEpoch:"a1",enrollmentEpoch:"e1",clientId:"client",familyId:"family",resource:"https://test.invalid/mcp"};
 const approver={...actor,employeeId:"owner"};
 function fixture(){
  const state={now:1000,rows:data(),allowed:true,field:true,member:true,blocked:false,revision:"rev-1",receiptFail:false,badJournal:false,badAllocation:false,partialProjection:false,postCalls:0,authorizeCalls:0,wrongSource:false,subject:actor,missingMapping:false};
  const hashes=new Map();let seq=0;const crypto={randomToken:()=>("r"+(++seq)).padEnd(43,"x"),sha256:v=>{if(!hashes.has(v))hashes.set(v,("h"+(++seq)).padEnd(43,"x"));return hashes.get(v)},equal:(a,b)=>a===b};
  const clock={now:()=>state.now},store=createMemoryStore();
  const vault={environment:"isolated",get:async(a,c,f)=>{if(a.employeeId!=="staff"||c!==7||f!==fileId)throw Error("denied");return {ref:{fileId,sha256:state.wrongSource?"z".repeat(43):sha,size:4,mediaType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",expiresAt:901000},bytes:new Uint8Array([80,75,3,4])}}};
  const services={
   async authorizeImport(ctx,a,c,r){state.authorizeCalls++;return state.allowed&&a.employeeId==="staff"&&c===7&&r.supplierId===3},
   async decodeXlsx(ctx,bytes,limits){yes(bytes.length===4&&limits.maxExpandedBytes===8388608);return state.rows},
   async planPurchase(ctx,a,c,r,d,h){
    if(state.blocked)return {status:"blocked",issues:[{row:2,code:"unmapped"}]};
    return {status:"ready",supplierCode:d.supplierCode,mappings:(state.missingMapping?d.items.slice(0,1):d.items).map((x,i)=>({row:x.row,stockItemId:i+10,match:i?"alias":"code"})),
      orders:[{poNumber:"PO1",itemsTotal:"3.09",charges:{...d.charges,freight:state.badAllocation?"2.00":"1.00"},grandTotal:"3.99"},{poNumber:"PO2",itemsTotal:"2.00",charges:Object.fromEntries(Object.keys(d.charges).map(k=>[k,"0.00"])),grandTotal:"2.00"}],
      journal:[{voucherKey:"v1",accountId:20,side:"debit",amount:"5.99"},{voucherKey:"v1",accountId:21,side:"credit",amount:state.badJournal?"5.98":"5.99"}],effectRevision:state.revision};
   },
   async postAtomically(ctx,a,c,p,key){state.postCalls++;yes(c===7&&p.companyId===7&&a.employeeId==="staff");if(ctx.imported)throw Error("duplicate natural import key");ctx.imported=p.fileSha256;ctx.writes++;if(state.receiptFail)throw Error("failed after tentative write");return {receiptId:"purchase-1"}}
  };
  const config={environment:"isolated",productionEnabled:false,erpCommit:ERP_COMMIT,reviewId:"review-1",vault,clock,crypto,services};
  function mount(){
   const layer=createPhase6Purchasing(config),registry=buildMcpRegistry(layer.tools,"0.6.0");
   const canonical={readEmployee:async(_,id)=>({employeeId:id,active:true,authEpoch:"a1"}),connectorEnabled:async()=>true,verifyBrowserProof:async()=>null,allowConnectorAdmin:async()=>false,resolveCompanyContext:async(_,id,c)=>state.member&&c===7?{employeeId:id,companyId:c,active:true,role:"Staff"}:null,allowResourceAction:async()=>true,allowRecordScope:async()=>true,allowInputFields:async()=>state.field,allowOperationalGuards:async()=>true,allowSensitiveApproval:async()=>true,allowApprovalPreviewFields:async()=>state.field,projectAuthorizedRead:async(_,a,i,v)=>state.partialProjection?{status:v.status}:v};
   const ports=createErpSecurityPorts(canonical);
   const policy={...ports.policy,async allowOperation(ctx,a,i){return layer.checkApprovalIntent(a,i)&&await ports.policy.allowOperation(ctx,a,i)},async projectRead(ctx,a,i,v){return layer.checkProjection(i,v,await ports.policy.projectRead(ctx,a,i,v))}};
   const op=createOperationService({clock,crypto,registry:new Map(registry.operations.map(x=>[x.id,x])),policy,
    identityService:{assertEnabled:async()=>{},verifyBrowser:async()=>approver,active:async()=>approver},
    oauth:{authenticate:async(_,token)=>{if(token!=="token")throw Error("denied");return state.subject},validateActor:async(_,a)=>a},
    run:(_,fn)=>store.transaction(fn),ttl:{approvalMs:900000},allowSelfApproval:false});
   const call=(name,args)=>registry.call(op,"token",name,args);
   const preview=(r=req,c=7)=>call("hmd_purchase_import_preview",{companyId:c,input:r});
   const prepare=(v,key="key-1")=>call("hmd_purchase_import_post_prepare",{companyId:7,input:{previewId:v.previewId,plan:v.plan},idempotencyKey:key});
   const execute=(v,a,key="key-1")=>call("hmd_purchase_import_post_execute",{companyId:7,input:{previewId:v.previewId,plan:v.plan},idempotencyKey:key,approvalId:a.approvalId});
   const approve=async a=>{const view=await op.reviewApproval(a.approvalId,"proof");yes(view.fingerprint===a.fingerprint);await op.decideApproval({approvalId:a.approvalId,fingerprint:a.fingerprint,decision:"approve"},"proof")};
   return {layer,registry,preview,prepare,execute,approve,store,call,operationService:op};
  }
  return {state,config,mount};
 }
 return [
 ["exact decimal totals, discount and leading-zero barcode",()=>{const d=normalizePurchaseSheet(data(),req);equal(d.items.map(x=>x.lineTotal),["3.09","2.00"]);yes(d.items[0].barcode==="00042"&&d.itemsTotal==="5.09"&&d.chargesTotal==="0.90"&&d.grandTotal==="5.99")}],
 ["CSV quoted commas, escaped quote, CRLF and BOM",()=>{equal(decodeCsvText("\ufeffa,b\r\n\"x,y\",\"a\"\"b\"\r\n"),[["a","b"],["x,y",'a"b']])}],
 ["CSV malformed quote, multiline cell and oversize columns",async()=>{for(const t of ['a,"b','a,"b"x','"a\nb",c',Array(17).fill("x").join(",")])await reject(()=>decodeCsvText(t))}],
 ["duplicate barcodes, bad amounts, zero/negative quantities and foreign scope",async()=>{for(const [index,value] of [[3,"00043"],[5,"0"],[5,"-1"],[6,"1e3"],[6,"1.23456"],[1,"OTHER"],[7,"ZMW"],[2,"SUP2"]]){const d=data();d[1][index]=value;await reject(()=>normalizePurchaseSheet(d,req))}}],
 ["signed USD corrections require opt in and round magnitude before applying the sign",async()=>{const d=data();d[2][0]="PO1";d[2][5]="-0.125";d[2][6]="1.00";const v=normalizePurchaseSheet(d,{...req,allowNegativeQuantities:true});yes(v.items[1].lineTotal==="-0.13"&&v.itemsTotal==="2.96");await reject(()=>normalizePurchaseSheet(d,req));d[2][5]="-4";await reject(()=>normalizePurchaseSheet(d,{...req,allowNegativeQuantities:true}))}],
 ["duplicate headers, excessive rows and control characters",async()=>{let d=data();d[0][0]="Container Number";await reject(()=>normalizePurchaseSheet(d,req));d=data();d[1][4]="bad\u0000";await reject(()=>normalizePurchaseSheet(d,req));await reject(()=>normalizePurchaseSheet([header,...Array(201).fill(data()[1])],req))}],
 ["separate charge rows and mixed/duplicate charge rejection",async()=>{const d=data();d[0].push("Charge_Type","Charge_Amount");d[1][8]="";d[1][9]="";d[1].push("","");d[2].push("","");d.push(["","CONT-1","SUP1","","","","","USD","","","Freight","1.00"]);yes(normalizePurchaseSheet(d,req).grandTotal==="6.09");d.push(d.at(-1).slice());await reject(()=>normalizePurchaseSheet(d,req));d.pop();d[1][8]="1.00";await reject(()=>normalizePurchaseSheet(d,req))}],
 ["isolated host only, pinned revision and required adapter",async()=>{for(const patch of [{productionEnabled:true},{erpCommit:"x"},{vault:null},{services:{}}]){const f=fixture();await reject(()=>createPhase6Purchasing({...f.config,...patch}))}}],
 ["three MCP tools, distinct preview and sensitive import",()=>{const f=fixture(),m=f.mount();yes(m.registry.toolCount===3);yes(m.registry.operations.find(x=>x.id.endsWith(".post")).financial===true);yes(m.registry.operations.find(x=>x.id.endsWith(".post")).action==="import")}],
 ["preview only and unresolved item diagnostics",async()=>{const f=fixture(),m=f.mount();f.state.blocked=true;const r=await m.preview();yes(r.data.status==="blocked"&&r.data.issues.length===1&&r.data.issues[0].row===2&&r.data.issues[0].code==="unmapped"&&!Object.hasOwn(r.data,"previewId"));yes(m.store.inspect().business.writes===0);f.state.blocked=false;const v=(await m.preview()).data;yes(v.plan.document.grandTotal==="5.99"&&v.plan.canonicalPlan.mappings[1].match==="alias"&&m.store.inspect().business.writes===0)}],
 ["explicit import authorization and company membership required",async()=>{const f=fixture(),m=f.mount();f.state.allowed=false;await reject(()=>m.preview());f.state.allowed=true;await reject(()=>m.preview(req,8));f.state.member=false;await reject(()=>m.preview());yes(f.state.postCalls===0)}],
 ["invalid allocation, incomplete mapping and unbalanced canonical journal denied",async()=>{const f=fixture(),m=f.mount();for(const key of ["badAllocation","badJournal","missingMapping"]){f.state[key]=true;await reject(()=>m.preview());f.state[key]=false}}],
 ["canonical projection cannot return incomplete approval data",async()=>{const f=fixture(),m=f.mount();f.state.partialProjection=true;await reject(()=>m.preview())}],
 ["invalid date, unsupported currency and Factory dispatch rejected",async()=>{const f=fixture(),m=f.mount();for(const r of [{...req,importDate:"2026-02-30"},{...req,currency:"ZMW"},{...req,containerNumber:"FD-1"}])await reject(()=>m.preview(r))}],
 ["forged preview, modified exact plan and unauthorized execute denied",async()=>{const f=fixture(),m=f.mount(),v=(await m.preview()).data;await reject(()=>m.prepare({...v,previewId:"q".repeat(43)}));const changed=JSON.parse(JSON.stringify(v));changed.plan.document.grandTotal="6.99";await reject(()=>m.prepare(changed));await reject(()=>m.execute(v,{approvalId:"q".repeat(43)}));yes(f.state.postCalls===0)}],
 ["approved post, identical retry, duplicate natural key and rollback",async()=>{const f=fixture(),m=f.mount(),v=(await m.preview()).data,a=await m.prepare(v);await m.approve(a);f.state.receiptFail=true;await reject(()=>m.execute(v,a));yes(m.store.inspect().business.writes===0);f.state.receiptFail=false;const r=await m.execute(v,a);yes(r.status==="committed"&&r.receiptId==="purchase-1"&&!r.replayed);const again=await m.execute(v,a);yes(again.replayed&&m.store.inspect().business.writes===1);const a2=await m.prepare(v,"key-2");await m.approve(a2);await reject(()=>m.execute(v,a2,"key-2"));yes(m.store.inspect().business.writes===1)}],
 ["changed source digest, canonical revision and permissions deny posting",async()=>{const f=fixture(),m=f.mount(),v=(await m.preview()).data,a=await m.prepare(v);await m.approve(a);f.state.wrongSource=true;await reject(()=>m.execute(v,a));f.state.wrongSource=false;f.state.revision="rev-2";await reject(()=>m.execute(v,a));f.state.revision="rev-1";f.state.allowed=false;await reject(()=>m.execute(v,a));yes(f.state.postCalls===0)}],
 ["preview expiry and changed canonical field permissions deny approval",async()=>{const f=fixture(),m=f.mount(),v=(await m.preview()).data;f.state.field=false;await reject(()=>m.prepare(v));f.state.field=true;f.state.now=v.expiresAt;await reject(()=>m.prepare(v));yes(f.state.postCalls===0)}],
 ["preview cannot transfer to a different OAuth family, actor or enrollment epoch",async()=>{const f=fixture(),m=f.mount(),v=(await m.preview()).data;for(const change of [{familyId:"other"},{employeeId:"other"},{enrollmentEpoch:"e2"},{authEpoch:"a2"},{clientId:"other-client"}]){f.state.subject={...actor,...change};await reject(()=>m.prepare(v));}yes(f.state.postCalls===0)}]
 ,["linked Properties purchase is a distinct approval-bound operation with one destination order",async()=>{
  const f=fixture();
  f.state.rows=data();
  f.state.rows[0].push("Document_Charges");
  f.state.rows[1].push("2.50");
  f.state.rows[2].push("");
  let linkedPosts=0;
  f.config.linkedServices={
   async authorizeLinkedImport(_ctx,a,c,r){return a.employeeId==="staff"&&c===7&&r.externalSupplierId===3&&r.destinationCompanyId===8},
   async planLinkedPurchase(_ctx,_a,c,r,d){
    return {status:"ready",externalSupplierCode:d.supplierCode,relationshipId:30,relationshipVersion:2,destinationCompanyId:r.destinationCompanyId,destinationSupplierId:31,
     mappings:d.items.map((x,i)=>({row:x.row,sourceStockItemId:i+10,destinationStockItemId:i+20,match:"supplier_mapping"})),sourceOrderNumbers:["PO1","PO2"],
     destinationOrder:{itemsTotal:d.itemsTotal,charges:d.charges,grandTotal:d.grandTotal},
     journal:[
      {companyId:c,voucherKey:"source-purchase",targetType:"account",targetId:40,side:"debit",amount:d.grandTotal},
      {companyId:c,voucherKey:"source-purchase",targetType:"supplier",targetId:3,side:"credit",amount:d.grandTotal},
      {companyId:r.destinationCompanyId,voucherKey:"destination-otw",targetType:"account",targetId:41,side:"debit",amount:d.grandTotal},
      {companyId:r.destinationCompanyId,voucherKey:"destination-otw",targetType:"supplier",targetId:31,side:"credit",amount:d.grandTotal}
     ],effectRevision:"linked-rev-1"};
   },
   async postLinkedAtomically(ctx,a,c,p){linkedPosts++;yes(a.employeeId==="staff"&&c===7&&p.companyId===7&&p.canonicalPlan.destinationCompanyId===8);ctx.writes++;return {receiptId:"linked-purchase-1"}}
  };
  const m=f.mount();yes(m.registry.toolCount===6);
  const linked={fileId,containerNumber:"CONT-1",externalSupplierId:3,destinationCompanyId:8,importDate:"2026-12-14",currency:"USD"};
  const view=(await m.call("hmd_linked_purchase_import_preview",{companyId:7,input:linked})).data;
  yes(view.plan.document.grandTotal==="8.49"&&view.plan.document.charges.documentCharges==="2.50");
  yes(view.plan.canonicalPlan.sourceOrderNumbers.length===2&&view.plan.canonicalPlan.destinationOrder.grandTotal==="8.49");
  const pending=await m.call("hmd_linked_purchase_import_post_prepare",{companyId:7,input:{previewId:view.previewId,plan:view.plan},idempotencyKey:"linked-key"});
  const approval=await m.operationService.reviewApproval(pending.approvalId,"proof");
  await m.operationService.decideApproval({approvalId:pending.approvalId,fingerprint:approval.fingerprint,decision:"approve"},"proof");
  const result=await m.call("hmd_linked_purchase_import_post_execute",{companyId:7,input:{previewId:view.previewId,plan:view.plan},idempotencyKey:"linked-key",approvalId:pending.approvalId});
  yes(result.status==="committed"&&result.receiptId==="linked-purchase-1"&&linkedPosts===1);
 }]
 ];
}
export { purchasingCases };
