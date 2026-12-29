import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {requestFor,readResult} from "../src/remaining/contracts.mjs";
import {businessRoutes} from "./business-routes.mjs";

const rows=businessRoutes();
const pages=new Map();
for(const row of rows){
  const [page,verb]=row.id.split(":");
  const [resource,action]=row.permission.split(":");
  assert.equal(verb,action);
  if(!pages.has(page))pages.set(page,{resource,actions:new Map()});
  const group=pages.get(page);
  assert.equal(group.resource,resource);
  assert(!group.actions.has(action));
  group.actions.set(action,row);
}

export function verifyCatalog(catalog){
  for(const [id,{resource,actions}] of pages){
    const matches=catalog.pages.filter(p=>p.id===id);
    assert.equal(matches.length,1,id);
    assert.equal(matches[0].resource,resource,id);
    for(const action of actions.keys())assert(matches[0].actions.includes(action),id+":"+action);
  }
}

// Inspect only ERP permission responses. Never use inspection output as an execution token.
export function inspectPermissions({companyId,userId,responses}){
  assert(Number.isSafeInteger(companyId)&&companyId>0);
  assert(Array.isArray(responses)&&responses.length<=pages.size);
  const received=new Map();
  for(const raw of responses){
    const pageId=raw.pageId;
    assert(pages.has(pageId)&&!received.has(pageId),"Unknown or duplicate permission page");
    const request=requestFor("page_permissions",{userId,pageId});
    const result=readResult("page_permissions",raw,companyId,request);
    assert.equal(result.resource,pages.get(pageId).resource);
    received.set(pageId,new Map(result.actions.map(a=>[a.action,a.allowed])));
  }
  return rows.map(({id,permission,kind,blocker})=>{
    const [page,action]=id.split(":");
    const rights=received.get(page);
    const needsView=action==="export";
    const missing=!rights?.has(action)||(needsView&&!rights.has("view"));
    const denied=rights?.get(action)===false||(needsView&&rights?.get("view")===false);
    const resourceDecision=denied?"denied":missing?"unknown":"allowed";
    return {id,permission,kind,resourceDecision,blocker,executable:false};
  });
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.argv[2]){
    const {verifyBusinessRoutes}=await import("./business-routes.mjs");
    verifyBusinessRoutes(JSON.parse(readFileSync(process.argv[2]+"/config/route-access-manifest.json")).routes);
    verifyCatalog(JSON.parse(readFileSync(process.argv[2]+"/shared/permissions-v2-page-catalog.json")));
    process.exit(0);
  }
  const input=JSON.parse(readFileSync(0,"utf8"));
  console.log(JSON.stringify(inspectPermissions(input),null,2));
}
