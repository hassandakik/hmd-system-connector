import { specs as factory } from "../src/factory/contracts.mjs";
import { specs as remaining } from "../src/remaining/contracts.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const read = name => readFileSync(new URL("../audit/" + name + ".json", import.meta.url));
const reads = read("isolated-erp-reads");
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
    erpReadsSha256: createHash("sha256").update(reads).digest("hex"),
    operationPolicySha256: createHash("sha256").update(policy).digest("hex"),
    // Each entry is [page action, ERP permission, direct invocation decision].
    entries: rows.map(({ id, resource, action }) => [id, resource + ":" + action, "deny"])
  };
}

export function validateReads(contracts, operations) {
  const coverage = JSON.parse(read("phase5-read-coverage"));
  const routes = new Map(JSON.parse(read("routes")).map(r => [r.id, r]));
  assert.equal(contracts.erpCommit, coverage.erpCommit);
  assert.equal(contracts.productionEnabled, false);
  assert(contracts.pairedSources.length > 0);
  for (const f of contracts.pairedSources) {
    assert(/^(?:server\/[A-Za-z0-9/-]+|tests\/[A-Za-z0-9/-]+(?:\.(?:database\.)?test)?)\.ts$/.test(f.path));
    assert(/^[a-f0-9]{40}$/.test(f.blobSha));
  }
  // A narrower detail query must retain all of its parent page's gates.
  const details = new Map([
    ["item_inventory", ["inventory", "stockItemId"]],
    ["sale_lines", ["sales", "voucherId"]],
    ["transfer_lines", ["transfers", "transferId"]],
    ["adjustment_lines", ["adjustments", "adjustmentId"]],
    ["supplier_orders", ["purchases", "supplierId"]],
    ["container_lines", ["purchase_lines", "containerId"]],
    ["item_purchases", ["purchase_lines", "stockItemId"]],
    ["item_sales", ["sale_lines", "stockItemId"]],
    ["item_transfers", ["transfer_lines", "stockItemId"]],
    ["item_adjustments", ["adjustment_lines", "stockItemId"]],
  ]);
  const registered = new Map(operations.filter(r => r.id.startsWith("phase5.")).map(r => [r.id, r]));
  for (const b of contracts.bindings) {
    const id = "phase5." + b.name;
    const r = registered.get(id);
    assert(r && registered.delete(id), id);
    if (["stock_groups","group_articles","item_aliases"].includes(b.key)) {
      const base = contracts.bindings.find(v => v.key === (b.key==="item_aliases"?"aliases":"stock") && v.action===b.action);
      assert(base && base.pageId===b.pageId && base.features.every(k=>b.features.includes(k)) && b.features.includes("mod_inventory"),id);
      assert.equal(b.parent, {stock_groups:null,group_articles:"stockGroupId",item_aliases:"stockItemId"}[b.key]);
      assert.equal(b.routeId,b.key==="stock_groups"?"GET /api/stock-groups#1":base.routeId);
      assert.deepEqual(b.fields,b.key==="stock_groups"?["code","name"]:base.fields);
    }
    if (details.has(b.key)) {
      const [base, parent] = details.get(b.key);
      const header = contracts.bindings.find(v => v.key === base && v.action === b.action);
      assert(header && b.parent === parent && b.pageId === header.pageId && b.routeId === header.routeId, id);
      assert(header.features.every(k => b.features.includes(k)), id);
      assert(header.additionalResources.every(k => b.additionalResources.includes(k)), id);
      if (b.key !== "supplier_orders") {
        assert(b.features.includes("page_stock_items") && b.additionalResources.includes("erp.stock_items"), id);
        assert(b.fields.includes("stockItemId") && b.fields.includes("quantity"), id);
      }
    }
    const page = coverage.pageReads.find(p => p.pageId === b.pageId && p.action === b.action);
    assert(page && page.resource === r.resource && r.action === b.action && r.risk === "read", id);
    assert.equal(b.name, "hmd_erp_" + b.key + (b.action === "export" ? "_export" : ""));
    const route = routes.get(b.routeId);
    assert(route && route.guardComparison === "match" && coverage.authenticatedRouteIds.includes(route.id));
    assert(b.sourceFiles.length && b.sourceFiles.every(f =>
      /^shared\/schema\/[A-Za-z0-9/-]+\.ts$/.test(f.path) && /^[a-f0-9]{40}$/.test(f.blobSha)));
    assert(b.features.some(k => k.startsWith("page_")));
    assert(b.additionalResources.every(resource => pages.some(p => p.resource === resource)));
    assert(b.fields.length && new Set(b.fields).size === b.fields.length);
    if (b.action === "export") {
      const view = contracts.bindings.find(v => v.action === "view" && v.key === b.key);
      assert(view && b.features.includes("exp_excel") && view.features.every(k => b.features.includes(k)));
      for (const field of ["fields","pageId","additionalResources","parent","routeId","sourceFiles"]) {
        assert.deepEqual(b[field], view[field]);
      }
    }
  }
  assert.equal(registered.size, 0);
}

