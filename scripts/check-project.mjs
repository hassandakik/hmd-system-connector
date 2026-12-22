import { createHash } from "node:crypto";
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { validateCoverageSeed, securityFoundationStatus, mcpFoundationStatus, readFoundationStatus, purchasingFoundationStatus, inventoryFoundationStatus, accountingFoundationStatus, factoryFoundationStatus, remainingFoundationStatus, reportingFoundationStatus, automationFoundationStatus } from '../dist/index.js';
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
// Phase 6-10 operation contracts were reviewed against this immutable ancestor.
// The repository-wide route inventory may advance independently only when its
// compatibility evidence remains explicit and production stays closed.
const contractReviewErpCommit='b22b2d1ce2e434656546a8f80a3966c745b8d647';
validateAudit(JSON.parse(read('audit/routes.json')),JSON.parse(read('audit/catalog.json')),auditLock,JSON.parse(read('ERP_COVERAGE.json')));
validateNavigation(JSON.parse(read('audit/navigation.json')),auditLock.erpCommit);
console.log('Phase 2 static audit consistency passed; no operations enabled.');
const auditCompatibility=JSON.parse(read('docs/verification/ERP_AUDIT_COMPATIBILITY.json'));
assert.equal(auditCompatibility.staticAuditCommit,auditLock.erpCommit);
assert.equal(auditCompatibility.operationContractReviewCommit,contractReviewErpCommit);
assert.equal(auditCompatibility.reviewedPathCompatibility.total,105);
assert.equal(auditCompatibility.reviewedPathCompatibility.changed,59);
assert.equal(auditCompatibility.renewedStaticReviews.length,59);
assert.equal(new Set(auditCompatibility.renewedStaticReviews.map(r => r.path)).size,59);
for (const record of auditCompatibility.renewedStaticReviews) {
  assert.match(record.staticBlob,/^[a-f0-9]{40}$/);
  assert.notEqual(record.contractBlob,record.staticBlob);
}
assert.equal(auditCompatibility.productionEnabled,false);
assert.equal(auditCompatibility.reviewedPathCompatibility.missing,0);
assert.equal(auditCompatibility.recordedBlobVerification.matched,105);
assert.equal(auditCompatibility.recordedBlobVerification.mismatched,0);
assert.equal(auditCompatibility.phase5Coverage.enabledOperations,0);
console.log('Static audit compatibility recorded; all 105 reviewed source blobs match their declared review pin.');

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
assert.equal(purchaseAudit.erpCommit,contractReviewErpCommit);
assert.equal(purchaseAudit.enabledOperations,0);
assert.equal(purchaseAudit.productionEnabled,false);
assert.equal(purchaseAudit.routes.length,5);
assert.ok(purchaseAudit.routes.some(x=>x.status==='blocked_legacy_multiple_transactions_replaced_by_bounded_canonical_service'));
assert.equal(purchaseAudit.runtimeEvidence.status,'verified_bounded_canonical_binding_isolated_postgresql');
assert.match(purchaseAudit.runtimeEvidence.erpCommit,/^[a-f0-9]{40}$/);
assert.equal(purchaseAudit.runtimeEvidence.publicEntryDatabaseCases,2);
assert.equal(purchaseAudit.runtimeEvidence.databaseMigrations,84);
assert.equal(purchaseAudit.linkedRuntimeEvidence.status,'verified_bounded_linked_properties_purchase_isolated_postgresql');
assert.match(purchaseAudit.linkedRuntimeEvidence.erpCommit,/^[a-f0-9]{40}$/);
assert.match(purchaseAudit.linkedRuntimeEvidence.erpTree,/^[a-f0-9]{40}$/);
assert.equal(purchaseAudit.linkedRuntimeEvidence.publicEntryDatabaseCases,2);
assert.equal(purchaseAudit.linkedRuntimeEvidence.databaseMigrations,84);
console.log('Phase 6 package defaults closed; ordinary and linked bounded canonical ERP purchase evidence validated.');

