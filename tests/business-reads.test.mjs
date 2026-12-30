import test from "node:test";
import assert from "node:assert/strict";
import reads from "../audit/business-reads.json" with {type:"json"};
import routes from "../audit/business-routes.json" with {type:"json"};

test("each isolated read has an exact route, permission, and feature ceiling", () => {
  assert.equal(reads.length, 32);
  assert.equal(new Set(reads.map(b => b.name)).size, reads.length);
  for (const b of reads) {
    assert(["view","export"].includes(b.action));
    assert.equal(b.name,"hmd_"+b.pageId.replace(/[.-]/g,"_")+"_"+b.action);
    const r = routes.rows.find(r => r.id === b.pageId+":"+b.action);
    assert(["route_candidate","export_source"].includes(r.kind));
    assert.equal(r.permission,b.resource+":"+b.action);
    const c = r.candidates.find(c => c.routeId === b.routeId);
    assert(c.features.every(f => b.features.includes(f)));
    assert(b.fields.length && b.sourceFiles.length);
  }
});
