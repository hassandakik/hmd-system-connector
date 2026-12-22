import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { permissionMap, validatePolicy, validateReads } from "../scripts/isolated-permissions.mjs";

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
  assert.equal(policy.operations.filter(r => r.registration === "isolated").length, 190);
  assert.equal(policy.operations.filter(r => r.risk === "sensitive").length, 61);
  assert.equal(policy.operations.filter(r => r.id.startsWith("phase11.")).length, 24);
});

test("duplicate operations, weaker previews, misrouted grants and bulk reads fail closed", () => {
  for (const mutate of [
    p => p.operations.push(p.operations[0]),
    p => p.operations.find(r => r.id.endsWith(".preview")).requires = "view",
    p => p.operations.find(r => r.resource === "erp.linked_receipts").permission = "erp.sales",
    p => p.operations.find(r => r.id.startsWith("phase11.")).risk = "read",
    p => p.operations.find(r => r.id.startsWith("phase11.")).permission = "erp.accounts",
    p => p.operations.find(r => r.requires === "import").features = ["page_suppliers", "mod_inventory"],
    p => p.operations.find(r => r.id === "phase7.inventory.stock_transfer.post").features.pop(),
    p => p.productionEnabled = true,
    p => p.defaultDecision = "allow"
  ]) {
    const copy = structuredClone(policy);
    mutate(copy);
    assert.throws(() => validatePolicy(copy));
  }
});

test("all isolated ERP reads require source evidence, page guards and separately authorized exports", () => {
  const review = read("isolated-erp-reads");
  validateReads(review, policy.operations);
  assert.equal(review.bindings.filter(b => b.action === "view").length, 32);
  assert.equal(review.bindings.filter(b => b.action === "export").length, 22);
  for (const mutate of [
    b => b.features = b.features.filter(key => key !== "exp_excel"),
    b => b.additionalResources.push("unknown"),
    b => b.fields.push("phone"),
    b => b.sourceFiles = [],
    b => b.routeId = "GET /unknown#1",
    b => b.pageId = "erp.settings",
  ]) {
    const copy = structuredClone(review);
    mutate(copy.bindings.find(b => b.action === "export"));
    assert.throws(() => validateReads(copy, policy.operations));
  }
});

test("all 50 module contracts require exact gates, scopes and approval pairs", () => {
  const modules = policy.operations.filter(r => /^phase(9|10)\./.test(r.id));
  assert.equal(modules.filter(r => !r.id.endsWith(".preview")).length, 50);
  assert.equal(modules.filter(r => r.risk === "sensitive").length, 21);
  for (const rule of modules) {
    assert.throws(() => validatePolicy({...policy, operations: policy.operations.filter(r => r !== rule)}));
    if (rule.features) {
      const weakened = policy.operations.map(r => r === rule ? {...r, features: r.features.slice(1)} : r);
      assert.throws(() => validatePolicy({...policy, operations: weakened}));
    }
  }
});

test("detail lookups cannot lose parent, stock or source-page restrictions", () => {
  for (const change of [
    b => b.parent = null,
    b => b.features = b.features.filter(k => k !== "page_stock_items"),
    b => b.features = b.features.filter(k => k !== "page_vouchers"),
    b => b.additionalResources = b.additionalResources.filter(k => k !== "erp.stock_items"),
  ]) {
    const review = read("isolated-erp-reads");
    change(review.bindings.find(b => b.key === "transfer_lines"));
    assert.throws(() => validateReads(review, policy.operations));
  }
});
