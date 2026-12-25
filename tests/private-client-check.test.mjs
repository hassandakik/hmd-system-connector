import test from "node:test";
import assert from "node:assert/strict";
import { createOAuthHttp } from "../src/mcp/oauth-http.mjs";
import { buildMcpRegistry } from "../src/mcp/registry.mjs";
import {
  checkDiscovery,
  checkTools,
} from "../scripts/private-client-check.mjs";

const issuer = "https://staging.invalid",
  resource = issuer + "/mcp";
const oauth = createOAuthHttp({
  issuer,
  resource,
  clients: [],
  browser: { beginConsent() {}, finishConsent() {} },
  urls: { validateRedirect() {}, redirectWith() {} },
});
async function metadata(url, options) {
  assert.equal(options.redirect, "error");
  assert.equal(options.credentials, "omit");
  if (url === resource)
    return new Response(null, {
      status: 401,
      headers: { "www-authenticate": oauth.challenge },
    });
  const { body, status } = await oauth.route({
    path: new URL(url).pathname,
    method: "GET",
  });
  return Response.json(body, { status });
}
test("host discovery identifies the exact protected resource without asserting installation", async () => {
  assert.deepEqual(await checkDiscovery(resource, metadata), {
    discovery: "passed",
    installationVerified: false,
  });
  await assert.rejects(checkDiscovery(resource + "?token=bad", metadata));
  await assert.rejects(
    checkDiscovery(resource, async (url, opts) =>
      url === resource
        ? new Response(null, { status: 200 })
        : metadata(url, opts),
    ),
  );
  await assert.rejects(
    checkDiscovery(resource, async (url, opts) => {
      const response = await metadata(url, opts);
      if (!url.endsWith("authorization-server")) return response;
      return Response.json({
        ...(await response.json()),
        code_challenge_methods_supported: ["plain"],
      });
    }),
  );
});
test("compare paginated tools to an independent allowlist and require approval on execution", async () => {
  const registry = buildMcpRegistry(
    [
      {
        name: "hmd_example",
        description: "Example",
        inputSchema: {
          type: "object",
          properties: {},
          required: [],
          additionalProperties: false,
        },
        operation: {
          id: "phase.example",
          risk: "sensitive",
          reviewed: true,
          parseInput: (x) => x,
          execute() {
            throw Error("Unexpected call");
          },
        },
      },
    ],
    "qa",
    1,
  );
  const expected = ["prepare", "execute"].map((kind) => ({
    name: "hmd_example_" + kind,
    readOnly: false,
  }));
  const client = { listTools: ({ cursor }) => registry.list(cursor) };
  assert.deepEqual(await checkTools(client, expected), { tools: 2 });
  await assert.rejects(checkTools(client, expected.slice(1)));
  await assert.rejects(
    checkTools(
      { listTools: () => ({ tools: [], nextCursor: "repeat" }) },
      expected,
    ),
  );
  await assert.rejects(
    checkTools(
      {
        listTools: ({ cursor }) => {
          const page = structuredClone(registry.list(cursor));
          page.tools[0].inputSchema.required =
            page.tools[0].inputSchema.required.filter(
              (k) => k !== "approvalId",
            );
          return page;
        },
      },
      expected,
    ),
  );
});
