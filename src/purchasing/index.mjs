import { canonical, SecurityFault } from "../security/index.mjs";
import { mcpFreeze, mcpId, mcpOpaque, mcpFields, mcpText } from "../mcp/common.mjs";
import { compileClosedSchema, closedObject } from "../mcp/schema.mjs";
import { limits, names, cents, fixed, money, decodeCsvText, normalizePurchaseSheet } from "./rows.mjs";
import { createLinkedPurchaseIntegration, LINKED_PREVIEW, LINKED_POST } from "./linked.mjs";

const ERP_COMMIT="b22b2d1ce2e434656546a8f80a3966c745b8d647";
const PREVIEW="phase6.purchase.preview",POST="phase6.purchase.post";
const text=(n,min=1)=>({type:"string",minLength:min,maxLength:n});
const int=(minimum,maximum)=>({type:"integer",minimum,maximum});
const id=int(1,Number.MAX_SAFE_INTEGER);
const list=(items,maxItems,minItems=0)=>({type:"array",items,maxItems,minItems});
const choice=(...values)=>({type:"string",maxLength:Math.max(...values.map(x=>x.length)),enum:values});
const token=text(43,43);
const requestSchema=closedObject({fileId:token,containerNumber:text(80),supplierId:id,importDate:text(10,10),currency:choice("USD","ZMW"),exchangeRate:text(18),allowNegativeQuantities:{type:"boolean"},newItems:list(closedObject({row:int(2,201),uom:text(20)}),200,1),newAliases:list(closedObject({row:int(2,201),stockItemId:id}),200,1)},["fileId","containerNumber","supplierId","importDate","currency"]);
const issue=closedObject({row:int(0,201),code:choice("unmapped","ambiguous_alias","supplier_mismatch","supplier_not_allowed","duplicate_import","container_conflict","unsupported_company_policy","invalid_account","invalid_period","invalid_amount","unsupported_workflow")});
const row=closedObject({row:int(2,201),poNumber:text(80),barcode:text(80),itemName:text(160,0),quantity:text(24),rate:text(24),lineTotal:text(24)});
const charges=closedObject(Object.fromEntries(names.map(n=>[n,text(24)])));
const normalized=closedObject({supplierCode:text(80),items:list(row,200,1),charges,itemsTotal:text(24),chargesTotal:text(24),grandTotal:text(24)});
const mapping=closedObject({row:int(2,201),stockItemId:int(0,Number.MAX_SAFE_INTEGER),match:choice("code","alias","create","add_alias")});
const order=closedObject({poNumber:text(80),itemsTotal:text(24),charges,grandTotal:text(24)});
const journal=closedObject({voucherKey:text(80),accountId:id,side:choice("debit","credit"),amount:text(24)});
const readySchema=closedObject({status:choice("ready"),supplierCode:text(80),mappings:list(mapping,200,1),orders:list(order,200,1),journal:list(journal,400,2),effectRevision:text(128)});
const blockedSchema=closedObject({status:choice("blocked"),issues:list(issue,200,1)});
const planSchema=closedObject({request:requestSchema,companyId:id,fileSha256:token,document:normalized,canonicalPlan:readySchema});
const postSchema=closedObject({previewId:token,plan:planSchema});
const requestParser=compileClosedSchema(requestSchema),planParser=compileClosedSchema(planSchema),postParser=compileClosedSchema(postSchema),readyParser=compileClosedSchema(readySchema),blockedParser=compileClosedSchema(blockedSchema);
const require=(ok,code="invalid_request")=>{if(!ok)throw new SecurityFault(code)};
function request(value){
 const r=requestParser.parse(value);
 require(mcpOpaque(r.fileId)&&mcpText(r.containerNumber,80)&&r.containerNumber===r.containerNumber.trim()&&!/^FD[-_]/i.test(r.containerNumber));
 require(/^\d{4}-\d{2}-\d{2}$/.test(r.importDate));
 const d=new Date(r.importDate+"T00:00:00Z");
 require(Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===r.importDate&&r.importDate>="2000-01-01"&&r.importDate<="2100-12-31");
 require(r.currency==="USD"?r.exchangeRate===undefined:validRate(r.exchangeRate)&&!r.allowNegativeQuantities);
 const rows=[...(r.newItems??[]),...(r.newAliases??[])];
 require(new Set(rows.map(x=>x.row)).size===rows.length&&(r.newItems??[]).every(x=>/^[A-Za-z0-9][A-Za-z0-9 ._-]{0,19}$/.test(x.uom)&&x.uom===x.uom.trim()));
 return r;
}
function parsePost(value){
 const p=postParser.parse(value);
 require(mcpOpaque(p.previewId)&&mcpOpaque(p.plan.fileSha256));request(p.plan.request);
 return p;
}
function validRate(value){return typeof value==="string"&&/^(0|[1-9][0-9]{0,9})([.][0-9]{1,6})?$/.test(value)&&/[1-9]/.test(value)}
function checkPlan(doc,p,r){
 const rate=BigInt((r.exchangeRate??"1").split(".")[0])*1000000n+BigInt(((r.exchangeRate??"1").split(".")[1]??"").padEnd(6,"0"));
 const base=s=>s.startsWith("-")?-cents(s.slice(1)):(cents(s)*1000000n+rate/2n)/rate;
 for(const m of p.mappings){
  const create=r.newItems?.find(x=>x.row===m.row),alias=r.newAliases?.find(x=>x.row===m.row);
  require(create?m.match==="create"&&m.stockItemId===0:alias?m.match==="add_alias"&&m.stockItemId===alias.stockItemId:m.stockItemId>0&&["code","alias"].includes(m.match),"approval_conflict");
 }
 require([...(r.newItems??[]),...(r.newAliases??[])].every(x=>p.mappings.some(m=>m.row===x.row)),"approval_conflict");
 require(p.supplierCode===doc.supplierCode&&mcpId(p.effectRevision),"approval_conflict");
 const mapped=new Set(p.mappings.map(x=>x.row));
 require(mapped.size===doc.items.length&&p.mappings.length===doc.items.length&&doc.items.every(x=>mapped.has(x.row)),"approval_conflict");
 const totals=new Map();
 for(const i of doc.items)totals.set(i.poNumber,(totals.get(i.poNumber)??0n)+base(i.lineTotal));
 const seen=new Set(),sums=Object.fromEntries(names.map(n=>[n,0n]));
 let grand=0n;
 for(const order of p.orders){
  require(totals.has(order.poNumber)&&!seen.has(order.poNumber)&&money(order.itemsTotal)===fixed(totals.get(order.poNumber)),"approval_conflict");seen.add(order.poNumber);
  let amount=totals.get(order.poNumber);
  for(const n of names){const v=cents(order.charges[n]);sums[n]+=v;amount+=n==="discount"?-v:v}
  require(amount>=0n&&cents(order.grandTotal)===amount,"approval_conflict");grand+=amount;
 }
 require(seen.size===totals.size&&names.every(n=>sums[n]===base(doc.charges[n]))&&grand>0n,"approval_conflict");
 const balance=new Map();
 for(const j of p.journal){
  require(mcpId(j.voucherKey)&&cents(j.amount)>0n,"approval_conflict");
  const old=balance.get(j.voucherKey)??{debit:0n,credit:0n};old[j.side]+=cents(j.amount);balance.set(j.voucherKey,old);
 }
 require([...balance.values()].every(x=>x.debit>0n&&x.debit===x.credit),"approval_conflict");
 return p;
}
function createPhase6Purchasing(config){
 mcpFields(config,["environment","productionEnabled","erpCommit","reviewId","vault","clock","crypto","services",...(config?.linkedServices===undefined?[]:["linkedServices"])]);
 require(config.environment==="isolated"&&config.productionEnabled===false&&config.erpCommit===ERP_COMMIT&&mcpId(config.reviewId),"access_denied");
 const {vault,clock,crypto,services}=config;
 require(vault?.environment==="isolated"&&typeof vault.get==="function"&&typeof clock?.now==="function"&&["randomToken","sha256","equal"].every(k=>typeof crypto?.[k]==="function")&&["decodeXlsx","authorizeImport","planPurchase","postAtomically"].every(k=>typeof services?.[k]==="function"),"access_denied");
 const reviewId=config.reviewId,previews=new Map(),maxPreviews=128;
 const linked=config.linkedServices?createLinkedPurchaseIntegration({reviewId,vault,clock,crypto,decodeXlsx:services.decodeXlsx.bind(services),services:config.linkedServices}):null;
 const get=vault.get.bind(vault),decode=services.decodeXlsx.bind(services),authorize=services.authorizeImport.bind(services),planPurchase=services.planPurchase.bind(services),post=services.postAtomically.bind(services);
 const hash=v=>crypto.sha256(canonical(v));
 const now=()=>{const n=clock.now();require(Number.isSafeInteger(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER-900000);return n};
 const subject=actor=>{require(["employeeId","authEpoch","enrollmentEpoch","clientId","familyId","resource"].every(k=>mcpText(actor[k],2048)),"access_denied");return Object.fromEntries(["employeeId","authEpoch","enrollmentEpoch","clientId","familyId","resource"].map(k=>[k,actor[k]]))};
 function sweep(t){for(const [k,p] of previews)if(p.expiresAt<=t)previews.delete(k)}
 async function build(context,actor,companyId,raw){
  const r=request(raw);
  require(await authorize(context,actor,companyId,r)===true,"access_denied");
  const file=await get(actor,companyId,r.fileId);
  require(file?.ref?.fileId===r.fileId&&mcpOpaque(file.ref.sha256)&&Number.isSafeInteger(file.ref.expiresAt)&&file.ref.expiresAt>now()&&file.bytes instanceof Uint8Array&&file.bytes.byteLength===file.ref.size&&file.bytes.byteLength>0&&file.bytes.byteLength<=limits.maxFileBytes,"access_denied");
  let rows;
  if(file.ref.mediaType==="text/csv")rows=decodeCsvText(new TextDecoder("utf-8",{fatal:true}).decode(file.bytes));
  else if(file.ref.mediaType==="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")rows=await decode(context,new Uint8Array(file.bytes),limits);
  else throw new SecurityFault("invalid_request");
  const doc=normalizePurchaseSheet(rows,r);
  const result=await planPurchase(context,actor,companyId,r,doc,file.ref.sha256);
  // Canonical planner performs tenant/record, supplier, code/alias, duplicate,
  // currency, period, account and supported-workflow checks.
  if(result?.status==="blocked")return {blocked:blockedParser.parse(result)};
  const canonicalPlan=checkPlan(doc,readyParser.parse(result),r);
  return {plan:planParser.parse({request:r,companyId,fileSha256:file.ref.sha256,document:doc,canonicalPlan}),expiresAt:file.ref.expiresAt};
 }
 function checkApprovalIntent(actor,intent){
  if(intent.operationId===LINKED_PREVIEW||intent.operationId===LINKED_POST)return linked?.checkApprovalIntent(actor,intent)===true;
  if(intent.operationId!==POST)return true;
  try{
   if(intent.version!==reviewId||intent.resource!=="erp.purchase_orders"||intent.action!=="import"||intent.risk!=="sensitive")return false;
   const p=parsePost(intent.input);if(p.plan.companyId!==intent.companyId)return false;
   sweep(now());const record=previews.get(p.previewId);
   return !!record&&crypto.equal(record.fingerprint,hash({actor:subject(actor),plan:p.plan}))===true;
  }catch{return false}
 }
 function descriptor(id,action,risk,parseInput,execute){
  return Object.freeze({id,version:reviewId,resource:"erp.purchase_orders",action,risk,financial:risk==="sensitive",bulk:risk==="sensitive",reviewed:true,parseInput,execute});
 }
 const preview=descriptor(PREVIEW,"view","read",request,async(context,actor,intent)=>{
  require(Number.isSafeInteger(intent.companyId)&&intent.companyId>0&&intent.operationId===PREVIEW&&intent.version===reviewId);
  const result=await build(context,actor,intent.companyId,intent.input);
  if(result.blocked)return result.blocked;
  const t=now();sweep(t);require(previews.size<maxPreviews&&result.expiresAt>t,"security_unavailable");
  const previewId=crypto.randomToken(),fingerprint=hash({actor:subject(actor),plan:result.plan});
  require(mcpOpaque(previewId)&&mcpOpaque(fingerprint)&&!previews.has(previewId),"security_unavailable");
  const expiresAt=Math.min(t+900000,result.expiresAt);
  previews.set(previewId,Object.freeze({fingerprint,expiresAt}));
  return mcpFreeze({status:"ready",previewId,expiresAt,plan:result.plan});
 });
 const posting=descriptor(POST,"import","sensitive",parsePost,async(context,actor,intent)=>{
  require(checkApprovalIntent(actor,intent)&&mcpId(intent.idempotencyKey),"approval_conflict");
  const p=parsePost(intent.input),fresh=await build(context,actor,intent.companyId,p.plan.request);
  require(fresh.plan&&canonical(fresh.plan)===canonical(p.plan),"approval_conflict");
  // Canonical adapter MUST reserve natural import identity and perform every
  // ERP mutation in this exact transaction. No legacy route, nested independent
  // transaction or notification before commit.
  const receipt=await post(context,actor,intent.companyId,fresh.plan,intent.idempotencyKey);
  mcpFields(receipt,["receiptId"]);require(mcpId(receipt.receiptId),"invalid_operation_receipt");
  return {receiptId:receipt.receiptId};
 });
 const tools=Object.freeze([
  Object.freeze({name:"hmd_purchase_import_preview",description:"Preview a scoped USD or approved ZMW purchase import including explicit stock mappings from a trusted spreadsheet reference. No business posting.",inputSchema:requestSchema,operation:preview}),
  Object.freeze({name:"hmd_purchase_import_post",description:"Post the exact validated USD or approved ZMW purchase plan after independent human approval and revalidation. No linked-company or special workflows.",inputSchema:postSchema,operation:posting}),
  ...(linked?.tools??[])
 ]);
 function checkProjection(intent,raw,projected){
  if(intent.operationId===LINKED_PREVIEW)return linked.checkProjection(intent,raw,projected);
  if(intent.operationId!==PREVIEW)return projected;
  // Canonical field projection must authorize the entire plan. No partial,
  // redacted or altered plan may be offered for approval.
  require(canonical(raw)===canonical(projected),"access_denied");return projected;
 }
 return Object.freeze({environment:"isolated",productionEnabled:false,tools,checkApprovalIntent,checkProjection});
}
export { createPhase6Purchasing, ERP_COMMIT };
