import { canonical, SecurityFault } from "../security/index.mjs";
import { mcpFields, mcpFreeze, mcpId, mcpOpaque, mcpText } from "../mcp/common.mjs";
import { compileClosedSchema, closedObject } from "../mcp/schema.mjs";

const PREVIEW="phase7.inventory.linked_receipt.preview",POST="phase7.inventory.linked_receipt.post";
const text=(max,min=1)=>({type:"string",minLength:min,maxLength:max});
const integer=(minimum,maximum)=>({type:"integer",minimum,maximum});
const id=integer(1,Number.MAX_SAFE_INTEGER),token=text(43,43),amount=text(24),quantity=text(24);
const list=(items,maxItems,minItems=0)=>({type:"array",items,maxItems,minItems});
const choice=(...values)=>({type:"string",maxLength:Math.max(...values.map(value=>value.length)),enum:values});
const localCharge=closedObject({kind:choice("duties","transport","additional"),description:text(180),amount,creditAccountId:id});
const requestFields={tradeId:id,expectedVersion:id,requestKey:text(128),postingDate:text(10,10),locationId:id,inventoryAccountId:id,arrivalEvidence:text(2000,8),reason:text(1000,3),confirmPhysicalArrival:{type:"boolean"},confirmNoAdditionalUnpostedCharges:{type:"boolean"},localCharges:list(localCharge,100)};
const requestSchema=closedObject(requestFields,Object.keys(requestFields).filter(key=>key!=="localCharges"));
const row=closedObject({stockItemId:id,quantity,landedValue:amount});
const journal=closedObject({voucherKey:text(128),accountId:id,side:choice("debit","credit"),amount});
const chargeJournal=closedObject({position:integer(0,99),kind:choice("duties","transport","additional"),description:text(180),voucherKey:text(128),debitAccountId:id,creditAccountId:id,amount});
const readySchema=closedObject({status:choice("ready"),tradeId:id,tradeVersion:id,sourceCompanyId:id,destinationCompanyId:id,relationshipId:id,relationshipVersion:id,containerId:id,containerNumber:text(120),sourceOrderIds:list(id,200,1),sourceOrderNumbers:list(text(120),200,1),destinationOrderId:id,destinationOrderNumber:text(120),locationId:id,inventoryAccountId:id,landedCost:amount,localCharges:list(localCharge,100),localChargeTotal:amount,inventoryValue:amount,rows:list(row,3000,1),journal:list(journal,2,2),chargeJournals:list(chargeJournal,100),effectRevision:text(128)});
const blockedSchema=closedObject({status:choice("blocked"),code:choice("already_received","invalid_location","invalid_account","invalid_period","stale_revision","unsupported_workflow")});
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
 require(mcpId(r.requestKey)&&r.arrivalEvidence===r.arrivalEvidence.trim()&&r.reason===r.reason.trim());
 require(r.confirmPhysicalArrival===true&&r.confirmNoAdditionalUnpostedCharges===true);
 require(/^\d{4}-\d{2}-\d{2}$/.test(r.postingDate));
 const charges=r.localCharges??[],kinds=new Map();
 for(const charge of charges){require(charge.description===charge.description.trim()&&money(charge.amount)>0n);if(charge.kind!=="additional"){require(!kinds.has(charge.kind));kinds.set(charge.kind,true)}}
 const date=new Date(r.postingDate+"T00:00:00Z");
 require(Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===r.postingDate&&r.postingDate>="2000-01-01"&&r.postingDate<="2100-12-31");
 return r;
}
function checkPlan(raw,r,companyId){
 const p=readyParser.parse(raw);
 require(p.tradeId===r.tradeId&&p.tradeVersion===r.expectedVersion&&p.sourceCompanyId===companyId&&p.destinationCompanyId!==companyId,"approval_conflict");
 require(p.locationId===r.locationId&&p.inventoryAccountId===r.inventoryAccountId&&mcpId(p.effectRevision),"approval_conflict");
 require(p.sourceOrderIds.length===p.sourceOrderNumbers.length&&new Set(p.sourceOrderIds).size===p.sourceOrderIds.length&&new Set(p.sourceOrderNumbers).size===p.sourceOrderNumbers.length,"approval_conflict");
 const charges=r.localCharges??[];require(canonical(p.localCharges)===canonical(charges)&&p.chargeJournals.length===charges.length,"approval_conflict");
 const localTotal=money(p.localChargeTotal),calculatedLocal=charges.reduce((sum,charge)=>sum+money(charge.amount),0n);
 const seen=new Set(),inventoryValue=money(p.inventoryValue),landed=money(p.landedCost);
 require(landed>0n&&localTotal===calculatedLocal&&inventoryValue===landed+localTotal,"approval_conflict");
 let allocated=0n;
 for(const item of p.rows){require(!seen.has(item.stockItemId)&&qty(item.quantity)>0n&&money(item.landedValue)>0n,"approval_conflict");seen.add(item.stockItemId);allocated+=money(item.landedValue)}
 require(allocated===inventoryValue,"approval_conflict");
 const debit=p.journal.find(line=>line.side==="debit"),credit=p.journal.find(line=>line.side==="credit");
 require(debit&&credit&&debit.voucherKey===credit.voucherKey&&debit.accountId===p.inventoryAccountId&&debit.accountId!==credit.accountId&&money(debit.amount)===landed&&money(credit.amount)===landed,"approval_conflict");
 const voucherKeys=new Set();
 for(const [position,charge] of charges.entries()){
  const effect=p.chargeJournals[position];
  require(effect.position===position&&effect.kind===charge.kind&&effect.description===charge.description&&effect.debitAccountId===p.inventoryAccountId&&effect.creditAccountId===charge.creditAccountId&&effect.debitAccountId!==effect.creditAccountId&&money(effect.amount)===money(charge.amount)&&mcpId(effect.voucherKey)&&!voucherKeys.has(effect.voucherKey),"approval_conflict");
  voucherKeys.add(effect.voucherKey);
 }
 return p;
}
function parsePost(value){const p=postParser.parse(value);require(mcpOpaque(p.previewId));request(p.plan.request);return p}

