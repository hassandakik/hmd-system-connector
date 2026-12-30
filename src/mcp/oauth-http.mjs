import { McpFault, mcpAssert, mcpObject, mcpFields, mcpCopy, mcpFreeze, mcpText, mcpId, mcpOpaque } from "./common.mjs";
import { parseForm } from "./http-utils.mjs";
import { liveConsentPage } from "./live-consent.mjs";

function createOAuthHttp({kernel,issuer,clients,resource,browser,urls,decodeBasic,crypto,live=false}){
 const registry=new Map(clients.map(x=>[x.clientId,mcpFreeze(mcpCopy(x,8192))]));
 const scope="hmd:access",metaPath="/.well-known/oauth-protected-resource/mcp",authMetaPath="/.well-known/oauth-authorization-server";
 const endpoints={resource:issuer+"/mcp",issuer,authorize:issuer+"/oauth/authorize",token:issuer+"/oauth/token",revoke:issuer+"/oauth/revoke"};
 mcpAssert(resource===endpoints.resource&&browser&&["beginConsent","finishConsent"].every(k=>typeof browser[k]==="function")&&urls&&typeof urls.validateRedirect==="function"&&typeof urls.redirectWith==="function","invalid_host");
 for(const c of clients)for(const uri of c.redirectUris)mcpAssert(urls.validateRedirect(uri)===true,"invalid_host");
 function normalizeAuthorization(raw){
  mcpFields(raw,["client_id","redirect_uri","response_type","code_challenge","code_challenge_method","state","resource"],["scope"]);
  const client=registry.get(raw.client_id);
  mcpAssert(client&&client.redirectUris.includes(raw.redirect_uri)&&raw.response_type==="code"&&raw.code_challenge_method==="S256"&&mcpOpaque(raw.code_challenge)&&mcpText(raw.state,1024)&&raw.resource===resource&&(raw.scope??scope)===scope,"invalid_request");
  return mcpFreeze({clientId:raw.client_id,redirectUri:raw.redirect_uri,responseType:"code",codeChallenge:raw.code_challenge,codeChallengeMethod:"S256",state:raw.state,resource,scope});
 }
 const esc=v=>String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function consentPage(input,consent,acceptLanguage){
  mcpAssert(consent&&mcpOpaque(consent.consentId)&&mcpOpaque(consent.csrf),"invalid_request");
  if(live)return liveConsentPage({clientId:input.clientId,fields:{consent_id:consent.consentId,csrf:consent.csrf},acceptLanguage,esc});
  return "<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><title>HMD connector consent</title><h1>HMD SYSTEM — isolated connector</h1><p>Authorize client <strong>"+esc(input.clientId)+"</strong> to request permitted operations. Your ERP permissions still apply. This does not approve financial operations.</p><form method=\"post\" action=\"/oauth/authorize\"><input type=\"hidden\" name=\"consent_id\" value=\""+esc(consent.consentId)+"\"><input type=\"hidden\" name=\"csrf\" value=\""+esc(consent.csrf)+"\"><button name=\"decision\" value=\"approve\">Authorize</button> <button name=\"decision\" value=\"deny\">Deny</button></form></html>";
 }
 function credentials(form,authorization){
  let id=form.client_id,secret=form.client_secret;
  if(authorization!==undefined){
   mcpAssert(id===undefined&&secret===undefined&&typeof authorization==="string"&&authorization.startsWith("Basic "),"invalid_client");
   let pair;try{pair=decodeBasic(authorization.slice(6))}catch{throw new McpFault("invalid_client")}
   mcpAssert(Array.isArray(pair)&&pair.length===2&&pair.every(x=>typeof x==="string"),"invalid_client");
   [id,secret]=pair;
  }
  const client=registry.get(id);
  mcpAssert(client&&(client.type==="confidential"?mcpText(secret,512)&&crypto.equal(crypto.sha256(secret),client.secretDigest)===true:secret===undefined),"invalid_client");
  return {clientId:id,...(secret===undefined?{}:{clientSecret:secret})};
 }
 function oauthFailure(error){
  const codes=new Set(["invalid_client","invalid_grant","invalid_request","unsupported_grant_type","invalid_scope","access_denied","temporarily_unavailable"]);
  let code=error?.code;
  if(!codes.has(code))code=code==="connector_disabled"||code==="security_unavailable"?"temporarily_unavailable":"invalid_request";
  return {status:code==="invalid_client"?401:code==="temporarily_unavailable"?503:400,body:{error:code},...(code==="invalid_client"?{headers:{"www-authenticate":'Basic realm="HMD connector"'}}:{})};
 }
 const redirect=(uri,params)=>({status:303,headers:{location:urls.redirectWith(uri,params)},empty:true});
 async function route(req){
  try{
   if(req.path===metaPath||req.path==="/.well-known/oauth-protected-resource"){
    if(req.method!=="GET")return {status:405,headers:{allow:"GET"},empty:true};
    return {status:200,body:{resource,authorization_servers:[issuer],scopes_supported:[scope],bearer_methods_supported:["header"]}};
   }
   if(req.path===authMetaPath){
    if(req.method!=="GET")return {status:405,headers:{allow:"GET"},empty:true};
    return {status:200,body:{issuer,authorization_endpoint:endpoints.authorize,token_endpoint:endpoints.token,revocation_endpoint:endpoints.revoke,response_types_supported:["code"],grant_types_supported:["authorization_code","refresh_token"],code_challenge_methods_supported:["S256"],token_endpoint_auth_methods_supported:["none","client_secret_basic","client_secret_post"],revocation_endpoint_auth_methods_supported:["none","client_secret_basic","client_secret_post"],scopes_supported:[scope]}};
   }
   if(req.path==="/oauth/authorize"){
    mcpAssert(req.headers.authorization===undefined,"invalid_request");
    if(req.method==="GET"){
     const input=normalizeAuthorization(parseForm(req.query));
     const consent=await browser.beginConsent(req.browserContext,input);
     if(!consent)return {status:401,body:{error:"login_required"}};
     return {status:200,html:consentPage(input,consent,req.headers["accept-language"])};
    }
    if(req.method!=="POST")return {status:405,headers:{allow:"GET, POST"},empty:true};
    mcpAssert(req.headers.origin===issuer,"invalid_request");
    mcpAssert(req.query==="","invalid_request");
    const form=mcpFields(parseForm(req.body),["consent_id","csrf","decision"]);
    mcpAssert(mcpOpaque(form.consent_id)&&mcpOpaque(form.csrf)&&["approve","deny"].includes(form.decision),"invalid_request");
    const consent=await browser.finishConsent(req.browserContext,{consentId:form.consent_id,csrf:form.csrf,decision:form.decision});
    mcpAssert(consent&&consent.request,"access_denied");
    const a=consent.request;
    const input=normalizeAuthorization({client_id:a.clientId,redirect_uri:a.redirectUri,response_type:a.responseType,code_challenge:a.codeChallenge,code_challenge_method:a.codeChallengeMethod,state:a.state,resource:a.resource,scope:a.scope});
    if(form.decision==="deny"){mcpAssert(consent.decision==="deny","access_denied");return redirect(input.redirectUri,{error:"access_denied",state:input.state})}
    mcpAssert(consent.decision==="approve"&&mcpOpaque(consent.browserProof),"access_denied");
    const issued=await kernel.authorize(input,consent.browserProof);
    mcpAssert(issued.redirectUri===input.redirectUri&&issued.state===input.state&&mcpOpaque(issued.code),"invalid_request");
    return redirect(issued.redirectUri,{code:issued.code,state:issued.state});
   }
   if(req.path==="/oauth/token"||req.path==="/oauth/revoke"){
    if(req.method!=="POST")return {status:405,headers:{allow:"POST"},empty:true};
    const form=parseForm(req.body),cred=credentials(form,req.headers.authorization);
    if(req.path==="/oauth/revoke"){
     mcpFields(form,["token"],["token_type_hint","client_id","client_secret"]);
     // RFC 7009: unknown or already invalid tokens return the same success.
     if(mcpOpaque(form.token))await kernel.revoke({...cred,token:form.token});
     else mcpAssert(form.token.length>0&&form.token.length<=8192,"invalid_request");
     return {status:200,empty:true};
    }
    let tokens;
    if(form.grant_type==="authorization_code"){
     mcpFields(form,["grant_type","code","redirect_uri","code_verifier","resource"],["client_id","client_secret"]);
     tokens=await kernel.exchangeCode({...cred,code:form.code,redirectUri:form.redirect_uri,codeVerifier:form.code_verifier,resource:form.resource});
    }else if(form.grant_type==="refresh_token"){
     mcpFields(form,["grant_type","refresh_token"],["resource","scope","client_id","client_secret"]);
     mcpAssert(form.scope===undefined||form.scope===scope,"invalid_scope");
     try {
      tokens=await kernel.refresh({...cred,refreshToken:form.refresh_token,resource:form.resource??resource});
     } catch (error) {
      // A revoked family is a rejected grant at this endpoint. Bearer requests retain invalid_token.
      if(error?.code==="invalid_token")throw new McpFault("invalid_grant");
      throw error;
     }
    }else throw new McpFault("unsupported_grant_type");
    return {status:200,body:{access_token:tokens.accessToken,token_type:tokens.tokenType,expires_in:tokens.expiresIn,refresh_token:tokens.refreshToken,scope:tokens.scope}};
   }
   return {status:404,body:{error:"not_found"}};
  }catch(e){return oauthFailure(e)}
 }
 return Object.freeze({route,paths:Object.freeze([metaPath,"/.well-known/oauth-protected-resource",authMetaPath,"/oauth/authorize","/oauth/token","/oauth/revoke"]),challenge:'Bearer resource_metadata="'+issuer+metaPath+'", scope="'+scope+'"'});
}

export { createOAuthHttp };
