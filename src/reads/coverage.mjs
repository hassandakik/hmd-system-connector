import manifest from "../../audit/phase5-read-coverage.json" with { type: "json" };
import { mcpFreeze } from "../mcp/common.mjs";
const coverage=mcpFreeze(manifest);
const pageActions=new Map(coverage.pageReads.map(row=>[row.id,row]));
const routeIds=new Set(coverage.authenticatedRouteIds);
const readCoverage=Object.freeze({
 erpCommit:coverage.erpCommit,
 summary:coverage.summary,
 find(pageId,action){return pageActions.get(pageId+":"+action)??null},
 hasRoute(routeId){return routeIds.has(routeId)}
});
export { readCoverage };
