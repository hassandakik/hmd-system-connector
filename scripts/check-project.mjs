import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { validateCoverageSeed } from '../dist/index.js';
import { validateAudit } from './audit-core.mjs';
import { validateNavigation } from './audit-navigation.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));
const version = read('VERSION').trim();
assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
assert.equal(pkg.version, version);
assert.equal(lock.version, version);
assert.equal(lock.packages[''].version, version);
assert.deepEqual(lock.packages[''].devDependencies, pkg.devDependencies);
assert.deepEqual(lock.packages[''].engines, pkg.engines);
assert.equal(lock.packages['node_modules/typescript'].version, pkg.devDependencies.typescript);
assert.equal(pkg.private, true);
assert.ok(read('CHANGELOG.md').includes('## ' + version + ' - '));
assert.ok(read('PROGRESS.md').includes('v' + version));
for (const path of ['README.md', 'AGENTS.md', 'CLAUDE.md', 'docs/ARCHITECTURE.md', 'docs/ROADMAP.md', '.github/workflows/ci.yml']) assert.ok(existsSync(new URL(path, root)), 'Missing ' + path);
const coverage = validateCoverageSeed(JSON.parse(read('audit/phase1-seed.json')));
console.log('Project consistency passed: version ' + version + ', ' + coverage.modules.length + ' proposed module families, zero audited or enabled.');

const auditLock=JSON.parse(read('audit/source-lock.json'));
validateAudit(JSON.parse(read('audit/routes.json')),JSON.parse(read('audit/catalog.json')),auditLock,JSON.parse(read('ERP_COVERAGE.json')));
validateNavigation(JSON.parse(read('audit/navigation.json')),auditLock.erpCommit);
console.log('Phase 2 static audit consistency passed; no operations enabled.');
