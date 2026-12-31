import { McpFault, mcpAssert, mcpObject, mcpFields, mcpCopy, mcpFreeze, mcpText, mcpId, mcpOpaque } from "./common.mjs";
import { createSecurityKernel, SecurityFault } from "../security/index.mjs";
import { buildMcpRegistry } from "./registry.mjs";
import { createMcpProtocol } from "./protocol.mjs";
import { checkOriginUrl, makeLimiter } from "./http-utils.mjs";
import { createOAuthHttp } from "./oauth-http.mjs";
import { ISOLATED, LIVE_READ_ONLY } from "../security/mode.mjs";

function createIsolatedMcpHost(config){return createHost(config,ISOLATED)}

/** Real data, lookups only. The security kernel refuses any operation that is not a plain view. */
function createLiveReadOnlyMcpHost(config){return createHost(config,LIVE_READ_ONLY)}

function createHost(config,mode){
 mcpAssert(mcpObject(config)&&config.environment===mode&&config.security?.environment===mode,"production_disabled");
 const live=mode===LIVE_READ_ONLY;
 const issuer=checkOriginUrl(config.issuer),resource=issuer+"/mcp";
 mcpAssert(config.security.resource===resource&&Array.isArray(config.security.operations)&&config.security.operations.length===0,"invalid_host");
 const allowedHosts=new Set(config.allowedHosts??[issuer.slice(8)]),allowedOrigins=new Set(config.allowedOrigins??[issuer]);
 mcpAssert(allowedHosts.size>0&&allowedHosts.size<=20&&[...allowedHosts].every(x=>typeof x==="string"&&/^[a-z0-9.-]+(?::[0-9]{1,5})?$/.test(x))&&[...allowedOrigins].every(x=>checkOriginUrl(x)===x),"invalid_host");
 const {urls,decodeHeaderName,decodeBasic}=config.wire;
 mcpAssert(typeof decodeHeaderName==="function"&&typeof decodeBasic==="function","invalid_host");
 const registry=buildMcpRegistry(config.tools,config.version,config.pageSize??40,live);
 const kernel=createSecurityKernel({...config.security,operations:registry.operations});
 const browser=config.browserFactory(kernel);
 const oauth=createOAuthHttp({kernel,issuer,clients:config.security.clients,resource,browser,urls,decodeBasic,crypto:config.security.crypto,live});
 const protocol=createMcpProtocol({kernel,registry,version:config.version,decodeHeaderName,live});
 const maxBody=config.maxBody??262144,maxInFlight=config.maxInFlight??16;
 mcpAssert(Number.isSafeInteger(maxBody)&&maxBody>=1024&&maxBody<=1048576&&Number.isSafeInteger(maxInFlight)&&maxInFlight>=1&&maxInFlight<=64,"invalid_host");
 const limit=makeLimiter(config.security.clock,{limit:config.requestsPerMinute??120,windowMs:60000,maxKeys:2048});
 const actorLimit=makeLimiter(config.security.clock,{limit:config.actorRequestsPerMinute??60,windowMs:60000,maxKeys:2048});
 const paths=new Set(["/mcp",...oauth.paths]);
 let active=0;
 function finish(result){
  const headers={"cache-control":"no-store","pragma":"no-cache","x-content-type-options":"nosniff","referrer-policy":"no-referrer","x-frame-options":"DENY",...result.headers};
  // Consent is the only HTML page. With no-referrer a browser posts its form with
  // "Origin: null", which the exact origin check refuses. form-action also covers
  // every redirect after the post, and consent ends on the AI client's https page.
  if(result.html!==undefined)return {status:result.status,headers:{...headers,"referrer-policy":"same-origin","content-type":"text/html; charset=utf-8","content-security-policy":"default-src 'none'; form-action 'self' https:; base-uri 'none'; frame-ancestors 'none'"},body:result.html};
  if(result.empty||result.body===undefined)return {status:result.status,headers,body:""};
  let body;try{body=JSON.stringify(result.body)}catch{return {status:500,headers:{...headers,"content-type":"application/json"},body:'{"error":"internal_error"}'}}
  if(body.length>1100000)return {status:500,headers:{...headers,"content-type":"application/json"},body:'{"error":"response_too_large"}'};
  return {status:result.status,headers:{...headers,"content-type":"application/json; charset=utf-8"},body};
 }
 const bad=(status,error,headers)=>finish({status,body:{error},headers});
 const unauthorized=()=>bad(401,"invalid_token",{"www-authenticate":oauth.challenge});
 async function handle(req){
  if(!req||!paths.has(req.path))return null;
  if(!mcpObject(req.headers)||typeof req.method!=="string"||typeof req.body!=="string"||typeof req.query!=="string"||!mcpText(req.peerKey,128))return bad(400,"invalid_request");
  const headers=req.headers;
  if(Object.entries(headers).some(([k,v])=>k!==k.toLowerCase()||typeof v!=="string"||v.length>16384||/[\r\n\u0000]/.test(v)))return bad(400,"invalid_headers");
  if(!allowedHosts.has(headers.host)||headers.origin!==undefined&&!allowedOrigins.has(headers.origin))return bad(403,"origin_or_host_denied");
  if(req.body.length>maxBody||req.query.length>16384)return bad(413,"request_too_large");
  if(active>=maxInFlight||!limit(req.peerKey))return bad(429,"rate_limited",{"retry-after":"60"});
  if(req.method==="POST"){
   const mime=headers["content-type"]?.split(";")[0].trim().toLowerCase(),expected=req.path==="/mcp"?"application/json":"application/x-www-form-urlencoded";
   if(mime!==expected)return bad(415,"unsupported_media_type");
  }else if(req.body.length!==0)return bad(400,"invalid_request");
  if(req.path!=="/oauth/authorize"&&req.query!=="")return bad(400,"invalid_request");
  active++;
  try{
   if(req.path!=="/mcp")return finish(await oauth.route(req));
   const token=headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/i)?.[1];
   if(!token)return unauthorized();
   let actor;try{actor=await kernel.inspect(token)}catch(e){return e instanceof SecurityFault&&e.code==="connector_disabled"?bad(503,"connector_disabled"):e instanceof SecurityFault&&e.code==="security_unavailable"?bad(503,"security_unavailable"):unauthorized()}
   if(!actorLimit(config.security.crypto.sha256(actor.employeeId)))return bad(429,"rate_limited",{"retry-after":"60"});
   if(req.method!=="POST")return finish({status:405,headers:{allow:"POST"},empty:true});
   const accept=(headers.accept??"").toLowerCase().split(",").filter(v=>!/(?:^|;)\s*q\s*=\s*0(?:\.0*)?\s*(?:;|$)/.test(v)).map(v=>v.trim().split(";")[0].trim());
   if(!accept.includes("application/json")||!accept.includes("text/event-stream"))return bad(406,"unsupported_accept");
   return finish(await protocol.dispatch(req.body,headers,token));
  }catch{return bad(500,"internal_error")}finally{active--}
 }
 const admin=live?{setEnrollment:kernel.setEnrollment}:{setEnrollment:kernel.setEnrollment,reviewApproval:kernel.reviewApproval,decideApproval:kernel.decideApproval};
 return Object.freeze({environment:mode,productionEnabled:live,resource,paths:Object.freeze([...paths]),maxBody,toolCount:registry.toolCount,protocolVersions:protocol.versions,handle,admin:Object.freeze(admin)});
}

export { createIsolatedMcpHost, createLiveReadOnlyMcpHost };
