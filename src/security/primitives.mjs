// Pure security primitives. No network or ERP access.

class SecurityFault extends Error {
 constructor(code){super(code);this.name="SecurityFault";this.code=code;}
}

function requireSecurity(ok,code="invalid_request"){if(!ok)throw new SecurityFault(code)}

/** A refusal before anyone was recognised: an unknown credential, or a connector that is switched off. */
function requireRecognized(ok,code){if(!ok){const fault=new SecurityFault(code);fault.unrecognized=true;throw fault}}

function isPlain(value){return value!==null&&typeof value==="object"&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)}

function bounded(value,max=200){return typeof value==="string"&&value.length>0&&value.length<=max&&!/[\u0000-\u001f\u007f]/.test(value)}

function opaque(value){return typeof value==="string"&&/^[A-Za-z0-9_-]{43}$/.test(value)}

function identifier(value){return typeof value==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(value)}

function companyIdValid(value){return Number.isSafeInteger(value)&&value>0}

function strictObject(value,required,optional=[]){requireSecurity(isPlain(value));const keys=Object.keys(value);requireSecurity(required.every(k=>Object.hasOwn(value,k))&&keys.every(k=>required.includes(k)||optional.includes(k)));return value}

function deepFreeze(value){if(value&&typeof value==="object"){for(const item of Object.values(value))deepFreeze(item);Object.freeze(value)}return value}

function canonical(value,maxLength=256000){
 let nodes=0;
 function encode(v,depth){
  requireSecurity(depth<=32&&++nodes<=25000);
  if(v===null||typeof v==="boolean"||typeof v==="string")return JSON.stringify(v);
  if(typeof v==="number"){requireSecurity(Number.isFinite(v)&&!Object.is(v,-0)&&(!Number.isInteger(v)||Number.isSafeInteger(v)));return JSON.stringify(v)}
  if(Array.isArray(v)){requireSecurity(v.length<=10000&&Object.keys(v).length===v.length&&Object.getOwnPropertySymbols(v).length===0);const result=[];for(let i=0;i<v.length;i++){const descriptor=Object.getOwnPropertyDescriptor(v,String(i));requireSecurity(descriptor&&"value"in descriptor&&descriptor.enumerable);result.push(encode(descriptor.value,depth+1))}return "["+result.join(",")+"]"}
  requireSecurity(isPlain(v)&&Object.getOwnPropertySymbols(v).length===0);
  const entries=Object.getOwnPropertyDescriptors(v);
  const keys=Object.keys(entries).sort();
  requireSecurity(keys.length<=2000);
  return "{"+keys.map(k=>{const d=entries[k];requireSecurity(!["__proto__","constructor","prototype"].includes(k)&&d.enumerable&&"value"in d);return JSON.stringify(k)+":"+encode(d.value,depth+1)}).join(",")+"}";
 }
 const result=encode(value,0);requireSecurity(result.length<=maxLength,"payload_too_large");return result;
}

function snapshot(value,maxLength){return deepFreeze(JSON.parse(canonical(value,maxLength)))}

function validateHttps(value){return typeof value==="string"&&value.length<=2048&&/^https:\/\/[A-Za-z0-9.-]+(?::[0-9]{1,5})?(?:[/?][^\s#\\]*)?$/.test(value)&&!value.includes("*")&&!value.includes("@")}

function validateResource(value){return validateHttps(value)&&!value.includes("?")}

function digest(crypto,value){const result=crypto.sha256(value);requireSecurity(opaque(result),"security_unavailable");return result}

function newSecret(crypto){const result=crypto.randomToken();requireSecurity(opaque(result),"security_unavailable");return result}

function nowMs(clock){const value=clock.now();requireSecurity(Number.isSafeInteger(value)&&value>=0&&value<=Number.MAX_SAFE_INTEGER-31536000000,"security_unavailable");return value}

function equalSecret(crypto,a,b){return opaque(a)&&opaque(b)&&crypto.equal(a,b)===true}

function recordAudit(tx,clock,event,outcome,details={}){return tx.audit({event,outcome,at:nowMs(clock),...details})}

function createTransactionRunner(store,clock){
 return async function run(event,work){
  try{return await store.transaction(work)}
  catch(error){
   const fault=error instanceof SecurityFault?error:new SecurityFault("security_unavailable");
   // Anyone can send made-up credentials. They must not fill a log that never shrinks.
   if(fault.unrecognized)throw fault;
   try{await store.transaction(tx=>recordAudit(tx,clock,event,"denied",{code:fault.code}))}catch{/* The original operation is denied even when audit storage is unavailable. */}
   throw fault;
  }
 };
}

function buildClientRegistry(definitions){
 requireSecurity(Array.isArray(definitions)&&definitions.length>0&&definitions.length<=100);
 const registry=new Map();
 for(const raw of definitions){
  const c=strictObject(raw,["clientId","type","redirectUris"],["secretDigest"]);
  requireSecurity(identifier(c.clientId)&&!registry.has(c.clientId)&&["public","confidential"].includes(c.type));
  requireSecurity(Array.isArray(c.redirectUris)&&c.redirectUris.length>0&&c.redirectUris.length<=20&&c.redirectUris.every(validateHttps)&&new Set(c.redirectUris).size===c.redirectUris.length);
  requireSecurity(c.type==="public"?c.secretDigest===undefined:opaque(c.secretDigest));
  registry.set(c.clientId,Object.freeze({...c,redirectUris:Object.freeze([...c.redirectUris])}));
 }
 return registry;
}

function buildOperationRegistry(definitions){
 requireSecurity(Array.isArray(definitions)&&definitions.length<=10000);
 const registry=new Map(),sensitive=new Set(["delete","reverse","approve","finalize","void","import","repair","manage_settings"]);
 const actions=new Set(["view","export","create","edit",...sensitive]);
 for(const raw of definitions){
  const d=strictObject(raw,["id","version","resource","action","risk","financial","bulk","reviewed","parseInput","execute"]);
  requireSecurity(identifier(d.id)&&identifier(d.version)&&identifier(d.resource)&&actions.has(d.action)&&!registry.has(d.id)&&d.reviewed===true);
  requireSecurity(typeof d.financial==="boolean"&&typeof d.bulk==="boolean"&&["read","write","sensitive"].includes(d.risk)&&typeof d.parseInput==="function"&&typeof d.execute==="function");
  requireSecurity(d.risk==="read"?["view","export"].includes(d.action)&&!d.financial&&!d.bulk:d.risk==="write"?["create","edit"].includes(d.action)&&!d.financial&&!d.bulk:true,"unsafe_operation_contract");
  if(sensitive.has(d.action)||d.financial||d.bulk)requireSecurity(d.risk==="sensitive","unsafe_operation_contract");
  registry.set(d.id,Object.freeze({...d}));
 }
 return registry;
}

export { SecurityFault, requireSecurity, requireRecognized, isPlain, bounded, opaque, identifier, companyIdValid, strictObject, deepFreeze, canonical, snapshot, validateHttps, validateResource, digest, newSecret, nowMs, equalSecret, recordAudit, createTransactionRunner, buildClientRegistry, buildOperationRegistry };
