import assert from "node:assert/strict";
import test from "node:test";
import { createNodeSecurityCrypto } from "../src/security/node-crypto.mjs";
import { runFocusedTests } from "./helpers/security-fixtures.mjs";
import { runAdapterTests } from "./helpers/security-adapter-fixtures.mjs";

test("Node cryptographic adapter: RFC 7636 S256 known-answer vector, entropy shape and equality", () => {
  const crypto = createNodeSecurityCrypto();
  assert.equal(crypto.sha256("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  const tokens = Array.from({length: 128}, () => crypto.randomToken());
  assert.equal(new Set(tokens).size, tokens.length);
  assert.ok(tokens.every(t => /^[A-Za-z0-9_-]{43}$/.test(t)));
  assert.equal(crypto.equal(tokens[0], tokens[0]), true);
  assert.equal(crypto.equal(tokens[0], tokens[1]), false);
  assert.equal(crypto.equal("x", "xx"), false);
});
test("security kernel: focused behavior with real Node cryptography", async (t) => {
  const observed=[];
  const passed=await runFocusedTests(createNodeSecurityCrypto(),(name,ok)=>observed.push([name,ok]));
  for(const [name,ok] of observed)await t.test(name,()=>assert.equal(ok,true));
  assert.equal(passed,29);
});
test("security adapters: mocked PostgreSQL transactions and canonical ERP checks", async(t)=>{
  const result=await runAdapterTests();
  for(const name of result.names)await t.test(name,()=>assert.ok(true));
  assert.equal(result.passed,9);
});

import { runProofTests } from "./helpers/security-proof-fixtures.mjs";
test("browser session proof lifecycle", async(t)=>{ const result=await runProofTests(); for(const name of result.names)await t.test(name,()=>assert.ok(true)); assert.equal(result.passed,7); });
