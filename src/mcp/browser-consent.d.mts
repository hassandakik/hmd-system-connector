import type { AuthorizationRequest, MaybePromise, SecurityCrypto } from "../security/index.mjs";
import type { BrowserConsentPort } from "./index.mjs";
export interface BrowserSession {
  readonly employeeId: string;
  readonly active: true;
  readonly authEpoch: string;
  readonly sessionBinding: string;
}
export interface VerifiedConsentDecision {
  readonly consentId: string;
  readonly decision: "approve";
  readonly verifiedSession: Omit<BrowserSession, "active">;
}
export interface BrowserConsentConfig {
  readonly clock: { now(): number };
  readonly crypto: SecurityCrypto;
  readonly maxPending?: number;
  readonly ttlMs?: number;
  readSession(context: unknown): MaybePromise<BrowserSession | null>;
  issueProof(context: unknown, request: AuthorizationRequest, decision: VerifiedConsentDecision): MaybePromise<{ proof: string } | null>;
}
export function createIsolatedBrowserConsent(config: BrowserConsentConfig): BrowserConsentPort;
