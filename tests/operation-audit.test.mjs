import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {buildOperations,validateOperations,reconcileManifests} from '../scripts/audit-operations.mjs';
import {findRouteCandidates,parseSource} from '../scripts/audit-source-map.mjs';
const load=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const routes=load('audit/routes.json'),catalog=load('audit/catalog.json'),ref=load('audit/source-lock.json').erpCommit;
test('operation backlog exactly covers all static route records and page actions',()=>{
 const ops=load('audit/operations.json');
 assert.equal(validateOperations(ops,routes,catalog,ref),true);
 assert.deepEqual(ops,buildOperations(routes,catalog,ref));
});
for(const [name,change] of [['enabled route',o=>o.routeRecords[0].enabled=true],['missing page action',o=>o.pageActions.pop()],['fabricated route candidate',o=>o.pageActions[0].candidateRouteIds.push('GET /invented#1')],['unreviewed classification change',o=>o.routeRecords[0].classification='unexpected']])test('rejects '+name,()=>{const o=load('audit/operations.json');change(o);assert.throws(()=>validateOperations(o,routes,catalog,ref));});
const fixture=()=>[{routeCount:2,routes:['GET /api/a [old]','POST /api/b [auth]']},{routeCount:3,routes:[{id:'GET /api/a#1',guards:'new'},{id:'GET /api/c#1',guards:'auth'},{id:'POST /api/b#1',guards:'auth'}]},{ratchets:{'ci-ratchet-allowances':{routeManifestAdditions:['GET /api/c [auth]'],routeManifestReplacements:[{expected:'GET /api/a [old]',actual:'GET /api/a [new]'}],routeManifestMountAdditions:[]}}}];
test('reconciles exact reviewed addition and guard replacement',()=>assert.deepEqual(reconcileManifests(...fixture()),{baselineRegistrations:2,accessRegistrations:3,reviewedAdditions:1,reviewedGuardReplacements:1,reviewedMountAdditions:0,unexplainedRouteDifferences:0,exactRegistrationOrder:true,status:'static_reconciled'}));
for(const [name,change] of [['extra route',a=>{a[1].routes.push({id:'GET /api/extra#1',guards:'auth'});a[1].routeCount++;}],['unreviewed guard',a=>a[1].routes[2].guards='changed'],['reordered routes',a=>[a[1].routes[0],a[1].routes[2]]=[a[1].routes[2],a[1].routes[0]]]])test('reconciliation rejects '+name,()=>{const a=fixture();change(a);assert.throws(()=>reconcileManifests(...a));});
test('source scanner recognizes literal registrations without promoting dynamic or unrelated paths',()=>{
 const source=parseSource('routes.ts','app.get("/api/a",requireAuth,readA); router.route("/api/b").post(auth,(req,res)=>saveB(req)); app.get(dynamic,auth); app.get("/api/unlisted",auth); app.get(["/api/a","/api/c"],handler);');
 const hits=findRouteCandidates(source,new Set(['GET /api/a','POST /api/b','GET /api/c']));
 assert.deepEqual(hits.map(x=>x.signature),['GET /api/a','POST /api/b','GET /api/a','GET /api/c']);
 assert.deepEqual(hits[0].handlers,['readA','requireAuth']);
 assert.deepEqual(hits[1].inlineCallCandidates,['saveB']);
});
