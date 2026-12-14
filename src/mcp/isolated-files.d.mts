import type { MaybePromise, SecurityCrypto } from "../security/index.mjs";
export interface FileActor { readonly employeeId: string }
export type AttachmentMediaType = "application/pdf" | "text/csv" | "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
export interface AttachmentInput { readonly name: string; readonly mediaType: AttachmentMediaType; readonly bytes: Uint8Array }
export interface AttachmentReference { readonly fileId: string; readonly name: string; readonly mediaType: AttachmentMediaType; readonly size: number; readonly sha256: string; readonly expiresAt: number }
export type AttachmentAuthorization = (actor: FileActor, companyId: number, operation: "put" | "get" | "remove") => MaybePromise<boolean>;
export interface IsolatedFileVault {
  readonly environment: "isolated";
  put(actor: FileActor, companyId: number, input: AttachmentInput): Promise<AttachmentReference>;
  get(actor: FileActor, companyId: number, fileId: string): Promise<{ ref: AttachmentReference; bytes: Uint8Array }>;
  remove(actor: FileActor, companyId: number, fileId: string): Promise<{ removed: true }>;
}
export function createIsolatedFileVault(config: {
  clock: { now(): number };
  crypto: SecurityCrypto;
  authorize: AttachmentAuthorization;
  digestBytes(bytes: Uint8Array): string;
  maxFiles?: number;
  maxFileBytes?: number;
  maxTotalBytes?: number;
  ttlMs?: number;
}): IsolatedFileVault;
