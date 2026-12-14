import { canonical } from "../security/index.mjs";

class McpFault extends Error {constructor(code){super(code);this.name="McpFault";this.code=code}}

function mcpAssert(condition,code="invalid_params"){if(!condition)throw new McpFault(code)}

function mcpObject(value){return value!==null&&typeof value==="object"&&!Array.isArray(value)&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)}

function mcpFields(value,required=[],optional=[]){
 mcpAssert(mcpObject(value)&&required.every(k=>Object.hasOwn(value,k))&&Object.keys(value).every(k=>required.includes(k)||optional.includes(k)));
 return value;
}

function mcpCopy(value,limit=256000){
 try{return JSON.parse(canonical(value,limit))}catch{throw new McpFault("invalid_params")}
}

function mcpFreeze(value){if(value&&typeof value==="object"){Object.values(value).forEach(mcpFreeze);Object.freeze(value)}return value}

function mcpText(value,max=200){return typeof value==="string"&&value.length>0&&value.length<=max&&!/[\u0000-\u001f\u007f]/.test(value)}

function mcpId(value){return typeof value==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(value)}

function mcpOpaque(value){return typeof value==="string"&&/^[A-Za-z0-9_-]{43}$/.test(value)}

export { McpFault, mcpAssert, mcpObject, mcpFields, mcpCopy, mcpFreeze, mcpText, mcpId, mcpOpaque };
