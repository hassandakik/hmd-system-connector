import assert from "node:assert/strict";
import test from "node:test";
import { createServer, request as httpRequest } from "node:http";
import { once } from "node:events";
import { createNodeSecurityCrypto } from "../src/security/node-crypto.mjs";
import { createNodeMcpWire, digestFileBytes } from "../src/mcp/node-wire.mjs";
import { createNodeMcpHandler } from "../src/mcp/node-http.mjs";
import { createIsolatedErpMcpIntegration } from "../src/mcp/erp-host.mjs";
import { createMcpFixture, mcpCases } from "./helpers/mcp-fixtures.mjs";
import { createIsolatedFileVault } from "../src/mcp/isolated-files.mjs";

const nativeOptions={crypto:createNodeSecurityCrypto(),wire:createNodeMcpWire(),digestBytes:digestFileBytes};
for(const [name,fn] of mcpCases())test(name,()=>fn(nativeOptions));

test("native URL, PKCE client basic authentication and header decoding",()=>{
  const wire=createNodeMcpWire();
  assert.equal(wire.urls.validateRedirect("https://client.invalid/callback?mode=preview"),true);
  for(const u of ["http://client.invalid/callback","https://user@client.invalid/callback","https://client.invalid/callback#fragment","https://client.invalid/callback?code=old","https://client.invalid/callback?x=1&x=2","https://client.invalid/a/../callback"])assert.equal(wire.urls.validateRedirect(u),false);
  const redirect=new URL(wire.urls.redirectWith("https://client.invalid/callback?mode=preview",{code:"test",state:"a b"}));
  assert.equal(redirect.searchParams.get("state"),"a b");
  assert.deepEqual(wire.decodeBasic(Buffer.from("client%2Did:s%3Aecret","utf8").toString("base64")),["client-id","s:ecret"]);
  assert.equal(wire.decodeHeaderName("=?base64?"+Buffer.from("hmd_preview_stock").toString("base64")+"?="),"hmd_preview_stock");
  assert.throws(()=>wire.decodeHeaderName("=?base64?!!!?="));
});

test("file scope snapshots mutable caller identity before authorization",async()=>{
  const crypto=createNodeSecurityCrypto(),clock={now:()=>1000};
  let mutate;
  const vault=createIsolatedFileVault({clock,crypto,digestBytes:digestFileBytes,authorize:async(actor,company,verb)=>{
    assert.ok(Object.isFrozen(actor));
    if(verb==="get"&&mutate)mutate();
    return true;
  }});
  const ref=await vault.put({employeeId:"owner"},7,{name:"test.csv",mediaType:"text/csv",bytes:new Uint8Array([65])});
  const actor={employeeId:"outsider"};
  mutate=()=>{actor.employeeId="owner"};
  await assert.rejects(()=>vault.get(actor,7,ref.fileId));
});

test("ERP host assembly refuses production and missing canonical adapters",()=>{
  assert.throws(()=>createIsolatedErpMcpIntegration({environment:"production",productionEnabled:true}));
  assert.throws(()=>createIsolatedErpMcpIntegration({environment:"isolated",productionEnabled:false}));
});

