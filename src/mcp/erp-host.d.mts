import type { AuthorizationRequest, BrowserPurpose, ClientDefinition, Json, MaybePromise, SecurityKernel, SecurityStore } from "../security/index.mjs";
import type { CanonicalErpServices, CompanyContext } from "../security/erp-ports.mjs";
import type { SecurityPgClient, SecurityPgPool } from "../security/postgres-store.mjs";
import type { IsolatedMcpHost, McpLimits, McpToolDefinition } from "./index.mjs";
import type { BrowserSession, VerifiedConsentDecision } from "./browser-consent.mjs";
import type { NodeMcpHandler, NodeRequestLike, NodeResponseLike } from "./node-http.mjs";
import type { Phase10RemainingConfig } from "../remaining/index.mjs";
import type { Phase9FactoryConfig } from "../factory/index.mjs";
import type { Phase8AccountingConfig } from "../accounting/index.mjs";
import type { Phase7InventoryConfig } from "../inventory/index.mjs";
import type { Phase6PurchaseConfig } from "../purchasing/index.mjs";
import type { Phase5ReadConfig } from "../reads/index.mjs";
import type { ReportingConfig } from "../reports/index.mjs";
import type { AttachmentAuthorization, IsolatedFileVault } from "./isolated-files.mjs";
export interface CanonicalBrowserHost<C, R extends NodeRequestLike> {
  resolveBrowserContext(request: R): MaybePromise<unknown>;
  readSession(context: unknown): MaybePromise<BrowserSession | null>;
  verifyHumanIntent(context: C, browserContext: unknown, purpose: BrowserPurpose, bindingDigest: string): MaybePromise<{ employeeId: string; authEpoch: string } | null>;
  confirmConsent(context: unknown, request: AuthorizationRequest, decision: VerifiedConsentDecision): MaybePromise<unknown>;
}
export type ErpMcpConfig<C, A extends CompanyContext, R extends NodeRequestLike> = {
  readonly environment: "isolated";
  readonly productionEnabled: false;
  readonly issuer: string;
  readonly version: string;
  readonly canonicalServices: Omit<CanonicalErpServices<C,A>, "verifyBrowserProof">;
  readonly browserHost: CanonicalBrowserHost<C,R>;
  readonly clients: readonly ClientDefinition[];
  readonly tools?: readonly McpToolDefinition<C>[];
  readonly reads?: Phase5ReadConfig<C,A>;
  readonly purchasing?: Phase6PurchaseConfig<C>;
  readonly inventory?: Phase7InventoryConfig<C>;
  readonly accounting?: Phase8AccountingConfig<C>;
  readonly factory?: Phase9FactoryConfig<C>;
  readonly remaining?: Phase10RemainingConfig<C>;
  readonly reports?: Omit<ReportingConfig<C>, "environment" | "productionEnabled" | "vault">;
  readonly clock?: { now(): number };
  readonly allowedHosts?: readonly string[];
  readonly allowedOrigins?: readonly string[];
  readonly limits?: McpLimits;
  readonly allowSelfApproval?: boolean;
  readonly authorizeAttachment?: AttachmentAuthorization;
} & ({ readonly securityStore: SecurityStore<C>; readonly pool?: never } | { readonly securityStore?: never; readonly pool: C extends SecurityPgClient ? SecurityPgPool<C> : never });
export interface ErpMcpIntegration<R extends NodeRequestLike, S extends NodeResponseLike> {
  readonly environment: "isolated";
  readonly productionEnabled: false;
  readonly host: IsolatedMcpHost;
  readonly handler: NodeMcpHandler<R,S>;
  readonly attachmentVault: IsolatedFileVault | null;
  readonly browserAdministration: Pick<SecurityKernel, "setEnrollment" | "reviewApproval" | "decideApproval"> & {
    issueProof(purpose: BrowserPurpose, binding: Json, verifiedContext: unknown): Promise<{ proof: string; expiresAt: number }>;
  };
}
export function createIsolatedErpMcpIntegration<C, A extends CompanyContext = CompanyContext, R extends NodeRequestLike = NodeRequestLike, S extends NodeResponseLike = NodeResponseLike>(config: ErpMcpConfig<C,A,R>): ErpMcpIntegration<R,S>;
