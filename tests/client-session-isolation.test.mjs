import assert from "node:assert/strict";
import test from "node:test";
import {createFixture} from "./helpers/security-fixtures.mjs";
import {createNodeSecurityCrypto} from "../src/security/node-crypto.mjs";

test("two independent client sessions survive access expiry and isolate refresh replay", async () => {
  const f = createFixture(createNodeSecurityCrypto());
  const first = await f.login();
  const second = await f.kernel.exchangeCode((await f.grant("client-two")).exchange);
  const rotate = (clientId, pair) => f.kernel.refresh({
    clientId, refreshToken: pair.refreshToken, resource: f.config.resource
  });
  f.state.now += 300001;
  for (const pair of [first, second]) {
    await assert.rejects(f.kernel.inspect(pair.accessToken), {code:"invalid_token"});
  }
  await assert.rejects(rotate("client-two", first), {code:"invalid_grant"});
  const a = await rotate("client-one", first);
  const b = await rotate("client-two", second);
  await assert.rejects(rotate("client-one", first), {code:"invalid_grant"});
  await assert.rejects(f.kernel.inspect(a.accessToken), {code:"invalid_token"});
  assert.equal((await f.kernel.inspect(b.accessToken)).employeeId, "worker");
  const next = await rotate("client-two", b);
  await f.kernel.revoke({clientId:"client-two", token:next.refreshToken});
  await assert.rejects(f.kernel.inspect(next.accessToken), {code:"invalid_token"});
  await assert.rejects(rotate("client-two", next), {code:"invalid_token"});
});
