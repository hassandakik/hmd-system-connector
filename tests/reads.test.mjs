import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readCases } from "./helpers/read-cases.mjs";
for(const [name,fn] of readCases())test(name,fn);
test("Phase 5 manifest exactly preserves Phase 2 page read candidates and authenticated route IDs",()=>{
 const read=name=>JSON.parse(readFileSync(new URL("../audit/"+name,import.meta.url),"utf8"));
 const m=read("phase5-read-coverage.json"),ops=read("operations.json"),routes=read("routes.json");
 assert.equal(m.erpCommit,ops.erpCommit);assert.equal(m.productionEnabled,false);assert.equal(m.enabledOperations,0);
 assert.deepEqual(m.pageReads,ops.pageActions.filter(x=>x.classification==="read_candidate").map(({id,pageId,resource,action,candidateRouteIds})=>({id,pageId,resource,action,candidateRouteIds,status:"blocked_pending_semantic_review_and_host_binding"})));
 assert.deepEqual(m.authenticatedRouteIds,routes.filter(x=>x.accessRule&&x.auth==="session").map(x=>x.id).sort());
 assert.equal(m.summary.classifiedReadRouteCandidates,ops.routeRecords.filter(x=>x.classification==="read_candidate").length);
 assert.equal(m.summary.unclassifiedRouteRecords,ops.routeRecords.filter(x=>x.classification==="unclassified").length);
});
