import {
  mcpAssert,
  mcpFields,
  mcpCopy,
  mcpFreeze,
  mcpId,
  mcpText,
} from "../mcp/common.mjs";
import { compileClosedSchema, closedObject } from "../mcp/schema.mjs";

const ERP_COMMIT = "e82a2aa88b69db311f8878f76053e9295c320be7";
const integer = (minimum, maximum) => ({ type: "integer", minimum, maximum });
const string = (maxLength) => ({ type: "string", minLength: 1, maxLength });

function createPhase11Reporting(config) {
  mcpFields(
    config,
    ["environment", "productionEnabled", "erpCommit", "bindings"],
    ["vault", "renderRows"],
  );
  mcpAssert(
    config.environment === "isolated" &&
      config.productionEnabled === false &&
      config.erpCommit === ERP_COMMIT &&
      Array.isArray(config.bindings) &&
      config.bindings.length <= 100,
    "invalid_report_host",
  );
  const names = new Set(),
    tools = [];
  for (const binding of config.bindings) {
    mcpFields(
      binding,
      [
        "name",
        "description",
        "resource",
        "reviewId",
        "querySchema",
        "rowSchema",
        "run",
        "authorizeRow",
      ],
      ["formats", "download"],
    );
    mcpAssert(
      /^hmd_report_[a-z][a-z0-9_]{0,35}$/.test(binding.name) &&
        !names.has(binding.name) &&
        mcpText(binding.description, 1000) &&
        mcpId(binding.resource) &&
        mcpId(binding.reviewId) &&
        typeof binding.run === "function" &&
        typeof binding.authorizeRow === "function",
      "invalid_report_binding",
    );
    const original = binding.formats ?? ["json"];
    const render =
      typeof config.renderRows === "function" &&
      original.length === 1 &&
      original[0] === "json";
    const formats = render ? ["json", "xlsx", "pdf"] : original,
      rendered = formats.some((format) => format !== "json");
    mcpAssert(
      Array.isArray(formats) &&
        formats.length > 0 &&
        formats.length <= 4 &&
        new Set(formats).size === formats.length &&
        formats.every((format) =>
          ["json", "csv", "xlsx", "pdf"].includes(format),
        ),
      "invalid_report_binding",
    );
    mcpAssert(
      !rendered ||
        ((render || typeof binding.download === "function") &&
          config.vault?.environment === "isolated" &&
          typeof config.vault.put === "function"),
      "invalid_report_binding",
    );
    const query = compileClosedSchema(binding.querySchema),
      row = compileClosedSchema(binding.rowSchema);
    const input = compileClosedSchema(
      closedObject({
        limit: integer(1, 500),
        offset: integer(0, 1000000),
        format: { type: "string", minLength: 3, maxLength: 4, enum: formats },
        filters: query.schema,
      }),
    );
    const operationId = "phase11.report." + binding.name;
    const operation = Object.freeze({
      id: operationId,
      version: binding.reviewId,
      resource: binding.resource,
      action: "export",
      risk: "read",
      financial: false,
      bulk: true,
      reviewed: true,
      parseInput: (value) => input.parse(value),
      async execute(context, actor, intent) {
        mcpAssert(
          intent.operationId === operationId &&
            intent.companyId > 0 &&
            intent.action === "export" &&
            intent.risk === "read",
          "invalid_report_intent",
        );
        const request = Object.freeze({
            ...intent,
            input: input.parse(intent.input),
          }),
          raw = mcpFreeze(
            mcpCopy(await binding.run(context, actor, request), 2000000),
          );
        mcpFields(
          raw,
          [
            "companyId",
            "rows",
            "hasMore",
            "sourceRevision",
            "generatedAt",
            "provenance",
          ],
          ["artifact"],
        );
        mcpAssert(
          raw.companyId === intent.companyId &&
            Array.isArray(raw.rows) &&
            raw.rows.length <= request.input.limit &&
            typeof raw.hasMore === "boolean" &&
            /^[a-f0-9]{40}$/.test(raw.sourceRevision) &&
            typeof raw.generatedAt === "string" &&
            Array.isArray(raw.provenance) &&
            raw.provenance.length > 0 &&
            raw.provenance.length <= 30,
          "invalid_report_result",
        );
        const ids = new Set();
        for (const item of raw.rows) {
          mcpFields(item, ["recordId", "data"]);
          mcpAssert(
            mcpId(item.recordId) &&
              !ids.has(item.recordId) &&
              (await binding.authorizeRow(
                context,
                actor,
                request,
                item.recordId,
              )) === true,
            "access_denied",
          );
          ids.add(item.recordId);
          row.parse(item.data);
        }
        for (const source of raw.provenance) {
          mcpFields(source, ["service", "version"]);
          mcpAssert(
            mcpId(source.service) && mcpText(source.version, 100),
            "invalid_report_result",
          );
        }
        if (request.input.format === "json") {
          mcpAssert(raw.artifact === undefined, "invalid_report_result");
          return raw;
        }
        if (render) {
          mcpAssert(raw.artifact === undefined, "invalid_report_result");
          const format = request.input.format;
          const bytes = await config.renderRows(
            binding.name,
            format,
            raw,
            request.input.filters,
          );
          mcpAssert(
            bytes instanceof Uint8Array && bytes.byteLength > 0,
            "invalid_report_result",
          );
          const name = binding.name + "." + format;
          const mediaType =
            format === "pdf"
              ? "application/pdf"
              : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
          const file = await config.vault.put(actor, intent.companyId, {
            name,
            mediaType,
            bytes,
          });
          return mcpFreeze({ ...raw, artifact: { file } });
        }
        mcpFields(raw.artifact, ["runId", "sha256", "filename", "sizeBytes"]);
        const mediaByFormat = {
            csv: "text/csv",
            xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            pdf: "application/pdf",
          },
          extension = "." + request.input.format;
        mcpAssert(
          mcpId(raw.artifact.runId) &&
            /^[a-f0-9]{64}$/.test(raw.artifact.sha256) &&
            typeof raw.artifact.filename === "string" &&
            /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,119}$/.test(raw.artifact.filename) &&
            !raw.artifact.filename.includes("..") &&
            raw.artifact.filename.toLowerCase().endsWith(extension) &&
            Number.isSafeInteger(raw.artifact.sizeBytes) &&
            raw.artifact.sizeBytes > 0 &&
            raw.artifact.sizeBytes <= 2097152,
          "invalid_report_result",
        );
        const file = await binding.download(
            context,
            actor,
            request,
            raw.artifact.runId,
          ),
          mediaType = mediaByFormat[request.input.format];
        mcpFields(file, [
          "bytes",
          "sha256",
          "filename",
          "mediaType",
          "cacheControl",
        ]);
        mcpAssert(
          file.bytes instanceof Uint8Array &&
            file.bytes.byteLength === raw.artifact.sizeBytes &&
            file.sha256 === raw.artifact.sha256 &&
            file.filename === raw.artifact.filename &&
            file.mediaType === mediaType &&
            file.cacheControl === "private, no-store",
          "invalid_report_result",
        );
        const ref = await config.vault.put(actor, intent.companyId, {
          name: file.filename,
          mediaType: file.mediaType,
          bytes: new Uint8Array(file.bytes),
        });
        return mcpFreeze({ ...raw, artifact: { ...raw.artifact, file: ref } });
      },
    });
    tools.push(
      Object.freeze({
        name: binding.name,
        description: binding.description,
        inputSchema: input.schema,
        operation,
      }),
    );
    names.add(binding.name);
  }
  return Object.freeze({
    environment: "isolated",
    productionEnabled: false,
    erpCommit: ERP_COMMIT,
    tools: Object.freeze(tools),
  });
}
export { createPhase11Reporting };
