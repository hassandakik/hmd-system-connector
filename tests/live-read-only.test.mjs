import assert from "node:assert/strict";
import test from "node:test";
import { createIsolatedMcpHost, createLiveReadOnlyMcpHost } from "../src/mcp/index.mjs";
import { createNodeMcpHandler } from "../src/mcp/node-http.mjs";
import { createPhase5ReadLayer, readCoverage } from "../src/reads/index.mjs";
import { createSecurityKernel } from "../src/security/index.mjs";
import { createMcpFixture } from "./helpers/mcp-fixtures.mjs";

const LIVE = "live-read-only";
const COMPANIES = [{ companyId: 7, name: "Synthetic Trading" }];

/** The shared fixture, with its host replaced by a live one that holds the given tools. */
function live(tools, security = {}) {
  const f = createMcpFixture();
  const companies = [...COMPANIES];
  const config = { ...f.config, environment: LIVE, tools: tools ?? [f.defs[0]], security: { ...f.config.security, environment: LIVE, identity: { ...f.config.security.identity, listCompanies: () => companies }, ...security } };
  const host = createLiveReadOnlyMcpHost(config);
  return { ...f, config, host, companies, send: (path, options) => host.handle(f.makeRequest(path, options)) };
}

const form = (fields) => new URLSearchParams(fields).toString();
async function connect(f) {
  await f.enroll();
  const page = await f.send("/oauth/authorize", { query: form(f.authQuery()), browserContext: f.staffSession });
  const field = (name) => page.body.match(new RegExp(`name="${name}" value="([^"]+)"`))[1];
  const done = await f.send("/oauth/authorize", {
    method: "POST",
    body: form({ consent_id: field("consent_id"), csrf: field("csrf"), decision: "approve" }),
    headers: { origin: "https://preview.invalid" },
    browserContext: f.staffSession,
  });
  assert.equal(done.status, 303);
  const code = new URL(done.headers.location).searchParams.get("code");
  const query = f.authQuery();
  const tokens = await f.send("/oauth/token", {
    method: "POST",
    body: form({ grant_type: "authorization_code", client_id: query.client_id, code, redirect_uri: query.redirect_uri, code_verifier: f.verifier, resource: query.resource }),
  });
  assert.equal(tokens.status, 200);
  return { page, token: JSON.parse(tokens.body).access_token };
}
const rpc = async (f, token, method, params) => f.json(await f.send("/mcp", f.rpcOptions(token, method, params)));

test("a live host signs a person in, lists look-ups only and answers them", async () => {
  const f = live();
  const { page, token } = await connect(f);
  assert.match(page.body, /real company records/);
  assert.match(page.body, /sent to that AI service/);
  assert.doesNotMatch(page.body, /isolated/);
  for (const [asked, shown] of [["ar-LB,en;q=0.5", 'lang="ar" dir="rtl"'], ["fr", 'lang="fr" dir="ltr"'], ["de", 'lang="en" dir="ltr"']]) {
    const translated = await f.send("/oauth/authorize", { query: form(f.authQuery()), browserContext: f.staffSession, headers: { "accept-language": asked } });
    assert.ok(translated.body.includes(shown), asked);
  }
  const { tools } = (await rpc(f, token, "tools/list", {})).result;
  assert.deepEqual(tools.map((tool) => [tool.name, tool.annotations.readOnlyHint]), [["hmd_companies", true], ["hmd_preview_stock", true]]);
  const { result } = await rpc(f, token, "tools/call", { name: "hmd_preview_stock", arguments: f.stockArgs() });
  assert.equal(result.structuredContent.status, "read");
  const own = (await rpc(f, token, "tools/call", { name: "hmd_companies", arguments: {} })).result;
  assert.deepEqual(own.structuredContent, { status: "read", data: { companies: COMPANIES } });
  assert.equal((await rpc(f, token, "tools/call", { name: "hmd_companies", arguments: { companyId: 7 } })).error.code, -32602);
  const discovery = (await rpc(f, token, "server/discover", {})).result;
  assert.match(discovery.instructions, /look-up only/);
  assert.deepEqual([f.host.environment, f.host.productionEnabled], [LIVE, true]);
});

test("a live host refuses writes, approvals and exports when it starts", () => {
  const { defs } = createMcpFixture();
  const [read, draft, post] = defs;
  assert.throws(() => live([read, draft]), { code: "live_read_only" });
  assert.throws(() => live([read, post]), { code: "live_read_only" });
  const exported = { ...read, operation: { ...read.operation, action: "export" } };
  assert.throws(() => live([exported]), { code: "live_read_only" });
  assert.throws(() => live(undefined, { allowSelfApproval: true }), { code: "live_read_only" });
});

