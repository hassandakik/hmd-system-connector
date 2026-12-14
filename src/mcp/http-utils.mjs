import { McpFault, mcpAssert, mcpObject, mcpFields, mcpCopy, mcpFreeze, mcpText, mcpId, mcpOpaque } from "./common.mjs";

function checkOriginUrl(value){
 // Deployment endpoints are fixed canonical ASCII HTTPS URLs, not supplied by clients.
 mcpAssert(typeof value==="string"&&/^https:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::[0-9]{1,5})?$/.test(value)&&value.length<=300,"invalid_host");
 const authority=value.slice(8),port=authority.includes(":")?Number(authority.split(":")[1]):443;
 mcpAssert(port>=1&&port<=65535&&!authority.includes(".."),"invalid_host");return value;
}

function parseForm(raw,max=16384){
 mcpAssert(typeof raw==="string"&&raw.length<=max,"invalid_request");
 const output=Object.create(null);
 if(raw==="")return output;
 for(const pair of raw.split("&")){
  const i=pair.indexOf("=");mcpAssert(i>0,"invalid_request");
  let key,value;try{key=decodeURIComponent(pair.slice(0,i).replace(/\+/g," "));value=decodeURIComponent(pair.slice(i+1).replace(/\+/g," "))}catch{throw new McpFault("invalid_request")}
  mcpAssert(/^[a-z_][a-z0-9_]{0,63}$/.test(key)&&!Object.hasOwn(output,key)&&value.length<=8192&&!/[\u0000-\u001f\u007f]/.test(value),"invalid_request");
  output[key]=value;
 }
 return output;
}

function makeLimiter(clock,{limit,windowMs,maxKeys}){
 mcpAssert(Number.isSafeInteger(limit)&&limit>0&&Number.isSafeInteger(windowMs)&&windowMs>0&&Number.isSafeInteger(maxKeys)&&maxKeys>0,"invalid_host");
 const keys=new Map();
 return function consume(key){
  const now=clock.now();if(!Number.isSafeInteger(now)||typeof key!=="string"||key.length>256)return false;
  let slot=keys.get(key);
  if(slot&&now>=slot.until){keys.delete(key);slot=undefined}
  if(!slot){
   if(keys.size>=maxKeys){for(const [k,v] of keys){if(now>=v.until)keys.delete(k)}}
   if(keys.size>=maxKeys)return false;
   slot={count:0,until:now+windowMs};keys.set(key,slot);
  }
  if(slot.count>=limit)return false;slot.count++;return true;
 };
}

export { checkOriginUrl, parseForm, makeLimiter };
