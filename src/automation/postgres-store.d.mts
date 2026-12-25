export interface AutomationPool {
  connect(): Promise<{
    query(
      sql: string,
      params?: readonly unknown[],
    ): Promise<{ rows: any[]; rowCount: number | null }>;
    release(): void;
  }>;
  query(
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ rows: any[]; rowCount: number | null }>;
}
export interface AutomationClaim {
  readonly jobId: string;
  readonly planHash?: string | null;
  readonly claimToken: string;
  readonly companyId: number;
  readonly ownerEmployeeId: string;
  readonly operationId: string;
  readonly mode: "read" | "alert" | "prepare_sensitive";
  readonly schedule: unknown;
  readonly enabled: boolean;
  readonly maxAttempts: number;
  readonly nextRunAt: string;
}
export function createPostgresAutomationStore(
  pool: AutomationPool,
  config: { table?: string; leaseMs?: number; randomToken(): string },
): Readonly<{
  register(
    plan: Omit<
      AutomationClaim,
      "claimToken" | "ownerEmployeeId" | "enabled" | "planHash"
    > & { employeeId: string; planHash: string },
  ): Promise<void>;
  claimDue(now: number, limit: number): Promise<readonly AutomationClaim[]>;
  complete(jobId: string, claimToken: string, result: unknown): Promise<void>;
  fail(jobId: string, claimToken: string, message: string): Promise<void>;
  disable(jobId: string, claimToken: string): Promise<void>;
}>;