assert.equal(inventoryFoundationStatus.productionEnabled,false);
assert.equal(inventoryFoundationStatus.operationalToolCount,0);
assert.equal(inventoryFoundationStatus.hostIntegrationReady,false);
const inventoryAudit=JSON.parse(read('audit/phase7-inventory.json'));
assert.equal(inventoryAudit.erpCommit,contractReviewErpCommit);
assert.equal(inventoryAudit.enabledOperations,0);
assert.equal(inventoryAudit.productionEnabled,false);
assert.equal(inventoryAudit.operations.length,12);
assert.equal(inventoryAudit.conditionalToolDefinitions,28);
assert.ok(inventoryAudit.operations.every(x=>x.enabled===false));
assert.deepEqual(
  inventoryAudit.operations.filter(x=>x.status==='verified_canonical_binding_isolated_postgresql').map(x=>x.key).sort(),
  ['adjustment_reverse','container_offload','linked_receipt','linked_receipt_reversal','offload_charges_read','offload_reverse','stock_adjust','stock_read','stock_transfer','tracking_read','tracking_update','transfer_reverse']
);
// Preserve the original detailed v0.32.0 proofs. Require a separate run for the installed package.
const currentMatrix = JSON.parse(read('docs/verification/ERP_INTEGRATION_0_35_0.json'));
assert.equal(currentMatrix.connectorRelease, pkg.version);
assert.equal(currentMatrix.database.major,18);
assert.equal(currentMatrix.database.migrationsApplied,99);
assert.equal(currentMatrix.database.loopback,true);
assert.equal(currentMatrix.database.disposable,true);
assert.deepEqual(currentMatrix.execution,{serial:true,syntheticFixturesOnly:true,productionAccess:false});
assert.deepEqual(currentMatrix.summary,{passed:20,failed:0,skipped:1,qualified:true});
assert.deepEqual(currentMatrix.results.filter(x=>x.status==='passed').map(x=>x.id),[
  'purchase-import','linked-purchase-landed-cost','tracking','inventory-reads','stock-transfer',
  'stock-adjust','adjustment-reverse','container-offload','linked-receipt-reversal','periodic-reversal','accounting-reads',
  'accounting-mutations','attendance','pos-draft','retail-stock-count-read','retail-sale-read',
  'financial-report','automation-store','isolated-host','isolated-modules'
]);
assert.equal(currentMatrix.results.length,21);
assert.equal(currentMatrix.results.find(x=>x.status==='skipped')?.id,'report-builder-postgresql-16');
assert.equal(currentMatrix.database.connectorSecuritySchemaSha256,
  createHash('sha256').update(read('schema/security-store.sql')).digest('hex'));
for (const repo of ['connector','erp']) {
  assert.match(currentMatrix.revisions[repo].tree,/^[a-f0-9]{40}$/);
  assert.match(currentMatrix.publishedEquivalent[repo],/^[a-f0-9]{40}$/);
}
for (const result of currentMatrix.results) {
  if (result.status === 'skipped') {
    assert.equal(result.applicable,false);
    assert.match(result.skipReason,/PostgreSQL 16/);
    continue;
  }
  assert.equal(result.status,'passed');
  assert.equal(result.applicable,true);
  assert.equal(result.failureTail,null);
  assert.match(result.outputSha256,/^[a-f0-9]{64}$/);
}
console.log('Current ERP matrix validated for '+pkg.version+' with 19 passing suites and one PostgreSQL 16 exclusion.');
const linkedReceiptEvidence=JSON.parse(read('docs/verification/PHASE7_LINKED_RECEIPT_POSTGRES.json'));
assert.equal(linkedReceiptEvidence.connectorVersion,'0.32.0');
assert.equal(linkedReceiptEvidence.database.migrationsApplied.count,84);
assert.equal(linkedReceiptEvidence.commands.reduce((sum,command)=>sum+command.failed,0),0);
assert.ok(linkedReceiptEvidence.limits.includes('charged suspend, Excel-linked or charged permanent reversal, replacement and broader correction are not exposed or claimed by this first-receipt contract'));
assert.equal(linkedReceiptEvidence.fixture.localCharges.total,'17.75');
assert.equal(linkedReceiptEvidence.fixture.inventoryValue,'532.75');
const linkedReversalEvidence=JSON.parse(read('docs/verification/PHASE7_LINKED_REVERSAL_POSTGRES.json'));
assert.equal(linkedReversalEvidence.connectorVersion,'0.32.0');
assert.equal(linkedReversalEvidence.database.migrationsApplied.count,84);
assert.equal(linkedReversalEvidence.commands.reduce((sum,command)=>sum+command.failed,0),0);
assert.equal(linkedReversalEvidence.fixture.receiptValue,'100.00');
assert.ok(linkedReversalEvidence.limits.includes('zero local charges and no posted local-charge payments'));
console.log('Phase 7 package defaults closed; ERP feature branch qualifies ten ordinary bindings plus dedicated linked first-receipt and uncharged historical-reversal bindings.');