test("a live host must list companies, and never passes on more than their number and name", async () => {
  assert.throws(() => live(undefined, { identity: createMcpFixture().config.security.identity }));
  const f = live();
  const { token } = await connect(f);
  f.companies[0] = { ...COMPANIES[0], taxNumber: "synthetic-tax" };
  const refused = await f.send("/mcp", f.rpcOptions(token, "tools/call", { name: "hmd_companies", arguments: {} }));
  assert.equal(f.json(refused).result.isError, true);
  assert.doesNotMatch(refused.body, /synthetic-tax/);
});

test("a live kernel has no approval functions", () => {
  const f = live();
  const kernel = createSecurityKernel({ ...f.config.security, operations: [] });
  for (const name of ["requestApproval", "reviewApproval", "decideApproval"]) assert.equal(kernel[name], undefined);
  assert.deepEqual(Object.keys(f.host.admin), ["setEnrollment"]);
});

test("the switch and a removed person stop a live connection at once", async () => {
  const f = live();
  const { token } = await connect(f);
  const status = async () => (await f.send("/mcp", f.rpcOptions(token, "tools/list", {}))).status;
  assert.equal(await status(), 200);
  f.state.enabled = false;
  assert.equal(await status(), 503);
  f.state.enabled = true;
  assert.equal(await status(), 200);
  await f.enroll("staff", false);
  assert.equal(await status(), 401);
});

test("made-up credentials and a closed connector add nothing to the audit log", async () => {
  const f = live();
  const events = [];
  const { store } = f.config.security;
  const host = createLiveReadOnlyMcpHost({
    ...f.config,
    security: { ...f.config.security, store: { transaction: (work) => store.transaction((tx) => work({ ...tx, audit: (event) => { events.push(event); return tx.audit(event); } })) } },
  });
  const guess = async () => (await host.handle(f.makeRequest("/mcp", f.rpcOptions("x".repeat(43), "ping", {})))).status;
  const redeem = { grant_type: "refresh_token", client_id: f.authQuery().client_id, refresh_token: "x".repeat(43), resource: f.authQuery().resource };
  assert.equal(await guess(), 401);
  assert.equal((await host.handle(f.makeRequest("/oauth/token", { method: "POST", body: form(redeem) }))).status, 400);
  f.state.enabled = false;
  assert.equal(await guess(), 503);
  assert.deepEqual(events, []);
});

test("the two modes are never mixed and no other mode exists", () => {
  const f = createMcpFixture();
  assert.throws(() => createLiveReadOnlyMcpHost(f.config));
  assert.throws(() => createIsolatedMcpHost({ ...f.config, environment: LIVE, security: { ...f.config.security, environment: LIVE } }));
  assert.throws(() => createLiveReadOnlyMcpHost({ ...f.config, environment: LIVE }));
  for (const environment of ["production", "live", undefined])
    assert.throws(() => createSecurityKernel({ ...f.config.security, environment, operations: [] }), { code: "production_disabled" });
  assert.equal(typeof createNodeMcpHandler(live().host), "function");
  assert.throws(() => createNodeMcpHandler({ ...live().host, productionEnabled: false }));
  assert.throws(() => createNodeMcpHandler({ ...f.host, productionEnabled: true }));
});

test("the live read layer accepts views and refuses exports", () => {
  const schema = { type: "object", properties: {}, required: [], additionalProperties: false };
  const binding = (action) => ({
    name: "hmd_test_" + action, description: "Synthetic page", pageId: "erp.stock", action,
    review: { reviewId: "synthetic-1", erpCommit: readCoverage.erpCommit, sourceFiles: [{ path: "server/example.ts", blobSha: "a".repeat(40) }], routeIds: ["GET /api/stock-items#1"], serviceContract: "Synthetic", scopeContract: "Synthetic" },
    filtersSchema: schema, rowSchema: schema, readPage: async () => ({}), authorizeRow: async () => true,
  });
  const layer = (bindings, productionEnabled = true) =>
    createPhase5ReadLayer({ environment: LIVE, productionEnabled, erpCommit: readCoverage.erpCommit, bindings, canonicalServices: { projectAuthorizedRead: () => null } });
  assert.equal(layer([binding("view")]).productionEnabled, true);
  assert.throws(() => layer([binding("export")]), { code: "live_read_only" });
  assert.throws(() => layer([binding("view")], false));
});
