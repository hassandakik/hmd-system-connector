import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { foundationStatus, validateCoverageSeed } from '../dist/index.js';

const seed = () => ({ schemaVersion: 1, inventoryStatus: 'seed', modules: [{ id: 'test-module', status: 'pending_audit' }] });

test('foundation exposes no operational or production capability', () => {
  assert.deepEqual(foundationStatus, { phase: 1, transportReady: false, productionEnabled: false, operationalToolCount: 0 });
  assert.ok(Object.isFrozen(foundationStatus));
});
test('committed module seed validates', () => {
  const value = JSON.parse(readFileSync(new URL('../audit/phase1-seed.json', import.meta.url), 'utf8'));
  assert.equal(validateCoverageSeed(value).modules.length, value.modules.length);
});
test('validation returns immutable defensive copies', () => {
  const value = seed();
  const result = validateCoverageSeed(value);
  value.modules[0].id = 'changed';
  assert.equal(result.modules[0].id, 'test-module');
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result.modules) && Object.isFrozen(result.modules[0]));
});
test('rejects malformed manifests', () => {
  for (const value of [null, [], {}, { ...seed(), schemaVersion: 2 }, { ...seed(), inventoryStatus: 'audited' }, { ...seed(), modules: [] }]) assert.throws(() => validateCoverageSeed(value));
});
test('rejects duplicates and malformed module identifiers', () => {
  for (const modules of [[...seed().modules, ...seed().modules], [{ id: ' Bad ', status: 'pending_audit' }], [{ id: 1, status: 'pending_audit' }]]) assert.throws(() => validateCoverageSeed({ ...seed(), modules }));
});
test('rejects false claims of implementation and unexpected fields', () => {
  for (const value of [{ ...seed(), modules: [{ id: 'test', status: 'implemented' }] }, { ...seed(), modules: [{ ...seed().modules[0], tools: ['write'] }] }, { ...seed(), productionEnabled: true }]) assert.throws(() => validateCoverageSeed(value));
});
