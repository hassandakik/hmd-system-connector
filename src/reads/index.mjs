import { mcpAssert, mcpFields, mcpCopy, mcpFreeze, mcpId, mcpText, mcpObject } from "../mcp/common.mjs";
import { compileClosedSchema, closedObject } from "../mcp/schema.mjs";
import { readCoverage } from "./coverage.mjs";
import { liveMode } from "../security/mode.mjs";

// Only trusted host code can supply a binding. A page/verb in the audit is a
// candidate, never a grant. There is deliberately no generic read/query tool.
const hash=value=>typeof value==="string"&&/^[a-f0-9]{40}$/.test(value);
const deny=()=>mcpAssert(false,"access_denied");
const integer=(min,max)=>({type:"integer",minimum:min,maximum:max});
const validSource=value=>{
 mcpFields(value,["path","blobSha"]);
 return typeof value.path==="string"&&/^(server|shared)\/[A-Za-z0-9_./-]+$/.test(value.path)&&!value.path.split("/").some(x=>x===".."||x==="."||x==="")&&hash(value.blobSha);
};

function snapshotPage(value,intent){
 const page=mcpFreeze(mcpCopy(value,512000));
 mcpFields(page,["companyId","rows","hasMore"]);
 const limit=intent.input.limit;
 mcpAssert(page.companyId===intent.companyId&&Array.isArray(page.rows)&&page.rows.length<=limit&&typeof page.hasMore==="boolean"&&(!page.hasMore||page.rows.length===limit),"invalid_read_result");
 const ids=new Set();
 for(const row of page.rows){
  mcpFields(row,["recordId","data"]);
  mcpAssert(mcpId(row.recordId)&&!ids.has(row.recordId)&&mcpObject(row.data),"invalid_read_result");
  ids.add(row.recordId);
 }
 return page;
}

function createPhase5ReadLayer(config){
 mcpFields(config,["environment","productionEnabled","erpCommit","bindings","canonicalServices"]);
 const live=liveMode(config.environment);
 mcpAssert(live!==null&&config.productionEnabled===live&&config.erpCommit===readCoverage.erpCommit,"invalid_read_host");
 mcpAssert(Array.isArray(config.bindings)&&config.bindings.length<=1000,"invalid_read_host");
 const services=config.canonicalServices;
 mcpAssert(services&&typeof services.projectAuthorizedRead==="function","invalid_read_host");
 const project=services.projectAuthorizedRead.bind(services),records=new Map(),names=new Set(),tools=[];
 for(const b of config.bindings){
  mcpFields(b,["name","description","pageId","action","review","filtersSchema","rowSchema","readPage","authorizeRow"]);
  const page=readCoverage.find(b.pageId,b.action);
  mcpAssert(!live||b.action==="view","live_read_only");
  mcpAssert(page&&typeof b.name==="string"&&/^hmd_[a-z][a-z0-9_]{0,47}$/.test(b.name)&&!names.has(b.name)&&mcpText(b.description,1000),"invalid_read_binding");
  const review=mcpCopy(b.review,64000);
  mcpFields(review,["reviewId","erpCommit","sourceFiles","routeIds","serviceContract","scopeContract"]);
  mcpAssert(mcpId(review.reviewId)&&review.erpCommit===config.erpCommit&&mcpText(review.serviceContract,1000)&&mcpText(review.scopeContract,1000),"invalid_read_review");
  mcpAssert(Array.isArray(review.sourceFiles)&&review.sourceFiles.length>=1&&review.sourceFiles.length<=30&&review.sourceFiles.every(validSource)&&new Set(review.sourceFiles.map(x=>x.path)).size===review.sourceFiles.length,"invalid_read_review");
  mcpAssert(Array.isArray(review.routeIds)&&review.routeIds.length>=1&&review.routeIds.length<=30&&new Set(review.routeIds).size===review.routeIds.length&&review.routeIds.every(x=>readCoverage.hasRoute(x)),"invalid_read_review");
  mcpAssert(typeof b.readPage==="function"&&typeof b.authorizeRow==="function","invalid_read_binding");
  const filter=compileClosedSchema(b.filtersSchema),row=compileClosedSchema(b.rowSchema);
  const input=compileClosedSchema(closedObject({limit:integer(1,100),offset:integer(0,1000000),filters:filter.schema}));
  const operationId="phase5."+b.name;
  const read=b.readPage.bind(b),authorize=b.authorizeRow.bind(b);
  const operation=Object.freeze({
   id:operationId,version:review.reviewId,resource:page.resource,action:page.action,risk:"read",financial:false,bulk:false,reviewed:true,
   parseInput:value=>input.parse(value),
   async execute(context,actor,intent){
    mcpAssert(intent.operationId===operationId&&intent.version===review.reviewId&&intent.resource===page.resource&&intent.action===page.action&&intent.risk==="read"&&Number.isSafeInteger(intent.companyId)&&intent.companyId>0,"invalid_read_intent");
    const checked=Object.freeze({...intent,input:input.parse(intent.input)});
    // Canonical service must scope records/aggregates BEFORE pagination and
    // use the same trusted transaction; the following checks are defense in depth.
    return snapshotPage(await read(context,actor,checked),checked);
   }
  });
  records.set(operationId,Object.freeze({authorize,row,review:mcpFreeze(review),input,page}));
  names.add(b.name);
  tools.push(Object.freeze({name:b.name,description:b.description,inputSchema:input.schema,operation}));
 }
 async function projectAuthorizedRead(context,access,intent,result){
  const record=records.get(intent.operationId);
  if(!record)return project(context,access,intent,result);
  if(!access||access.active!==true||access.companyId!==intent.companyId)deny();
  mcpAssert(intent.version===record.review.reviewId&&intent.resource===record.page.resource&&intent.action===record.page.action&&intent.risk==="read","invalid_read_intent");
  const checked=Object.freeze({...intent,input:record.input.parse(intent.input)});
  const raw=snapshotPage(result,checked);
  // Do not silently drop unauthorized rows after paging: deny the whole page.
  for(const row of raw.rows)if(await record.authorize(context,access,checked,row.recordId)!==true)deny();
  const projected=snapshotPage(await project(context,access,checked,raw),checked);
  // No added, substituted, removed or reordered records or changed page metadata.
  mcpAssert(projected.hasMore===raw.hasMore&&projected.rows.length===raw.rows.length&&projected.rows.every((r,i)=>r.recordId===raw.rows[i].recordId),"invalid_read_projection");
  for(const row of projected.rows)record.row.parse(row.data);
  return projected;
 }
 return Object.freeze({environment:config.environment,productionEnabled:live,erpCommit:config.erpCommit,tools:Object.freeze(tools),projectAuthorizedRead});
}
export { createPhase5ReadLayer, readCoverage };
