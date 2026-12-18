import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { permissionMap, validatePolicy } from "../scripts/isolated-permissions.mjs";

const read = name => JSON.parse(readFileSync(new URL("../audit/" + name + ".json", import.meta.url)));
const policy = read("isolated-operation-policy");

test("every page action has an ERP permission and denies direct dispatch", () => {
  const map = permissionMap();
  assert.deepEqual(map, read("isolated-page-permissions"));
  assert.equal(new Set(map.entries.map(([id]) => id.split(":")[0])).size, 94);
  assert.equal(map.entries.length, 340);
  assert(map.entries.every(([, , decision]) => decision === "deny"));
});

test("isolated registration requires a distinct operation review and exact preview rights", () => {
  validatePolicy(policy);
  assert.equal(policy.operations.filter(r => r.registration === "isolated").length, 50);
  assert.equal(policy.operations.filter(r => r.risk === "sensitive").length, 17);
  assert.equal(policy.operations.filter(r => r.registration === "blocked_bulk_export").length, 16);
});

test("duplicate operations, weaker previews, misrouted grants and bulk reads fail closed", () => {
  for (const mutate of [
    p => p.operations.push(p.operations[0]),
    p => p.operations.find(r => r.id.endsWith(".preview")).requires = "view",
    p => p.operations.find(r => r.resource === "erp.linked_receipts").permission = "erp.sales",
    p => p.operations.find(r => r.registration === "blocked_bulk_export").registration = "isolated",
    p => p.productionEnabled = true,
    p => p.defaultDecision = "allow"
  ]) {
    const copy = structuredClone(policy);
    mutate(copy);
    assert.throws(() => validatePolicy(copy));
  }
});
