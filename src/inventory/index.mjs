import { canonical } from "../security/index.mjs";
import { mcpFields, mcpId, mcpOpaque, mcpText, mcpFreeze } from "../mcp/common.mjs";
import { specs, require, requestFor, readResult, verifyEffect, planParserFor, blockedParser } from "./contracts.mjs";
import { createLinkedReceiptIntegration, LINKED_RECEIPT_PREVIEW, LINKED_RECEIPT_POST } from "./linked-receipt.mjs";
import { createLinkedReceiptReversalIntegration, LINKED_RECEIPT_REVERSAL_PREVIEW, LINKED_RECEIPT_REVERSAL_POST } from "./linked-receipt-reversal.mjs";
const ERP_COMMIT="b22b2d1ce2e434656546a8f80a3966c745b8d647";
const prefix="phase7.inventory.";
function createPhase7Inventory(config){
 mcpFields(config,["environment","productionEnabled","erpCommit","bindings","clock","crypto",...(config?.linkedReceiptServices===undefined?[]:["linkedReceiptServices","reviewId"]),...(config?.linkedReceiptReversalServices===undefined?[]:["linkedReceiptReversalServices","linkedReceiptReversalReviewId"])]);
 require(config.environment==="isolated"&&config.productionEnabled===false&&config.erpCommit===ERP_COMMIT,"access_denied");
 const {clock,crypto}=config;
 require(typeof clock?.now==="function"&&["randomToken","sha256","equal"].every(k=>typeof crypto?.[k]==="function")&&Array.isArray(config.bindings)&&config.bindings.length<=Object.keys(specs).length);
 const definitions=[],previews=new Map(),byId=new Map(),keys=new Set();
 const linkedReceipt=config.linkedReceiptServices?createLinkedReceiptIntegration({reviewId:config.reviewId,clock,crypto,services:config.linkedReceiptServices}):null;
 const linkedReceiptReversal=config.linkedReceiptReversalServices?createLinkedReceiptReversalIntegration({reviewId:config.linkedReceiptReversalReviewId,clock,crypto,services:config.linkedReceiptReversalServices}):null;
 const now=()=>{const n=clock.now();require(Number.isSafeInteger(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER-900000);return n};
 const sweep=t=>{for(const [id,p] of previews)if(p.expiresAt<=t)previews.delete(id)};
 const subject=a=>{const keys=["employeeId","authEpoch","enrollmentEpoch","clientId","familyId","resource"];require(keys.every(k=>mcpText(a[k],2048)),"access_denied");return Object.fromEntries(keys.map(k=>[k,a[k]]))};
 const fingerprint=(actor,plan)=>crypto.sha256(canonical({actor:subject(actor),plan}));
 for(const b of config.bindings){
  const k=b?.key,s=Object.hasOwn(specs,k)?specs[k]:null;
  require(s&&!keys.has(k)&&mcpId(b.reviewId)&&typeof b.authorize==="function","access_denied");
  const fields=s.kind==="read"?["read"]:s.kind==="write"?["readTracking","updateTrackingTx"]:["plan","applyTx"];
  mcpFields(b,["key","reviewId","authorize",...fields]);
  require(fields.every(x=>typeof b[x]==="function"));keys.add(k);
  const version=b.reviewId,authorize=b.authorize.bind(b),methods=Object.fromEntries(fields.map(x=>[x,b[x].bind(b)]));
  const access=async(ctx,actor,companyId,request)=>require(await authorize(ctx,actor,companyId,request)===true,"access_denied");
  const parse=value=>requestFor(k,value);
  function add(name,id,action,risk,financial,inputSchema,parseInput,execute){
   byId.set(id,Object.freeze({k,s,version}));
   const operation=Object.freeze({id,version,resource:s.resource,action,risk,financial,bulk:false,reviewed:true,parseInput,execute});
   definitions.push(Object.freeze({name,description:s.description,inputSchema,operation}));
  }
  const name="hmd_inventory_"+k,id=prefix+k;
  function intentOk(intent,id,action,risk){require(intent.operationId===id&&intent.version===version&&intent.resource===s.resource&&intent.action===action&&intent.risk===risk&&Number.isSafeInteger(intent.companyId)&&intent.companyId>0,"access_denied")}
  if(s.kind==="read"){
   add(name,id,s.action,"read",false,s.request,parse,async(ctx,actor,intent)=>{
    intentOk(intent,id,s.action,"read");const r=parse(intent.input);await access(ctx,actor,intent.companyId,r);
    return readResult(k,await methods.read(ctx,actor,intent.companyId,r),intent.companyId,r);
   });
  }else if(s.kind==="write"){
   add(name,id,s.action,"write",false,s.request,parse,async(ctx,actor,intent)=>{
    intentOk(intent,id,s.action,"write");const r=parse(intent.input);await access(ctx,actor,intent.companyId,r);
    const lookup={containerId:r.containerId};
    const before=readResult("tracking_read",await methods.readTracking(ctx,actor,intent.companyId,lookup),intent.companyId,lookup);
    require(before.revision===r.expectedRevision&&mcpText(before.status,40),"approval_conflict");
    const raw=await methods.updateTrackingTx(ctx,actor,intent.companyId,r,intent.idempotencyKey);
    mcpFields(raw,["receiptId","tracking"]);require(mcpId(raw.receiptId),"invalid_operation_receipt");
    const after=readResult("tracking_read",raw.tracking,intent.companyId,lookup);
    require(after.revision!==before.revision&&after.status===before.status&&Object.entries(r.patch).every(([field,value])=>after[field]===value),"approval_conflict");
    for(const field of ["eta","transporter","numberPlate","trackingLocation","borderDate","docsSentDate"])if(!Object.hasOwn(r.patch,field))require(after[field]===before[field],"approval_conflict");
    return {receiptId:raw.receiptId};
   });
  }else{
   const parser=planParserFor(k);
   const parsePost=raw=>{const p=parser.parse(raw);require(mcpOpaque(p.previewId));parse(p.plan.request);return p};
   const previewOperationId=id+".preview",postId=id+".post";
   async function plan(ctx,actor,companyId,r){
    await access(ctx,actor,companyId,r);
    const v=await methods.plan(ctx,actor,companyId,r);
    if(v?.status==="blocked")return {blocked:blockedParser.parse(v)};
    mcpFields(v,["status","effect"]);require(v.status==="ready");
    const effect=verifyEffect(k,v.effect,companyId,r);
    return {plan:mcpFreeze({companyId,operation:k,request:r,effect})};
   }
   add(name+"_preview",previewOperationId,"view","read",false,s.request,parse,async(ctx,actor,intent)=>{
    intentOk(intent,previewOperationId,"view","read");const r=parse(intent.input);
    const result=await plan(ctx,actor,intent.companyId,r);
    if(result.blocked)return result.blocked;
    const t=now();sweep(t);require(previews.size<128,"security_unavailable");
    const previewId=crypto.randomToken(),mark=fingerprint(actor,result.plan);
    require(mcpOpaque(previewId)&&mcpOpaque(mark)&&!previews.has(previewId),"security_unavailable");
    const expiresAt=t+900000;
    previews.set(previewId,Object.freeze({mark,expiresAt,postId,version}));
    return mcpFreeze({status:"ready",previewId,expiresAt,plan:result.plan});
   });
   add(name,postId,s.action,"sensitive",true,parser.schema,parsePost,async(ctx,actor,intent)=>{
    intentOk(intent,postId,s.action,"sensitive");require(checkApprovalIntent(actor,intent)&&mcpId(intent.idempotencyKey),"approval_conflict");
    const p=parsePost(intent.input),r=parse(p.plan.request),fresh=await plan(ctx,actor,intent.companyId,r);
    require(fresh.plan&&canonical(fresh.plan)===canonical(p.plan),"approval_conflict");
    // Host must lock/revalidate all dependencies and write canonical stock,
    // journal, lifecycle, natural-key and audit effects on this transaction.
    const receipt=await methods.applyTx(ctx,actor,intent.companyId,fresh.plan,intent.idempotencyKey);
    mcpFields(receipt,["receiptId"]);require(mcpId(receipt.receiptId),"invalid_operation_receipt");
    return {receiptId:receipt.receiptId};
   });
  }
 }
 function checkApprovalIntent(actor,intent){
  if(intent.operationId===LINKED_RECEIPT_PREVIEW||intent.operationId===LINKED_RECEIPT_POST)return linkedReceipt?.checkApprovalIntent(actor,intent)===true;
  if(intent.operationId===LINKED_RECEIPT_REVERSAL_PREVIEW||intent.operationId===LINKED_RECEIPT_REVERSAL_POST)return linkedReceiptReversal?.checkApprovalIntent(actor,intent)===true;
  if(!intent.operationId.startsWith(prefix))return true;
  const b=byId.get(intent.operationId);
  if(!b)return false;
  if(!intent.operationId.endsWith(".post"))return true;
  try{
   if(intent.version!==b.version||intent.action!==b.s.action||intent.resource!==b.s.resource||intent.risk!=="sensitive")return false;
   const p=planParserFor(b.k).parse(intent.input);if(p.plan.companyId!==intent.companyId)return false;
   sweep(now());const record=previews.get(p.previewId);
   return !!record&&record.postId===intent.operationId&&record.version===b.version&&crypto.equal(record.mark,fingerprint(actor,p.plan))===true;
  }catch{return false}
 }
 function checkProjection(intent,raw,projected){
  if(intent.operationId===LINKED_RECEIPT_PREVIEW)return linkedReceipt.checkProjection(intent,raw,projected);
  if(intent.operationId===LINKED_RECEIPT_REVERSAL_PREVIEW)return linkedReceiptReversal.checkProjection(intent,raw,projected);
  const b=byId.get(intent.operationId);
  if(!b)return projected;
  if(b.s.kind==="read"){
   const v=readResult(b.k,projected,intent.companyId,intent.input);
   // Field-level projection may remove optional fields, never introduce or
   // replace a field value, and must retain the scoped identity/revision.
   for(const [k,value] of Object.entries(v))require(Object.hasOwn(raw,k)&&canonical(raw[k])===canonical(value),"access_denied");
   return v;
  }
  if(intent.operationId.endsWith(".preview"))require(canonical(raw)===canonical(projected),"access_denied");
  return projected;
 }
 return Object.freeze({environment:"isolated",productionEnabled:false,tools:Object.freeze([...definitions,...(linkedReceipt?.tools??[]),...(linkedReceiptReversal?.tools??[])]),checkApprovalIntent,checkProjection});
}
export { createPhase7Inventory, ERP_COMMIT };
