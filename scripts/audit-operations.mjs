function check(ok,msg){if(!ok)throw Error(msg)}

function unique(v){return [...new Set(v)].sort()}

function tally(v){const x=Object.create(null);for(const k of v)x[k]=(x[k]||0)+1;return Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b)))}

function reconcileManifests(rm,am,ratchets){
 const allowances=ratchets.ratchets?.["ci-ratchet-allowances"];
 check(Array.isArray(allowances?.routeManifestAdditions)&&Array.isArray(allowances?.routeManifestReplacements)&&Array.isArray(allowances?.routeManifestMountAdditions),"Missing reviewed deltas");
 const baseline=rm.routes,actual=am.routes.map(r=>r.id.replace(/#\d+$/,"")+" ["+r.guards+"]");
 check(baseline.length===rm.routeCount&&actual.length===am.routeCount,"Manifest count mismatch");
 const adds=allowances.routeManifestAdditions,changes=allowances.routeManifestReplacements;
 check(unique(adds).length===adds.length,"Duplicate reviewed addition");
 check(changes.every(x=>typeof x.expected==="string"&&typeof x.actual==="string"&&x.expected!==x.actual),"Invalid reviewed replacement");
 const counts=rows=>new Map(Object.entries(tally(rows)));
 const before=counts(baseline),after=counts(actual);
 for(const entry of adds)check((after.get(entry)||0)===(before.get(entry)||0)+1,"Reviewed addition count mismatch");
 for(const entry of changes){check((after.get(entry.expected)||0)===(before.get(entry.expected)||0)-1,"Reviewed replacement old count mismatch");check((after.get(entry.actual)||0)===(before.get(entry.actual)||0)+1,"Reviewed replacement new count mismatch")}
 const additions=new Map(adds.map(x=>[x,1])),rep=changes.map(x=>({...x,remaining:1})),normalized=[];
 for(const raw of actual){
  const replacement=rep.find(x=>x.remaining&&x.actual===raw);const entry=replacement?(replacement.remaining--,replacement.expected):raw;
  if(additions.get(entry)){additions.set(entry,0);continue}
  normalized.push(entry);
 }
 check([...additions.values()].every(x=>x===0)&&rep.every(x=>x.remaining===0),"Unused reviewed delta");
 check(JSON.stringify(normalized)===JSON.stringify(baseline),"Unexplained registration difference or order drift");
 check(actual.length===baseline.length+adds.length,"Route total drift");
 return {baselineRegistrations:baseline.length,accessRegistrations:actual.length,reviewedAdditions:adds.length,reviewedGuardReplacements:changes.length,reviewedMountAdditions:allowances.routeManifestMountAdditions.length,unexplainedRouteDifferences:0,exactRegistrationOrder:true,status:"static_reconciled"};
}

function classifyAction(action){
 if(action==="view"||action==="export")return "read_candidate";
 if(["approve","finalize","reverse","void","delete","repair","manage_settings","import"].includes(action))return "sensitive_candidate";
 if(["create","edit"].includes(action))return "write_needs_risk_review";
 return "unclassified";
}

function buildOperations(routes,catalog,ref){
 const routeRecords=routes.map(r=>({routeId:r.id,resource:r.candidate?.resource??null,action:r.candidate?.action??null,classification:r.candidate?classifyAction(r.candidate.action):"unclassified",disposition:r.candidate?"candidate_action_requires_handler_review":"requires_business_action_or_exclusion_review",approval:"not_decided",enabled:false}));
 const byKey=new Map();for(const r of routeRecords)if(r.resource&&r.action){const k=r.resource+"|"+r.action;if(!byKey.has(k))byKey.set(k,[]);byKey.get(k).push(r.routeId)}
 const pages=catalog.pages.flatMap(p=>p.actions.map(action=>({id:p.id+":"+action,pageId:p.id,resource:p.resource,action,classification:classifyAction(action),candidateRouteIds:[...(byKey.get(p.resource+"|"+action)||[])].sort(),disposition:"requires_handler_and_scope_review",approval:"not_decided",enabled:false})));
 const ai=catalog.existingAiTools.map(x=>({name:x.name,declaredType:x.type,declaredApproval:x.requiresApproval,disposition:"reuse_requires_contract_review",enabled:false}));
 const summary={routeRecords:routeRecords.length,routeActionCandidates:routeRecords.filter(r=>r.action!==null).length,routeActionUnclassified:routeRecords.filter(r=>r.action===null).length,pageActionRecords:pages.length,pageActionsWithResourceActionCandidates:pages.filter(p=>p.candidateRouteIds.length>0).length,pageActionsWithoutCandidateRoute:pages.filter(p=>p.candidateRouteIds.length===0).length,pageActionClassification:tally(pages.map(p=>p.classification)),existingAiToolRecords:ai.length,enabledOperations:0};
 return {schemaVersion:1,erpCommit:ref,status:"static_review_backlog",summary,routeRecords,pageActions:pages,aiTools:ai};
}

function validateOperations(ops,routes,catalog,ref){
 check(ops.schemaVersion===1&&ops.erpCommit===ref&&ops.status==="static_review_backlog","Invalid operation inventory provenance");
 check(JSON.stringify(ops)===JSON.stringify(buildOperations(routes,catalog,ref)),"Operation inventory not equal to source-derived backlog");
 check([...ops.routeRecords,...ops.pageActions,...ops.aiTools].every(x=>x.enabled===false),"Unauthorized operation enabled");
 return true;
}

export { reconcileManifests, buildOperations, validateOperations };
