import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const read = name => readFileSync(new URL("../audit/" + name + ".json", import.meta.url));
const policy = read("isolated-operation-policy");
const { pages } = JSON.parse(read("catalog"));
const { pageActions } = JSON.parse(read("operations"));

// A page permission identifies a prerequisite only. A page, route, or action
// cannot grant authority to invoke a tool, even with the same resource name.
export function permissionMap() {
  const rows = pages.flatMap(page => page.actions.map(action => ({
    id: page.id + ":" + action, resource: page.resource, action
  })));
  const keys = new Map(rows.map(row => [row.id, row]));
  assert.equal(keys.size, rows.length);
  assert.equal(pageActions.length, keys.size);
  const seen = new Set();
  for (const { id, resource, action, enabled } of pageActions) {
    assert.equal(enabled, false);
    assert(!seen.has(id));
    seen.add(id);
    assert.deepEqual(keys.get(id), { id, resource, action });
  }
  return {
    schemaVersion: 1, productionEnabled: false, defaultDecision: "deny",
    operationPolicySha256: createHash("sha256").update(policy).digest("hex"),
    // Each entry is [page action, ERP permission, direct invocation decision].
    entries: rows.map(({ id, resource, action }) => [id, resource + ":" + action, "deny"])
  };
}

export function validatePolicy({schemaVersion, productionEnabled, defaultDecision, operations}) {
  assert.equal(schemaVersion, 1);
  assert.equal(productionEnabled, false);
  assert.equal(defaultDecision, "deny");
  const rules = new Map(operations.map(r => [r.id, r]));
  assert.equal(rules.size, operations.length);
  const aliases = new Map([["erp.linked_receipts", "erp.containers"], ["erp.linked_purchase_orders", "erp.purchase_orders"]]);
  for (const r of operations) {
    assert(pages.some(p => p.resource === r.permission), r.id);
    if (r.id.startsWith("phase11.report.")) {
      assert.equal(r.registration, "blocked_bulk_export");
      assert.equal(r.action, "export");
      continue;
    }
    assert.equal(r.registration, "isolated");
    assert.equal(r.permission, aliases.get(r.resource) ?? r.resource);
    if (r.id.endsWith(".preview")) {
      const post = rules.get(r.id.slice(0, -8) + ".post");
      assert.equal(r.action, "view");
      assert.equal(r.risk, "read");
      assert.equal(post.risk, "sensitive");
      assert.equal(post.permission, r.permission);
      assert.equal(r.requires, post.action);
    } else {
      assert.equal(r.requires, r.action);
      if (r.risk === "sensitive") {
        assert(r.id.endsWith(".post") && rules.has(r.id.slice(0, -5) + ".preview"));
      } else if (r.risk === "read") assert.equal(r.action, "view");
      else {
        assert.equal(r.risk, "write");
        assert(["edit", "create"].includes(r.action));
      }
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  validatePolicy(JSON.parse(policy));
  if (process.argv[2]) {
    const copy = readFileSync(resolve(process.argv[2], "config/hmd-isolated-operation-policy.json"));
    assert(copy.equals(policy), "ERP operation policy differs from the reviewed connector copy");
    assert.deepEqual(permissionMap(), JSON.parse(read("isolated-page-permissions")));
  } else {
    const {entries, ...header} = permissionMap();
    console.log(JSON.stringify(header, null, 2).slice(0, -2) + ',\n  "entries": [\n    ' +
      entries.map(entry => JSON.stringify(entry)).join(",\n    ") + "\n  ]\n}");
  }
}
