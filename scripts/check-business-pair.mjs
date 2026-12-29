import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { verifyBusinessRoutes } from "./business-routes.mjs";
import { verifyCatalog } from "./business-permissions.mjs";

const audit = name => JSON.parse(readFileSync(new URL("../audit/"+name+".json",import.meta.url)));
export function checkPair(readERP, sources = audit("business-reads")) {
  verifyBusinessRoutes(JSON.parse(readERP("config/route-access-manifest.json")).routes);
  verifyCatalog(JSON.parse(readERP("shared/permissions-v2-page-catalog.json")));
  const rows = audit("business-routes").rows;
  const bound = new Set();
  const blobs = new Map();
  const changed = [];
  for (const b of [...sources,...audit("business-writes")]) {
    const id = (b.pageId ?? b.resource)+":"+b.action;
    const row = rows.find(r => r.id === id);
    assert(row && !row.blocker && !bound.has(id), id);
    assert(row.candidates.some(c => c.routeId === b.routeId), id);
    bound.add(id);
    if (!b.pageId) continue;
    assert(b.sourceFiles.length > 0,id);
    for (const {path,blobSha} of b.sourceFiles) {
      assert(/^shared\/schema\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.ts$/.test(path),id);
      if (!blobs.has(path)) {
        const data = Buffer.from(readERP(path));
        blobs.set(path,createHash("sha1").update("blob "+data.length+"\0").update(data).digest("hex"));
      }
      if (blobs.get(path)!==blobSha) changed.push({id,path,expected:blobSha,actual:blobs.get(path)});
    }
  }
  const holds = rows.filter(r=>!bound.has(r.id));
  assert(holds.every(r=>r.blocker && !r.enabled && r.candidates.length===0));
  return {bindings:bound.size, sources:blobs.size, changed, pending:holds.map(r=>r.id)};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assert(process.argv.length===3,"Pass a clean ERP source directory with original LF line endings");
  const report=checkPair(path=>readFileSync(join(process.argv[2],path)));
  console.log(JSON.stringify(report,null,2));
  if (report.changed.length || report.pending.length) process.exitCode=1;
}
