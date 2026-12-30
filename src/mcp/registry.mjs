import { McpFault, mcpAssert, mcpObject, mcpFields, mcpCopy, mcpFreeze, mcpText, mcpId, mcpOpaque } from "./common.mjs";
import { compileClosedSchema, closedObject } from "./schema.mjs";

const COMPANIES="hmd_companies";

/** The one look-up without a company: it says which companies the person can ask about. */
function companiesTool(){
 const compiled=compileClosedSchema(closedObject({}));
 const definition=mcpFreeze({name:COMPANIES,title:"My companies",description:"List the companies the signed-in employee can open, with the companyId every other tool asks for. Call this first.",inputSchema:compiled.schema,annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}});
 return Object.freeze({definition,compiled,kind:"companies"});
}

function buildMcpRegistry(definitions,version,pageSize=40,live=false){
 mcpAssert(Array.isArray(definitions)&&definitions.length<=10000&&mcpText(version,64)&&Number.isSafeInteger(pageSize)&&pageSize>=1&&pageSize<=100,"invalid_registry");
 const records=new Map(),ids=new Set(),descriptors=[];
 for(const row of definitions){
  mcpFields(row,["name","description","inputSchema","operation"],["title"]);
  const d=row.operation;
  mcpAssert(typeof row.name==="string"&&/^hmd_[a-z][a-z0-9_]{0,47}$/.test(row.name)&&mcpText(row.description,1000)&&(row.title===undefined||mcpText(row.title,120)),"invalid_registry");
  mcpAssert(mcpObject(d)&&mcpId(d.id)&&!ids.has(d.id)&&d.reviewed===true&&typeof d.parseInput==="function"&&typeof d.execute==="function","invalid_registry");
  ids.add(d.id);
  const parser=compileClosedSchema(row.inputSchema),normalize=d.parseInput;
  const descriptor=Object.freeze({...d,parseInput(value){return parser.parse(normalize(parser.parse(value)))}});
  descriptors.push(descriptor);
  const add=(name,kind)=>{
   mcpAssert(!records.has(name),"invalid_registry");
   const props={companyId:{type:"integer",minimum:1,maximum:Number.MAX_SAFE_INTEGER},input:parser.schema};
   if(d.risk!=="read")props.idempotencyKey={type:"string",minLength:1,maxLength:128};
   if(kind==="execute_approved")props.approvalId={type:"string",minLength:43,maxLength:43};
   const compiled=compileClosedSchema(closedObject(props));
   const description=kind==="prepare"?"Prepare an exact operation for separate human approval. Does not post: "+row.description:kind==="execute_approved"?"Execute only an already approved exact operation. Requires the same payload and idempotency key: "+row.description:row.description;
   const definition=mcpFreeze({name,...(row.title?{title:row.title+(kind==="prepare"?" (prepare)":kind==="execute_approved"?" (execute)":"")}:{}),description,inputSchema:compiled.schema,annotations:{readOnlyHint:d.risk==="read",destructiveHint:d.risk!=="read",idempotentHint:d.risk==="read"||kind!=="prepare",openWorldHint:false}});
   records.set(name,Object.freeze({definition,compiled,descriptor,kind}));
  };
  if(d.risk==="sensitive"){add(row.name+"_prepare","prepare");add(row.name+"_execute","execute_approved")}
  else add(row.name,"execute");
 }
 if(live){mcpAssert(!records.has(COMPANIES),"invalid_registry");records.set(COMPANIES,companiesTool())}
 const names=[...records.keys()].sort();
 function list(cursor){
  let offset=0;
  if(cursor!==undefined){
   mcpAssert(typeof cursor==="string"&&cursor.startsWith(version+":"),"invalid_params");
   const tail=cursor.slice(version.length+1);
   mcpAssert(/^[1-9][0-9]{0,5}$/.test(tail));
   offset=Number(tail);mcpAssert(offset<names.length&&offset%pageSize===0);
  }
  const end=Math.min(offset+pageSize,names.length);
  return {tools:names.slice(offset,end).map(n=>records.get(n).definition),...(end<names.length?{nextCursor:version+":"+end}:{})};
 }
 async function call(kernel,token,name,args){
  const record=records.get(name);mcpAssert(record,"unknown_tool");
  const parsed=record.compiled.parse(args);
  if(record.kind==="companies")return {status:"read",data:{companies:await kernel.companies(token)}};
  if(record.descriptor.risk!=="read")mcpAssert(mcpId(parsed.idempotencyKey));
  if(record.kind==="execute_approved")mcpAssert(mcpOpaque(parsed.approvalId));
  const request={operationId:record.descriptor.id,companyId:parsed.companyId,input:parsed.input,...(record.descriptor.risk!=="read"?{idempotencyKey:parsed.idempotencyKey}:{})};
  if(record.kind==="prepare"){
   const result=await kernel.requestApproval(token,request);
   mcpAssert(["pending","approved"].includes(result.status)&&mcpOpaque(result.approvalId)&&mcpOpaque(result.fingerprint)&&Number.isSafeInteger(result.expiresAt),"invalid_tool_result");
   return {status:"approval_required",approvalId:result.approvalId,fingerprint:result.fingerprint,approvalStatus:result.status,expiresAt:result.expiresAt};
  }
  const result=await kernel.execute(token,request,record.kind==="execute_approved"?parsed.approvalId:undefined);
  if(record.descriptor.risk==="read"){mcpAssert(result?.status==="read"&&Object.hasOwn(result,"data"),"invalid_tool_result");return {status:"read",data:result.data}}
  mcpAssert(result?.status==="committed"&&mcpId(result.receiptId)&&typeof result.replayed==="boolean","invalid_tool_result");
  return {status:"committed",receiptId:result.receiptId,replayed:result.replayed};
 }
 return Object.freeze({operations:Object.freeze(descriptors),toolCount:names.length,list,call});
}

export { buildMcpRegistry };
