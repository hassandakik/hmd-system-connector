import { McpFault, mcpAssert, mcpObject, mcpFields, mcpCopy, mcpFreeze, mcpText, mcpId, mcpOpaque } from "./common.mjs";

function createIsolatedFileVault({clock,crypto,authorize,digestBytes,maxFiles=64,maxFileBytes=2097152,maxTotalBytes=16777216,ttlMs=900000}){
 mcpAssert(clock&&crypto&&typeof authorize==="function"&&typeof digestBytes==="function","invalid_host");
 for(const [n,cap] of [[maxFiles,512],[maxFileBytes,8388608],[maxTotalBytes,67108864],[ttlMs,3600000]])mcpAssert(Number.isSafeInteger(n)&&n>0&&n<=cap,"invalid_host");
 mcpAssert(maxTotalBytes>=maxFileBytes,"invalid_host");
 const types=new Map([["application/pdf",".pdf"],["text/csv",".csv"],["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",".xlsx"]]);
 const files=new Map();let used=0;
 function time(){const now=clock.now();mcpAssert(Number.isSafeInteger(now)&&now>=0,"invalid_host");return now}
 function sweep(now){for(const [id,f] of files)if(f.ref.expiresAt<=now){used-=f.bytes.byteLength;files.delete(id)}}
 function scope(actor,companyId){mcpAssert(mcpObject(actor)&&mcpId(actor.employeeId)&&Number.isSafeInteger(companyId)&&companyId>0,"access_denied");return mcpFreeze(mcpCopy(actor,8192))}
 function signature(type,b){
  if(type==="application/pdf")return b.length>=5&&[37,80,68,70,45].every((v,i)=>b[i]===v);
  if(type==="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")return b.length>=4&&b[0]===80&&b[1]===75&&b[2]===3&&b[3]===4;
  // CSV is still untrusted; real parser, encoding/CSV validation and scanning belong to imports.
  return !b.includes(0);
 }
 async function put(actor,companyId,file){
  const subject=scope(actor,companyId);
  mcpFields(file,["name","mediaType","bytes"]);
  mcpAssert(typeof file.name==="string"&&/^[A-Za-z0-9][A-Za-z0-9 _.-]{0,119}$/.test(file.name)&&!file.name.includes("..")&&types.has(file.mediaType)&&file.name.toLowerCase().endsWith(types.get(file.mediaType))&&file.bytes instanceof Uint8Array&&file.bytes.byteLength>0&&file.bytes.byteLength<=maxFileBytes,"invalid_file");
  // Snapshot before awaiting authorization; no mutable caller-owned bytes retained.
  const bytes=new Uint8Array(file.bytes),name=file.name,mediaType=file.mediaType,owner=subject.employeeId;
  mcpAssert(signature(mediaType,bytes),"invalid_file");
  mcpAssert(await authorize(subject,companyId,"put")===true,"access_denied");
  const now=time();sweep(now);
  mcpAssert(files.size<maxFiles&&used+bytes.byteLength<=maxTotalBytes,"file_capacity");
  const fileId=crypto.randomToken(),sha256=digestBytes(bytes);
  mcpAssert(mcpOpaque(fileId)&&mcpOpaque(sha256)&&!files.has(fileId),"invalid_host");
  const ref=Object.freeze({fileId,name,mediaType,size:bytes.byteLength,sha256,expiresAt:now+ttlMs});
  files.set(fileId,{owner,companyId,ref,bytes});used+=bytes.byteLength;return ref;
 }
 async function get(actor,companyId,fileId){
  const subject=scope(actor,companyId);mcpAssert(mcpOpaque(fileId),"invalid_file");
  mcpAssert(await authorize(subject,companyId,"get")===true,"access_denied");
  sweep(time());const file=files.get(fileId);
  mcpAssert(file&&file.companyId===companyId&&file.owner===subject.employeeId,"access_denied");
  return {ref:file.ref,bytes:new Uint8Array(file.bytes)};
 }
 async function remove(actor,companyId,fileId){
  const subject=scope(actor,companyId);mcpAssert(mcpOpaque(fileId),"invalid_file");
  mcpAssert(await authorize(subject,companyId,"remove")===true,"access_denied");sweep(time());
  const file=files.get(fileId);mcpAssert(file&&file.companyId===companyId&&file.owner===subject.employeeId,"access_denied");
  used-=file.bytes.byteLength;files.delete(fileId);return {removed:true};
 }
 return Object.freeze({environment:"isolated",put,get,remove});
}

export { createIsolatedFileVault };
