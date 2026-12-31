import { SecurityFault, requireSecurity, requireRecognized, isPlain, bounded, opaque, identifier, companyIdValid, strictObject, deepFreeze, canonical, snapshot, validateHttps, validateResource, digest, newSecret, nowMs, equalSecret, recordAudit, createTransactionRunner, buildClientRegistry, buildOperationRegistry } from "./primitives.mjs";

function createOAuthService({store,clock,crypto,clients,resource,identityService,run,ttl}){
 const h=(value)=>digest(crypto,value);
 function clientFor(input,requireSecret){
  const client=clients.get(input.clientId);requireSecurity(client,"invalid_client");
  if(requireSecret){
   if(client.type==="confidential")requireSecurity(bounded(input.clientSecret,512)&&equalSecret(crypto,h(input.clientSecret),client.secretDigest),"invalid_client");
   else requireSecurity(input.clientSecret===undefined,"invalid_client");
  }
  return client;
 }
 async function validateFamily(tx,family){
  requireSecurity(family&&family.revoked===false&&family.expiresAt>nowMs(clock)&&family.resource===resource&&clients.has(family.clientId),"invalid_token");
  const employee=await identityService.enrolled(tx,family.employeeId);
  requireSecurity(employee.authEpoch===family.authEpoch&&employee.enrollmentEpoch===family.enrollmentEpoch,"invalid_token");
  return employee;
 }
 async function revokeFamily(tx,id,family,reason){
  if(family&&!family.revoked){await tx.replace("family",id,{...family,revoked:true,revokedAt:nowMs(clock)});await recordAudit(tx,clock,"grant_revocation","allowed",{actorId:family.employeeId,clientId:family.clientId,reason})}
 }
 async function issuePair(tx,familyId,family){
  const accessToken=newSecret(crypto),refreshToken=newSecret(crypto),now=nowMs(clock);
  const expiresAt=Math.min(now+ttl.accessMs,family.expiresAt);
  requireSecurity(expiresAt>now,"invalid_grant");
  await tx.insert("access",h(accessToken),{familyId,expiresAt});
  await tx.insert("refresh",h(refreshToken),{familyId,used:false,expiresAt:family.expiresAt});
  return {tokenType:"Bearer",accessToken,refreshToken,expiresIn:Math.floor((expiresAt-now)/1000),scope:"hmd:access"};
 }
 function validateAuthorizationRequest(raw){
  const input=snapshot(strictObject(raw,["clientId","redirectUri","responseType","codeChallenge","codeChallengeMethod","state","resource","scope"]),8192);
  const c=clientFor(input,false);
  requireSecurity(c.redirectUris.includes(input.redirectUri)&&input.responseType==="code"&&input.codeChallengeMethod==="S256"&&opaque(input.codeChallenge)&&bounded(input.state,1024)&&input.resource===resource&&input.scope==="hmd:access");
  return input;
 }
 async function authorize(raw,browserProof){
  const input=validateAuthorizationRequest(raw);
  return run("authorization_code_issue",async tx=>{
   await identityService.assertEnabled(tx);
   const browser=await identityService.verifyBrowser(tx,browserProof,"oauth_consent",input);
   const person=await identityService.enrolled(tx,browser.employeeId);
   requireSecurity(person.authEpoch===browser.authEpoch,"access_denied");
   const code=newSecret(crypto);
   const now=nowMs(clock);
   await tx.insert("code",h(code),{...person,clientId:input.clientId,redirectUri:input.redirectUri,challenge:input.codeChallenge,resource,expiresAt:now+ttl.codeMs,used:false,familyId:null});
   await recordAudit(tx,clock,"authorization_code_issue","allowed",{actorId:person.employeeId,clientId:input.clientId});
   return {code,state:input.state,redirectUri:input.redirectUri};
  });
 }
 async function exchangeCode(raw){
  const input=snapshot(strictObject(raw,["clientId","code","redirectUri","codeVerifier","resource"],["clientSecret"]),8192);
  clientFor(input,true);
  requireSecurity(opaque(input.code)&&typeof input.codeVerifier==="string"&&/^[A-Za-z0-9._~-]{43,128}$/.test(input.codeVerifier)&&input.resource===resource,"invalid_grant");
  const result=await run("authorization_code_exchange",async tx=>{
   await identityService.assertEnabled(tx);
   const key=h(input.code),code=await tx.get("code",key);
   requireRecognized(code,"invalid_grant");
   requireSecurity(code.clientId===input.clientId&&code.redirectUri===input.redirectUri&&code.resource===resource&&equalSecret(crypto,h(input.codeVerifier),code.challenge),"invalid_grant");
   if(code.used){if(code.familyId){const family=await tx.get("family",code.familyId);await revokeFamily(tx,code.familyId,family,"authorization_code_replay")}return {rejected:true}}
   requireSecurity(code.expiresAt>nowMs(clock),"invalid_grant");
   const person=await identityService.enrolled(tx,code.employeeId);
   requireSecurity(person.authEpoch===code.authEpoch&&person.enrollmentEpoch===code.enrollmentEpoch,"invalid_grant");
   const familyId=newSecret(crypto);
   const family={...person,clientId:code.clientId,resource,revoked:false,expiresAt:nowMs(clock)+ttl.refreshMs};
   await tx.insert("family",familyId,family);
   await tx.replace("code",key,{...code,used:true,familyId});
   const tokens=await issuePair(tx,familyId,family);
   await recordAudit(tx,clock,"authorization_code_exchange","allowed",{actorId:person.employeeId,clientId:code.clientId});
   return {tokens};
  });
  if(result.rejected)throw new SecurityFault("invalid_grant");
  return result.tokens;
 }
 async function refresh(raw){
  const input=snapshot(strictObject(raw,["clientId","refreshToken","resource"],["clientSecret"]),8192);
  clientFor(input,true);
  requireSecurity(opaque(input.refreshToken)&&input.resource===resource,"invalid_grant");
  const result=await run("refresh_rotation",async tx=>{
   await identityService.assertEnabled(tx);
   const key=h(input.refreshToken),previous=await tx.get("refresh",key);
   requireRecognized(previous,"invalid_grant");
   const family=await tx.get("family",previous.familyId);
   requireSecurity(family&&family.clientId===input.clientId&&family.resource===resource,"invalid_grant");
   if(previous.used){await revokeFamily(tx,previous.familyId,family,"refresh_replay");return {rejected:true}}
   requireSecurity(previous.expiresAt>nowMs(clock),"invalid_grant");
   await validateFamily(tx,family);
   await tx.replace("refresh",key,{...previous,used:true});
   const tokens=await issuePair(tx,previous.familyId,family);
   await recordAudit(tx,clock,"refresh_rotation","allowed",{actorId:family.employeeId,clientId:family.clientId});
   return {tokens};
  });
  if(result.rejected)throw new SecurityFault("invalid_grant");
  return result.tokens;
 }
 async function revoke(raw){
  const input=snapshot(strictObject(raw,["clientId","token"],["clientSecret"]),8192);
  clientFor(input,true);
  requireSecurity(opaque(input.token),"invalid_request");
  return run("token_revocation",async tx=>{
   const key=h(input.token);
   const record=await tx.get("refresh",key)||await tx.get("access",key);
   if(record){const family=await tx.get("family",record.familyId);if(family?.clientId===input.clientId)await revokeFamily(tx,record.familyId,family,"client_revocation")}
   return {revoked:true};
  });
 }
 async function authenticate(tx,token){
  await identityService.assertEnabled(tx);
  requireRecognized(opaque(token),"invalid_token");
  const row=await tx.get("access",h(token));
  requireRecognized(row,"invalid_token");
  requireSecurity(row.expiresAt>nowMs(clock),"invalid_token");
  const family=await tx.get("family",row.familyId);
  const person=await validateFamily(tx,family);
  return Object.freeze({...person,clientId:family.clientId,familyId:row.familyId,resource});
 }
 async function validateActor(tx,actor){
  const family=await tx.get("family",actor.familyId);
  const person=await validateFamily(tx,family);
  requireSecurity(person.employeeId===actor.employeeId&&person.authEpoch===actor.authEpoch&&person.enrollmentEpoch===actor.enrollmentEpoch&&family.clientId===actor.clientId,"invalid_token");
  return Object.freeze({...person,clientId:family.clientId,familyId:actor.familyId,resource});
 }
 async function inspect(token){
  return run("access_inspection",async tx=>{
   const actor=await authenticate(tx,token);
   return {employeeId:actor.employeeId,clientId:actor.clientId,resource:actor.resource,scope:"hmd:access"};
  });
 }
 return {authorize,exchangeCode,refresh,revoke,inspect,authenticate,validateActor};
}

export { createOAuthService };
