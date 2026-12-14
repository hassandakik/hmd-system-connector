import { SecurityFault, requireSecurity, isPlain, bounded, opaque, identifier, companyIdValid, strictObject, deepFreeze, canonical, snapshot, validateHttps, validateResource, digest, newSecret, nowMs, equalSecret, recordAudit, createTransactionRunner, buildClientRegistry, buildOperationRegistry } from "./primitives.mjs";

function createOperationService({clock,crypto,registry,policy,identityService,oauth,run,ttl,allowSelfApproval}){
 const hash=value=>digest(crypto,canonical(value));
 function intentFor(request){
  const raw=snapshot(strictObject(request,["operationId","companyId","input"],["idempotencyKey"]),256000);
  const d=registry.get(raw.operationId);
  requireSecurity(d&&companyIdValid(raw.companyId),"access_denied");
  const isRead=d.risk==="read";
  requireSecurity(isRead?raw.idempotencyKey===undefined:identifier(raw.idempotencyKey),"invalid_request");
  let input;
  try{input=snapshot(d.parseInput(raw.input),256000)}catch{throw new SecurityFault("invalid_request")}
  const intent=snapshot({operationId:d.id,version:d.version,resource:d.resource,action:d.action,risk:d.risk,companyId:raw.companyId,input,idempotencyKey:isRead?null:raw.idempotencyKey});
  return {descriptor:d,intent};
 }
 async function allow(tx,actor,intent){
  requireSecurity(await policy.allowOperation(tx.context,actor,intent)===true,"access_denied");
 }
 const fingerprint=(actor,intent)=>hash({employeeId:actor.employeeId,clientId:actor.clientId,familyId:actor.familyId,intent});
 const idempotencyIndex=(actor,intent)=>hash({employeeId:actor.employeeId,companyId:intent.companyId,key:intent.idempotencyKey});
 const receiptFingerprint=(actor,intent)=>hash({employeeId:actor.employeeId,intent});
 function validateCurrentDescriptor(intent){
  const d=registry.get(intent.operationId);
  requireSecurity(d&&d.version===intent.version&&d.action===intent.action&&d.resource===intent.resource&&d.risk===intent.risk,"approval_conflict");
  requireSecurity(canonical(d.parseInput(intent.input))===canonical(intent.input),"approval_conflict");
 }
 async function currentApproval(tx,approvalId){
  requireSecurity(opaque(approvalId),"approval_required");
  const row=await tx.get("approval",approvalId);
  requireSecurity(row&&row.expiresAt>nowMs(clock),"approval_expired");
  validateCurrentDescriptor(row.intent);
  const actor=await oauth.validateActor(tx,row.actor);
  requireSecurity(fingerprint(actor,row.intent)===row.fingerprint,"approval_conflict");
  await allow(tx,actor,row.intent);
  return {row,actor};
 }
 async function canApprove(tx,approver,actor,intent){
  requireSecurity(allowSelfApproval||approver.employeeId!==actor.employeeId,"access_denied");
  requireSecurity(await policy.allowApproval(tx.context,approver.employeeId,actor,intent)===true,"access_denied");
 }
 async function requestApproval(token,request){
  const {intent}=intentFor(request);requireSecurity(intent.risk==="sensitive","invalid_request");
  return run("approval_request",async tx=>{
   const actor=await oauth.authenticate(tx,token);await allow(tx,actor,intent);
   const index=idempotencyIndex(actor,intent),mark=fingerprint(actor,intent);
   const priorWrite=await tx.get("idempotency",index);requireSecurity(!priorWrite,"idempotency_conflict");
   const prior=await tx.get("approval_index",index);
   if(prior){
    requireSecurity(prior.fingerprint===mark,"approval_conflict");
    const existing=await tx.get("approval",prior.approvalId);
    requireSecurity(existing&&existing.expiresAt>nowMs(clock)&&["pending","approved"].includes(existing.status),"approval_expired");
    return {approvalId:prior.approvalId,fingerprint:mark,status:existing.status,expiresAt:existing.expiresAt};
   }
   const approvalId=newSecret(crypto),expiresAt=nowMs(clock)+ttl.approvalMs;
   const row={actor,intent,fingerprint:mark,status:"pending",expiresAt,approver:null};
   await tx.insert("approval",approvalId,row);await tx.insert("approval_index",index,{approvalId,fingerprint:mark});
   await recordAudit(tx,clock,"approval_request","allowed",{actorId:actor.employeeId,clientId:actor.clientId,companyId:intent.companyId,operationId:intent.operationId,fingerprint:mark});
   return {approvalId,fingerprint:mark,status:"pending",expiresAt};
  });
 }
 async function reviewApproval(approvalId,browserProof){
  return run("approval_review",async tx=>{
   await identityService.assertEnabled(tx);
   const approver=await identityService.verifyBrowser(tx,browserProof,"approval_review",{approvalId});
   const {row,actor}=await currentApproval(tx,approvalId);
   requireSecurity(row.status==="pending","approval_conflict");
   await canApprove(tx,approver,actor,row.intent);
   await recordAudit(tx,clock,"approval_review","allowed",{actorId:approver.employeeId,companyId:row.intent.companyId,operationId:row.intent.operationId,fingerprint:row.fingerprint});
   return {approvalId,fingerprint:row.fingerprint,intent:snapshot(row.intent),requestedBy:actor.employeeId,expiresAt:row.expiresAt};
  });
 }
 async function decideApproval(raw,browserProof){
  const decision=snapshot(strictObject(raw,["approvalId","fingerprint","decision"]),4096);
  requireSecurity(opaque(decision.approvalId)&&opaque(decision.fingerprint)&&["approve","reject"].includes(decision.decision));
  return run("approval_decision",async tx=>{
   await identityService.assertEnabled(tx);
   const approver=await identityService.verifyBrowser(tx,browserProof,"approval_decision",decision);
   const {row,actor}=await currentApproval(tx,decision.approvalId);
   requireSecurity(row.status==="pending"&&equalSecret(crypto,row.fingerprint,decision.fingerprint),"approval_conflict");
   await canApprove(tx,approver,actor,row.intent);
   const status=decision.decision==="approve"?"approved":"rejected";
   await tx.replace("approval",decision.approvalId,{...row,status,approver,decidedAt:nowMs(clock)});
   await recordAudit(tx,clock,"approval_decision","allowed",{actorId:approver.employeeId,subjectId:actor.employeeId,companyId:row.intent.companyId,operationId:row.intent.operationId,fingerprint:row.fingerprint,decision:status});
   return {approvalId:decision.approvalId,status};
  });
 }
 async function execute(token,request,approvalId){
  const {descriptor,intent}=intentFor(request);
  requireSecurity(approvalId===undefined||opaque(approvalId));
  return run("operation_execute",async tx=>{
   const actor=await oauth.authenticate(tx,token);await allow(tx,actor,intent);
   const details={actorId:actor.employeeId,clientId:actor.clientId,companyId:intent.companyId,operationId:intent.operationId};
   if(intent.risk==="read"){
    requireSecurity(approvalId===undefined);
    const result=await descriptor.execute(tx.context,actor,intent);
    const data=snapshot(await policy.projectRead(tx.context,actor,intent,result),512000);
    await recordAudit(tx,clock,"operation_read","allowed",details);
    return {status:"read",data};
   }
   const index=idempotencyIndex(actor,intent),mark=receiptFingerprint(actor,intent);
   const previous=await tx.get("idempotency",index);
   if(previous){
    requireSecurity(equalSecret(crypto,previous.fingerprint,mark),"idempotency_conflict");
    await recordAudit(tx,clock,"operation_replay","allowed",details);
    return {status:"committed",receiptId:previous.receiptId,replayed:true};
   }
   if(intent.risk==="sensitive"){
    requireSecurity(approvalId,"approval_required");
    const {row,actor:requester}=await currentApproval(tx,approvalId);
    requireSecurity(row.status==="approved"&&row.approver&&equalSecret(crypto,row.fingerprint,fingerprint(actor,intent))&&requester.employeeId===actor.employeeId,"approval_required");
    const approver=await identityService.active(tx,row.approver.employeeId);
    requireSecurity(approver.authEpoch===row.approver.authEpoch,"approval_required");
    await canApprove(tx,approver,actor,intent);
    // Consumption, canonical ERP operation, receipt, and audit must commit together.
    await tx.replace("approval",approvalId,{...row,status:"consumed",consumedAt:nowMs(clock)});
   }else requireSecurity(approvalId===undefined);
   const result=await descriptor.execute(tx.context,actor,intent);
   requireSecurity(isPlain(result)&&Object.keys(result).length===1&&identifier(result.receiptId),"invalid_operation_receipt");
   await tx.insert("idempotency",index,{fingerprint:mark,receiptId:result.receiptId,at:nowMs(clock)});
   await recordAudit(tx,clock,"operation_write","allowed",{...details,fingerprint:mark,receiptId:result.receiptId});
   return {status:"committed",receiptId:result.receiptId,replayed:false};
  });
 }
 return {requestApproval,reviewApproval,decideApproval,execute};
}

export { createOperationService };