function encoded(fields){return new URLSearchParams(fields).toString()}
function rawHttp(port,method,path,headers,body){
  return new Promise((resolve,reject)=>{
    const req=httpRequest({host:"127.0.0.1",port,method,path,headers},res=>{
      const chunks=[];res.on("data",c=>chunks.push(c));res.on("end",()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks).toString("utf8")}));
    });
    req.on("error",reject);req.end(body);
  });
}
test("real loopback HTTP: discovery, consent, tokens, MCP read, approval and atomic receipt",async()=>{
  let handler;
  const server=createServer((req,res)=>{void handler(req,res)});
  server.requestTimeout=15000;server.headersTimeout=10000;
  server.listen(0,"127.0.0.1");await once(server,"listening");
  const port=server.address().port,origin="http://127.0.0.1:"+port;
  try{
    const f=createMcpFixture({...nativeOptions,allowedHosts:["127.0.0.1:"+port]});
    handler=createNodeMcpHandler(f.host,{resolveBrowserContext:async req=>{
      const match=String(req.headers.cookie??"").match(/^hmd_preview_session=([A-Za-z0-9_-]{43})$/);
      return match&&f.sessions.has(match[1])?match[1]:null;
    }});
    const fetchLocal=(path,opts={})=>fetch(origin+path,{...opts,redirect:"manual"});
    const metadata=await fetchLocal("/.well-known/oauth-protected-resource/mcp");
    assert.equal(metadata.status,200);assert.equal((await metadata.json()).resource,f.host.resource);
    assert.equal((await fetchLocal("/mcp",{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream"},body:"{}"})).status,401);
    await f.enroll();
    const query=f.authQuery(),cookie="hmd_preview_session="+f.staffSession;
    const page=await fetchLocal("/oauth/authorize?"+encoded(query),{headers:{cookie}});
    assert.equal(page.status,200);
    const html=await page.text(),consentId=html.match(/name="consent_id" value="([^"]+)"/)[1],csrf=html.match(/name="csrf" value="([^"]+)"/)[1];
    const confirm=await fetchLocal("/oauth/authorize",{method:"POST",headers:{cookie,origin:f.config.issuer,"content-type":"application/x-www-form-urlencoded"},body:encoded({consent_id:consentId,csrf,decision:"approve"})});
    assert.equal(confirm.status,303);
    const code=new URL(confirm.headers.get("location")).searchParams.get("code");
    const exchange=await fetchLocal("/oauth/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:encoded({grant_type:"authorization_code",client_id:query.client_id,code,redirect_uri:query.redirect_uri,code_verifier:f.verifier,resource:f.host.resource})});
    assert.equal(exchange.status,200);const tokens=await exchange.json();
    const rpc=async(method,params={})=>{
      const opts=f.rpcOptions(tokens.access_token,method,params);
      const r=await fetchLocal("/mcp",{method:"POST",body:opts.body,headers:{...opts.headers,"content-type":"application/json",accept:"application/json, text/event-stream"}});
      assert.equal(r.status,200);return r.json();
    };
    const discovery=await rpc("server/discover");assert.equal(discovery.result.resultType,"complete");
    const stock=await rpc("tools/call",{name:"hmd_preview_stock",arguments:f.stockArgs()});
    assert.deepEqual(stock.result.structuredContent,{status:"read",data:{itemCode:"SYNTHETIC-001",quantity:12}});
    const args=f.writeArgs(),pending=(await rpc("tools/call",{name:"hmd_preview_post_prepare",arguments:args})).result.structuredContent;
    assert.equal(pending.status,"approval_required");assert.equal(f.store.inspect().business.writes,0);
    await f.approve(pending);
    const request={name:"hmd_preview_post_execute",arguments:{...args,approvalId:pending.approvalId}};
    const receipt=(await rpc("tools/call",request)).result.structuredContent;
    assert.equal(receipt.status,"committed");assert.equal(f.store.inspect().business.writes,1);
    assert.equal((await rpc("tools/call",request)).result.structuredContent.replayed,true);
    assert.equal(f.store.inspect().business.writes,1);
    const oversized=await rawHttp(port,"POST","/mcp",{"Content-Type":"application/json","Content-Length":String(f.host.maxBody+1)},"");
    assert.equal(oversized.status,413);
    const invalidUtf8=await rawHttp(port,"POST","/mcp",{"Content-Type":"application/json","Content-Length":"2"},Buffer.from([0xc3,0x28]));
    assert.equal(invalidUtf8.status,400);
    const dup=await rawHttp(port,"GET","/.well-known/oauth-protected-resource/mcp",["Host","127.0.0.1:"+port,"Origin",f.config.issuer,"Origin","https://other.invalid"],"");
    assert.equal(dup.status,400);
    assert.equal((await fetchLocal("/.well-known/oauth-authorization-server",{headers:{origin:"https://other.invalid"}})).status,403);
  }finally{
    server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
  }
});

test("revoked refresh families return invalid_grant without issuing replacement credentials",async()=>{
  const f=createMcpFixture(nativeOptions);
  const pair=await f.login();
  const revoke=await f.send("/oauth/revoke",{
    method:"POST",body:new URLSearchParams({client_id:"client-one",token:pair.access_token}).toString()
  });
  assert.equal(revoke.status,200);
  const res=await f.exchange({grant_type:"refresh_token",client_id:"client-one",refresh_token:pair.refresh_token});
  assert.equal(res.status,400);
  assert.deepEqual(f.json(res),{error:"invalid_grant"});
  assert.equal((await f.rpc(pair.access_token,"ping")).status,401);
});
