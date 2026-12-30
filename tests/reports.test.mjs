import test from "node:test";
import assert from "node:assert/strict";
import { createPhase11Reporting } from "../src/reports/index.mjs";
const pin = "e82a2aa88b69db311f8878f76053e9295c320be7";
const binding = (patch = {}) => ({
  name: "hmd_report_inventory",
  description: "Synthetic inventory report",
  resource: "inventory",
  reviewId: "review-11",
  querySchema: {
    type: "object",
    additionalProperties: false,
    properties: { location: { type: "string", minLength: 1, maxLength: 40 } },
    required: [],
  },
  rowSchema: {
    type: "object",
    additionalProperties: false,
    properties: { quantity: { type: "integer", minimum: 0, maximum: 999 } },
    required: ["quantity"],
  },
  run: async (_c, _a, i) => ({
    companyId: i.companyId,
    rows: [{ recordId: "row-1", data: { quantity: 2 } }],
    hasMore: false,
    sourceRevision: pin,
    generatedAt: "2026-01-01T00:00:00Z",
    provenance: [{ service: "inventory-service", version: "v1" }],
  }),
  authorizeRow: async () => true,
  ...patch,
});
const make = (b = binding()) =>
  createPhase11Reporting({
    environment: "isolated",
    productionEnabled: false,
    erpCommit: pin,
    bindings: [b],
  });
test("reporting defaults closed and refuses production", () => {
  assert.equal(
    createPhase11Reporting({
      environment: "isolated",
      productionEnabled: false,
      erpCommit: pin,
      bindings: [],
    }).tools.length,
    0,
  );
  assert.throws(() =>
    createPhase11Reporting({
      environment: "isolated",
      productionEnabled: true,
      erpCommit: pin,
      bindings: [],
    }),
  );
});
test("authoritative JSON report preserves provenance and bounded rows", async () => {
  const layer = make(),
    op = layer.tools[0].operation;
  const out = await op.execute(
    {},
    {},
    {
      operationId: op.id,
      version: op.version,
      resource: "inventory",
      action: "export",
      risk: "read",
      companyId: 7,
      input: { limit: 10, offset: 0, format: "json", filters: {} },
    },
  );
  assert.equal(out.companyId, 7);
  assert.equal(out.provenance[0].service, "inventory-service");
});
test("a JSON-only binding cannot claim an unrendered XLSX export", () => {
  const op = make().tools[0].operation;
  assert.throws(() =>
    op.parseInput({ limit: 10, offset: 0, format: "xlsx", filters: {} }),
  );
});
test("cross-company and unauthorized rows fail closed", async () => {
  const cases = [
    binding({
      run: async (_c, _a, i) => ({
        companyId: i.companyId + 1,
        rows: [],
        hasMore: false,
        sourceRevision: pin,
        generatedAt: "2026-01-01T00:00:00Z",
        provenance: [{ service: "inventory-service", version: "v1" }],
      }),
    }),
    binding({ authorizeRow: async () => false }),
  ];
  for (const b of cases) {
    const op = make(b).tools[0].operation;
    await assert.rejects(() =>
      op.execute(
        {},
        {},
        {
          operationId: op.id,
          version: op.version,
          resource: "inventory",
          action: "export",
          risk: "read",
          companyId: 7,
          input: { limit: 10, offset: 0, format: "json", filters: {} },
        },
      ),
    );
  }
});

test("table rendering runs only after authorization and validated projection", async () => {
  let rendered = 0;
  const layer = (b) =>
    createPhase11Reporting({
      environment: "isolated",
      productionEnabled: false,
      erpCommit: pin,
      bindings: [b],
      vault: {
        environment: "isolated",
        put: async (_a, c, f) => {
          assert.equal(c, 7);
          return { name: f.name };
        },
      },
      renderRows: async (_name, format, page) => {
        rendered++;
        assert.equal(page.rows[0].data.quantity, 2);
        return new Uint8Array([1]);
      },
    });
  const call = (b, format) => {
    const op = layer(b).tools[0].operation;
    return op.execute(
      {},
      {},
      {
        companyId: 7,
        operationId: op.id,
        action: "export",
        risk: "read",
        input: { limit: 5, offset: 0, format, filters: {} },
      },
    );
  };
  await assert.rejects(
    call(binding({ authorizeRow: async () => false }), "xlsx"),
  );
  assert.equal(rendered, 0);
  for (const format of ["pdf", "xlsx"])
    assert.equal(
      (await call(binding(), format)).artifact.file.name,
      "hmd_report_inventory." + format,
    );
  assert.equal(rendered, 2);
});
