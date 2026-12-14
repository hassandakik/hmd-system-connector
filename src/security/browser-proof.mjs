import { canonical } from "./primitives.mjs";

function proofCheck(ok){if(!ok)throw Error("Browser proof denied")}

function createBrowserProofService({store,crypto,clock,host,ttlMs=60000}){
 proofCheck(store&&typeof store.transaction==="function"&&crypto&&typeof crypto.randomToken==="function"&&typeof crypto.sha256==="function"&&typeof crypto.equal==="function"&&clock&&typeof clock.now==="function"&&host&&typeof host.verifyHumanIntent==="function"&&typeof host.readEmployee==="function");
 proofCheck(Number.isSafeInteger(ttlMs)&&ttlMs>=1000&&ttlMs<=120000);
 const purposes=new Set(["oauth_consent","enrollment_change","approval_review","approval_decision"]);
 const opaque=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{43}$/.test(x);
 const validId=x=>typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(x);
 const validEpoch=x=>typeof x==="string"&&x.length>0&&x.length<=128&&!/[\u0000-\u001f\u007f]/.test(x);
 const time=()=>{const n=clock.now();proofCheck(Number.isSafeInteger(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER-120000);return n};
 const hash=x=>{const value=crypto.sha256(x);proofCheck(opaque(value));return value};
 async function current(ctx,person){
  if(!person||!validId(person.employeeId)||!validEpoch(person.authEpoch))return null;
  const live=await host.readEmployee(ctx,person.employeeId);
  return live&&live.employeeId===person.employeeId&&live.active===true&&live.authEpoch===person.authEpoch?{employeeId:live.employeeId,authEpoch:live.authEpoch}:null;
 }
 async function issue(purpose,binding,verifiedBrowserContext){
  proofCheck(purposes.has(purpose)&&verifiedBrowserContext!=null);
  const bindingDigest=hash(canonical(binding));
  return store.transaction(async tx=>{
   // The host must verify an actual ERP browser session, CSRF protection and
   // an explicit human confirmation bound to this digest (review is read-only).
   const person=await current(tx.context,await host.verifyHumanIntent(tx.context,verifiedBrowserContext,purpose,bindingDigest));
   proofCheck(person);
   const proof=crypto.randomToken();proofCheck(opaque(proof));
   const expiresAt=time()+ttlMs;
   await tx.insert("browser_proof",hash(proof),{...person,purpose,bindingDigest,expiresAt,used:false});
   await tx.audit({event:"browser_proof_issue",outcome:"allowed",at:time(),actorId:person.employeeId,purpose});
   return {proof,expiresAt};
  });
 }
 async function consume(tx,proof,purpose,bindingDigest){
  // Called inside the kernel's grant/approval/enrollment transaction, never
  // exposed as an MCP tool or a generic HTTP token verification endpoint.
  if(!purposes.has(purpose)||!opaque(proof)||!opaque(bindingDigest))return null;
  const key=hash(proof),row=await tx.get("browser_proof",key);
  if(!row||row.used!==false||row.expiresAt<=time()||row.purpose!==purpose||!opaque(row.bindingDigest)||crypto.equal(row.bindingDigest,bindingDigest)!==true)return null;
  const person=await current(tx.context,row);
  if(!person)return null;
  await tx.replace("browser_proof",key,{...row,used:true,usedAt:time()});
  return person;
 }
 return Object.freeze({issue,consume});
}

export { createBrowserProofService };
