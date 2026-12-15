import { canonical } from "../security/index.mjs";
import { mcpFields, mcpId, mcpOpaque, mcpText, mcpFreeze } from "../mcp/common.mjs";
import { specs, require, requestFor, readResult, verifyEffect, planParserFor, blockedParser } from "./contracts.mjs";
const ERP_COMMIT="b22b2d1ce2e434656546a8f80a3966c745b8d647";
const prefix="phase9.factory.";

function createPhase9Factory(config){
 mcpFields(config,["environment","productionEnabled","erpCommit","bindings","clock","crypto"]);
 require(config.environment==="isolated"&&config.productionEnabled===false&&config.erpCommit===ERP_COMMIT,"access_denied");
 const {clock,crypto}=config;
 require(typeof clock?.now==="function"&&["randomToken","sha256","equal"].every(k=>typeof crypto?.[k]==="function")&&Array.isArray(config.bindings)&&config.bindings.length<=Object.keys(specs).length);
 const tools=[],previews=new Map(),byId=new Map(),keys=new Set();
 const now=()=>{const n=clock.now();require(Number.isSafeInteger(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER-900000);return n};
 const sweep=t=>{for(const [id,p] of previews)if(p.expiresAt<=t)previews.delete(id)};
 const subject=a=>{const keys=["employeeId","authEpoch","enrollmentEpoch","clientId","familyId","resource"];require(keys.every(k=>mcpText(a[k],2048)),"access_denied");return Object.fromEntries(keys.map(k=>[k,a[k]]))};
 const fingerprint=(actor,plan)=>crypto.sha256(canonical({actor:subject(actor),plan}));
 for(const b of config.bindings){
  const k=b?.key,s=Object.hasOwn(specs,k)?specs[k]:null;
  require(s&&!keys.has(k)&&mcpId(b.reviewId)&&typeof b.authorize==="function","access_denied");
  const fields=s.kind==="read"?["read"]:k==="pressing_confirm"?["plan","applyTx","verifyPhysicalScan"]:["plan","applyTx"];
  mcpFields(b,["key","reviewId","authorize",...fields]);
  require(fields.every(x=>typeof b[x]==="function"));keys.add(k);
  const version=b.reviewId,authorize=b.authorize.bind(b),methods=Object.fromEntries(fields.map(x=>[x,b[x].bind(b)]));
  const access=async(ctx,actor,companyId,r)=>require(await authorize(ctx,actor,companyId,r)===true,"access_denied");
  const parse=v=>requestFor(k,v),name="hmd_factory_"+k,id=prefix+k;
  function intentOk(intent,op,action,risk){require(intent.operationId===op&&intent.version===version&&intent.resource===s.resource&&intent.action===action&&intent.risk===risk&&Number.isSafeInteger(intent.companyId)&&intent.companyId>0,"access_denied")}
  function add(name,id,action,risk,inputSchema,parseInput,execute){
   byId.set(id,Object.freeze({k,s,version}));
   const operation=Object.freeze({id,version,resource:s.resource,action,risk,financial:risk==="sensitive"&&s.financial===true,bulk:risk==="sensitive"&&s.bulk===true,reviewed:true,parseInput,execute});
   tools.push(Object.freeze({name,description:s.description,inputSchema,operation}));
  }
  if(s.kind==="read"){
   add(name,id,s.action,"read",s.request,parse,async(ctx,actor,intent)=>{
    intentOk(intent,id,s.action,"read");const r=parse(intent.input);await access(ctx,actor,intent.companyId,r);
    return readResult(k,await methods.read(ctx,actor,intent.companyId,r),intent.companyId,r);
   });continue;
  }
  // Ordinary physical scan / same-day attendance are not financial postings.
  // The host must verify actual scan evidence and current date/role, never accept
  // a fabricated session, operator identity, device time or Admin password.
  if(s.kind==="write"){
   add(name,id,s.action,"write",s.request,parse,async(ctx,actor,intent)=>{
    intentOk(intent,id,s.action,"write");const r=parse(intent.input);
    if(k==="attendance_set"){
     const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Beirut",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(now()));
     const d=Object.fromEntries(parts.map(x=>[x.type,x.value]));
     require(r.date===d.year+"-"+d.month+"-"+d.day,"access_denied");
    }
    await access(ctx,actor,intent.companyId,r);
    if(k==="pressing_confirm")require(await methods.verifyPhysicalScan(ctx,actor,intent.companyId,r)===true,"access_denied");
    const v=await methods.plan(ctx,actor,intent.companyId,r);
    mcpFields(v,["status","effect"]);require(v.status==="ready","access_denied");
    const effect=verifyEffect(k,v.effect,intent.companyId,r,actor);
    const plan=mcpFreeze({companyId:intent.companyId,operation:k,request:r,effect});
    require(mcpId(intent.idempotencyKey));
    const receipt=await methods.applyTx(ctx,actor,intent.companyId,plan,intent.idempotencyKey);
    mcpFields(receipt,["receiptId","effect"]);require(mcpId(receipt.receiptId),"invalid_operation_receipt");
    require(canonical(verifyEffect(k,receipt.effect,intent.companyId,r,actor))===canonical(effect),"approval_conflict");
    return {receiptId:receipt.receiptId};
   });continue;
  }
  const parser=planParserFor(k);
  const parsePost=v=>{const p=parser.parse(v);require(mcpOpaque(p.previewId));parse(p.plan.request);return p};
  const previewOp=id+".preview",postOp=id+".post";
  async function plan(ctx,actor,companyId,r){
   await access(ctx,actor,companyId,r);
   const v=await methods.plan(ctx,actor,companyId,r);
   if(v?.status==="blocked")return {blocked:blockedParser.parse(v)};
   mcpFields(v,["status","effect"]);require(v.status==="ready");
   return {plan:mcpFreeze({companyId,operation:k,request:r,effect:verifyEffect(k,v.effect,companyId,r,actor)})};
  }
  add(name+"_preview",previewOp,"view","read",s.request,parse,async(ctx,actor,intent)=>{
   intentOk(intent,previewOp,"view","read");const result=await plan(ctx,actor,intent.companyId,parse(intent.input));if(result.blocked)return result.blocked;
   const t=now();sweep(t);require(previews.size<128,"security_unavailable");
   const previewId=crypto.randomToken(),mark=fingerprint(actor,result.plan);require(mcpOpaque(previewId)&&mcpOpaque(mark)&&!previews.has(previewId),"security_unavailable");
   const expiresAt=t+900000;previews.set(previewId,Object.freeze({mark,expiresAt,postOp,version}));
   return mcpFreeze({status:"ready",previewId,expiresAt,plan:result.plan});
  });
  add(name,postOp,s.action,"sensitive",parser.schema,parsePost,async(ctx,actor,intent)=>{
   intentOk(intent,postOp,s.action,"sensitive");require(checkApprovalIntent(actor,intent)&&mcpId(intent.idempotencyKey),"approval_conflict");
   const p=parsePost(intent.input),r=parse(p.plan.request),fresh=await plan(ctx,actor,intent.companyId,r);
   require(fresh.plan&&canonical(fresh.plan)===canonical(p.plan),"approval_conflict");
   // The trusted adapter must read back actual persisted effects on the same
   // transaction, not echo the approved plan. Mismatch aborts the transaction.
   const receipt=await methods.applyTx(ctx,actor,intent.companyId,fresh.plan,intent.idempotencyKey);
   mcpFields(receipt,["receiptId","effect"]);require(mcpId(receipt.receiptId),"invalid_operation_receipt");
   require(canonical(verifyEffect(k,receipt.effect,intent.companyId,r,actor))===canonical(fresh.plan.effect),"approval_conflict");
   return {receiptId:receipt.receiptId};
  });
 }
 function checkApprovalIntent(actor,intent){
  if(!intent.operationId.startsWith(prefix))return true;
  const b=byId.get(intent.operationId);if(!b)return false;
  if(!intent.operationId.endsWith(".post"))return true;
  try{
   if(intent.version!==b.version||intent.action!==b.s.action||intent.resource!==b.s.resource||intent.risk!=="sensitive")return false;
   const p=planParserFor(b.k).parse(intent.input);if(p.plan.companyId!==intent.companyId)return false;
   sweep(now());const r=previews.get(p.previewId);
   return !!r&&r.postOp===intent.operationId&&r.version===b.version&&crypto.equal(r.mark,fingerprint(actor,p.plan))===true;
  }catch{return false}
 }
 function checkProjection(intent,raw,projected){
  const b=byId.get(intent.operationId);if(!b)return projected;
  // Factory scoped records and exact plans cannot be safely represented after
  // arbitrary field/row redaction. Host must authorize the entire result.
  require(canonical(raw)===canonical(projected),"access_denied");
  return b.s.kind==="read"?readResult(b.k,projected,intent.companyId,intent.input):projected;
 }
 return Object.freeze({environment:"isolated",productionEnabled:false,tools:Object.freeze(tools),checkApprovalIntent,checkProjection});
}
export { createPhase9Factory, ERP_COMMIT };
