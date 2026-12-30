import { canonical } from "../../src/security/index.mjs";
import { createMemoryStore } from "./security-memory-store.mjs";
import { createBrowserProofService } from "../../src/security/browser-proof.mjs";
import { createErpSecurityPorts } from "../../src/security/erp-ports.mjs";
import { createIsolatedMcpHost } from "../../src/mcp/index.mjs";
import { createIsolatedBrowserConsent } from "../../src/mcp/browser-consent.mjs";
import { createIsolatedFileVault } from "../../src/mcp/isolated-files.mjs";
import { compileClosedSchema, closedObject } from "../../src/mcp/schema.mjs";
import { strictJson } from "../../src/mcp/strict-json.mjs";
import { parseForm } from "../../src/mcp/http-utils.mjs";
import { mcpOpaque } from "../../src/mcp/common.mjs";

function syntheticCrypto(){
 let next=0;const hashes=new Map();
 return {randomToken:()=>("r"+(++next).toString(36)).padEnd(43,"x"),sha256:input=>{if(!hashes.has(input))hashes.set(input,("d"+(++next).toString(36)).padEnd(43,"y"));return hashes.get(input)},equal:(a,b)=>a===b};
}

function fixtureForm(obj){return Object.entries(obj).map(([k,v])=>encodeURIComponent(k)+"="+encodeURIComponent(v)).join("&")}

function syntheticWire(){
 const permitted=new Set(["https://client.invalid/callback","https://second.invalid/callback","https://confidential.invalid/callback"]);
 return {urls:{validateRedirect:uri=>permitted.has(uri),redirectWith:(uri,params)=>{if(!permitted.has(uri))throw Error("invalid redirect");return uri+"?"+fixtureForm(params)}},decodeHeaderName:value=>{if(typeof value!=="string")throw Error("invalid header");return value},decodeBasic:value=>{if(value==="fixture-basic")return ["confidential","fictional-secret"];throw Error("invalid basic")}};
}

