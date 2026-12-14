import assert from 'node:assert/strict';
import test from 'node:test';
import {createServer,request} from 'node:http';
import {once} from 'node:events';
import {createNodeMcpWire,digestFileBytes} from '../src/mcp/node-wire.mjs';
import {createNodeMcpHandler} from '../src/mcp/node-http.mjs';
const wire=createNodeMcpWire();
test('registered redirect URL validation and safe query encoding',()=>{
 assert.equal(wire.urls.validateRedirect('https://client.invalid/callback?mode=preview'),true);
 for(const x of ['http://client.invalid/callback','https://user@client.invalid/callback','https://client.invalid/callback#f','https://client.invalid/callback?code=x','https://client.invalid/callback?x=1&x=2','https://client.invalid/a/../callback'])assert.equal(wire.urls.validateRedirect(x),false);
 const u=new URL(wire.urls.redirectWith('https://client.invalid/callback?mode=preview',{code:'test',state:'a b'}));assert.equal(u.searchParams.get('state'),'a b');assert.equal(u.searchParams.get('mode'),'preview');
});
test('strict basic authentication and MCP header encoding',()=>{
 assert.deepEqual(wire.decodeBasic(Buffer.from('client%2Did:s%3Aecret').toString('base64')),['client-id','s:ecret']);
 assert.equal(wire.decodeHeaderName('=?base64?'+Buffer.from('hmd_preview_stock').toString('base64')+'?='),'hmd_preview_stock');
 for(const x of ['=?base64?!!!?=',' name','name\n'])assert.throws(()=>wire.decodeHeaderName(x));
 assert.throws(()=>wire.decodeBasic(Buffer.from('no-colon').toString('base64')));
 assert.equal(digestFileBytes(new Uint8Array([97,98,99])),'ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0');
});
test('real loopback HTTP adapter: byte limits, headers, routing, context and UTF8',async()=>{
 const calls=[];const host={environment:'isolated',productionEnabled:false,paths:['/mcp','/oauth/authorize'],maxBody:32,async handle(req){calls.push(req);return {status:200,headers:{'content-type':'application/json'},body:JSON.stringify({path:req.path,body:req.body})}}};
 const handler=createNodeMcpHandler(host,{resolveBrowserContext:async()=>({trusted:true}),bodyTimeoutMs:1000});
 const server=createServer((req,res)=>{void handler(req,res)});server.listen(0,'127.0.0.1');await once(server,'listening');const port=server.address().port;
 const req=(method,path,headers={},body='')=>new Promise((resolve,reject)=>{const r=request({host:'127.0.0.1',port,method,path,headers},res=>{const c=[];res.on('data',b=>c.push(b));res.on('end',()=>resolve({status:res.statusCode,body:Buffer.concat(c).toString()}))});r.on('error',reject);r.end(body)});
 try{
  let r=await req('POST','/mcp',{'Content-Type':'application/json','X-Forwarded-For':'evil'},'{"a":1}');assert.equal(r.status,200);assert.equal(calls.at(-1).body,'{"a":1}');assert.equal(calls.at(-1).peerKey,'127.0.0.1');assert.equal(calls.at(-1).browserContext,undefined);
  r=await req('GET','/oauth/authorize?client_id=one');assert.equal(r.status,200);assert.equal(calls.at(-1).query,'client_id=one');assert.deepEqual(calls.at(-1).browserContext,{trusted:true});
  r=await req('GET','/unknown');assert.equal(r.status,404);
  r=await req('POST','/mcp',{'Content-Length':'33'});assert.equal(r.status,413);
  r=await req('POST','/mcp',{'Content-Length':'2'},Buffer.from([0xc3,0x28]));assert.equal(r.status,400);
  r=await req('GET','/mcp',['Host','127.0.0.1:'+port,'Origin','https://a.invalid','Origin','https://b.invalid']);assert.equal(r.status,400);
  r=await req('POST','/mcp',{'Content-Encoding':'gzip'},'x');assert.equal(r.status,415);
  assert.equal(calls.length,2);
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}
});
test('native adapter refuses production host',()=>assert.throws(()=>createNodeMcpHandler({environment:'production',productionEnabled:true,paths:[],handle(){},maxBody:1024})));
