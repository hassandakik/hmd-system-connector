export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json };
export type MaybePromise<T> = T | Promise<T>;
export type SecurityNamespace = "enrollment" | "browser_proof" | "code" | "family" | "access" | "refresh" | "approval" | "approval_index" | "idempotency";
export type SecurityAction = "view" | "export" | "create" | "edit" | "delete" | "reverse" | "approve" | "finalize" | "void" | "import" | "repair" | "manage_settings";
export type Risk = "read" | "write" | "sensitive";
export type BrowserPurpose = "oauth_consent" | "enrollment_change" | "approval_review" | "approval_decision";
export interface SecurityCrypto {
  randomToken(): string;
  sha256(value: string): string;
  equal(a: string, b: string): boolean;
}
export interface SecurityTransaction<C = unknown> {
  readonly context: C;
  get(namespace: SecurityNamespace, key: string): Promise<Record<string, unknown> | null>;
  insert(namespace: SecurityNamespace, key: string, record: Record<string, unknown>): Promise<void>;
  replace(namespace: SecurityNamespace, key: string, record: Record<string, unknown>): Promise<void>;
  audit(event: Record<string, unknown>): Promise<void>;
}
export interface SecurityStore<C = unknown> {
  transaction<T>(work: (tx: SecurityTransaction<C>) => Promise<T>): Promise<T>;
}
export interface Employee {
  readonly employeeId: string;
  readonly active: boolean;
  readonly authEpoch: string;
}
export interface Actor {
  readonly employeeId: string;
  readonly authEpoch: string;
  readonly enrollmentEpoch: string;
  readonly clientId: string;
  readonly familyId: string;
  readonly resource: string;
}
export interface Intent {
  readonly operationId: string;
  readonly version: string;
  readonly resource: string;
  readonly action: SecurityAction;
  readonly risk: Risk;
  readonly companyId: number;
  readonly input: Json;
  readonly idempotencyKey: string | null;
}
export interface IdentityPort<C> {
  getEmployee(context: C, employeeId: string): MaybePromise<Employee | null>;
  isConnectorEnabled(context: C): MaybePromise<boolean>;
  verifyBrowserProof(tx: SecurityTransaction<C>, proof: unknown, purpose: BrowserPurpose, bindingDigest: string): MaybePromise<{ employeeId: string; authEpoch: string } | null>;
}
export interface CompanyChoice { readonly companyId: number; readonly name: string }
export interface LiveIdentityPort<C> extends IdentityPort<C> {
  /** The companies this person may open now. */
  listCompanies(context: C, employeeId: string): MaybePromise<readonly CompanyChoice[]>;
}
export interface PolicyPort<C> {
  allowEnrollmentChange(context: C, administratorId: string, employeeId: string, enabled: boolean): MaybePromise<boolean>;
  allowOperation(context: C, actor: Actor, intent: Intent): MaybePromise<boolean>;
  allowApproval(context: C, approverId: string, actor: Actor, intent: Intent): MaybePromise<boolean>;
  projectRead(context: C, actor: Actor, intent: Intent, result: unknown): MaybePromise<Json>;
}
export interface OperationDescriptor<C> {
  readonly id: string;
  readonly version: string;
  readonly resource: string;
  readonly action: SecurityAction;
  readonly risk: Risk;
  /** Financial mutation, not merely a financial read. */
  readonly financial: boolean;
  /** Bulk mutation, not merely an export. */
  readonly bulk: boolean;
  readonly reviewed: true;
  parseInput(input: Json): Json;
  execute(context: C, actor: Actor, intent: Intent): MaybePromise<unknown>;
}
export type ClientDefinition =
  | { readonly clientId: string; readonly type: "public"; readonly redirectUris: readonly string[] }
  | { readonly clientId: string; readonly type: "confidential"; readonly redirectUris: readonly string[]; readonly secretDigest: string };
