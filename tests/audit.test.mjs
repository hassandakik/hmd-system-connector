import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { validateAudit } from '../scripts/audit-core.mjs';
import { validateNavigation } from '../scripts/audit-navigation.mjs';
const load=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const snapshot=()=>[load('audit/routes.json'),load('audit/catalog.json'),load('audit/source-lock.json'),load('ERP_COVERAGE.json')];
test('full pinned inventory validates',()=>assert.equal(validateAudit(...snapshot()),true));
for(const [name,mutate] of [
 ['enabled route',r=>r[0][0].enabled=true],
 ['duplicate route',r=>r[0].push(r[0][0])],
 ['wrong summary',r=>r[2].summary.registeredRoutes++],
 ['enabled page',r=>r[1].pages[0].enabled=true],
 ['enabled AI tool',r=>r[1].existingAiTools[0].enabled=true],
 ['wrong ERP revision',r=>r[3].erpCommit='0'.repeat(40)],
])test('rejects '+name,()=>{const r=snapshot();mutate(r);assert.throws(()=>validateAudit(...r))});
test('navigation evidence validates',()=>assert.equal(validateNavigation(load('audit/navigation.json'),snapshot()[2].erpCommit),true));
test('rejects invalid navigation summary',()=>{const n=load('audit/navigation.json');n.summary.factoryPageKeys++;assert.throws(()=>validateNavigation(n,snapshot()[2].erpCommit))});
test('supplementary evidence matches the immutable pin',()=>{const ref=snapshot()[2].erpCommit;for(const p of ['audit/permission-sources.json','audit/source-tree.json'])assert.equal(load(p).erpCommit,ref)});
