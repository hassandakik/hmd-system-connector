import type { McpToolDefinition } from "../mcp/index.mjs";
import type { IsolatedFileVault } from "../mcp/isolated-files.mjs";

export type ReportFormat = "json" | "csv" | "xlsx" | "pdf";
export interface ReportDownload {
  readonly bytes: Uint8Array;
  readonly sha256: string;
  readonly filename: string;
  readonly mediaType:
    | "text/csv"
    | "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    | "application/pdf";
  readonly cacheControl: "private, no-store";
}
export interface ReportBinding<C> {
  readonly name: string;
  readonly description: string;
  readonly resource: string;
  readonly reviewId: string;
  readonly querySchema: unknown;
  readonly rowSchema: unknown;
  readonly formats?: readonly ReportFormat[];
  run(context: C, actor: unknown, intent: unknown): Promise<unknown>;
  authorizeRow(
    context: C,
    actor: unknown,
    intent: unknown,
    recordId: string,
  ): Promise<boolean>;
  download?(
    context: C,
    actor: unknown,
    intent: unknown,
    runId: string,
  ): Promise<ReportDownload>;
}
export interface ReportingConfig<C> {
  readonly environment: "isolated";
  readonly productionEnabled: false;
  readonly erpCommit: string;
  readonly bindings: readonly ReportBinding<C>[];
  readonly renderRows?: (
    name: string,
    format: "xlsx" | "pdf",
    result: ReportPage,
    filters: unknown,
  ) => Promise<Uint8Array>;
  readonly vault?: IsolatedFileVault | null;
}
export function createPhase11Reporting<C>(
  config: ReportingConfig<C>,
): Readonly<{
  environment: "isolated";
  productionEnabled: false;
  erpCommit: string;
  tools: readonly McpToolDefinition<C>[];
}>;

export interface ReportPage {
  readonly companyId: number;
  readonly generatedAt: string;
  readonly hasMore: boolean;
  readonly rows: readonly {
    recordId: string;
    data: Readonly<Record<string, string | number | boolean>>;
  }[];
}
