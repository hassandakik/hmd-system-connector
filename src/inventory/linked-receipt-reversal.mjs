import { canonical, SecurityFault } from "../security/index.mjs";
import { mcpFields, mcpFreeze, mcpId, mcpOpaque, mcpText } from "../mcp/common.mjs";
import { compileClosedSchema, closedObject } from "../mcp/schema.mjs";

const PREVIEW="phase7.inventory.linked_receipt_reversal.preview",POST="phase7.inventory.linked_receipt_reversal.post";
const text=(max,min=1)=>({type:"string",minLength:min,maxLength:max});
const integer=(minimum,maximum)=>({type:"integer",minimum,maximum});
const id=integer(1,Number.MAX_SAFE_INTEGER),token=text(43,43),amount=text(24),quantity=text(24);
const list=(items,maxItems,minItems=0)=>({type:"array",items,maxItems,minItems});
const choice=(...values)=>({type:"string",maxLength:Math.max(...values.map(value=>value.length)),enum:values});
const requestFields={tradeId:id,expectedVersion:id,receiptId:id,requestKey:text(128),postingDate:text(10,10),reason:text(1000,3),confirmPermanentReversal:{type:"boolean"},confirmNoSupplierOrIntercompanyPaymentReversed:{type:"boolean"}};
const requestSchema=closedObject({...requestFields,periodicVersion:id,confirmedErroneousCharges:{type:"boolean"},confirmedLocalChargeCorrection:{type:"boolean"},localChargeEvidence:text(500,8)},Object.keys(requestFields));
const stockRow=closedObject({stockItemId:id,quantity,value:amount,originalMovementId:id,currentQuantity:quantity,currentValue:amount,afterQuantity:quantity,afterValue:amount});
const voucherLine=closedObject({accountId:id,side:choice("debit","credit"),amount});
const originalVoucher=closedObject({kind:choice("receipt","charges"),voucherId:id,lines:list(voucherLine,20,2)});
const reversalVoucher=closedObject({kind:choice("receipt","charges"),voucherKey:text(128),lines:list(voucherLine,20,2)});
const readySchema=closedObject({status:choice("ready"),tradeId:id,tradeVersion:id,sourceCompanyId:id,destinationCompanyId:id,relationshipId:id,relationshipVersion:id,containerId:id,containerNumber:text(120),receiptId:id,locationId:id,accountingBasis:choice("git","historical-periodic"),landedCost:amount,localChargeTotal:amount,inventoryValue:amount,rows:list(stockRow,3000,1),originalVouchers:list(originalVoucher,50,1),reversalVouchers:list(reversalVoucher,2,0),effectRevision:text(128)});
const blockedSchema=closedObject({status:choice("blocked"),code:choice("already_reversed","charged_receipt","dependent_movements","invalid_period","stale_revision","unsupported_workflow","unverified_accounting")});
const planSchema=closedObject({request:requestSchema,companyId:id,canonicalPlan:readySchema});
const postSchema=closedObject({previewId:token,plan:planSchema});
const requestParser=compileClosedSchema(requestSchema),readyParser=compileClosedSchema(readySchema),blockedParser=compileClosedSchema(blockedSchema),planParser=compileClosedSchema(planSchema),postParser=compileClosedSchema(postSchema);
const require=(ok,code="invalid_request")=>{if(!ok)throw new SecurityFault(code)};