// The original attendance, Retail and draft adapters enforce page/assignment
// checks internally. Every new company-wide binding also has host feature gates.
const moduleGates = [
  [["mod_factory", "page_factory_production", "fld_cost_price", "tab_invoicing_proformas", "fld_proforma_price"], "proforma_read"],
  [["mod_factory", "page_factory_production", "fld_cost_price", "tab_invoicing_proformas", "fld_proforma_price"], "proforma_create"],
  [["mod_factory", "page_factory_production", "fld_cost_price"], "trip_invoice"],
  [["mod_properties"], "rental_position"],
  [["mod_properties"], "guarantee_receive"],
  [["mod_erp", "page_payroll"], "payroll_run"],
  [["mod_erp", "page_payroll"], "payroll_draft"],
  [["mod_settings", "page_settings"], "page_permissions"],

  [[], "attendance_read attendance_set retail_item retail_sale pos_draft stock_count draft_create draft_update draft_delete"],
  [["mod_factory","page_factory_production"], "production_read bale_read pressing_read dispatch_read production_end dispatch_ride pressing_confirm"],
  [["mod_factory","page_factory_production","act_bulk_operations"], "bale_batch_create"],
  [["mod_factory","page_factory_production","fld_cost_price"], "invoice_preview_read sacks_read sacks_move invoice_generate pressing_finalize"],
  [["mod_factory","page_payroll","tab_workers_payroll"], "bonus_read bonus_pay"],
  [["mod_properties"], "rental_unit rental_payment rental_note rental_receive rental_reverse"],
  [["mod_erp","page_payroll"], "employee employee_department"],
  [["mod_erp","page_customers"], "customer customer_retire"],
  [["mod_erp","page_suppliers"], "supplier supplier_retire"],
  [["mod_settings","page_settings"], "user_permissions permission_revoke company"],
  [["mod_pos","page_pos","fld_cost_price"], "retail_sale_post retail_return"],
  [["mod_pos","page_pos","fld_cost_price","act_bulk_operations"], "count_finalize"],
  [["mod_erp","mod_pos","page_pos","fld_cost_price"], "erp_pos_post"]
];

function validateModules(rules) {
  const gates = new Map(moduleGates.flatMap(([features, keys]) => keys.split(" ").map(k => [k, features])));
  const ids = new Set();
  for (const [prefix, specs] of [["phase9.factory.", factory], ["phase10.remaining.", remaining]]) {
    for (const [key, {kind, action, resource}] of Object.entries(specs)) {
      assert(gates.has(key), key);
      for (const suffix of kind === "sensitive" ? [".preview", ".post"] : [""]) {
        const id = prefix + key + suffix;
        ids.add(id);
        const rule = rules.get(id);
        assert(rule, id);
        assert.equal(rule.resource, resource, id);
        assert.equal(rule.action, suffix === ".preview" ? "view" : action, id);
        assert.equal(rule.risk, suffix === ".preview" ? "read" : kind, id);
        assert.equal(rule.requires, action, id);
        assert.deepEqual(rule.features ?? [], gates.get(key), id);
      }
    }
  }
  assert.equal(ids.size, 71);
  for (const id of rules.keys()) if (/^phase(9|10)\./.test(id)) assert(ids.has(id), id);
}

const reportScopes = {
  "phase11.report.hmd_report_intercompany_links": ["accounting.intercompany", "erp.accounts"],
  "phase11.report.hmd_report_manual_inputs": ["reports.builder", "erp.analytics"],
  "phase11.report.hmd_report_property_payments": ["properties.payments", "properties.payments"],
  "phase11.report.hmd_report_sp_offloads": ["purchasing.supplier_partner", "erp.containers"],
  "phase11.report.hmd_report_voucher_lines": ["accounting.entries", "erp.vouchers"],
  "phase11.report.hmd_report_fx_closing": ["accounting.fx", "erp.accounts"],
  "phase11.report.hmd_report_statement": ["accounting.statement", "erp.accounts"],
  "phase11.report.hmd_report_balances": ["accounting.balances", "erp.accounts"],
  "phase11.report.hmd_report_history": ["reports.builder", "erp.analytics"],
  "phase11.report.hmd_report_account_period": ["accounting.period_report", "erp.accounts"],
  "phase11.report.hmd_report_erp_logistics": ["logistics.erp", "erp.containers"],
  "phase11.report.hmd_report_sp_logistics": ["logistics.supplier_partner", "erp.containers"],
  "phase11.report.hmd_report_factory_tracker": ["factory.tracking", "factory.containers"],
  "phase11.report.hmd_report_agent_adjustments": ["inventory.agent_adjustments", "erp.containers"],
  "phase11.report.hmd_report_erp_containers": ["inventory.containers", "erp.containers"],
  "phase11.report.hmd_report_factory_containers": ["factory.containers", "factory.containers"],
  "phase11.report.hmd_report_sp_containers": ["purchasing.supplier_partner", "erp.containers"],
  "phase11.report.hmd_report_sp_prepayments": ["purchasing.supplier_partner", "erp.accounts"],
  "phase11.report.hmd_report_transporter_due": ["logistics.transporters", "erp.accounts"],
  "phase11.report.hmd_report_transporter_alloc": ["logistics.transporters", "erp.accounts"],
  "phase11.report.hmd_report_retail_sales": ["retail.sales", "retail.pos"],
  "phase11.report.hmd_report_property_contracts": ["properties.contracts", "properties.contracts"],
  "phase11.report.hmd_report_stock_items": ["inventory.items", "erp.stock_items"],
  "phase11.report.hmd_report_factory_bales": ["factory.bales", "factory.bales"]
};

