import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { permissionMap } from "./isolated-permissions.mjs";

const audit = name => JSON.parse(readFileSync(new URL("../audit/" + name + ".json", import.meta.url)));

// Permission reuse cannot establish UI workflow parity or grant access.
export function reviewCoverage() {
  const pages = permissionMap();
  assert.deepEqual(pages, audit("isolated-page-permissions"));
  const policy = audit("isolated-operation-policy");
  const reads = audit("isolated-erp-reads");
  for (const source of [pages, policy, reads]) assert.equal(source.productionEnabled, false);
  const rows = pages.entries.map(([id, permission, decision]) => {
    assert.equal(decision, "deny");
    return {
      id, permission, decision,
      explicitReads: reads.bindings.filter(b => b.pageId + ":" + b.action === id).map(b => b.name).sort(),
      sharedPrerequisites: policy.operations.filter(op => op.permission + ":" + op.requires === permission).map(op => op.id).sort()
    };
  });
  const mapped = rows.flatMap(row => row.explicitReads);
  assert.equal(mapped.length, reads.bindings.length);
  assert.equal(new Set(mapped).size, mapped.length);
  const matched = new Set(rows.flatMap(row => row.sharedPrerequisites));
  return {
    catalogBase: reads.erpCommit,
    parityVerified: false,
    summary: {
      actions: rows.length, explicitReads: mapped.length,
      actionsWithExplicitReads: rows.filter(row => row.explicitReads.length).length,
      actionsWithoutSharedPrerequisite: rows.filter(row => !row.sharedPrerequisites.length).length,
      isolatedOperations: policy.operations.length
    },
    operationsOutsidePagePrerequisites: policy.operations.map(op => op.id).filter(id => !matched.has(id)).sort(),
    rows
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.stdout.write(JSON.stringify(reviewCoverage(), null, 2) + "\n");
