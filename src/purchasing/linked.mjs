import { canonical, SecurityFault } from "../security/index.mjs";
import { mcpFreeze, mcpId, mcpOpaque, mcpFields, mcpText } from "../mcp/common.mjs";
import { compileClosedSchema, closedObject } from "../mcp/schema.mjs";
import { limits, names, cents, fixed, normalizePurchaseSheet } from "./rows.mjs";

const PREVIEW="phase6.purchase.linked.preview",POST="phase6.purchase.linked.post";
const text=(n,min=1)=>({type:"string",minLength:min,maxLength:n});
const int=(minimum,maximum)=>({type:"integer",minimum,maximum});
const id=int(1,Number.MAX_SAFE_INTEGER),token=text(43,43);
const list=(items,maxItems,minItems=0)=>({type:"array",items,maxItems,minItems});
const choice=(...values)=>({type:"string",maxLength:Math.max(...values.map(x=>x.length)),enum:values});
const requestSchema=closedObject({fileId:token,containerNumber:text(80),externalSupplierId:id,destinationCompanyId:id,importDate:text(10,10),currency:choice("USD"),parentPayment:closedObject({accountId:id,charges:list(choice("freight","surcharge","fumigation","documentCharges"),4,1)})},["fileId","containerNumber","externalSupplierId","destinationCompanyId","importDate","currency"]);
const row=closedObject({row:int(2,201),poNumber:text(80),barcode:text(80),itemName:text(160,0),quantity:text(24),rate:text(24),lineTotal:text(24)});
const charges=closedObject(Object.fromEntries(names.map(n=>[n,text(24)])));
const documentSchema=closedObject({supplierCode:text(80),items:list(row,200,1),charges,itemsTotal:text(24),chargesTotal:text(24),grandTotal:text(24)});
const mapping=closedObject({row:int(2,201),sourceStockItemId:id,destinationStockItemId:id,match:choice("supplier_mapping")});
const order=closedObject({itemsTotal:text(24),charges,grandTotal:text(24)});
const journal=closedObject({companyId:id,voucherKey:text(80),targetType:choice("account","supplier"),targetId:id,side:choice("debit","credit"),amount:text(24)});
const readySchema=closedObject({status:choice("ready"),externalSupplierCode:text(80),relationshipId:id,relationshipVersion:id,destinationCompanyId:id,destinationSupplierId:id,mappings:list(mapping,200,1),sourceOrderNumbers:list(text(80),200,1),destinationOrder:order,journal:list(journal,400,4),effectRevision:text(128)});
const blockedSchema=closedObject({status:choice("blocked"),issues:list(closedObject({row:int(0,201),code:text(80)}),200,1)});
const planSchema=closedObject({request:requestSchema,companyId:id,fileSha256:token,document:documentSchema,canonicalPlan:readySchema});
const postSchema=closedObject({previewId:token,plan:planSchema});
const requestParser=compileClosedSchema(requestSchema),readyParser=compileClosedSchema(readySchema),blockedParser=compileClosedSchema(blockedSchema),planParser=compileClosedSchema(planSchema),postParser=compileClosedSchema(postSchema);
const require=(ok,code="invalid_request")=>{if(!ok)throw new SecurityFault(code)};

