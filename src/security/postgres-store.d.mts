import type { SecurityStore } from "./index.mjs";
export interface SecurityPgClient {
  query(sql: string, values?: readonly unknown[]): Promise<{ rows: readonly { payload?: Record<string, unknown> }[]; rowCount: number | null }>;
  release(error?: Error): void;
}
export interface SecurityPgPool<C extends SecurityPgClient> { connect(): Promise<C> }
export function createPostgresSecurityStore<C extends SecurityPgClient>(pool: SecurityPgPool<C>): SecurityStore<C>;
