import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { reviewCoverage } from "./coverage-review.mjs";

const read = name => JSON.parse(readFileSync(new URL("../audit/"+name+".json",import.meta.url)));
export function actionReview() {
  const { pageActions, routeRecords } = read("operations");
  const pages = new Map(read("catalog").pages.map(p=>[p.id,p]));
  const actions = new Map(pageActions.map(a=>[a.id,a]));
  const routes = new Map(routeRecords.map(r=>[r.routeId,r]));
  const signatures = read("reviewed-page-actions");
  const rows = reviewCoverage().rows.filter(row=>!row.sharedPrerequisites.length).map(row=>{
    const a = actions.get(row.id), page = pages.get(a.pageId);
    assert.equal(row.permission,a.resource+":"+a.action);
    assert.equal(a.enabled,false);
    assert.equal(page.resource,a.resource);
    assert.ok(page.actions.includes(a.action));
    assert.equal(row.explicitReads.length,0);
    const excluded = a.resource==="system.maintenance" || a.action==="repair";
    const candidates = a.candidateRouteIds.map(id=>{
      const r = routes.get(id);
      assert.equal(r.resource,a.resource);
      assert.equal(r.action,a.action);
      assert.equal(r.enabled,false);
      return id.replace(/#\d+$/,"");
    });
    const selections = signatures.filter(s=>s.resource===a.resource && s.action===a.action && candidates.includes(s.signature));
    const exact = selections.filter(s=>page.paths.includes(s.page));
    const status = excluded ? "excluded" : exact.length ? "page_and_route_match" :
      selections.length ? "different_page" : candidates.length ? "permission_only" : "no_route";
    return {id:a.id,permission:row.permission,paths:page.paths,status,
      reviewed:exact.map(s=>s.signature),enabled:false};
  });
  return {productionEnabled:false,rows};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(actionReview(),null,2));