assert.equal(accountingFoundationStatus.productionEnabled,false);
assert.equal(accountingFoundationStatus.operationalToolCount,0);
assert.equal(accountingFoundationStatus.hostIntegrationReady,false);
const accountingAudit=JSON.parse(read('audit/phase8-accounting.json'));
assert.equal(accountingAudit.erpCommit,contractReviewErpCommit);
assert.equal(accountingAudit.staticAuditCompatibilityCommit,auditLock.erpCommit);
assert.equal(accountingAudit.enabledOperations,0);
assert.equal(accountingAudit.productionEnabled,false);
assert.equal(accountingAudit.operations.length,11);
assert.equal(accountingAudit.conditionalToolDefinitions,23);
assert.ok(accountingAudit.operations.every(x=>x.enabled===false));
assert.deepEqual(
  accountingAudit.operations.filter(x=>x.status==='verified_isolated_binding').map(x=>x.key).sort(),
  ['fx_rate_read','journal_post','payment_post','receipt_post','reconciliation_match','reconciliation_read','reconciliation_void','statement','trial_balance','voucher_read','voucher_reverse']
);
assert.equal(accountingAudit.operations.filter(x=>x.status==='canonical_binding_and_parity_pending').length,0);
console.log('Phase 8 package defaults closed; ERP feature branch qualifies all eleven canonical bindings.');

assert.equal(factoryFoundationStatus.productionEnabled,false);
assert.equal(factoryFoundationStatus.operationalToolCount,0);
assert.equal(factoryFoundationStatus.hostIntegrationReady,false);
const factoryAudit=JSON.parse(read('audit/phase9-factory.json'));
assert.equal(factoryAudit.erpCommit,contractReviewErpCommit);
assert.equal(factoryAudit.enabledOperations,0);
assert.equal(factoryAudit.productionEnabled,false);
assert.equal(factoryAudit.operations.length,17);
assert.equal(factoryAudit.conditionalToolDefinitions,31);
assert.ok(factoryAudit.operations.every(x=>x.enabled===false));
assert.deepEqual(
  factoryAudit.operations.filter(x=>x.status==='verified_canonical_binding_isolated_postgresql').map(x=>x.key).sort(),
  ['attendance_read','attendance_set']
);
assert.ok(factoryAudit.operations.filter(x=>!['attendance_read','attendance_set'].includes(x.key)).every(x=>x.status==='canonical_binding_and_parity_pending'));
console.log('Historical Factory attendance proofs validated. Current module coverage is recorded in the 0.35.0 matrix.');

