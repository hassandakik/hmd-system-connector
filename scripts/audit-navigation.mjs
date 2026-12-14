function check(ok,message){if(!ok)throw Error(message)}

function unique(a){return [...new Set(a)].sort()}

function arrayStrings(code,name){const match=code.match(new RegExp("export const "+name+"\\s*=\\s*\\[([\\s\\S]*?)\\]\\s*as const"));check(match,"Missing array "+name);return [...match[1].matchAll(/"([^"]+)"/g)].map(m=>m[1])}

function buildNavigation(sources,ref){
 const read=p=>{check(sources[p]&&typeof sources[p].content==="string","Missing source "+p);return sources[p].content};
 const frontend=[];for(const [path,{content}] of Object.entries(sources).sort(([a],[b])=>a.localeCompare(b))){if(!/^client\/src\/.*\.tsx$/.test(path))continue;const all=[...content.matchAll(/<Route\b[^>]*?\bpath\s*=/g)];const literals=[...content.matchAll(/<Route\b[^>]*?\bpath\s*=\s*(?:"([^"]+)"|'([^']+)'|\{\s*["']([^"']+)["']\s*\})/g)].map(m=>m[1]||m[2]||m[3]);check(literals.length<=all.length,"Frontend route parser mismatch");frontend.push({source:path,literalOccurrences:literals.length,dynamicOccurrences:all.length-literals.length,paths:unique(literals)})}
 const factory=[];for(const p of ["shared/factoryAccessPagesPrimary.ts","shared/factoryAccessPagesFinanceOther.ts","shared/factoryAccessPagesFinanceOtherSystem.ts"]){const code=read(p);const keys=[...code.matchAll(/\bkey:\s*"([^"]+)"/g)].map(m=>m[1]);const paths=[...code.matchAll(/\broute:\s*"([^"]+)"/g)].map(m=>m[1]);check(keys.length===paths.length&&keys.length>0,"Factory catalog shape changed");factory.push(...keys.map((key,i)=>({key,path:paths[i],source:p})))}
 const propertiesPaths=unique([...read("client/src/properties/config/propertiesNavigationHelpers.ts").matchAll(/\bpath:\s*"([^"]+)"/g)].map(m=>m[1]));
 const factoryPermissionKeys=unique([...read("shared/factoryPermissionCatalog.ts").matchAll(/\bkey:\s*"([^"]+)"/g)].map(m=>m[1]));
 const erpFeatures=arrayStrings(read("shared/erpFeatureCatalog.ts"),"FEATURE_KEYS"),actions=arrayStrings(read("shared/accessControlV2.ts"),"ACCESS_CONTROL_ACTIONS"),resources=arrayStrings(read("shared/accessControlV2.ts"),"ACCESS_CONTROL_RESOURCES");
 const factoryActionType=read("shared/factoryActionCapabilities.ts").match(/export type FactoryAction\s*=\s*(.*?);/s);check(factoryActionType,"Missing Factory action type");const factoryActions=[...factoryActionType[1].matchAll(/"([^"]+)"/g)].map(x=>x[1]);
 const summary={frontendLiteralOccurrences:frontend.reduce((n,x)=>n+x.literalOccurrences,0),frontendUniqueLiteralPaths:unique(frontend.flatMap(x=>x.paths)).length,frontendDynamicOccurrences:frontend.reduce((n,x)=>n+x.dynamicOccurrences,0),factoryPageKeys:unique(factory.map(x=>x.key)).length,propertiesNavigationPaths:propertiesPaths.length,factoryPermissionKeys:factoryPermissionKeys.length,erpFeatureKeys:erpFeatures.length,policyActions:actions.length,policyResources:resources.length,factoryActionKeys:factoryActions.length};
 return {schemaVersion:1,erpCommit:ref,sources:Object.keys(sources).sort().map(path=>({path,blobSha:sources[path].sha})),summary,frontend,factoryPages:factory,propertiesNavigationPaths:propertiesPaths,factoryPermissionKeys,erpFeatures,policyActions:actions,policyResources:resources,factoryActions,status:"review_required"};
}

function validateNavigation(nav,ref){
 check(nav.schemaVersion===1&&nav.erpCommit===ref&&nav.status==="review_required","Invalid navigation provenance or disposition");
 check(nav.sources.length>0&&unique(nav.sources.map(x=>x.path)).length===nav.sources.length&&nav.sources.every(x=>/^[0-9a-f]{40}$/.test(x.blobSha)),"Invalid navigation source evidence");
 const values={frontendLiteralOccurrences:nav.frontend.reduce((n,x)=>n+x.literalOccurrences,0),frontendUniqueLiteralPaths:unique(nav.frontend.flatMap(x=>x.paths)).length,frontendDynamicOccurrences:nav.frontend.reduce((n,x)=>n+x.dynamicOccurrences,0),factoryPageKeys:unique(nav.factoryPages.map(x=>x.key)).length,propertiesNavigationPaths:nav.propertiesNavigationPaths.length,factoryPermissionKeys:nav.factoryPermissionKeys.length,erpFeatureKeys:nav.erpFeatures.length,policyActions:nav.policyActions.length,policyResources:nav.policyResources.length,factoryActionKeys:nav.factoryActions.length};
 for(const [k,v] of Object.entries(values))check(nav.summary[k]===v,"Invalid navigation count "+k);
 check(nav.frontend.every(x=>Number.isInteger(x.dynamicOccurrences)&&x.dynamicOccurrences>=0&&x.literalOccurrences>=x.paths.length),"Invalid frontend occurrences");
 return true;
}

export { buildNavigation, validateNavigation };
