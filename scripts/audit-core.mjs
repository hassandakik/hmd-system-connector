function check(ok,message){if(!ok)throw new Error(message)}

function unique(a){return [...new Set(a)].sort()}

function counts(a){return Object.fromEntries(Object.entries(a.reduce((o,k)=>(o[k]=(o[k]||0)+1,o),Object.create(null))).sort(([a],[b])=>a.localeCompare(b)))}

function buildAudit(sources,ref){
 const read=p=>{check(sources[p]&&typeof sources[p].content==="string","Missing source "+p);return sources[p].content};
 const json=p=>JSON.parse(read(p));
 const rm=json("config/route-manifest.json"),am=json("config/route-access-manifest.json"),pc=json("shared/permissions-v2-page-catalog.json"),review=json("shared/access-control-v2-route-review.json");
 check(rm.formatVersion===1&&am.formatVersion===2&&pc.formatVersion===1&&review.formatVersion===1,"Upstream schema changed");
 check(rm.routeCount===rm.routes.length&&am.routeCount===am.routes.length&&rm.middlewareMountCount===rm.middlewareMounts.length,"Upstream count mismatch");
 const ord=new Map(),reg=new Map();
 for(const r of rm.routes){const m=r.match(/^([A-Z-]+) (.*?) \[(.*)\]$/s);check(m,"Unparsed registered route");const k=m[1]+" "+m[2],n=(ord.get(k)||0)+1;ord.set(k,n);reg.set(k+"#"+n,m[3])}
 const access=new Map();for(const r of am.routes){check(typeof r.id==="string"&&/^[A-Z-]+ .+#\d+$/.test(r.id)&&!access.has(r.id),"Invalid or duplicate access rule");check(typeof r.auth==="string"&&typeof r.companyScope==="string"&&(r.permission==="none"||Array.isArray(r.permission)),"Changed access rule schema");access.set(r.id,r)}
 const routes=unique([...reg.keys(),...access.keys()]).map(id=>{const a=access.get(id),c=review.routes[id.replace(/#\d+$/,"")];return {id,registered:reg.has(id),accessRule:!!a,guardComparison:a&&reg.has(id)?(a.guards===reg.get(id)?"match":"differs"):"not_comparable",auth:a?.auth??null,companyScope:a?.companyScope??null,permissions:a?(a.permission==="none"?[]:a.permission):null,candidate:c?{resource:c.resource,action:c.action,status:c.status}:null,status:"review_required",enabled:false}});
 const pages=pc.pages.map(p=>({id:p.id,area:p.area,label:p.label,resource:p.resource,paths:p.paths,actions:p.actions,status:"review_required",enabled:false}));
 check(unique(pages.map(x=>x.id)).length===pages.length,"Duplicate page IDs");
 for(const p of pages)check(p.actions.length===unique(p.actions).length&&p.paths.length>0,"Malformed page "+p.id);
 const model=read("server/aiAgentToolsModel.ts"),executor=read("server/aiAgentTools.ts");const defs=[...model.matchAll(/\bname:\s*"([^"]+)"[\s\S]*?\btype:\s*"(read|draft|write)"[\s\S]*?\brequiresApproval:\s*(true|false)/g)].map(m=>({name:m[1],type:m[2],requiresApproval:m[3]==="true",executorCase:new RegExp('case\\s+"'+m[1]+'"').test(executor),status:"reuse_review_required",enabled:false}));
 const cases=unique([...executor.matchAll(/case\s+"([^"]+)"/g)].map(m=>m[1]));check(defs.length>0&&defs.length===unique(defs.map(x=>x.name)).length,"AI registry parse failed");
 const candidateKeys=Object.keys(review.routes).sort();const routeKeys=new Set(routes.map(x=>x.id.replace(/#\d+$/,"")));
 const summary={registeredRoutes:rm.routes.length,accessRules:am.routes.length,unionRouteRecords:routes.length,uniqueRegisteredMethodPaths:ord.size,duplicateRegisteredMethodPaths:[...ord.values()].filter(n=>n>1).length,middlewareMounts:rm.middlewareMountCount,registrationOnly:routes.filter(x=>x.registered&&!x.accessRule).length,accessOnly:routes.filter(x=>!x.registered&&x.accessRule).length,guardDifferences:routes.filter(x=>x.guardComparison==="differs").length,matchedOrder:JSON.stringify([...reg.keys()].filter(x=>access.has(x)))===JSON.stringify([...access.keys()].filter(x=>reg.has(x))),registeredMethods:counts([...reg.keys()].map(x=>x.split(" ")[0])),pages:pages.length,pagePaths:pages.reduce((n,x)=>n+x.paths.length,0),pageActions:pages.reduce((n,x)=>n+x.actions.length,0),pagesByArea:counts(pages.map(x=>x.area)),pageActionTypes:counts(pages.flatMap(x=>x.actions)),pageResources:unique(pages.map(x=>x.resource)).length,candidateReviewKeys:candidateKeys.length,candidateKeysWithoutRoute:candidateKeys.filter(k=>!routeKeys.has(k)).length,existingAiTools:defs.length,existingAiToolsByType:counts(defs.map(x=>x.type)),aiExecutorCases:cases.length,aiRegistryWithoutCase:defs.filter(x=>!x.executorCase).length,aiCasesWithoutRegistry:cases.filter(x=>!defs.some(d=>d.name===x)).length,enabledOperations:0};
 return {routes,catalog:{pages,existingAiTools:defs,executorCases:cases,candidateReviewKeys:candidateKeys},lock:{schemaVersion:1,erpRepository:"hassandakik/ERP-FACTORY-SYSTEM",erpCommit:ref,sources:Object.keys(sources).sort().map(path=>({path,blobSha:sources[path].sha})),summary}};
}

function validateAudit(routes,catalog,lock,coverage){
 check(lock.schemaVersion===1&&/^[0-9a-f]{40}$/.test(lock.erpCommit),"Invalid audit pin");
 check(lock.sources.length>0&&unique(lock.sources.map(x=>x.path)).length===lock.sources.length&&lock.sources.every(x=>/^[0-9a-f]{40}$/.test(x.blobSha)),"Invalid source evidence");
 const s=lock.summary;check(routes.length===s.unionRouteRecords&&unique(routes.map(x=>x.id)).length===routes.length,"Route count or uniqueness mismatch");
 check(routes.every(x=>x.enabled===false&&x.status==="review_required"&&(x.registered||x.accessRule)&&["match","differs","not_comparable"].includes(x.guardComparison)&&((x.registered&&x.accessRule)===(x.guardComparison!=="not_comparable"))),"Unsafe or malformed route");
 for(const [key,count] of Object.entries({registeredRoutes:routes.filter(x=>x.registered).length,accessRules:routes.filter(x=>x.accessRule).length,accessOnly:routes.filter(x=>!x.registered&&x.accessRule).length,registrationOnly:routes.filter(x=>x.registered&&!x.accessRule).length,guardDifferences:routes.filter(x=>x.guardComparison==="differs").length,pages:catalog.pages.length,pagePaths:catalog.pages.reduce((n,x)=>n+x.paths.length,0),pageActions:catalog.pages.reduce((n,x)=>n+x.actions.length,0),existingAiTools:catalog.existingAiTools.length,candidateReviewKeys:catalog.candidateReviewKeys.length,enabledOperations:0}))check(s[key]===count,"Inconsistent summary "+key);
 check(catalog.pages.every(x=>x.enabled===false&&x.status==="review_required"&&Array.isArray(x.actions))&&unique(catalog.pages.map(x=>x.id)).length===catalog.pages.length,"Unsafe page");
 check(catalog.existingAiTools.every(x=>x.enabled===false&&x.status==="reuse_review_required")&&unique(catalog.existingAiTools.map(x=>x.name)).length===catalog.existingAiTools.length,"Unsafe AI tool");
 check(coverage.schemaVersion===2&&coverage.inventoryStatus==="static_baseline_review_required"&&coverage.erpCommit===lock.erpCommit&&coverage.enabledOperations===0&&coverage.modules.every(x=>x.status==="review_required")&&JSON.stringify(coverage.summary)===JSON.stringify(s),"Coverage must be fail closed and match snapshot");
 return true;
}

export { buildAudit, validateAudit };
