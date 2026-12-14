import { McpFault, mcpAssert, mcpObject, mcpFields, mcpCopy, mcpFreeze, mcpText, mcpId, mcpOpaque } from "./common.mjs";

function createIsolatedBrowserConsent({clock,crypto,readSession,issueProof,maxPending=256,ttlMs=300000}){
 mcpAssert(clock&&crypto&&typeof readSession==="function"&&typeof issueProof==="function"&&Number.isSafeInteger(maxPending)&&maxPending>=1&&maxPending<=1000&&Number.isSafeInteger(ttlMs)&&ttlMs>=1000&&ttlMs<=600000,"invalid_host");
 const pending=new Map();
 function currentTime(){const n=clock.now();mcpAssert(Number.isSafeInteger(n)&&n>=0,"invalid_host");return n}
 function clean(now){for(const [key,row] of pending)if(row.expiresAt<=now)pending.delete(key)}
 async function verified(context){
  const s=await readSession(context);
  if(!s||s.active!==true||!mcpId(s.employeeId)||!mcpOpaque(s.sessionBinding)||!mcpText(s.authEpoch,128))return null;
  return {employeeId:s.employeeId,sessionBinding:s.sessionBinding,authEpoch:s.authEpoch};
 }
 async function beginConsent(context,request){
  const session=await verified(context);if(!session)return null;
  const now=currentTime();clean(now);
  mcpAssert(pending.size<maxPending,"temporarily_unavailable");
  const consentId=crypto.randomToken(),csrf=crypto.randomToken();
  mcpAssert(mcpOpaque(consentId)&&mcpOpaque(csrf)&&!pending.has(consentId),"invalid_host");
  pending.set(consentId,{...session,csrfDigest:crypto.sha256(csrf),request:mcpFreeze(mcpCopy(request,8192)),expiresAt:now+ttlMs});
  return {consentId,csrf};
 }
 async function finishConsent(context,form){
  const session=await verified(context);if(!session)return null;
  const now=currentTime();clean(now);
  const row=pending.get(form.consentId);
  if(!row||row.employeeId!==session.employeeId||row.authEpoch!==session.authEpoch||row.sessionBinding!==session.sessionBinding||!mcpOpaque(form.csrf)||!crypto.equal(row.csrfDigest,crypto.sha256(form.csrf))||!["approve","deny"].includes(form.decision))return null;
  // Consume before awaiting proof issuance so concurrent decisions cannot create
  // two codes. Rejected or failed proof issuance requires a new consent.
  pending.delete(form.consentId);
  if(form.decision==="deny")return {request:row.request,decision:"deny"};
  const issued=await issueProof(context,row.request,{consentId:form.consentId,decision:"approve",verifiedSession:session});
  if(!issued||!mcpOpaque(issued.proof))return null;
  return {request:row.request,decision:"approve",browserProof:issued.proof};
 }
 return Object.freeze({beginConsent,finishConsent});
}

export { createIsolatedBrowserConsent };
