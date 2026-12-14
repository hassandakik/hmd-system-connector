import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { validateCoverageSeed, securityFoundationStatus, mcpFoundationStatus, readFoundationStatus, purchasingFoundationStatus, inventoryFoundationStatus } from '../dist/index.js';
import { validateAudit } from './audit-core.mjs';
import { validateNavigation } from './audit-navigation.mjs';
import { validateOperations } from './audit-operations.mjs';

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

const reconciliation=JSON.parse(read('audit/reconciliation.json'));
assert.equal(reconciliation.erpCommit,auditLock.erpCommit);
assert.equal(reconciliation.baselineRegistrations,auditLock.summary.registeredRoutes);
assert.equal(reconciliation.accessRegistrations,auditLock.summary.accessRules);
assert.equal(reconciliation.reviewedAdditions,auditLock.summary.accessOnly);
assert.equal(reconciliation.reviewedGuardReplacements,auditLock.summary.guardDifferences);
assert.equal(reconciliation.unexplainedRouteDifferences,0);
assert.equal(reconciliation.exactRegistrationOrder,true);
validateOperations(JSON.parse(read('audit/operations.json')),JSON.parse(read('audit/routes.json')),JSON.parse(read('audit/catalog.json')),auditLock.erpCommit);
console.log('Reconciled route evidence and operation backlog validated.');

assert.equal(securityFoundationStatus.productionEnabled,false);
assert.equal(securityFoundationStatus.operationalToolCount,0);
assert.equal(securityFoundationStatus.hostIntegrationReady,false);
for(const path of ['src/security/index.mjs','src/security/index.d.mts','src/security/node-crypto.mjs','src/security/postgres-store.mjs','src/security/erp-ports.mjs','src/security/browser-proof.mjs','schema/security-store.sql','tsconfig.security.json','tests/security.test.mjs','docs/SECURITY.md','docs/verification/PHASE3_SECURITY.json'])assert.ok(existsSync(new URL(path,root)),'Missing '+path);
console.log('Phase 3 isolated security foundation metadata validated; no live operations.');

assert.equal(mcpFoundationStatus.productionEnabled,false);
assert.equal(mcpFoundationStatus.operationalToolCount,0);
assert.equal(mcpFoundationStatus.hostIntegrationReady,false);
assert.equal(mcpFoundationStatus.isolatedAssemblyImplemented,true);
for(const path of ['src/mcp/index.mjs','src/mcp/index.d.mts','src/mcp/protocol.mjs','src/mcp/oauth-http.mjs','src/mcp/node-http.mjs','src/mcp/erp-host.mjs','src/mcp/isolated-files.mjs','tests/mcp.test.mjs','tests/mcp-native-boundary.test.mjs','tsconfig.mcp.json','docs/MCP_ENGINE.md','docs/verification/PHASE4_MCP.json'])assert.ok(existsSync(new URL(path,root)),'Missing '+path);
console.log('Phase 4 isolated MCP metadata validated; no live operations.');

assert.equal(readFoundationStatus.productionEnabled,false);
assert.equal(readFoundationStatus.operationalToolCount,0);
assert.equal(readFoundationStatus.hostIntegrationReady,false);
const readAudit=JSON.parse(read('audit/phase5-read-coverage.json'));
assert.equal(readAudit.erpCommit,auditLock.erpCommit);
assert.equal(readAudit.enabledOperations,0);
assert.equal(readAudit.productionEnabled,false);
assert.equal(readAudit.pageReads.length,readAudit.summary.pageReadActions);
assert.ok(readAudit.pageReads.every(x=>x.status==='blocked_pending_semantic_review_and_host_binding'));
console.log('Phase 5 scoped read foundation metadata validated; no real operations bound.');

assert.equal(purchasingFoundationStatus.productionEnabled,false);
assert.equal(purchasingFoundationStatus.operationalToolCount,0);
assert.equal(purchasingFoundationStatus.hostIntegrationReady,false);
const purchaseAudit=JSON.parse(read('audit/phase6-purchasing.json'));
assert.equal(purchaseAudit.erpCommit,auditLock.erpCommit);
assert.equal(purchaseAudit.enabledOperations,0);
assert.equal(purchaseAudit.productionEnabled,false);
assert.equal(purchaseAudit.routes.length,5);
assert.ok(purchaseAudit.routes.some(x=>x.status==='blocked_legacy_multiple_transactions'));
console.log('Phase 6 isolated purchasing foundation validated; no real operations bound.');

assert.equal(inventoryFoundationStatus.productionEnabled,false);
assert.equal(inventoryFoundationStatus.operationalToolCount,0);
assert.equal(inventoryFoundationStatus.hostIntegrationReady,false);
const inventoryAudit=JSON.parse(read('audit/phase7-inventory.json'));
assert.equal(inventoryAudit.erpCommit,auditLock.erpCommit);
assert.equal(inventoryAudit.enabledOperations,0);
assert.equal(inventoryAudit.productionEnabled,false);
assert.equal(inventoryAudit.operations.length,10);
assert.equal(inventoryAudit.conditionalToolDefinitions,22);
assert.ok(inventoryAudit.operations.every(x=>x.enabled===false&&x.status==='canonical_binding_and_parity_pending'));
console.log('Phase 7 isolated tracking/inventory foundation validated; no real operations bound.');