export function validatePolicy({schemaVersion, productionEnabled, defaultDecision, operations}) {
  assert.equal(schemaVersion, 1);
  assert.equal(productionEnabled, false);
  assert.equal(defaultDecision, "deny");
  validateReads(JSON.parse(reads), operations);
  const rules = new Map(operations.map(r => [r.id, r]));
  assert.equal(rules.size, operations.length);
  validateModules(rules);
  for (const id of Object.keys(reportScopes)) assert(rules.has(id), id);
  const aliases = new Map([["erp.linked_receipts", "erp.containers"], ["erp.linked_purchase_orders", "erp.purchase_orders"]]);
  for (const r of operations) {
    assert(pages.some(p => p.resource === r.permission), r.id);
    if (r.id.startsWith("phase11.report.")) {
      assert.deepEqual([r.resource, r.permission], reportScopes[r.id], r.id);
      assert.equal(r.registration, "isolated");
      assert.equal(r.risk, "sensitive");
      assert.equal(r.requires, "export");
      assert.deepEqual(r.features, ["act_bulk_operations", "fld_cost_price", "exp_excel"]);
      assert.equal(r.action, "export");
      continue;
    }
    assert.equal(r.registration, "isolated");
    assert.equal(r.permission, aliases.get(r.resource) ?? r.resource);
    if (/^phase[678]\./.test(r.id)) {
      assert(r.features?.some(key => key.startsWith("page_")), r.id);
      assert(r.features.some(key => key.startsWith("mod_")), r.id);
      if (r.requires === "import") {
        assert(r.features.includes("act_import_data") && r.features.includes("act_bulk_operations"));
      }
      if (r.id.endsWith(".preview")) assert.deepEqual(r.features, rules.get(r.id.slice(0, -8) + ".post")?.features);
    }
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
      } else if (r.risk === "read") assert(r.action === "view" || (r.id.startsWith("phase5.") && r.action === "export"));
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
    assert(readFileSync(resolve(process.argv[2], "server/services/hmdConnector/hmd-isolated-erp-reads.json")).equals(reads), "ERP read contracts differ");
    const ids = JSON.parse(read("action-review")).rows.map(row=>row.id);
    const fixture = readFileSync(resolve(process.argv[2],"tests/helpers/deniedPageActions.ts"),"utf8");
    assert.deepEqual([...fixture.matchAll(/"([^"]+)"/g)].map(match=>match[1]), ids);
    const {bindings, pairedSources} = JSON.parse(reads);
    const business = read("business-reads");
    assert(readFileSync(resolve(process.argv[2], "server/services/hmdConnector/business-writes.json")).equals(read("business-writes")), "ERP business writes differ");
    assert(readFileSync(resolve(process.argv[2], "server/services/hmdConnector/business-reads.json")).equals(business), "ERP business reads differ");
    bindings.push(...JSON.parse(business));
    for (const {path, blobSha} of [...pairedSources, ...bindings.flatMap(b => b.sourceFiles)]) {
      const bytes = readFileSync(resolve(process.argv[2], path));
      const actual = createHash("sha1").update("blob " + bytes.length + "\0").update(bytes).digest("hex");
      assert.equal(actual, blobSha, "ERP source drift in " + path);
    }
    const copy = readFileSync(resolve(process.argv[2], "server/services/hmdConnector/hmd-isolated-operation-policy.json"));
    assert(copy.equals(policy), "ERP operation policy differs from the reviewed connector copy");
    assert.deepEqual(permissionMap(), JSON.parse(read("isolated-page-permissions")));
  } else {
    const {entries, ...header} = permissionMap();
    console.log(JSON.stringify(header, null, 2).slice(0, -2) + ',\n  "entries": [\n    ' +
      entries.map(entry => JSON.stringify(entry)).join(",\n    ") + "\n  ]\n}");
  }
}