function request(value){
 const r=requestParser.parse(value);
 require(mcpOpaque(r.fileId)&&mcpText(r.containerNumber,80)&&r.containerNumber===r.containerNumber.trim()&&!/^FD[-_]/i.test(r.containerNumber));
 require(r.destinationCompanyId!==r.externalSupplierId&&/^\d{4}-\d{2}-\d{2}$/.test(r.importDate));
 const d=new Date(r.importDate+"T00:00:00Z");
 require(Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===r.importDate&&r.importDate>="2000-01-01"&&r.importDate<="2100-12-31");
 return r;
}
function parsePost(value){const p=postParser.parse(value);require(mcpOpaque(p.previewId)&&mcpOpaque(p.plan.fileSha256));request(p.plan.request);return p}
function sameCharges(a,b){return names.every(n=>cents(a[n])===cents(b[n]))}
function checkPlan(doc,req,sourceCompanyId,raw){
 const p=readyParser.parse(raw);
 require(p.externalSupplierCode===doc.supplierCode&&p.destinationCompanyId===req.destinationCompanyId&&mcpId(p.effectRevision),"approval_conflict");
 const mapped=new Set(p.mappings.map(x=>x.row));
 require(mapped.size===doc.items.length&&p.mappings.length===doc.items.length&&doc.items.every(x=>mapped.has(x.row)),"approval_conflict");
 const sourceOrders=new Set(doc.items.map(x=>x.poNumber));
 require(p.sourceOrderNumbers.length===sourceOrders.size&&new Set(p.sourceOrderNumbers).size===sourceOrders.size&&p.sourceOrderNumbers.every(x=>sourceOrders.has(x)),"approval_conflict");
 require(cents(p.destinationOrder.itemsTotal)===cents(doc.itemsTotal)&&cents(p.destinationOrder.grandTotal)===cents(doc.grandTotal)&&sameCharges(p.destinationOrder.charges,doc.charges),"approval_conflict");
 const payment=req.parentPayment,legs=p.journal.filter(x=>x.voucherKey==="parent-payment");
 if(payment){
  const selected=payment.charges;
  require(new Set(selected).size===selected.length&&selected.every(k=>cents(doc.charges[k])>0n));
  const amount=selected.reduce((sum,k)=>sum+cents(doc.charges[k]),0n);
  require(amount<cents(doc.grandTotal)&&legs.length===2&&legs.every(x=>x.companyId===sourceCompanyId&&cents(x.amount)===amount)&&
   legs.some(x=>x.side==="debit"&&x.targetType==="supplier"&&x.targetId===req.externalSupplierId)&&
   legs.some(x=>x.side==="credit"&&x.targetType==="account"&&x.targetId===payment.accountId),"approval_conflict");
 }else require(!legs.length,"approval_conflict");
 const balance=new Map();
 for(const line of p.journal){
  require(cents(line.amount)>0n,"approval_conflict");
  const key=line.companyId+":"+line.voucherKey,old=balance.get(key)??{debit:0n,credit:0n};old[line.side]+=cents(line.amount);balance.set(key,old);
 }
 require([...balance.values()].every(x=>x.debit>0n&&x.debit===x.credit),"approval_conflict");
 const total=cents(doc.grandTotal);
 const sum=(predicate,side)=>p.journal.filter(predicate).reduce((value,line)=>value+(line.side===side?cents(line.amount):0n),0n);
 require(sum(x=>x.companyId===sourceCompanyId&&x.targetType==="supplier"&&x.targetId===req.externalSupplierId,"credit")===total,"approval_conflict");
 require(sum(x=>x.companyId===p.destinationCompanyId&&x.targetType==="account","debit")===total,"approval_conflict");
 require(sum(x=>x.companyId===p.destinationCompanyId&&x.targetType==="supplier"&&x.targetId===p.destinationSupplierId,"credit")===total,"approval_conflict");
 return p;
}

