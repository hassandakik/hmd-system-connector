import test from "node:test";
import assert from "node:assert/strict";
import writes from "../audit/business-writes.json" with {type:"json"};
import routes from "../audit/business-routes.json" with {type:"json"};

test("isolated ledger actions use the exact page grant and route features", () => {
  const seen = new Set();
  for (const b of writes) {
    const id = b.resource+":"+b.action;
    assert(!seen.has(id));
    seen.add(id);
    const row = routes.rows.find(r => r.id === id);
    assert.equal(row.kind,"route_candidate");
    assert.equal(row.permission,b.permission+":"+b.action);
    const route = row.candidates.find(c => c.routeId === b.routeId);
    assert(route.features.every(f => b.features.includes(typeof f==="string"?f:f.key)));
    if(b.resource==="pos.role-workspace"){assert.equal(b.permission,"retail.pos");assert.equal(b.action,"approve");assert.equal(b.routeId,"POST /api/pos-transfer-approval/destination/:destinationId/approve-send#1");continue;}
    if(b.resource==="erp.suppliers.proformas"){assert(b.features.includes("page_suppliers"));continue;}
    if(b.resource==="erp.stock"||b.resource==="erp.stock.import"){assert.equal(b.permission,"erp.stock_items");assert(b.features.includes("page_stock_items"));continue;}
    if(b.routeId.includes("/api/factory/daybook/")){assert.equal(b.permission,"factory.accounting");assert(b.features.includes("page_accounts"));continue;}
    if(b.resource==="factory.containers"||b.resource==="factory.containers.new"){assert.equal(b.permission,"factory.containers");assert(b.features.includes("mod_factory"));continue;}
    if(b.routeId==="POST /api/stock-transfers/:id/approve#1"){assert.equal(b.action,"approve");assert(b.features.includes("act_transfer_stock"));continue;}
    if(b.resource==="erp.containers.detail"&&b.action==="create"){assert.equal(b.permission,"erp.containers");assert(b.routeId.endsWith("/loaded-items#1"));continue;}
    if(b.resource==="erp.containers"||b.routeId==="DELETE /api/containers/:id#1"){assert.equal(b.permission,"erp.containers");continue;}
    if(b.routeId==="DELETE /api/purchase-orders/:id#1"){assert.equal(b.permission,"erp.purchase_orders");continue;}
    if(b.resource==="factory.inventory"||b.resource==="factory.import"){assert.equal(b.permission,"factory.raw_stock");assert(b.features.includes("mod_factory"));continue;}
    if(b.resource==="factory.mixing"){assert.equal(b.permission,"factory.mix_batches");assert(b.features.includes("mod_factory"));continue;}
    if(b.resource==="factory.invoicing"&&["void","reverse"].includes(b.action)){assert.equal(b.permission,"factory.customer_orders");assert(b.routeId.endsWith(b.action==="void"?"/cancel#1":"/unfinalize#1"));continue;}
    if(b.resource==="factory.payroll"){assert.equal(b.permission,"factory.payroll");assert(b.routeId.includes("/factory/payroll/"));continue;}
    if(b.resource==="factory.bales.relabel"){assert.equal(b.permission,"factory.bales");assert(b.routeId.endsWith("/relabel/apply#1"));continue;}
    if(b.resource==="retail.products"){assert.equal(b.permission,"retail.stock_items");continue;}
    if(b.resource==="factory.bales"){assert.equal(b.permission,"factory.bales");assert(["delete","edit"].includes(b.action));continue;}
    if(b.resource==="factory.stock-allocation.proforma-edit"){assert.equal(b.permission,"factory.customer_orders");assert.equal(b.action,"edit");continue;}
    if(b.routeId.endsWith("/link-proforma#1")){assert.equal(b.permission,"factory.customer_orders");assert.equal(b.action,"edit");continue;}
    if(b.resource==="factory.loading"||b.resource==="factory.loading.scan"){assert.equal(b.permission,"factory.containers");continue;}
    if(b.resource==="factory.workers"){assert.equal(b.permission,"factory.employees");continue;}
    if(b.resource==="factory.production.pressing"){assert.equal(b.action,"edit");continue;}
    if(b.routeId==="DELETE /api/factory/customer-orders/:id#1"){assert.equal(b.action,"delete");continue;}
    if(b.resource==="factory.invoicing"&&b.action==="edit"){assert.equal(b.routeId,"PATCH /api/factory/customer-orders/:id/date#1");continue;}
    if(b.action==="approve"){assert.equal(b.routeId,"POST /api/factory/customer-orders/:id/verify#1");continue;}
    if(b.resource==="erp.parties"||b.resource==="erp.suppliers.edit"){assert(b.features.includes(b.resource==="erp.parties"?"page_customers":"page_suppliers"));continue;}
    if(b.resource==="erp.containers.git"){assert.equal(b.permission,"erp.containers");assert(b.features.includes("act_import_data"));continue;}
    if(b.routeId==="PATCH /api/purchase-orders/:id#1"){assert.equal(b.permission,"erp.purchase_orders");continue;}
    if(b.resource.startsWith("erp.sales.")&&["edit","import"].includes(b.action)){assert.equal(b.permission,"erp.sales");assert(b.features.includes("mod_pos"));continue;}
    if(b.resource==="erp.stock.closing-summary"){assert.equal(b.permission,"erp.inventory");continue;}
    if(b.resource==="properties.rentals"){assert.equal(b.permission,"properties.contracts");continue;}
    if(b.resource.endsWith(".rentals")){assert.equal(b.permission,"properties.units");assert(b.routeId.includes("/rental/units"));continue;}
    if(b.routeId.startsWith("PATCH /api/vouchers/")){assert.equal(b.action,"edit"); continue;}
    if(b.routeId.startsWith("DELETE /api/vouchers/")){assert.equal(b.action,"delete"); continue;}
    if(b.routeId==="POST /api/vouchers/with-entries#1"){assert.equal(b.action,"create"); continue;}
    if(b.action==="finalize"){assert.equal(b.routeId,"POST /api/vouchers/:id/finalize#1"); continue;}
    if(b.action==="reverse"){assert.equal(b.routeId,"POST /api/vouchers/:voucherId/exact-reversal#1"); continue;}
    assert(b.features.includes("page_accounts"));
    assert.match(b.routeId,/^(POST|PUT|DELETE) \/api\/ledger-accounts(\/:id)?#1$/);
  }
  assert.equal(seen.size,105);
});

import reads from "../audit/business-reads.json" with {type:"json"};
test("all 137 mapped business actions have exactly one isolated binding and the 26 holds have none",()=>{
  const ids=[...writes.map(b=>b.resource+":"+b.action),...reads.map(b=>b.pageId+":"+b.action)];
  const mapped=routes.rows.filter(r=>r.candidates.length).map(r=>r.id);
  const held=routes.rows.filter(r=>!r.candidates.length);
  assert.equal(held.length,26);
  assert.equal(new Set(ids).size,137);
  assert.deepEqual(ids.sort(),mapped.sort());
  assert(held.every(r=>r.enabled===false&&!ids.includes(r.id)));
});
