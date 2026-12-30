import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { buildAudit, validateAudit } from './audit-core.mjs';
import { buildNavigation, validateNavigation } from './audit-navigation.mjs';
import { reconcileManifests, buildOperations, validateOperations } from './audit-operations.mjs';
const root=new URL('../',import.meta.url);
const load=path=>JSON.parse(readFileSync(new URL(path,root),'utf8'));
const lock=load('audit/source-lock.json'), coverage=load('ERP_COVERAGE.json'), navigation=load('audit/navigation.json'), permission=load('audit/permission-sources.json'), tree=load('audit/source-tree.json');
const dir=process.argv[2];
if(!dir || process.argv.length!==3)throw Error('Usage: npm run audit:erp -- /path/to/local-erp-git-checkout');
const git=(...args)=>execFileSync('git',['-C',dir,...args],{encoding:'utf8',maxBuffer:32*1024*1024});
const ref=lock.erpCommit;
assert.equal(git('rev-parse',ref+'^{tree}').trim(),tree.treeSha);
const readSources=(list)=>Object.fromEntries(list.map(({path,blobSha})=>{const object=ref+':'+path;assert.equal(git('rev-parse',object).trim(),blobSha,'Source hash mismatch: '+path);return [path,{sha:blobSha,content:git('show',object)}]}));
const generated=buildAudit(readSources(lock.sources),ref);
validateAudit(generated.routes,generated.catalog,generated.lock,coverage);
assert.deepEqual(generated.routes,load('audit/routes.json'));
assert.deepEqual(generated.catalog,load('audit/catalog.json'));
assert.deepEqual(generated.lock,lock);
const nav=buildNavigation(readSources(navigation.sources),ref);
validateNavigation(nav,ref);
assert.deepEqual(nav,navigation);
assert.equal(permission.erpCommit,ref);
for(const {path,blobSha} of permission.files)assert.equal(git('rev-parse',ref+':'+path).trim(),blobSha,'Permission source hash mismatch: '+path);
const rows=git('ls-tree','-r','-z',ref).split('\0').filter(Boolean).filter(line=>/^\d+ blob /.test(line)).map(line=>line.slice(line.indexOf('\t')+1));
assert.equal(rows.length,tree.totalTrackedBlobs);
for(const [path,count] of Object.entries(tree.selectedFolderBlobCounts))assert.equal(rows.filter(p=>p.startsWith(path+'/')).length,count,path);
console.log('Pinned ERP source inventory reproduced: '+ref);

const reconciliation=load('audit/reconciliation.json');
assert.equal(reconciliation.erpCommit,ref);
const facts=readSources(reconciliation.sources);
const input=p=>JSON.parse(facts[p].content);
const reconciled=reconcileManifests(input('config/route-manifest.json'),input('config/route-access-manifest.json'),input('config/ratchets.json'));
for(const [key,value] of Object.entries(reconciled))assert.deepEqual(reconciliation[key],value,key);
const operations=load('audit/operations.json');
validateOperations(operations,generated.routes,generated.catalog,ref);
assert.deepEqual(buildOperations(generated.routes,generated.catalog,ref),operations);
console.log('Reviewed route deltas and operation inventory reproduced; no operations enabled.');

// Static source renewal never changes the historical contract or its runtime evidence.
const compatibility = load('docs/verification/ERP_AUDIT_COMPATIBILITY.json');
const renewals = [];
let checked = 0;
for (const name of ['phase6-purchasing','phase7-inventory','phase8-accounting','phase9-factory','phase10-remaining']) {
  const contract = load('audit/' + name + '.json');
  const phase = name.split('-')[0];
  assert.equal(contract.erpCommit, compatibility.operationContractReviewCommit);
  const before = renewals.length;
  const reviewedPaths = new Set();
  for (const {path, blobSha} of contract.sourceReview) {
    assert.ok(!reviewedPaths.has(path), 'Duplicate source review in ' + name + ': ' + path);
    reviewedPaths.add(path);
    const staticBlob = git('rev-parse', ref + ':' + path).trim();
    if (staticBlob !== blobSha) renewals.push({phase, path, contractBlob: blobSha, staticBlob});
    checked++;
  }
  const changed = renewals.length - before;
  assert.deepEqual(compatibility.reviewedPathCompatibility[phase], {
    paths: reviewedPaths.size,
    unchangedFromContractReviewToStaticAudit: reviewedPaths.size - changed,
    renewedStaticReviews: changed
  });
}
assert.equal(compatibility.reviewedPathCompatibility.changed, renewals.length);
assert.equal(compatibility.reviewedPathCompatibility.missing, 0);
assert.equal(compatibility.reviewedPathCompatibility.total, checked);
assert.equal(checked, 105);
assert.deepEqual(renewals, compatibility.renewedStaticReviews);
console.log('Verified all 105 source records including ' + renewals.length + ' explicitly pinned changes.');