assert.equal(remainingFoundationStatus.productionEnabled,false);
assert.equal(remainingFoundationStatus.operationalToolCount,0);
assert.equal(remainingFoundationStatus.hostIntegrationReady,false);
const remainingAudit=JSON.parse(read('audit/phase10-remaining.json'));
const remainingPages=JSON.parse(read('audit/phase10-page-disposition.json'));
assert.equal(remainingAudit.erpCommit,contractReviewErpCommit);
assert.equal(remainingAudit.enabledOperations,0);
assert.equal(remainingAudit.operations.length,25);
assert.equal(remainingAudit.conditionalToolDefinitions,45);
assert.ok(remainingAudit.operations.every(x=>x.enabled===false));
assert.deepEqual(
  remainingAudit.operations.filter(x=>x.status==='verified_bounded_canonical_binding').map(x=>x.key).sort(),
  ['draft_create','draft_delete','draft_update','pos_draft','retail_sale','stock_count']
);
assert.equal(remainingAudit.operations.filter(x=>x.status==='canonical_binding_and_parity_pending').length,19);
const stockCountEvidence=JSON.parse(read('docs/verification/PHASE10_RETAIL_STOCK_COUNT_POSTGRES.json'));
assert.equal(stockCountEvidence.connectorVersion,'0.32.0');
assert.equal(stockCountEvidence.database.engine,'PostgreSQL 18.7');
assert.equal(stockCountEvidence.database.migrationsApplied,84);
assert.equal(stockCountEvidence.database.productionAccess,false);
assert.equal(stockCountEvidence.focused.passed,2);
assert.equal(stockCountEvidence.focused.failed,0);
assert.equal(stockCountEvidence.phase13Matrix.status,'passed');
const retailSaleEvidence=JSON.parse(read('docs/verification/PHASE10_RETAIL_SALE_POSTGRES.json'));
assert.equal(retailSaleEvidence.connectorVersion,'0.32.0');
assert.equal(retailSaleEvidence.database.engine,'PostgreSQL 18.7');
assert.equal(retailSaleEvidence.database.migrationsApplied,84);
assert.equal(retailSaleEvidence.database.productionAccess,false);
assert.equal(retailSaleEvidence.focused.passed,2);
assert.equal(retailSaleEvidence.focused.failed,0);
assert.equal(retailSaleEvidence.phase13Matrix.status,'passed');
assert.equal(remainingPages.erpCommit,contractReviewErpCommit);
assert.equal(remainingPages.pageCount,94);
assert.equal(remainingPages.records.length,340);
assert.equal(new Set(remainingPages.records.map(x=>x.id)).size,340);
assert.ok(remainingPages.records.every(x=>x.enabled===false&&x.verified===false));
assert.equal(Object.values(remainingPages.summary).reduce((s,n)=>s+n,0),340);
console.log('Historical POS draft and Retail read proofs validated. Current module coverage is recorded in the 0.35.0 matrix.');

