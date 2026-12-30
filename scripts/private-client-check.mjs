import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

// Only public discovery and an unauthenticated challenge. Never accept tokens.
export async function checkDiscovery(endpoint, request = fetch) {
  const { origin, protocol } = new URL(endpoint);
  assert.ok(
    protocol === "https:" && endpoint === origin + "/mcp",
    "Expected a bare HTTPS /mcp URL",
  );
  const resourcePath = "/.well-known/oauth-protected-resource/mcp";
  const get = (path) =>
    request(origin + path, {
      redirect: "error",
      credentials: "omit",
      signal: AbortSignal.timeout(10000),
    });
  const metadata = async (path) => {
    const response = await get(path);
    assert.equal(response.status, 200);
    const value = await response.json();
    assert.ok(value.scopes_supported?.includes("hmd:access"));
    return value;
  };
  const resource = await metadata(resourcePath);
  assert.equal(resource.resource, endpoint);
  assert.deepEqual(resource.authorization_servers, [origin]);
  assert.deepEqual(resource.bearer_methods_supported, ["header"]);
  const auth = await metadata("/.well-known/oauth-authorization-server");
  assert.equal(auth.issuer, origin);
  for (const [name, route] of [
    ["authorization", "authorize"],
    ["token", "token"],
    ["revocation", "revoke"],
  ])
    assert.equal(auth[name + "_endpoint"], origin + "/oauth/" + route);
  assert.deepEqual(auth.code_challenge_methods_supported, ["S256"]);
  assert.deepEqual(auth.response_types_supported, ["code"]);
  assert.deepEqual(auth.grant_types_supported, [
    "authorization_code",
    "refresh_token",
  ]);
  const challenge = await get("/mcp");
  assert.equal(challenge.status, 401);
  assert.equal(
    challenge.headers.get("www-authenticate"),
    'Bearer resource_metadata="' +
      origin +
      resourcePath +
      '", scope="hmd:access"',
  );
  return { discovery: "passed", installationVerified: false };
}

// Use each client's independently authenticated session and reviewed grant list.
export async function checkTools(client, expected) {
  assert.ok(
    expected.length &&
      new Set(expected.map((t) => t.name)).size === expected.length,
  );
  const remaining = new Map(expected.map((t) => [t.name, t.readOnly]));
  const seen = new Set();
  let cursor;
  do {
    assert.ok(
      !seen.has(cursor) && seen.size < 100,
      "Repeated or excessive pagination",
    );
    seen.add(cursor);
    const page = await client.listTools(cursor ? { cursor } : {});
    assert.ok(Array.isArray(page.tools));
    for (const tool of page.tools) {
      const read = remaining.get(tool.name);
      assert.ok(
        typeof read === "boolean" && remaining.delete(tool.name),
        "Unexpected or duplicate tool",
      );
      assert.equal(tool.annotations?.readOnlyHint, read);
      assert.equal(tool.annotations?.destructiveHint, !read);
      assert.equal(tool.annotations?.openWorldHint, false);
      assert.equal(tool.inputSchema?.type, "object");
      assert.equal(tool.inputSchema.additionalProperties, false);
      const required = tool.inputSchema.required;
      assert.ok(
        Array.isArray(required) &&
          required.includes("companyId") &&
          required.includes("input"),
      );
      assert.equal(required.includes("idempotencyKey"), !read);
      const approval = tool.name.endsWith("_execute");
      if (approval || tool.name.endsWith("_prepare")) {
        assert.equal(read, false);
        assert.equal(
          tool.inputSchema.required.includes("approvalId"),
          approval,
        );
      }
    }
    cursor = page.nextCursor;
    assert.ok(
      cursor === undefined || (typeof cursor === "string" && cursor.length > 0),
    );
  } while (cursor);
  assert.equal(remaining.size, 0, "Missing authorized tools");
  return { tools: expected.length };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    console.log(await checkDiscovery(process.argv[2]));
  } catch {
    console.error(
      "Private MCP discovery failed. Check issuer, OAuth metadata and challenge.",
    );
    process.exitCode = 1;
  }
}
