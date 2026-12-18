import policy from "../audit/isolated-operation-policy.json" with { type: "json" };

// Inspect discovery only, using an authenticated MCP client supplied by the test host.
export async function discoverExports(client, expectedIds) {
  const allowed = new Set(
    policy.operations
      .filter(
        (r) => r.id.startsWith("phase11.report.") && r.risk === "sensitive",
      )
      .map((r) => r.id),
  );
  const expected = new Set();
  for (const id of expectedIds) {
    if (!allowed.has(id)) throw Error("Unknown export");
    for (const suffix of ["_prepare", "_execute"])
      expected.add(id.slice("phase11.report.".length) + suffix);
  }
  const seen = new Set(),
    names = [];
  let cursor;
  do {
    if (seen.has(cursor) || seen.size >= 100)
      throw Error("Invalid tool cursor");
    seen.add(cursor);
    const page = await client.listTools(cursor ? { cursor } : {});
    for (const tool of page.tools) {
      if (!tool.name.startsWith("hmd_report_")) continue;
      const required = tool.inputSchema.required;
      if (
        !expected.delete(tool.name) ||
        tool.annotations?.readOnlyHint !== false ||
        tool.inputSchema.additionalProperties !== false ||
        !["companyId", "input", "idempotencyKey"].every((k) =>
          required.includes(k),
        ) ||
        required.includes("approvalId") !== tool.name.endsWith("_execute")
      )
        throw Error("Unsafe report tool");
      names.push(tool.name);
    }
    cursor = page.nextCursor;
    if (cursor !== undefined && (!cursor || typeof cursor !== "string"))
      throw Error("Invalid tool cursor");
  } while (cursor);
  if (expected.size) throw Error("Missing report tools");
  return names.sort();
}