export interface AuthorizationRequest {
  readonly clientId: string;
  readonly redirectUri: string;
  readonly responseType: "code";
  readonly codeChallenge: string;
  readonly codeChallengeMethod: "S256";
  readonly state: string;
  readonly resource: string;
  readonly scope: "hmd:access";
}
export interface ExchangeRequest {
  readonly clientId: string; readonly code: string; readonly redirectUri: string;
  readonly codeVerifier: string; readonly resource: string; readonly clientSecret?: string;
}
export interface RefreshRequest {
  readonly clientId: string; readonly refreshToken: string; readonly resource: string; readonly clientSecret?: string;
}
export interface RevokeRequest { readonly clientId: string; readonly token: string; readonly clientSecret?: string; }
export interface Tokens {
  readonly tokenType: "Bearer"; readonly accessToken: string; readonly refreshToken: string;
  readonly expiresIn: number; readonly scope: "hmd:access";
}
export interface OperationRequest {
  readonly operationId: string; readonly companyId: number; readonly input: Json; readonly idempotencyKey?: string;
}
export interface ApprovalRequestResult {
  readonly approvalId: string; readonly fingerprint: string; readonly status: "pending" | "approved"; readonly expiresAt: number;
}
export interface ApprovalDecision { readonly approvalId: string; readonly fingerprint: string; readonly decision: "approve" | "reject"; }
export type OperationResult = { readonly status: "read"; readonly data: Json } | { readonly status: "committed"; readonly receiptId: string; readonly replayed: boolean };
/** "live-read-only" serves real data and accepts plain view operations only. */
export type ConnectorMode = "isolated" | "live-read-only";
export interface SecurityConfig<C, M extends ConnectorMode = "isolated"> {
  readonly environment: M;
  readonly resource: string;
  readonly store: SecurityStore<C>;
  readonly crypto: SecurityCrypto;
  readonly clock: { now(): number };
  readonly identity: M extends "live-read-only" ? LiveIdentityPort<C> : IdentityPort<C>;
  readonly policy: PolicyPort<C>;
  readonly clients: readonly ClientDefinition[];
  readonly operations: readonly OperationDescriptor<C>[];
  readonly allowSelfApproval?: boolean;
  readonly ttl?: Readonly<Partial<{ codeMs: number; accessMs: number; refreshMs: number; approvalMs: number }>>;
}
export interface SecurityKernel {
  readonly environment: "isolated";
  readonly productionEnabled: false;
  setEnrollment(request: { employeeId: string; enabled: boolean }, browserProof: unknown): Promise<{ employeeId: string; enabled: boolean }>;
  authorize(request: AuthorizationRequest, browserProof: unknown): Promise<{ code: string; state: string; redirectUri: string }>;
  exchangeCode(request: ExchangeRequest): Promise<Tokens>;
  refresh(request: RefreshRequest): Promise<Tokens>;
  revoke(request: RevokeRequest): Promise<{ revoked: true }>;
  inspect(accessToken: string): Promise<{ employeeId: string; clientId: string; resource: string; scope: "hmd:access" }>;
  requestApproval(accessToken: string, request: OperationRequest): Promise<ApprovalRequestResult>;
  reviewApproval(approvalId: string, browserProof: unknown): Promise<{ approvalId: string; fingerprint: string; intent: Intent; requestedBy: string; expiresAt: number }>;
  decideApproval(request: ApprovalDecision, browserProof: unknown): Promise<{ approvalId: string; status: "approved" | "rejected" }>;
  execute(accessToken: string, request: OperationRequest, approvalId?: string): Promise<OperationResult>;
}
export class SecurityFault extends Error { readonly code: string; constructor(code: string); }
export function canonical(value: unknown, maxLength?: number): string;
/** The live kernel has no approval functions. */
export interface LiveReadOnlyKernel
  extends Omit<SecurityKernel, "environment" | "productionEnabled" | "requestApproval" | "reviewApproval" | "decideApproval"> {
  readonly environment: "live-read-only";
  readonly productionEnabled: true;
  companies(accessToken: string): Promise<readonly CompanyChoice[]>;
}
export function createSecurityKernel<C>(config: SecurityConfig<C>): SecurityKernel;
export function createSecurityKernel<C>(config: SecurityConfig<C, "live-read-only">): LiveReadOnlyKernel;
