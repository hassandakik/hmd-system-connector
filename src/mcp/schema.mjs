import { McpFault, mcpAssert, mcpObject, mcpFields, mcpCopy, mcpFreeze, mcpText, mcpId, mcpOpaque } from "./common.mjs";

function checkSchema(raw,depth=0){
 mcpAssert(depth<=12&&mcpObject(raw),"invalid_tool_schema");
 const type=raw.type;
 const allowed={object:["properties","required","additionalProperties"],array:["items","minItems","maxItems"],string:["minLength","maxLength","enum"],integer:["minimum","maximum"],number:["minimum","maximum"],boolean:[],null:[]};
 mcpAssert(typeof type==="string"&&Object.hasOwn(allowed,type)&&Object.keys(raw).every(k=>["type","description",...allowed[type]].includes(k)),"invalid_tool_schema");
 if(raw.description!==undefined)mcpAssert(mcpText(raw.description,1000),"invalid_tool_schema");
 if(type==="object"){
  mcpAssert(mcpObject(raw.properties)&&Object.keys(raw.properties).length<=100&&Array.isArray(raw.required)&&raw.additionalProperties===false,"invalid_tool_schema");
  mcpAssert(new Set(raw.required).size===raw.required.length&&raw.required.every(k=>typeof k==="string"&&Object.hasOwn(raw.properties,k)),"invalid_tool_schema");
  for(const [key,s] of Object.entries(raw.properties)){mcpAssert(/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(key)&&!["constructor","prototype","__proto__"].includes(key),"invalid_tool_schema");checkSchema(s,depth+1)}
 }else if(type==="array"){
  mcpAssert(Number.isSafeInteger(raw.minItems??0)&&Number.isSafeInteger(raw.maxItems)&&raw.maxItems>=1&&raw.maxItems<=5000&&(raw.minItems??0)>=0&&(raw.minItems??0)<=raw.maxItems,"invalid_tool_schema");checkSchema(raw.items,depth+1);
 }else if(type==="string"){
  mcpAssert(Number.isSafeInteger(raw.minLength??0)&&Number.isSafeInteger(raw.maxLength)&&raw.maxLength>=1&&raw.maxLength<=200000&&(raw.minLength??0)>=0&&(raw.minLength??0)<=raw.maxLength,"invalid_tool_schema");
  if(raw.enum!==undefined)mcpAssert(Array.isArray(raw.enum)&&raw.enum.length>0&&raw.enum.length<=100&&new Set(raw.enum).size===raw.enum.length&&raw.enum.every(x=>typeof x==="string"&&x.length>=(raw.minLength??0)&&x.length<=raw.maxLength),"invalid_tool_schema");
 }else if(type==="integer"||type==="number"){
  mcpAssert(typeof raw.minimum==="number"&&typeof raw.maximum==="number"&&Number.isFinite(raw.minimum)&&Number.isFinite(raw.maximum)&&raw.minimum<=raw.maximum,"invalid_tool_schema");
  if(type==="integer")mcpAssert(Number.isSafeInteger(raw.minimum)&&Number.isSafeInteger(raw.maximum),"invalid_tool_schema");
 }
 return raw;
}

function validateSchemaValue(schema,value,depth=0){
 mcpAssert(depth<=12);
 switch(schema.type){
 case "object":
  mcpAssert(mcpObject(value)&&schema.required.every(k=>Object.hasOwn(value,k))&&Object.keys(value).every(k=>Object.hasOwn(schema.properties,k)));
  for(const [k,v] of Object.entries(value))validateSchemaValue(schema.properties[k],v,depth+1);
  break;
 case "array":
  mcpAssert(Array.isArray(value)&&value.length>=(schema.minItems??0)&&value.length<=schema.maxItems);
  for(const v of value)validateSchemaValue(schema.items,v,depth+1);
  break;
 case "string":
  mcpAssert(typeof value==="string"&&value.length>=(schema.minLength??0)&&value.length<=schema.maxLength&&(!schema.enum||schema.enum.includes(value)));
  break;
 case "integer":
  mcpAssert(Number.isSafeInteger(value)&&value>=schema.minimum&&value<=schema.maximum);
  break;
 case "number":
  mcpAssert(typeof value==="number"&&Number.isFinite(value)&&value>=schema.minimum&&value<=schema.maximum);
  break;
 case "boolean":mcpAssert(typeof value==="boolean");break;
 case "null":mcpAssert(value===null);break;
 default:throw new McpFault("invalid_tool_schema");
 }
 return value;
}

function compileClosedSchema(raw){
 const schema=mcpFreeze(checkSchema(mcpCopy(raw,128000)));
 mcpAssert(schema.type==="object","invalid_tool_schema");
 return Object.freeze({schema,parse(value){return mcpFreeze(validateSchemaValue(schema,mcpCopy(value)))}});
}

function closedObject(properties,required=Object.keys(properties)){return {type:"object",properties,required,additionalProperties:false}}

export { compileClosedSchema, closedObject };
