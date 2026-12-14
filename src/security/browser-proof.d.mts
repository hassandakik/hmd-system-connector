import type { SecurityStore, SecurityTransaction, SecurityCrypto, BrowserPurpose, Employee, MaybePromise, Json } from "./index.mjs";
export interface BrowserProofHost<C> {
  readEmployee(context: C, employeeId: string): MaybePromise<Employee | null>;
  verifyHumanIntent(context: C, browserContext: unknown, purpose: BrowserPurpose, bindingDigest: string): MaybePromise<{employeeId:string;authEpoch:string} | null>;
}
export function createBrowserProofService<C>(config: {
  store: SecurityStore<C>;
  crypto: SecurityCrypto;
  clock: {now():number};
  host: BrowserProofHost<C>;
  ttlMs?: number;
}): Readonly<{
  issue(purpose: BrowserPurpose, binding: Json, browserContext: unknown): Promise<{proof:string;expiresAt:number}>;
  consume(tx: SecurityTransaction<C>, proof: unknown, purpose: BrowserPurpose, bindingDigest: string): Promise<{employeeId:string;authEpoch:string} | null>;
}>;
