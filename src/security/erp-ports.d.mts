import type { Actor, Intent, Employee, BrowserPurpose, IdentityPort, PolicyPort, MaybePromise, Json, SecurityTransaction } from "./index.mjs";
export interface CompanyContext { readonly employeeId: string; readonly companyId: number; readonly active: boolean; readonly role: string; }
export interface CanonicalErpServices<C, A extends CompanyContext = CompanyContext> {
  readEmployee(context: C, employeeId: string): MaybePromise<Employee | null>;
  connectorEnabled(context: C): MaybePromise<boolean>;
  verifyBrowserProof(tx: SecurityTransaction<C>, proof: unknown, purpose: BrowserPurpose, bindingDigest: string): MaybePromise<{ employeeId: string; authEpoch: string } | null>;
  allowConnectorAdmin(context: C, administratorId: string, targetEmployeeId: string, enabled: boolean): MaybePromise<boolean>;
  resolveCompanyContext(context: C, employeeId: string, companyId: number): MaybePromise<A | null>;
  allowResourceAction(context: C, access: A, intent: Intent): MaybePromise<boolean>;
  allowRecordScope(context: C, access: A, intent: Intent): MaybePromise<boolean>;
  allowInputFields(context: C, access: A, intent: Intent): MaybePromise<boolean>;
  allowOperationalGuards(context: C, access: A, intent: Intent): MaybePromise<boolean>;
  allowSensitiveApproval(context: C, access: A, requester: Actor, intent: Intent): MaybePromise<boolean>;
  allowApprovalPreviewFields(context: C, access: A, intent: Intent): MaybePromise<boolean>;
  projectAuthorizedRead(context: C, access: A, intent: Intent, result: unknown): MaybePromise<Json>;
}
export function createErpSecurityPorts<C, A extends CompanyContext>(services: CanonicalErpServices<C, A>): Readonly<{ identity: IdentityPort<C>; policy: PolicyPort<C> }>;
