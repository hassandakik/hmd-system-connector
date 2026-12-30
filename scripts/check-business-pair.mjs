import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { verifyBusinessRoutes } from "./business-routes.mjs";
import { verifyCatalog } from "./business-permissions.mjs";

const audit = name => JSON.parse(readFileSync(new URL("../audit/"+name+".json",import.meta.url)));
const pins = audit("business-source-review");
function blob(bytes) {
  const data = Buffer.from(bytes);
  return createHash("sha1").update("blob "+data.length+"\0").update(data).digest("hex");
}
export function expectedSource(id,path,original) {
  const review = pins.reviews.find(r=>r.path===path && r.original===original && r.actions.includes(id));
  return review?.current ?? original;
}
/** A hold is decided only while its recorded blocker is still the reviewed one. Exclusion never enables anything. */
export function splitHolds(holds, decisions=audit("release-exclusions")) {
  assert(decisions.decision==="excluded" && decisions.enabled===false);
  const decided=new Map(decisions.actions.map(a=>[a.id,a.blocker]));
  const isDecided=r=>decided.get(r.id)===r.blocker && Boolean(decisions.reasons[r.blocker]);
  return {excluded:holds.filter(isDecided).map(r=>r.id), pending:holds.filter(r=>!isDecided(r)).map(r=>r.id)};
}
export function checkPair(readERP) {
  const sources=audit("business-reads");
  for (const name of ["business-reads","business-writes"]) {
    const remote=JSON.parse(readERP("server/services/hmdConnector/"+name+".json"));
    assert.deepEqual(remote,audit(name),name+" differs from ERP");
  }
  assert.equal(blob(readERP("server/services/hmdConnector/businessReadQueries.ts")),pins.query,"ERP query review required");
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
      if (!blobs.has(path)) blobs.set(path,blob(readERP(path)));
      const expected=expectedSource(id,path,blobSha);
      if (blobs.get(path)!==expected) changed.push({id,path,expected,actual:blobs.get(path)});
    }
  }
  const holds = rows.filter(r=>!bound.has(r.id));
  assert(holds.every(r=>r.blocker && !r.enabled && r.candidates.length===0));
  const {excluded,pending} = splitHolds(holds);
  return {bindings:bound.size, sources:blobs.size, changed, excluded, pending};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assert(process.argv.length===3,"Pass a clean ERP source directory with original LF line endings");
  const report=checkPair(path=>readFileSync(join(process.argv[2],path)));
  console.log(JSON.stringify(report,null,2));
  if (report.changed.length || report.pending.length) process.exitCode=1;
}