function createLinkedReceiptIntegration(config){
 const {reviewId,clock,crypto,services}=config??{};
 require(mcpId(reviewId)&&typeof clock?.now==="function"&&["randomToken","sha256","equal"].every(key=>typeof crypto?.[key]==="function")&&services&&["authorizeLinkedReceipt","planLinkedReceipt","receiveLinkedAtomically"].every(key=>typeof services[key]==="function"),"access_denied");
 const previews=new Map(),maxPreviews=128;
 const hash=value=>crypto.sha256(canonical(value));
 const now=()=>{const value=clock.now();require(Number.isSafeInteger(value)&&value>=0&&value<=Number.MAX_SAFE_INTEGER-900000);return value};
 const subject=actor=>{const keys=["employeeId","authEpoch","enrollmentEpoch","clientId","familyId","resource"];require(keys.every(key=>mcpText(actor[key],2048)),"access_denied");return Object.fromEntries(keys.map(key=>[key,actor[key]]))};
 const sweep=time=>{for(const [key,value] of previews)if(value.expiresAt<=time)previews.delete(key)};
 async function build(context,actor,companyId,raw){
  const r=request(raw);require(await services.authorizeLinkedReceipt(context,actor,companyId,r)===true,"access_denied");
  const result=await services.planLinkedReceipt(context,actor,companyId,r);
  if(result?.status==="blocked")return {blocked:blockedParser.parse(result)};
  return {plan:planParser.parse({request:r,companyId,canonicalPlan:checkPlan(result,r,companyId)})};
 }
 function checkApprovalIntent(actor,intent){
  if(intent.operationId===PREVIEW)return true;
  try{
   if(intent.operationId!==POST||intent.version!==reviewId||intent.resource!=="erp.linked_receipts"||intent.action!=="finalize"||intent.risk!=="sensitive")return false;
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
 const posting=descriptor(POST,"finalize","sensitive",parsePost,async(context,actor,intent)=>{
  require(checkApprovalIntent(actor,intent)&&mcpId(intent.idempotencyKey),"approval_conflict");
  const p=parsePost(intent.input),fresh=await build(context,actor,intent.companyId,p.plan.request);
  require(fresh.plan&&canonical(fresh.plan)===canonical(p.plan),"approval_conflict");
  const receipt=await services.receiveLinkedAtomically(context,actor,intent.companyId,fresh.plan,intent.idempotencyKey);
  mcpFields(receipt,["receiptId"]);require(mcpId(receipt.receiptId),"invalid_operation_receipt");return {receiptId:receipt.receiptId};
 });
 const tools=Object.freeze([
  Object.freeze({name:"hmd_linked_receipt_preview",description:"Preview the exact first destination receipt for one canonical linked Properties-to-ERP trade. No posting.",inputSchema:requestSchema,operation:preview}),
  Object.freeze({name:"hmd_linked_receipt_post",description:"Post the exact approved first linked receipt through the ERP transaction service, settling GIT into destination inventory.",inputSchema:postSchema,operation:posting})
 ]);
 function checkProjection(intent,raw,projected){if(intent.operationId!==PREVIEW)return projected;require(canonical(raw)===canonical(projected),"access_denied");return projected}
 return Object.freeze({tools,checkApprovalIntent,checkProjection,operationIds:Object.freeze([PREVIEW,POST])});
}

export { createLinkedReceiptIntegration, PREVIEW as LINKED_RECEIPT_PREVIEW, POST as LINKED_RECEIPT_POST };