function createMcpFixture(options={}){
 const store=createMemoryStore(),crypto=options.crypto??syntheticCrypto(),wire=options.wire??syntheticWire();
 const state={now:1000000,enabled:true,member:true,field:true,allowWrite:true,allowApproval:true,showCost:false,failWrite:false,hold:null};
 const clock={now:()=>state.now},issuer="https://preview.invalid",resource=issuer+"/mcp";
 const employees=new Map([["staff",{employeeId:"staff",active:true,authEpoch:"staff-1"}],["owner",{employeeId:"owner",active:true,authEpoch:"owner-1"}],["outsider",{employeeId:"outsider",active:true,authEpoch:"out-1"}]]);
 const sessions=new Map(),confirmations=new Map();
 function makeSession(employeeId){const session=crypto.randomToken();sessions.set(session,{employeeId,sessionBinding:crypto.sha256(session)});return session}
 const staffSession=makeSession("staff"),ownerSession=makeSession("owner"),outsiderSession=makeSession("outsider");
 async function readSession(session){
  const s=sessions.get(session),e=s&&employees.get(s.employeeId);
  return e?.active===true?{...s,active:true,authEpoch:e.authEpoch}:null;
 }
 function confirmation(session,purpose,binding){const c={};confirmations.set(c,{session,purpose,binding:crypto.sha256(canonical(binding))});return c}
 const proofs=createBrowserProofService({store,crypto,clock,host:{
  readEmployee:async(_,id)=>employees.get(id)??null,
  verifyHumanIntent:async(_,proof,purpose,digest)=>{
   const c=confirmations.get(proof);
   if(!c||c.purpose!==purpose||c.binding!==digest)return null;
   confirmations.delete(proof);const s=await readSession(c.session);
   return s?{employeeId:s.employeeId,authEpoch:s.authEpoch}:null;
  }
 }});
 const services={
  readEmployee:async(_,id)=>employees.get(id)??null,
  connectorEnabled:async()=>state.enabled,
  verifyBrowserProof:(tx,proof,purpose,binding)=>proofs.consume(tx,proof,purpose,binding),
  allowConnectorAdmin:async(_,admin)=>admin==="owner",
  resolveCompanyContext:async(_,id,companyId)=>{
   const e=employees.get(id);
   if(!e?.active||!state.member||companyId!==7||!["staff","owner"].includes(id))return null;
   return {employeeId:id,companyId,active:true,role:id==="owner"?"Owner":"Employee"};
  },
  allowResourceAction:async(_,access,intent)=>access.employeeId==="staff"&&(intent.risk==="read"||state.allowWrite),
  allowRecordScope:async(_,access,intent)=>intent.input.itemCode==="SYNTHETIC-001",
  allowInputFields:async()=>state.field,
  allowOperationalGuards:async()=>true,
  allowSensitiveApproval:async(_,access)=>access.employeeId==="owner"&&state.allowApproval,
  allowApprovalPreviewFields:async()=>state.field,
  projectAuthorizedRead:async(_,access,intent,value)=>state.showCost?value:{itemCode:value.itemCode,quantity:value.quantity}
 };
 const ports=createErpSecurityPorts(services);
 const code={type:"string",minLength:1,maxLength:40};
 const readSchema=closedObject({itemCode:code});
 const writeSchema=closedObject({itemCode:code,quantity:{type:"integer",minimum:1,maximum:1000}});
 const descriptor=(id,action,risk,financial,execute)=>({id,version:"1",resource:"erp.stock",action,risk,financial,bulk:false,reviewed:true,parseInput:x=>x,execute});
 const defs=[
  {name:"hmd_preview_stock",title:"Preview stock",description:"Read fictional test inventory.",inputSchema:readSchema,operation:descriptor("preview.stock","view","read",false,async(_,actor,intent)=>{if(state.hold)await state.hold;return {itemCode:intent.input.itemCode,quantity:12,cost:"50.00"}})},
  {name:"hmd_preview_draft",title:"Preview draft",description:"Create fictional test draft.",inputSchema:writeSchema,operation:descriptor("preview.draft","create","write",false,async ctx=>{ctx.writes++;if(state.failWrite)throw Error("SYNTHETIC_SECRET_INTERNAL");return {receiptId:"draft-"+ctx.writes}})},
  {name:"hmd_preview_post",title:"Preview financial posting",description:"Post a fictional test transaction only.",inputSchema:writeSchema,operation:descriptor("preview.post","create","sensitive",true,async ctx=>{ctx.writes++;if(state.failWrite)throw Error("SYNTHETIC_SECRET_INTERNAL");return {receiptId:"voucher-"+ctx.writes}})}
 ];
 const consent=createIsolatedBrowserConsent({clock,crypto,readSession,issueProof:(session,request)=>proofs.issue("oauth_consent",request,confirmation(session,"oauth_consent",request)),maxPending:options.maxPending??256,ttlMs:60000});
 const clients=[{clientId:"client-one",type:"public",redirectUris:["https://client.invalid/callback"]},{clientId:"client-two",type:"public",redirectUris:["https://second.invalid/callback"]},{clientId:"confidential",type:"confidential",redirectUris:["https://confidential.invalid/callback"],secretDigest:crypto.sha256("fictional-secret")}];
 const config={environment:"isolated",issuer,allowedHosts:options.allowedHosts??["preview.invalid"],allowedOrigins:[issuer],version:"0.4.0",security:{environment:"isolated",resource,store,clock,crypto,...ports,clients,operations:[]},tools:options.empty?[]:defs,wire,browserFactory:()=>consent,pageSize:options.pageSize??2,requestsPerMinute:options.requestsPerMinute??1000,actorRequestsPerMinute:options.actorRequestsPerMinute??1000,maxInFlight:options.maxInFlight??16,maxBody:options.maxBody??262144};
 const host=createIsolatedMcpHost(config);
 const makeRequest=(path,{method="GET",query="",body="",headers={},browserContext,peerKey="fixture-peer"}={})=>({path,method,query,body,headers:{host:config.allowedHosts[0],...(method==="POST"?{"content-type":path==="/mcp"?"application/json":"application/x-www-form-urlencoded"}:{}),...(path==="/mcp"?{accept:"application/json, text/event-stream"}:{}),...headers},browserContext,peerKey});
 const send=(path,opts)=>host.handle(makeRequest(path,opts));
 const json=response=>JSON.parse(response.body);
 async function enroll(employeeId="staff",enabled=true){const request={employeeId,enabled},p=await proofs.issue("enrollment_change",request,confirmation(ownerSession,"enrollment_change",request));return host.admin.setEnrollment(request,p.proof)}
 const verifier="v".repeat(43);
 const authQuery=(client="client-one")=>({client_id:client,redirect_uri:clients.find(x=>x.clientId===client).redirectUris[0],response_type:"code",code_challenge:crypto.sha256(verifier),code_challenge_method:"S256",state:"synthetic-state",resource,scope:"hmd:access"});
 async function begin(client="client-one",session=staffSession,query=authQuery(client)){
  const response=await send("/oauth/authorize",{query:fixtureForm(query),browserContext:session});
  const consentId=response.body.match(/name="consent_id" value="([^"]+)"/)?.[1],csrf=response.body.match(/name="csrf" value="([^"]+)"/)?.[1];
  return {response,consentId,csrf,query,session};
 }
 async function finish(b,changes={},session=b.session){
  const fields={consent_id:b.consentId,csrf:b.csrf,decision:"approve",...changes};
  return send("/oauth/authorize",{method:"POST",body:fixtureForm(fields),headers:{origin:issuer},browserContext:session});
 }
 function exchangeRequest(b,response){const q=parseForm(response.headers.location.split("?")[1]);return {grant_type:"authorization_code",client_id:b.query.client_id,code:q.code,redirect_uri:b.query.redirect_uri,code_verifier:verifier,resource,...(b.query.client_id==="confidential"?{client_secret:"fictional-secret"}:{})}}
 async function exchange(fields,headers={}){return send("/oauth/token",{method:"POST",body:fixtureForm(fields),headers})}
 async function login(client="client-one"){
  await enroll();const b=await begin(client),r=await finish(b);
  if(r.status!==303)throw Error("fixture consent failed: "+r.status+" "+r.body);
  const fields=exchangeRequest(b,r);const t=await exchange(fields);
  if(t.status!==200)throw Error("fixture exchange failed: "+t.status+" "+t.body);
  return {...json(t),fields};
 }
 function rpcOptions(token,method,params={},version="2026-07-28",extra={}){
  const modern=version==="2026-07-28",body={jsonrpc:"2.0",id:extra.id??1,method,params:{...params,...(modern?{_meta:{"io.modelcontextprotocol/protocolVersion":version,"io.modelcontextprotocol/clientCapabilities":{}}}: {})}};
  const headers={authorization:"Bearer "+token,"mcp-protocol-version":version,...(modern?{"mcp-method":method,...(method==="tools/call"?{"mcp-name":params.name}:{})}:{}),...extra.headers};
  return {method:"POST",body:JSON.stringify(body),headers,peerKey:extra.peerKey??"fixture-peer"};
 }
 async function rpc(token,method,params={},version="2026-07-28",extra={}){return send("/mcp",rpcOptions(token,method,params,version,extra))}
 const stockArgs=(companyId=7,itemCode="SYNTHETIC-001")=>({companyId,input:{itemCode}});
 const writeArgs=(key="request-1",qty=1,companyId=7)=>({companyId,input:{itemCode:"SYNTHETIC-001",quantity:qty},idempotencyKey:key});
 async function approval(token,args=writeArgs()){
  const p=await rpc(token,"tools/call",{name:"hmd_preview_post_prepare",arguments:args});
  const data=json(p).result?.structuredContent;if(!data||data.status!=="approval_required")throw Error("fixture prepare failed");
  return data;
 }
 async function approve(data,session=ownerSession,decision="approve"){
  const reviewBinding={approvalId:data.approvalId},reviewProof=await proofs.issue("approval_review",reviewBinding,confirmation(session,"approval_review",reviewBinding));
  const view=await host.admin.reviewApproval(data.approvalId,reviewProof.proof);
  const request={approvalId:data.approvalId,fingerprint:view.fingerprint,decision};
  const p=await proofs.issue("approval_decision",request,confirmation(session,"approval_decision",request));
  return host.admin.decideApproval(request,p.proof);
 }
 return {host,config,store,state,clock,crypto,wire,employees,sessions,staffSession,ownerSession,outsiderSession,proofs,send,makeRequest,json,enroll,authQuery,begin,finish,exchangeRequest,exchange,login,rpc,rpcOptions,stockArgs,writeArgs,approval,approve,verifier,defs};
}

