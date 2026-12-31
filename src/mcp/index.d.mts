import type { AuthorizationRequest, MaybePromise, OperationDescriptor, LiveReadOnlyKernel, SecurityConfig, SecurityKernel } from "../security/index.mjs";
import type { ObjectSchema } from "./schema.mjs";
export interface McpToolDefinition<C> {
  readonly name: string;
  readonly title?: string;
  readonly description: string;
  readonly inputSchema: ObjectSchema;
  readonly operation: OperationDescriptor<C>;
}
export interface McpWire {
  readonly urls: {
    validateRedirect(value: unknown): boolean;
    redirectWith(value: string, params: Readonly<Record<string, string>>): string;
  };
  decodeHeaderName(value: unknown): string;
  decodeBasic(value: string): readonly [string, string];
}
export interface ConsentForm { readonly consentId: string; readonly csrf: string; readonly decision: "approve" | "deny" }
export type ConsentResult =
  | { readonly request: AuthorizationRequest; readonly decision: "deny" }
  | { readonly request: AuthorizationRequest; readonly decision: "approve"; readonly browserProof: string };
export interface BrowserConsentPort {
  beginConsent(context: unknown, request: AuthorizationRequest): MaybePromise<{ consentId: string; csrf: string } | null>;
  finishConsent(context: unknown, form: ConsentForm): MaybePromise<ConsentResult | null>;
}
export interface McpLimits {
  readonly pageSize?: number;
  readonly maxBody?: number;
  readonly maxInFlight?: number;
  readonly requestsPerMinute?: number;
  readonly actorRequestsPerMinute?: number;
}
export interface IsolatedMcpConfig<C> extends McpLimits {
  readonly environment: "isolated";
  readonly issuer: string;
  readonly version: string;
  readonly allowedHosts?: readonly string[];
  readonly allowedOrigins?: readonly string[];
  readonly security: Omit<SecurityConfig<C>, "operations"> & { readonly operations: readonly [] };
  readonly tools: readonly McpToolDefinition<C>[];
  readonly wire: McpWire;
  browserFactory(kernel: SecurityKernel): BrowserConsentPort;
}
export interface McpHttpRequest {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
  readonly peerKey: string;
  readonly browserContext?: unknown;
}
export interface McpHttpResponse {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}
export interface IsolatedMcpHost {
  readonly environment: "isolated";
  readonly productionEnabled: false;
  readonly resource: string;
  readonly paths: readonly string[];
  readonly maxBody: number;
  readonly toolCount: number;
  readonly protocolVersions: readonly string[];
  readonly admin: Pick<SecurityKernel, "setEnrollment" | "reviewApproval" | "decideApproval">;
  handle(request: McpHttpRequest): Promise<McpHttpResponse | null>;
}
export function createIsolatedMcpHost<C>(config: IsolatedMcpConfig<C>): IsolatedMcpHost;
/** A host for real data. Every tool must be a plain view; anything else is refused at start. */
export interface LiveReadOnlyMcpConfig<C> extends Omit<IsolatedMcpConfig<C>, "environment" | "security" | "browserFactory"> {
  readonly environment: "live-read-only";
  readonly security: Omit<SecurityConfig<C, "live-read-only">, "operations" | "allowSelfApproval"> & { readonly operations: readonly [] };
  browserFactory(kernel: LiveReadOnlyKernel): BrowserConsentPort;
}
export interface LiveReadOnlyMcpHost extends Omit<IsolatedMcpHost, "environment" | "productionEnabled" | "admin"> {
  readonly environment: "live-read-only";
  readonly productionEnabled: true;
  readonly admin: Pick<LiveReadOnlyKernel, "setEnrollment">;
}
export function createLiveReadOnlyMcpHost<C>(config: LiveReadOnlyMcpConfig<C>): LiveReadOnlyMcpHost;