function decimal(raw,scale){
 require(typeof raw==="string"&&/^(?:0|[1-9][0-9]{0,11})(?:\.[0-9]+)?$/.test(raw));
 const [whole,fraction=""]=raw.split(".");require(fraction.length<=scale);
 return BigInt(whole)*10n**BigInt(scale)+BigInt(fraction.padEnd(scale,"0")||"0");
}
const money=value=>decimal(value,2),qty=value=>decimal(value,3);
function request(value){
 const r=requestParser.parse(value);
 if(r.periodicVersion!==undefined||r.confirmedErroneousCharges!==undefined)require(r.periodicVersion&&r.confirmedErroneousCharges===true&&r.confirmedLocalChargeCorrection===true);
 if(r.confirmedLocalChargeCorrection!==undefined||r.localChargeEvidence!==undefined)require(r.confirmedLocalChargeCorrection===true&&r.localChargeEvidence?.trim().length>=8&&mcpText(r.localChargeEvidence,500));
 require(mcpId(r.requestKey)&&r.reason===r.reason.trim()&&r.confirmPermanentReversal===true&&r.confirmNoSupplierOrIntercompanyPaymentReversed===true);
 require(/^\d{4}-\d{2}-\d{2}$/.test(r.postingDate));
 const date=new Date(r.postingDate+"T00:00:00Z");
 require(Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===r.postingDate&&r.postingDate>="2000-01-01"&&r.postingDate<="2100-12-31");
 return r;
}
function totals(lines){
 let debit=0n,credit=0n;const byAccount=new Map();
 for(const line of lines){const value=money(line.amount);require(value>0n,"approval_conflict");if(line.side==="debit")debit+=value;else credit+=value;const prior=byAccount.get(line.accountId)??{debit:0n,credit:0n};prior[line.side]+=value;byAccount.set(line.accountId,prior)}
 require(debit===credit&&debit>0n,"approval_conflict");return {debit,byAccount};
}
function checkPlan(raw,r,companyId){
 const p=readyParser.parse(raw);
 require(p.tradeId===r.tradeId&&p.tradeVersion===r.expectedVersion&&p.receiptId===r.receiptId&&p.sourceCompanyId===companyId&&p.destinationCompanyId!==companyId,"approval_conflict");
 const periodic=p.accountingBasis==="historical-periodic";
 require(periodic===Boolean(r.periodicVersion),"approval_conflict");
 const local=money(p.localChargeTotal),count=periodic?p.originalVouchers.length:local>0n?2:1;
 const signed=(value,parse)=>periodic&&value.startsWith("-")?-parse(value.slice(1)):parse(value);
 require(mcpId(p.effectRevision)&&(local>0n)===(r.confirmedLocalChargeCorrection===true)&&p.originalVouchers.length===count&&p.reversalVouchers.length===(periodic?0:count)&&new Set(p.originalVouchers.map(x=>x.voucherId)).size===count&&new Set(p.reversalVouchers.map(x=>x.voucherKey)).size===(periodic?0:count),"approval_conflict");
 const landed=money(p.landedCost),inventory=money(p.inventoryValue);require(landed>0n&&inventory===landed+local,"approval_conflict");
 const seenItems=new Set(),seenMovements=new Set();let removed=0n;
 for(const row of p.rows){
  require(!seenItems.has(row.stockItemId)&&!seenMovements.has(row.originalMovementId)&&qty(row.quantity)>0n&&money(row.value)>0n,"approval_conflict");
  require(signed(row.currentQuantity,qty)-qty(row.quantity)===signed(row.afterQuantity,qty)&&signed(row.currentValue,money)-money(row.value)===signed(row.afterValue,money),"approval_conflict");
  seenItems.add(row.stockItemId);seenMovements.add(row.originalMovementId);removed+=money(row.value);
 }
 require(removed===inventory,"approval_conflict");
 if(periodic){
  require(local>0n&&p.originalVouchers.every(x=>x.kind==="charges")&&p.originalVouchers.reduce((n,x)=>n+totals(x.lines).debit,0n)===local,"approval_conflict");
  return p;
 }
 for(let i=0;i<count;i++){
 const kind=i?"charges":"receipt",expected=i?local:landed;
 require(p.originalVouchers[i].kind===kind&&p.reversalVouchers[i].kind===kind,"approval_conflict");
 const original=totals(p.originalVouchers[i].lines),reversal=totals(p.reversalVouchers[i].lines);
 require(original.debit===expected&&reversal.debit===expected&&mcpId(p.reversalVouchers[i].voucherKey),"approval_conflict");
 require(original.byAccount.size===reversal.byAccount.size,"approval_conflict");
 for(const [accountId,value] of original.byAccount){const inverse=reversal.byAccount.get(accountId);require(inverse&&value.debit===inverse.credit&&value.credit===inverse.debit,"approval_conflict")}
 }
 return p;
}
function parsePost(value){const p=postParser.parse(value);require(mcpOpaque(p.previewId));request(p.plan.request);return p}

