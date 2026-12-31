import { SecurityFault, requireSecurity, requireRecognized, isPlain, bounded, opaque, identifier, companyIdValid, strictObject, deepFreeze, canonical, snapshot, validateHttps, validateResource, digest, newSecret, nowMs, equalSecret, recordAudit, createTransactionRunner, buildClientRegistry, buildOperationRegistry } from "./primitives.mjs";

function createIdentityService({identity,policy,clock,crypto,run}){
 async function active(tx,employeeId){
  requireSecurity(identifier(employeeId),"access_denied");
  const row=await identity.getEmployee(tx.context,employeeId);
  requireSecurity(row&&row.employeeId===employeeId&&row.active===true&&bounded(row.authEpoch,128),"access_denied");
  return Object.freeze({employeeId,authEpoch:row.authEpoch});
 }
 async function enrolled(tx,employeeId){
  const person=await active(tx,employeeId);
  const row=await tx.get("enrollment",employeeId);
  requireSecurity(row&&row.enabled===true&&opaque(row.epoch),"access_denied");
  return Object.freeze({...person,enrollmentEpoch:row.epoch});
 }
 async function verifyBrowser(tx,proof,purpose,binding){
  requireSecurity(proof!==undefined&&proof!==null,"access_denied");
  const result=await identity.verifyBrowserProof(tx,proof,purpose,digest(crypto,canonical(binding)));
  requireSecurity(result&&identifier(result.employeeId)&&bounded(result.authEpoch,128),"access_denied");
  const current=await active(tx,result.employeeId);
  requireSecurity(current.authEpoch===result.authEpoch,"access_denied");
  return current;
 }
 async function assertEnabled(tx){requireRecognized(await identity.isConnectorEnabled(tx.context)===true,"connector_disabled")}
 async function setEnrollment(request,browserProof){
  const input=snapshot(strictObject(request,["employeeId","enabled"]),1024);
  requireSecurity(identifier(input.employeeId)&&typeof input.enabled==="boolean");
  return run("enrollment_change",async tx=>{
   const admin=await verifyBrowser(tx,browserProof,"enrollment_change",input);
   requireSecurity(await policy.allowEnrollmentChange(tx.context,admin.employeeId,input.employeeId,input.enabled)===true,"access_denied");
   if(input.enabled)await active(tx,input.employeeId);
   const row=await tx.get("enrollment",input.employeeId);
   // Even repeated enable/disable requests rotate the enrollment epoch and revoke old grants.
   const next={enabled:input.enabled,epoch:newSecret(crypto),updatedAt:nowMs(clock),updatedBy:admin.employeeId};
   if(row)await tx.replace("enrollment",input.employeeId,next);else await tx.insert("enrollment",input.employeeId,next);
   await recordAudit(tx,clock,"enrollment_change","allowed",{actorId:admin.employeeId,subjectId:input.employeeId,enabled:input.enabled});
   return {employeeId:input.employeeId,enabled:input.enabled};
  });
 }
 return {active,enrolled,verifyBrowser,assertEnabled,setEnrollment};
}

export { createIdentityService };