function createLinkedPurchaseIntegration(config){
 const {reviewId,vault,clock,crypto,decodeXlsx,services}=config;
 require(services&&["authorizeLinkedImport","planLinkedPurchase","postLinkedAtomically"].every(k=>typeof services[k]==="function"),"access_denied");
 const previews=new Map(),maxPreviews=128;
 const hash=v=>crypto.sha256(canonical(v));
 const now=()=>{const n=clock.now();require(Number.isSafeInteger(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER-900000);return n};
 const subject=actor=>{require(["employeeId","authEpoch","enrollmentEpoch","clientId","familyId","resource"].every(k=>mcpText(actor[k],2048)),"access_denied");return Object.fromEntries(["employeeId","authEpoch","enrollmentEpoch","clientId","familyId","resource"].map(k=>[k,actor[k]]))};
 const sweep=t=>{for(const [k,p] of previews)if(p.expiresAt<=t)previews.delete(k)};
 async function build(context,actor,companyId,raw){
  const r=request(raw);require(companyId!==r.destinationCompanyId&&await services.authorizeLinkedImport(context,actor,companyId,r)===true,"access_denied");
  const file=await vault.get(actor,companyId,r.fileId);
  require(file?.ref?.fileId===r.fileId&&mcpOpaque(file.ref.sha256)&&Number.isSafeInteger(file.ref.expiresAt)&&file.ref.expiresAt>now()&&file.bytes instanceof Uint8Array&&file.bytes.byteLength===file.ref.size&&file.bytes.byteLength>0&&file.bytes.byteLength<=limits.maxFileBytes,"access_denied");
  require(file.ref.mediaType==="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","invalid_request");
  const rows=await decodeXlsx(context,new Uint8Array(file.bytes),limits),doc=normalizePurchaseSheet(rows,r);
  const result=await services.planLinkedPurchase(context,actor,companyId,r,doc,file.ref.sha256);
  if(result?.status==="blocked")return {blocked:blockedParser.parse(result)};
  const canonicalPlan=checkPlan(doc,r,companyId,result);
  return {plan:planParser.parse({request:r,companyId,fileSha256:file.ref.sha256,document:doc,canonicalPlan}),expiresAt:file.ref.expiresAt};
 }
 function checkApprovalIntent(actor,intent){
  if(intent.operationId===PREVIEW)return true;
  try{
   if(intent.operationId!==POST||intent.version!==reviewId||intent.resource!=="erp.linked_purchase_orders"||intent.action!=="import"||intent.risk!=="sensitive")return false;
   const p=parsePost(intent.input);if(p.plan.companyId!==intent.companyId)return false;sweep(now());const record=previews.get(p.previewId);
   return !!record&&crypto.equal(record.fingerprint,hash({actor:subject(actor),plan:p.plan}))===true;
  }catch{return false}
 }
 const descriptor=(op,action,risk,parseInput,execute)=>Object.freeze({id:op,version:reviewId,resource:"erp.linked_purchase_orders",action,risk,financial:risk==="sensitive",bulk:risk==="sensitive",reviewed:true,parseInput,execute});
 const preview=descriptor(PREVIEW,"view","read",request,async(context,actor,intent)=>{
  require(Number.isSafeInteger(intent.companyId)&&intent.companyId>0&&intent.operationId===PREVIEW&&intent.version===reviewId);
  const result=await build(context,actor,intent.companyId,intent.input);if(result.blocked)return result.blocked;
  const t=now();sweep(t);require(previews.size<maxPreviews&&result.expiresAt>t,"security_unavailable");
  const previewId=crypto.randomToken(),fingerprint=hash({actor:subject(actor),plan:result.plan});require(mcpOpaque(previewId)&&mcpOpaque(fingerprint)&&!previews.has(previewId),"security_unavailable");
  const expiresAt=Math.min(t+900000,result.expiresAt);previews.set(previewId,Object.freeze({fingerprint,expiresAt}));return mcpFreeze({status:"ready",previewId,expiresAt,plan:result.plan});
 });
 const posting=descriptor(POST,"import","sensitive",parsePost,async(context,actor,intent)=>{
  require(checkApprovalIntent(actor,intent)&&mcpId(intent.idempotencyKey),"approval_conflict");
  const p=parsePost(intent.input),fresh=await build(context,actor,intent.companyId,p.plan.request);require(fresh.plan&&canonical(fresh.plan)===canonical(p.plan),"approval_conflict");
  const receipt=await services.postLinkedAtomically(context,actor,intent.companyId,fresh.plan,intent.idempotencyKey);mcpFields(receipt,["receiptId"]);require(mcpId(receipt.receiptId),"invalid_operation_receipt");return {receiptId:receipt.receiptId};
 });
 const tools=Object.freeze([
  Object.freeze({name:"hmd_linked_purchase_import_preview",description:"Preview one scoped Properties-to-ERP linked USD purchase using existing mappings. Optional parentPayment creates a NEW cash payment to the supplier for selected charges on approval.",inputSchema:requestSchema,operation:preview}),
  Object.freeze({name:"hmd_linked_purchase_import_post",description:"Post the exact approved linked purchase through the canonical ERP trade service. No offload or catalog creation.",inputSchema:postSchema,operation:posting})
 ]);
 function checkProjection(intent,raw,projected){if(intent.operationId!==PREVIEW)return projected;require(canonical(raw)===canonical(projected),"access_denied");return projected}
 return Object.freeze({tools,checkApprovalIntent,checkProjection,operationIds:Object.freeze([PREVIEW,POST])});
}

export { createLinkedPurchaseIntegration, PREVIEW as LINKED_PREVIEW, POST as LINKED_POST };
