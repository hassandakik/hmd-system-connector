import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { actionReview } from "./action-review.mjs";

const inventory = JSON.parse(readFileSync(new URL("../audit/routes.json", import.meta.url)));
const endpoints = new Map();
function bind(pages, actions) {
  for (const page of pages.split(" ")) {
    for (const [action, path] of Object.entries(actions)) {
      const key = page + ":" + action;
      assert(!endpoints.has(key), key);
      endpoints.set(key, path.split("|").map(value => value.replace(" ", " /api/")));
    }
  }
}

bind("erp.accounts", {create:"POST ledger-accounts",delete:"DELETE ledger-accounts/:id"});
bind("erp.parties", {create:"POST customers",edit:"PUT customers/:id"});
bind("erp.suppliers.edit", {edit:"PATCH suppliers/:id"});
bind("erp.purchase-orders.edit",{edit:"PATCH purchase-orders/:id",delete:"DELETE purchase-orders/:id"});
bind("erp.stock",{create:"POST stock-items",delete:"DELETE stock-items/:id"});
bind("erp.stock.import",{import:"POST stock-items/import"});
bind("erp.containers",{create:"POST containers",delete:"DELETE containers/:id"});
bind("erp.containers.detail",{delete:"DELETE containers/:id"});
bind("erp.accounting.create",{create:"POST vouchers/with-entries"});
const voucherChanges={edit:"PATCH vouchers/:id/journal|PATCH vouchers/:id/payment-receipt|PATCH vouchers/:id/transfer",delete:"DELETE vouchers/:id"};
bind("erp.vouchers.edit",voucherChanges);
bind("erp.vouchers.create erp.daybook",{...voucherChanges,finalize:"POST vouchers/:id/finalize"});
bind("erp.vouchers.optional",{finalize:"POST vouchers/:id/finalize",delete:"DELETE vouchers/:id"});
for(const area of ["erp","factory"]) {
  const units=area+"/rental/units";
  bind(area+".rentals",{view:"GET "+units,create:"POST "+units,edit:"PATCH "+units+"/:id",delete:"DELETE "+units+"/:id"});
}
bind("properties.rentals",{create:"POST properties/rental/contracts"});
bind("retail.products",{create:"POST retail/products"});
bind("factory.workers",{create:"POST factory/workers",delete:"DELETE factory/workers/:id"});
bind("factory.inventory",{create:"POST factory/raw-stock/opening-balance|POST factory/raw-stock/adjustment",delete:"DELETE factory/raw-stock/opening-balance/:id|DELETE factory/raw-stock/adjustments/:id"});
bind("factory.bales",{edit:"PATCH factory/bales/:id/weight|PATCH factory/bales/:id/assign-worker",delete:"DELETE factory/bales/:id"});
bind("factory.mixing",{view:"GET factory/mix-batches",create:"POST factory/mix-batches",edit:"PATCH factory/mix-batches/:id"});
bind("factory.containers",{view:"GET factory/containers",create:"POST factory/containers",edit:"PATCH factory/containers/:id",delete:"DELETE factory/containers/:id",reverse:"POST factory/containers/:id/reverse-offload"});
bind("factory.containers.new",{create:"POST factory/containers"});
bind("factory.payroll",{create:"POST factory/payroll/generate",edit:"PATCH factory/payroll/:id",export:"POST factory/payroll/export-excel|POST factory/payroll/export-pdf"});
bind("factory.daybook",{view:"GET factory/daybook"});
bind("factory.stock-allocation",{edit:"PATCH factory/customer-orders/:id/link-proforma",delete:"DELETE factory/customer-orders/:id"});
bind("factory.invoicing",{export:"GET factory/customer-orders/:id/export-excel|GET factory/customer-orders/:id/export-pdf"});