function mcpCases(){
 const eq=(a,b)=>{if(canonical(a)!==canonical(b))throw Error("Expected "+JSON.stringify(b)+"; received "+JSON.stringify(a))};
 const yes=(v)=>{if(!v)throw Error("Assertion failed")};
 const reject=async fn=>{let bad=false;try{await fn()}catch{bad=true}yes(bad)};
 const code=(f,r)=>f.json(r).error?.code;
 const data=(f,r)=>f.json(r).result?.structuredContent;
 const toolCode=(f,r)=>data(f,r)?.code;
 return [
 ["production mode and unreviewed registry denied",async o=>{const f=createMcpFixture(o);await reject(()=>createIsolatedMcpHost({...f.config,environment:"production"}));await reject(()=>createIsolatedMcpHost({...f.config,tools:[{...f.defs[0],operation:{...f.defs[0].operation,reviewed:false}}]}));await reject(()=>createIsolatedMcpHost({...f.config,tools:[f.defs[0],f.defs[0]]}))}],
 ["closed input schemas reject unknown keys, malformed values and unconstrained schemas",async()=>{const s=compileClosedSchema(closedObject({qty:{type:"integer",minimum:1,maximum:5},names:{type:"array",maxItems:2,items:{type:"string",maxLength:5}}}));eq(s.parse({qty:3,names:["a"]}),{qty:3,names:["a"]});for(const x of [{qty:1,names:[],role:"Owner"},{qty:0,names:[]},{qty:2,names:["a","b","c"]},{qty:2,names:[1]},{qty:2}])await reject(()=>s.parse(x));await reject(()=>compileClosedSchema({type:"object",properties:{x:{type:"string"}},required:["x"],additionalProperties:false}));await reject(()=>compileClosedSchema({type:"object",properties:{},required:[],additionalProperties:true}))}],
 ["strict JSON rejects duplicates, prototype keys and malformed numbers",async()=>{eq(strictJson('{"a":[1,2.5,true,null,"x"],"b":{}}'),{a:[1,2.5,true,null,"x"],b:{}});for(const x of ['{"a":1,"a":2}','{"a":1,"\\u0061":2}','{"x":{"constructor":0}}','{"x":-0}','{"x":1e400}','{"x":9007199254740992}','[1,]','{"a":01}','{"x":"bad\\u000z"}'])await reject(()=>strictJson(x))}],
 ["OAuth metadata and protected-resource challenge",async o=>{const f=createMcpFixture(o);let r=await f.send("/.well-known/oauth-protected-resource/mcp");eq(r.status,200);eq(f.json(r).resource,f.host.resource);r=await f.send("/.well-known/oauth-authorization-server");eq(f.json(r).code_challenge_methods_supported,["S256"]);eq(r.headers["cache-control"],"no-store");r=await f.send("/mcp",{method:"POST",body:'{}'});eq(r.status,401);yes(r.headers["www-authenticate"].includes("/.well-known/oauth-protected-resource/mcp"))}],
 ["no cookie or browser identity authorizes MCP",async o=>{const f=createMcpFixture(o);const r=await f.send("/mcp",{method:"POST",body:'{}',headers:{cookie:"session="+f.staffSession},browserContext:f.staffSession});eq(r.status,401)}],
 ["exact host and origin checks",async o=>{const f=createMcpFixture(o);eq((await f.send("/.well-known/oauth-authorization-server",{headers:{host:"evil.invalid"}})).status,403);eq((await f.send("/mcp",{method:"POST",body:'{}',headers:{origin:"https://evil.invalid"}})).status,403)}],
 ["consent requires session and exact client redirect",async o=>{const f=createMcpFixture(o);eq((await f.begin("client-one",null)).response.status,401);const q={...f.authQuery(),redirect_uri:"https://evil.invalid/callback"};const b=await f.begin("client-one",f.staffSession,q);eq(b.response.status,400);yes(!b.response.headers.location)}],
 ["consent page HTML security headers and no raw credential",async o=>{const f=createMcpFixture(o),b=await f.begin();eq(b.response.status,200);yes(b.response.body.includes("Authorize"));yes(b.response.headers["content-security-policy"].includes("frame-ancestors 'none'"));yes(!b.response.body.includes(f.staffSession));yes(!b.response.body.includes(f.verifier))}],
 ["a real browser can post consent and return to the client; other responses stay strict",async o=>{const f=createMcpFixture(o);await f.enroll();const b=await f.begin(),h=b.response.headers;eq(h["referrer-policy"],"same-origin");eq(h["content-security-policy"],"default-src 'none'; form-action 'self' https:; base-uri 'none'; frame-ancestors 'none'");const nullOrigin=await f.send("/oauth/authorize",{method:"POST",body:fixtureForm({consent_id:b.consentId,csrf:b.csrf,decision:"approve"}),headers:{origin:"null"},browserContext:b.session});eq(nullOrigin.status,403);const done=await f.finish(b);eq(done.status,303);eq(done.headers["referrer-policy"],"no-referrer")}],
 ["CSRF, wrong browser, origin and replay denied",async o=>{const f=createMcpFixture(o);await f.enroll();const b=await f.begin();eq((await f.finish(b,{csrf:"x".repeat(43)})).status,400);eq((await f.finish(b,{},f.ownerSession)).status,400);const noOrigin=await f.send("/oauth/authorize",{method:"POST",body:fixtureForm({consent_id:b.consentId,csrf:b.csrf,decision:"approve"}),browserContext:f.staffSession});eq(noOrigin.status,400);eq((await f.finish(b)).status,303);eq((await f.finish(b)).status,400)}],
 ["declined or expired consent cannot issue a code",async o=>{const f=createMcpFixture(o);await f.enroll();const b=await f.begin();const r=await f.finish(b,{decision:"deny"});eq(r.status,303);const q=parseForm(r.headers.location.split("?")[1]);eq(q.error,"access_denied");yes(q.code===undefined);const c=await f.begin();f.state.now+=60001;eq((await f.finish(c)).status,400)}],
 ["unenrolled employee cannot complete OAuth",async o=>{const f=createMcpFixture(o);const b=await f.begin();const r=await f.finish(b);eq(r.status,400);yes(!r.headers.location)}],
 ["OAuth PKCE exchange, replay revocation, resource and client binding",async o=>{const f=createMcpFixture(o);await f.enroll();const b=await f.begin(),r=await f.finish(b);const x=f.exchangeRequest(b,r);eq((await f.exchange({...x,code_verifier:"x".repeat(43)})).status,400);eq((await f.exchange({...x,resource:"https://evil.invalid/mcp"})).status,400);eq((await f.exchange({...x,client_id:"client-two"})).status,400);const t=await f.exchange(x);eq(t.status,200);const token=f.json(t);yes(mcpOpaque(token.access_token));eq((await f.exchange(x)).status,400);eq((await f.rpc(token.access_token,"tools/list")).status,401)}],
 ["OAuth rejects duplicate fields and unsupported grants",async o=>{const f=createMcpFixture(o);const r=await f.send("/oauth/token",{method:"POST",body:"grant_type=refresh_token&grant_type=authorization_code&client_id=client-one"});eq(r.status,400);eq(f.json(r).error,"invalid_request");const g=await f.exchange({grant_type:"password",client_id:"client-one"});eq(f.json(g).error,"unsupported_grant_type")}],
 ["confidential client secret authentication",async o=>{const f=createMcpFixture(o);await f.enroll();const b=await f.begin("confidential"),r=await f.finish(b),x=f.exchangeRequest(b,r);eq((await f.exchange({...x,client_secret:"wrong"})).status,401);const t=await f.exchange(x);eq(t.status,200);yes(mcpOpaque(f.json(t).access_token))}],
 ["refresh rotation and revoked access",async o=>{const f=createMcpFixture(o),t=await f.login();const r=await f.exchange({grant_type:"refresh_token",client_id:"client-one",refresh_token:t.refresh_token,resource:f.host.resource});eq(r.status,200);const next=f.json(r);yes(next.refresh_token!==t.refresh_token);eq((await f.exchange({grant_type:"refresh_token",client_id:"client-one",refresh_token:t.refresh_token})).status,400);eq((await f.rpc(next.access_token,"tools/list")).status,401)}],
 ["revocation endpoint returns uniform success and denies wrong client secret",async o=>{const f=createMcpFixture(o),t=await f.login();let r=await f.send("/oauth/revoke",{method:"POST",body:fixtureForm({client_id:"client-one",token:"unknown-token"})});eq(r.status,200);r=await f.send("/oauth/revoke",{method:"POST",body:fixtureForm({client_id:"confidential",client_secret:"wrong",token:"unknown-token"})});eq(r.status,401);eq((await f.send("/oauth/revoke",{method:"POST",body:fixtureForm({client_id:"client-one",token:t.access_token})})).status,200);eq((await f.rpc(t.access_token,"ping")).status,401)}],
 ["modern discovery, metadata and protocol version",async o=>{const f=createMcpFixture(o),t=await f.login();const r=await f.rpc(t.access_token,"server/discover");eq(r.status,200);const x=f.json(r).result;eq(x.resultType,"complete");yes(x.supportedVersions.includes("2026-07-28"));eq(x._meta["io.modelcontextprotocol/serverInfo"].version,"0.4.0")}],
 ["legacy initialization and stateless notification semantics",async o=>{const f=createMcpFixture(o),t=await f.login();const r=await f.rpc(t.access_token,"initialize",{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"fixture",version:"1"}},"2025-11-25");eq(f.json(r).result.protocolVersion,"2025-11-25");yes(f.json(r).result.resultType===undefined);const n=await f.send("/mcp",{method:"POST",body:'{"jsonrpc":"2.0","method":"notifications/initialized"}',headers:{authorization:"Bearer "+t.access_token,"mcp-protocol-version":"2025-11-25"}});eq(n.status,202);eq(n.body,"");const legacy=await f.rpc(t.access_token,"tools/call",{name:"hmd_preview_stock",arguments:f.stockArgs()},"2025-03-26");yes(f.json(legacy).result.structuredContent===undefined);eq(JSON.parse(f.json(legacy).result.content[0].text).status,"read")}],
 ["modern missing/mismatched headers and unsupported version denied",async o=>{const f=createMcpFixture(o),t=await f.login();let r=await f.rpc(t.access_token,"tools/list",{},"2026-07-28",{headers:{"mcp-method":"tools/call"}});eq(r.status,400);eq(code(f,r),-32020);const opts=f.rpcOptions(t.access_token,"tools/list");let b=JSON.parse(opts.body);b.params._meta["io.modelcontextprotocol/protocolVersion"]="2099-01-01";opts.body=JSON.stringify(b);opts.headers["mcp-protocol-version"]="2099-01-01";r=await f.send("/mcp",opts);eq(code(f,r),-32022);yes(f.json(r).error.data.supported.includes("2026-07-28"));r=await f.rpc(t.access_token,"tools/call",{name:"hmd_preview_stock",arguments:f.stockArgs()},"2026-07-28",{headers:{"mcp-name":"hmd_preview_post_execute"}});eq(code(f,r),-32020)}],
 ["malformed JSON-RPC, duplicate keys, batches and write notifications rejected",async o=>{const f=createMcpFixture(o),t=await f.login();for(const body of ['[{"jsonrpc":"2.0","id":1,"method":"ping"}]','{"jsonrpc":"2.0","id":1,"method":"ping","method":"tools/call"}','{"jsonrpc":"2.0","id":null,"method":"ping"}','{"jsonrpc":"2.0","method":"tools/call","params":{"name":"hmd_preview_draft"}}']){const r=await f.send("/mcp",{method:"POST",body,headers:{authorization:"Bearer "+t.access_token}});eq(r.status,400)}eq(f.store.inspect().business.writes,0)}],
 ["deterministic tool list pagination and no approval or generic execution tool",async o=>{const f=createMcpFixture(o),t=await f.login();const one=f.json(await f.rpc(t.access_token,"tools/list")).result;eq(one.tools.length,2);const two=f.json(await f.rpc(t.access_token,"tools/list",{cursor:one.nextCursor})).result;eq(two.tools.length,2);yes(two.nextCursor===undefined);const names=[...one.tools,...two.tools].map(x=>x.name);eq(names,["hmd_preview_draft","hmd_preview_post_execute","hmd_preview_post_prepare","hmd_preview_stock"]);yes(!names.some(x=>/approve|sql|http|enroll/.test(x)));eq(code(f,await f.rpc(t.access_token,"tools/list",{cursor:"bad"})),-32602)}],
 ["empty default registry exposes no operational tools",async o=>{const f=createMcpFixture({...o,empty:true}),t=await f.login();eq(f.json(await f.rpc(t.access_token,"tools/list")).result.tools,[]);eq(f.host.toolCount,0)}],
 ["company and record access and read field projection",async o=>{const f=createMcpFixture(o),t=await f.login();let r=await f.rpc(t.access_token,"tools/call",{name:"hmd_preview_stock",arguments:f.stockArgs()});eq(data(f,r),{status:"read",data:{itemCode:"SYNTHETIC-001",quantity:12}});f.state.showCost=true;r=await f.rpc(t.access_token,"tools/call",{name:"hmd_preview_stock",arguments:f.stockArgs()});eq(data(f,r).data.cost,"50.00");for(const args of [f.stockArgs(8),f.stockArgs(7,"OTHER")])eq(toolCode(f,await f.rpc(t.access_token,"tools/call",{name:"hmd_preview_stock",arguments:args})),"access_denied");f.state.member=false;eq(toolCode(f,await f.rpc(t.access_token,"tools/call",{name:"hmd_preview_stock",arguments:f.stockArgs()})),"access_denied")}],
 ["schema and unknown tool failures cannot reach executor",async o=>{const f=createMcpFixture(o),t=await f.login();for(const args of [{...f.writeArgs(),role:"Owner"},f.writeArgs("r",0),{...f.writeArgs(),input:{...f.writeArgs().input,companyId:8}}])eq(code(f,await f.rpc(t.access_token,"tools/call",{name:"hmd_preview_draft",arguments:args})),-32602);eq(code(f,await f.rpc(t.access_token,"tools/call",{name:"hmd_sql",arguments:{}})),-32602);eq(f.store.inspect().business.writes,0)}],
 ["ordinary write idempotency and permission changes",async o=>{const f=createMcpFixture(o),t=await f.login(),params={name:"hmd_preview_draft",arguments:f.writeArgs()};const first=data(f,await f.rpc(t.access_token,"tools/call",params));eq(first.status,"committed");const next=data(f,await f.rpc(t.access_token,"tools/call",params));eq(next.receiptId,first.receiptId);eq(next.replayed,true);eq(f.store.inspect().business.writes,1);f.state.allowWrite=false;eq(toolCode(f,await f.rpc(t.access_token,"tools/call",params)),"access_denied")}],
 ["financial prepare never posts; exact human approval required",async o=>{const f=createMcpFixture(o),t=await f.login(),args=f.writeArgs(),p=await f.approval(t.access_token,args);eq(f.store.inspect().business.writes,0);let r=await f.rpc(t.access_token,"tools/call",{name:"hmd_preview_post_execute",arguments:{...args,approvalId:p.approvalId}});eq(toolCode(f,r),"approval_required");await f.approve(p);r=await f.rpc(t.access_token,"tools/call",{name:"hmd_preview_post_execute",arguments:{...f.writeArgs("request-1",2),approvalId:p.approvalId}});eq(toolCode(f,r),"approval_required");r=await f.rpc(t.access_token,"tools/call",{name:"hmd_preview_post_execute",arguments:{...args,approvalId:p.approvalId}});eq(data(f,r).status,"committed");eq(f.store.inspect().business.writes,1);const replay=await f.rpc(t.access_token,"tools/call",{name:"hmd_preview_post_execute",arguments:{...args,approvalId:p.approvalId}});eq(data(f,replay).replayed,true);eq(f.store.inspect().business.writes,1)}],
 ["financial approval permission revoked before execution",async o=>{const f=createMcpFixture(o),t=await f.login(),p=await f.approval(t.access_token);await f.approve(p);f.state.allowApproval=false;eq(toolCode(f,await f.rpc(t.access_token,"tools/call",{name:"hmd_preview_post_execute",arguments:{...f.writeArgs(),approvalId:p.approvalId}})),"access_denied");eq(f.store.inspect().business.writes,0)}],
 ["transaction rollback and sanitized internal errors",async o=>{const f=createMcpFixture(o),t=await f.login(),p=await f.approval(t.access_token);await f.approve(p);const params={name:"hmd_preview_post_execute",arguments:{...f.writeArgs(),approvalId:p.approvalId}};f.state.failWrite=true;let r=await f.rpc(t.access_token,"tools/call",params);eq(toolCode(f,r),"security_unavailable");yes(!r.body.includes("SYNTHETIC_SECRET_INTERNAL"));eq(f.store.inspect().business.writes,0);f.state.failWrite=false;r=await f.rpc(t.access_token,"tools/call",params);eq(data(f,r).status,"committed");eq(f.store.inspect().business.writes,1)}],
 ["kill switch and employee revocation on every request",async o=>{const f=createMcpFixture(o),t=await f.login();f.state.enabled=false;eq((await f.rpc(t.access_token,"tools/list")).status,503);f.state.enabled=true;await f.enroll("staff",false);eq((await f.rpc(t.access_token,"tools/list")).status,401)}],
 ["methods, content type, accept and query validation",async o=>{const f=createMcpFixture(o),t=await f.login(),auth={authorization:"Bearer "+t.access_token};eq((await f.send("/mcp",{headers:auth})).status,405);eq((await f.send("/mcp",{method:"POST",headers:{...auth,"content-type":"text/plain"},body:"{}"})).status,415);eq((await f.send("/mcp",{method:"POST",headers:{...auth,accept:"application/json, text/event-stream;q=0"},body:"{}"})).status,406);eq((await f.send("/mcp",{method:"POST",headers:auth,query:"token=x",body:"{}"})).status,400);eq(await f.send("/other"),null)}],
 ["per-peer rate limiting and bounded request body",async o=>{const f=createMcpFixture({...o,requestsPerMinute:2,maxBody:1024});eq((await f.send("/.well-known/oauth-authorization-server")).status,200);eq((await f.send("/.well-known/oauth-authorization-server")).status,200);eq((await f.send("/.well-known/oauth-authorization-server")).status,429);f.state.now+=60000;eq((await f.send("/.well-known/oauth-authorization-server")).status,200);eq((await f.send("/mcp",{method:"POST",body:"x".repeat(1025)})).status,413)}],
 ["actor rate limiting persists across peer changes",async o=>{const f=createMcpFixture({...o,actorRequestsPerMinute:1}),t=await f.login();eq((await f.rpc(t.access_token,"ping")).status,200);eq((await f.rpc(t.access_token,"ping",{},"2026-07-28",{peerKey:"another-peer"})).status,429)}],
 ["file vault owner/company/expiry and permission checks",async o=>{const f=createMcpFixture(o);let allowed=true;const v=createIsolatedFileVault({clock:f.clock,crypto:f.crypto,digestBytes:o?.digestBytes??(b=>f.crypto.sha256([...b].join(","))),authorize:async()=>allowed,maxFiles:2,maxFileBytes:20,maxTotalBytes:40,ttlMs:1000});const actor={employeeId:"staff"},file={name:"invoice.csv",mediaType:"text/csv",bytes:new Uint8Array([65,44,66])};const ref=await v.put(actor,7,file);file.bytes[0]=99;eq([...(await v.get(actor,7,ref.fileId)).bytes],[65,44,66]);await reject(()=>v.get({employeeId:"other"},7,ref.fileId));await reject(()=>v.get(actor,8,ref.fileId));allowed=false;await reject(()=>v.get(actor,7,ref.fileId));allowed=true;f.state.now+=1000;await reject(()=>v.get(actor,7,ref.fileId))}],
 ["file vault rejects unsafe names, type mismatch, signature and capacity",async o=>{const f=createMcpFixture(o),v=createIsolatedFileVault({clock:f.clock,crypto:f.crypto,digestBytes:o?.digestBytes??(b=>f.crypto.sha256([...b].join(","))),authorize:async()=>true,maxFiles:1,maxFileBytes:8,maxTotalBytes:8,ttlMs:1000}),actor={employeeId:"staff"};for(const x of [{name:"../a.csv",mediaType:"text/csv",bytes:new Uint8Array([1])},{name:"a.pdf",mediaType:"text/csv",bytes:new Uint8Array([65])},{name:"a.pdf",mediaType:"application/pdf",bytes:new Uint8Array([65])},{name:"a.csv",mediaType:"text/csv",bytes:new Uint8Array(9)}])await reject(()=>v.put(actor,7,x));const f1={name:"a.csv",mediaType:"text/csv",bytes:new Uint8Array([65])};const ref=await v.put(actor,7,f1);await reject(()=>v.put(actor,7,f1));eq(await v.remove(actor,7,ref.fileId),{removed:true});yes(await v.put(actor,7,f1))}]
 ];
}

export { createMcpFixture, mcpCases };