function createLinkedReceiptReversalIntegration(config){
 const {reviewId,clock,crypto,services}=config??{};
 require(mcpId(reviewId)&&typeof clock?.now==="function"&&["randomToken","sha256","equal"].every(key=>typeof crypto?.[key]==="function")&&services&&["authorizeLinkedReceiptReversal","planLinkedReceiptReversal","reverseLinkedReceiptAtomically"].every(key=>typeof services[key]==="function"),"access_denied");
 const previews=new Map(),maxPreviews=128;
 const hash=value=>crypto.sha256(canonical(value));
 const now=()=>{const value=clock.now();require(Number.isSafeInteger(value)&&value>=0&&value<=Number.MAX_SAFE_INTEGER-900000);return value};
 const subject=actor=>{const keys=["employeeId","authEpoch","enrollmentEpoch","clientId","familyId","resource"];require(keys.every(key=>mcpText(actor[key],2048)),"access_denied");return Object.fromEntries(keys.map(key=>[key,actor[key]]))};
 const sweep=time=>{for(const [key,value] of previews)if(value.expiresAt<=time)previews.delete(key)};
 async function build(context,actor,companyId,raw){
  const r=request(raw);require(await services.authorizeLinkedReceiptReversal(context,actor,companyId,r)===true,"access_denied");
  const result=await services.planLinkedReceiptReversal(context,actor,companyId,r);
  if(result?.status==="blocked")return {blocked:blockedParser.parse(result)};
  return {plan:planParser.parse({request:r,companyId,canonicalPlan:checkPlan(result,r,companyId)})};
 }
 function checkApprovalIntent(actor,intent){
  if(intent.operationId===PREVIEW)return true;
  try{
   if(intent.operationId!==POST||intent.version!==reviewId||intent.resource!=="erp.linked_receipts"||intent.action!=="reverse"||intent.risk!=="sensitive")return false;
   const p=parsePost(intent.input);if(p.plan.companyId!==intent.companyId||intent.idempotencyKey!==p.plan.request.requestKey)return false;
   sweep(now());const saved=previews.get(p.previewId);
   return !!saved&&crypto.equal(saved.fingerprint,hash({actor:subject(actor),plan:p.plan}))===true;
  }catch{return false}
 }
 const descriptor=(id,action,risk,parseInput,execute)=>Object.freeze({id,version:reviewId,resource:"erp.linked_receipts",action,risk,financial:risk==="sensitive",bulk:false,reviewed:true,parseInput,execute});
 const preview=descriptor(PREVIEW,"view","read",request,async(context,actor,intent)=>{
  require(intent.operationId===PREVIEW&&intent.version===reviewId&&Number.isSafeInteger(intent.companyId)&&intent.companyId>0);
  const result=await build(context,actor,intent.companyId,intent.input);if(result.blocked)return result.blocked;
  const time=now();sweep(time);require(previews.size<maxPreviews,"security_unavailable");
  const previewId=crypto.randomToken(),fingerprint=hash({actor:subject(actor),plan:result.plan});require(mcpOpaque(previewId)&&mcpOpaque(fingerprint)&&!previews.has(previewId),"security_unavailable");
  const expiresAt=time+900000;previews.set(previewId,Object.freeze({fingerprint,expiresAt}));return mcpFreeze({status:"ready",previewId,expiresAt,plan:result.plan});
 });
 const posting=descriptor(POST,"reverse","sensitive",parsePost,async(context,actor,intent)=>{
  require(checkApprovalIntent(actor,intent)&&mcpId(intent.idempotencyKey),"approval_conflict");
  const p=parsePost(intent.input),fresh=await build(context,actor,intent.companyId,p.plan.request);
  require(fresh.plan&&canonical(fresh.plan)===canonical(p.plan),"approval_conflict");
  const receipt=await services.reverseLinkedReceiptAtomically(context,actor,intent.companyId,fresh.plan,intent.idempotencyKey);
  mcpFields(receipt,["receiptId"]);require(mcpId(receipt.receiptId),"invalid_operation_receipt");return {receiptId:receipt.receiptId};
 });
 const tools=Object.freeze([
  Object.freeze({name:"hmd_linked_receipt_reversal_preview",description:"Preview an exact permanent reversal of one historical linked receipt. Periodic reversal retires the listed erroneous liability vouchers and can create negative stock. No posting.",inputSchema:requestSchema,operation:preview}),
  Object.freeze({name:"hmd_linked_receipt_reversal_post",description:"Permanently reverse the exact approved historical linked receipt through the ERP correction transaction.",inputSchema:postSchema,operation:posting})
 ]);
 function checkProjection(intent,raw,projected){if(intent.operationId!==PREVIEW)return projected;require(canonical(raw)===canonical(projected),"access_denied");return projected}
 return Object.freeze({tools,checkApprovalIntent,checkProjection,operationIds:Object.freeze([PREVIEW,POST])});
}

export { createLinkedReceiptReversalIntegration, PREVIEW as LINKED_RECEIPT_REVERSAL_PREVIEW, POST as LINKED_RECEIPT_REVERSAL_POST };