bind("erp.suppliers.proformas",{create:"POST suppliers/:supplierId/proformas",edit:"PATCH suppliers/:supplierId/proformas/:proformaId|POST suppliers/:supplierId/proformas/:proformaId/lines"});
bind("erp.sales.pos-import",{import:"POST pos-import/parse|POST pos-import/validate|POST pos-import/import"});
bind("erp.stock-transfers.create",{approve:"POST stock-transfers/:id/approve"});
bind("factory.bales.relabel",{edit:"POST factory/bales/relabel/validate|POST factory/bales/relabel/apply"});
bind("factory.stock-allocation.proforma-edit",{edit:"PUT factory/customer-proformas/:id|PUT factory/customer-proformas/:id/replace-lines"});
const loads="factory/customer-orders/:id/loading-dispatches";
bind("factory.loading",{view:"GET "+loads,create:"POST "+loads,edit:"PUT "+loads+"/:dispatchId/allocations",finalize:"POST "+loads+"/:dispatchId/close"});
bind("factory.loading.scan",{view:"GET "+loads+"/:dispatchId/scans",create:"POST "+loads+"/:dispatchId/scans",edit:"POST "+loads+"/:dispatchId/scans/:scanId/remove"});

// Shared voucher screens use the same ERP routes, but distinct company grants.
const voucherView="GET vouchers/:id/view-entries";
const voucherPost="POST vouchers/with-entries";
const inverse="POST vouchers/:voucherId/exact-reversal";
const finalize="POST vouchers/:id/finalize";
bind("factory.vouchers.create",{view:"GET accounts/voucher-sidebar",create:voucherPost,...voucherChanges,finalize,reverse:inverse});
bind("factory.vouchers.edit",{view:voucherView,...voucherChanges,reverse:inverse});
bind("factory.vouchers.detail",{view:voucherView});
bind("factory.accounting",{view:"GET ledger-accounts",create:"POST ledger-accounts",edit:"PUT ledger-accounts/:id",delete:"DELETE ledger-accounts/:id"});
bind("factory.accounting.create",{view:"GET accounts/voucher-sidebar",create:voucherPost});
bind("factory.daybook",{create:voucherPost,edit:"PUT factory/daybook/:entryId",delete:"DELETE factory/daybook/entry/:id",void:"DELETE factory/daybook/entry/:id/void",reverse:inverse,finalize});
bind("properties.accounts",{edit:"PUT ledger-accounts/:id",delete:"DELETE ledger-accounts/:id"});
bind("properties.vouchers.edit",voucherChanges);
bind("properties.vouchers.create properties.daybook",{...voucherChanges,finalize});
bind("properties.dashboard",{view:"GET properties/rental/reconciliation|GET properties/rental/payments"});
bind("erp.sales.item-replacement",{edit:"POST pos/item-replacements"});
bind("erp.sales.pos-edit",{edit:"PUT vouchers/:id/sales"});
bind("erp.reports.analytics",{view:"GET reports/sales|GET reports/ratios"});
bind("erp.reports.financial-overview",{view:"GET reports/profit-loss|GET reports/balance-sheet"});
for(const area of ["erp","factory"])bind(area+".rentals",{export:"GET "+area+"/rental/units/:id/statement/export"});
bind("factory.invoicing",{edit:"PATCH factory/customer-orders/:id/date",delete:"DELETE factory/customer-orders/:id",approve:"POST factory/customer-orders/:id/verify",reverse:"POST factory/customer-orders/:id/unfinalize",void:"POST factory/customer-orders/:id/cancel"});
bind("factory.sales.verify",{approve:"POST factory/customer-orders/:id/verify"});
bind("factory.production.pressing",{edit:"PUT factory/pressing-machines/report/hourly-targets"});
bind("factory.containers.new",{view:"GET factory/containers/account-options"});
bind("factory.reports",{view:"GET factory/production-summary"});
bind("erp.stock.closing-summary",{edit:"POST reports/carryforward-closing-stock"});
bind("erp.containers.detail",{create:"POST containers/:containerId/loaded-items"});
bind("erp.sales.tools",{edit:"PUT vouchers/:id/sales",approve:"POST stock-transfers/:id/approve"});
bind("factory.import",{import:"POST factory/import/raw-stock|POST factory/import/opening-raw-stock"});
bind("factory.containers",{approve:"PATCH factory/containers/:id/confirm-duty"});
// These GETs are export source data only. Never equate list access with export permission.
const exportSources={
  "erp.payroll":"GET payroll/runs",
  "factory.inventory":"GET factory/raw-stock",
  "factory.production.reports":"GET factory/production-summary",
  "factory.workers":"GET factory/workers",
  "factory.accounting":"GET ledger-accounts",
  "factory.vouchers.create":voucherView,
  "factory.vouchers.detail":voucherView,
  "factory.daybook":"GET factory/daybook",
  "factory.reports":"GET factory/production-summary",
  "retail.products":"GET retail/products",
  "properties.dashboard":"GET properties/rental/reconciliation",
};
for(const [page,source] of Object.entries(exportSources)) bind(page,{export:source});
bind("erp.containers.git",{create:"POST git/containers/import-excel"});
bind("pos.role-workspace",{approve:"POST pos-transfer-approval/destination/:destinationId/approve-send"});