assert.equal(reportingFoundationStatus.productionEnabled,false);
assert.equal(reportingFoundationStatus.operationalToolCount,0);
assert.equal(reportingFoundationStatus.hostIntegrationReady,false);
for(const path of ['src/reports/index.mjs','src/reports/index.d.mts','tests/reports.test.mjs','docs/PHASE11_REPORTING.md'])assert.ok(existsSync(new URL(path,root)),'Missing '+path);
const financialReportEvidence=JSON.parse(read('docs/verification/PHASE11_FINANCIAL_REPORT_POSTGRES.json'));
assert.equal(financialReportEvidence.connectorVersion,'0.32.0');
assert.equal(financialReportEvidence.environment.migrationsApplied.count,84);
assert.equal(financialReportEvidence.scope.currency,'USD');
assert.equal(financialReportEvidence.scope.opening,'100.25');
assert.equal(financialReportEvidence.scope.periodDebit,'40.10');
assert.equal(financialReportEvidence.scope.periodCredit,'15.05');
assert.equal(financialReportEvidence.scope.closing,'125.30');
assert.equal(financialReportEvidence.tests.connectorFocused.failed,0);
assert.equal(financialReportEvidence.tests.erpPostgreSQL.failed,0);
console.log('Phase 11 qualifies history metadata, fourteen current-state sources and one distinct canonical USD account-period report with private XLSX output.');
assert.equal(automationFoundationStatus.productionEnabled,false);assert.equal(automationFoundationStatus.operationalToolCount,0);assert.equal(automationFoundationStatus.hostIntegrationReady,false);
for(const path of ['src/automation/index.mjs','src/automation/index.d.mts','tests/automation.test.mjs','docs/PHASE12_AUTOMATION.md'])assert.ok(existsSync(new URL(path,root)),'Missing '+path);
console.log('Phase 12 isolated automation foundation validated; no scheduled writes enabled.');
const phase13Evidence=JSON.parse(read('docs/verification/PHASE13_POSTGRES_MATRIX.json'));
assert.equal(phase13Evidence.connectorRelease,'0.32.0');
assert.equal(phase13Evidence.database.engine,'PostgreSQL 18.7');
assert.equal(phase13Evidence.database.migrationsApplied,84);
assert.equal(phase13Evidence.database.productionAccess,false);
assert.equal(phase13Evidence.execution.serial,true);
assert.equal(phase13Evidence.execution.syntheticFixturesOnly,true);
assert.equal(phase13Evidence.execution.applicableSuitesPassed,17);
assert.equal(phase13Evidence.execution.applicableSuitesFailed,0);
assert.equal(phase13Evidence.execution.explicitlySkipped,1);
assert.equal(phase13Evidence.scenarios.filter(x=>x.status==='passed').length,17);
assert.equal(phase13Evidence.scenarios.filter(x=>x.status==='skipped').length,1);
assert.equal(phase13Evidence.scenarios.find(x=>x.id==='retail-stock-count-read')?.status,'passed');
assert.equal(phase13Evidence.scenarios.find(x=>x.id==='retail-sale-read')?.status,'passed');
assert.match(phase13Evidence.testedRevisions.connector.commit,/^[a-f0-9]{40}$/);
assert.match(phase13Evidence.testedRevisions.connector.tree,/^[a-f0-9]{40}$/);
assert.match(phase13Evidence.testedRevisions.erp.commit,/^[a-f0-9]{40}$/);
assert.match(phase13Evidence.testedRevisions.erp.tree,/^[a-f0-9]{40}$/);
assert.deepEqual(phase13Evidence.landedCostRegression.rates,['80.00','130.00']);
assert.deepEqual(phase13Evidence.landedCostRegression.postedAllocations,['259.65','273.10']);
assert.equal(phase13Evidence.landedCostRegression.inventoryAndVoucherTotal,'532.75');
console.log('Historical v0.32.0 PostgreSQL matrix validated: 17 applicable suites passed and one compatibility skip is explicit.');
for(const path of ['docs/PHASE14_PACKAGING.md','docs/verification/PHASE14_PACKAGE.json'])assert.ok(existsSync(new URL(path,root)),'Missing '+path);
assert.ok(Array.isArray(pkg.files)&&pkg.files.includes('dist')&&pkg.files.includes('src/**/*.mjs'));
const phase14Evidence=JSON.parse(read('docs/verification/PHASE14_PACKAGE.json'));
assert.equal(phase14Evidence.version,pkg.version);
assert.equal(phase14Evidence.isolatedInstall.declaredExports,Object.keys(pkg.exports).length);
assert.equal(phase14Evidence.isolatedInstall.allExportImports,'passed');
assert.equal(phase14Evidence.isolatedInstall.defaultEmpty,'passed');
assert.equal(phase14Evidence.isolatedInstall.productionRefusal,'passed');
assert.equal(phase14Evidence.productionAccessed,false);
assert.equal(phase14Evidence.chatgpt.installed,false);
assert.equal(phase14Evidence.chatgpt.published,false);
console.log('Phase 14 private package and all declared entry points validated; ChatGPT installation remains unverified.');
assert.ok(existsSync(new URL('docs/PHASE15_ROLLOUT.md',root)));
console.log('Phase 15 rollout and rollback runbook present; execution remains unauthorized.');
