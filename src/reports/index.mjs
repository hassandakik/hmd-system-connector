import { mcpAssert, mcpFields, mcpCopy, mcpFreeze, mcpId, mcpText } from "../mcp/common.mjs";
import { compileClosedSchema, closedObject } from "../mcp/schema.mjs";

const ERP_COMMIT="b22b2d1ce2e434656546a8f80a3966c745b8d647";
const integer=(minimum,maximum)=>({type:"integer",minimum,maximum});
const string=(maxLength)=>({type:"string",minLength:1,maxLength});

function createPhase11Reporting(config){
 mcpFields(config,["environment","productionEnabled","erpCommit","bindings"]);
 mcpAssert(config.environment==="isolated"&&config.productionEnabled===false&&config.erpCommit===ERP_COMMIT&&Array.isArray(config.bindings)&&config.bindings.length<=100,"invalid_report_host");
 const names=new Set(),tools=[];
 for(const binding of config.bindings){
  mcpFields(binding,["name","description","resource","reviewId","querySchema","rowSchema","run","authorizeRow"]);
  mcpAssert(/^hmd_report_[a-z][a-z0-9_]{0,35}$/.test(binding.name)&&!names.has(binding.name)&&mcpText(binding.description,1000)&&mcpId(binding.resource)&&mcpId(binding.reviewId)&&typeof binding.run==="function"&&typeof binding.authorizeRow==="function","invalid_report_binding");
  const query=compileClosedSchema(binding.querySchema),row=compileClosedSchema(binding.rowSchema);
  const input=compileClosedSchema(closedObject({limit:integer(1,500),offset:integer(0,1000000),format:{type:"string",minLength:3,maxLength:4,enum:["json","csv","xlsx","pdf"]},filters:query.schema}));
  const operationId="phase11.report."+binding.name;
  const operation=Object.freeze({id:operationId,version:binding.reviewId,resource:binding.resource,action:"export",risk:"read",financial:false,bulk:true,reviewed:true,parseInput:value=>input.parse(value),async execute(context,actor,intent){
   mcpAssert(intent.operationId===operationId&&intent.companyId>0&&intent.action==="export"&&intent.risk==="read","invalid_report_intent");
   const request=Object.freeze({...intent,input:input.parse(intent.input)}),raw=mcpFreeze(mcpCopy(await binding.run(context,actor,request),2000000));
   mcpFields(raw,["companyId","rows","hasMore","sourceRevision","generatedAt","provenance"]);
   mcpAssert(raw.companyId===intent.companyId&&Array.isArray(raw.rows)&&raw.rows.length<=request.input.limit&&typeof raw.hasMore==="boolean"&&/^[a-f0-9]{40}$/.test(raw.sourceRevision)&&typeof raw.generatedAt==="string"&&Array.isArray(raw.provenance)&&raw.provenance.length>0&&raw.provenance.length<=30,"invalid_report_result");
   const ids=new Set();
   for(const item of raw.rows){mcpFields(item,["recordId","data"]);mcpAssert(mcpId(item.recordId)&&!ids.has(item.recordId)&&await binding.authorizeRow(context,actor,request,item.recordId)===true,"access_denied");ids.add(item.recordId);row.parse(item.data)}
   for(const source of raw.provenance){mcpFields(source,["service","version"]);mcpAssert(mcpId(source.service)&&mcpText(source.version,100),"invalid_report_result")}
   return raw;
  }});
  tools.push(Object.freeze({name:binding.name,description:binding.description,inputSchema:input.schema,operation}));names.add(binding.name);
 }
 return Object.freeze({environment:"isolated",productionEnabled:false,erpCommit:ERP_COMMIT,tools:Object.freeze(tools)});
}
export { createPhase11Reporting };