// A missing operation is never implemented by substituting an adjacent lifecycle step.
const blocked=new Map();
function block(pages,verb,reason) {
  for(const page of pages.split(" ")) blocked.set(page+":"+verb,reason);
}
const vouchers="erp.vouchers.create erp.daybook factory.vouchers.create properties.daybook properties.vouchers.create";
block(vouchers+" erp.vouchers.optional factory.daybook","approve","approval_record_is_not_voucher_approval");
block(vouchers+" erp.sales.pos-edit","void","no_distinct_voucher_void");
block("erp.containers erp.containers.detail erp.containers.verification","approve","loaded_item_changes_do_not_approve_container");
block("erp.containers erp.containers.detail factory.containers","void","offload_reversal_is_not_container_void");
block("erp.containers.git","delete","undo_import_is_not_individual_delete");
block("erp.transporter-statement","create","due_date_update_cannot_create_statement_entry");
block("erp.transporter-statement","delete","due_date_update_cannot_delete_statement_entry");
block("erp.payroll","approve","payroll_run_creation_is_not_approval");
block("factory.containers","finalize","offload_is_not_generic_finalization");
block("retail.products","delete","deactivation_is_not_deletion");
block("properties.rentals","delete","end_contract_is_not_deletion");
// Only resolve evidence. A service binding must separately implement every guard.
export function businessRoutes(routes=inventory) {
  const all=actionReview().rows;
  const business=all.filter(row=>row.status!=="excluded");
  assert.equal(business.length,163);
  for(const key of endpoints.keys()) assert(business.some(row=>row.id===key),key);
  return business.map(({id,permission})=>{
    const candidates=(endpoints.get(id)??[]).flatMap(signature=>{
      const hits=routes.filter(r=>r.id.replace(/#\d+$/,"")===signature);
      assert(hits.length>0,signature);
      for(const r of hits) {
        assert(r.registered && r.accessRule && r.guardComparison==="match",r.id);
        assert(r.auth==="session" && ["active-company","pinned-company"].includes(r.companyScope),r.id);
        assert.equal(r.enabled,false);
      }
      return hits.map(r=>({routeId:r.id,companyScope:r.companyScope,features:r.permissions}));
    });
    const blocker=blocked.get(id)??null;
    assert.equal(Boolean(blocker),candidates.length===0,id);
    const kind=blocker?"unbound":Object.hasOwn(exportSources,id.split(":")[0])&&id.endsWith(":export")?"export_source":"route_candidate";
    return {id,permission,kind,blocker,candidates,enabled:false};
  });
}
export function accessDigest(live) {
  const rows=businessRoutes();
  const ids=new Set();
  const reviewed=[];
  for(const {candidates} of rows) for(const {routeId,companyScope,features} of candidates) {
    if(ids.has(routeId)) continue;
    ids.add(routeId);
    const match=live.filter(r=>r.id===routeId);
    assert.equal(match.length,1,routeId);
    const [r]=match;
    assert.equal(r.auth,"session",routeId);
    assert.equal(r.companyScope,companyScope,routeId);
    assert.deepEqual(r.permission==="none"?[]:r.permission,features,routeId);
    reviewed.push(r);
  }
  const signature=id=>id.replace(/#\d+$/,"");
  const signatures=new Set([...ids].map(signature));
  for(const {id} of live) if(signatures.has(signature(id))) assert(ids.has(id),id);
  return createHash("sha256").update(JSON.stringify(reviewed)).digest("hex");
}
export function verifyBusinessRoutes(live) {
  const evidence=JSON.parse(readFileSync(new URL("../audit/business-routes.json",import.meta.url)));
  assert.deepEqual(evidence.rows,businessRoutes());
  assert.equal(accessDigest(live),evidence.accessDigest,"Business route guard drift");
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  verifyBusinessRoutes(JSON.parse(readFileSync(process.argv[2])).routes);
}
