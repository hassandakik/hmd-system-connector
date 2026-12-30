import { TextDecoder } from "node:util";
import { liveMode } from "../security/mode.mjs";

class RequestFault extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}
function readHeaders(req) {
  const out = Object.create(null);
  if (!Array.isArray(req.rawHeaders) || req.rawHeaders.length % 2) throw new RequestFault(400,"invalid_headers");
  for(let i=0;i<req.rawHeaders.length;i+=2) {
    const key = req.rawHeaders[i].toLowerCase(), value = req.rawHeaders[i+1];
    if (Object.hasOwn(out,key)) throw new RequestFault(400,"duplicate_headers");
    out[key]=value;
  }
  if (out["content-encoding"] !== undefined && out["content-encoding"].toLowerCase()!=="identity") throw new RequestFault(415,"unsupported_content_encoding");
  return out;
}
function readBody(req, maxBytes, timeoutMs) {
  if (req.readableEnded && req.method === "POST") return Promise.reject(new RequestFault(400,"body_already_consumed"));
  return new Promise((resolve,reject) => {
    const chunks=[];let count=0,settled=false;
    const cleanup=()=>{clearTimeout(timer);req.off("data",data);req.off("end",end);req.off("error",error);req.off("aborted",aborted);req.off("close",close)};
    const fail=(fault)=>{if(settled)return;settled=true;cleanup();req.pause();reject(fault)};
    const data=chunk=>{
      if (!Buffer.isBuffer(chunk)) return fail(new RequestFault(400,"invalid_body_stream"));
      count+=chunk.length;
      if(count>maxBytes)return fail(new RequestFault(413,"request_too_large"));
      chunks.push(chunk);
    };
    const end=()=>{if(settled)return;settled=true;cleanup();try{resolve(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks,count)))}catch{reject(new RequestFault(400,"invalid_utf8"))}};
    const error=()=>fail(new RequestFault(400,"request_aborted"));
    const aborted=error;
    const close=()=>{if(!req.complete)error()};
    const timer=setTimeout(()=>fail(new RequestFault(408,"request_timeout")),timeoutMs);timer.unref?.();
    req.on("data",data);req.once("end",end);req.once("error",error);req.once("aborted",aborted);req.once("close",close);
    if(req.readableEnded)end();else req.resume();
  });
}
function send(res,result,close=false,requestMethod="") {
  if(res.destroyed||res.writableEnded)return;
  const body=typeof result.body==="string"?result.body:"";
  const headers={...result.headers,...(close?{connection:"close"}:{})};
  // The adapter never accepts caller-supplied response headers. They originate
  // from the isolated host, including a redirect validated against registration.
  headers["content-length"]=Buffer.byteLength(body,"utf8");
  res.writeHead(result.status,headers);
  res.end(requestMethod==="HEAD"?undefined:body);
}
function fail(res,status,code,method) {
  send(res,{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"},body:JSON.stringify({error:code})},true,method);
}
function createNodeMcpHandler(host,{resolveBrowserContext=async()=>null,resolvePeer=req=>req.socket?.remoteAddress,maxReaders=32,bodyTimeoutMs=10000}={}) {
  const live=liveMode(host?.environment);
  if(live===null||host.productionEnabled!==live||!Array.isArray(host.paths)||typeof host.handle!=="function"||!Number.isSafeInteger(host.maxBody)||!Number.isSafeInteger(maxReaders)||maxReaders<1||maxReaders>128||!Number.isSafeInteger(bodyTimeoutMs)||bodyTimeoutMs<100||bodyTimeoutMs>30000||typeof resolveBrowserContext!=="function"||typeof resolvePeer!=="function")throw Error("Invalid connector host");
  const paths=new Set(host.paths);let readers=0;
  return async function handleNode(req,res,next) {
    const target=req.url;
    if(typeof target!=="string"||target.length>20000||!target.startsWith("/")||target.startsWith("//")||target.includes("#")||target.includes("\\")||/[\r\n\u0000]/.test(target))return fail(res,400,"invalid_target",req.method);
    const q=target.indexOf("?"),path=q<0?target:target.slice(0,q),query=q<0?"":target.slice(q+1);
    if(!paths.has(path)){if(typeof next==="function")return next();return fail(res,404,"not_found",req.method)}
    if(readers>=maxReaders)return fail(res,429,"rate_limited",req.method);
    readers++;
    try {
      const headers=readHeaders(req);
      const len=headers["content-length"];
      if(len!==undefined&&(!/^(?:0|[1-9]\d*)$/.test(len)||!Number.isSafeInteger(Number(len))))throw new RequestFault(400,"invalid_content_length");
      if(len!==undefined&&Number(len)>host.maxBody)throw new RequestFault(413,"request_too_large");
      if(req.method!=="POST"&&((len!==undefined&&Number(len)>0)||headers["transfer-encoding"]!==undefined))throw new RequestFault(400,"unexpected_body");
      const body=req.method==="POST"?await readBody(req,host.maxBody,bodyTimeoutMs):"";
      const browserContext=path==="/oauth/authorize"?await resolveBrowserContext(req):undefined;
      // X-Forwarded-For is untrusted here. A host behind its own proxy names the caller itself.
      const peerKey=resolvePeer(req)??"unknown-peer";
      const result=await host.handle({method:req.method??"",path,query,headers,body,peerKey,browserContext});
      if(!result)return fail(res,404,"not_found",req.method);
      send(res,result,false,req.method);
    } catch(e) {
      fail(res,e instanceof RequestFault?e.status:500,e instanceof RequestFault?e.code:"internal_error",req.method);
    } finally {readers--}
  };
}
export { createNodeMcpHandler };
