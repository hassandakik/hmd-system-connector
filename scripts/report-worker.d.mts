import type { createPostgresAutomationStore } from "../src/automation/postgres-store.mjs";
import type { Json } from "../src/security/index.mjs";
export type JobPlan = {
  jobId: string;
  employeeId: string;
  companyId: number;
  operationId: string;
  input: Json;
  mode: "read" | "alert" | "prepare_sensitive";
  minimumRows?: number;
  period?: "day" | "asOf" | "monthToDate";
  schedule: { kind: "interval" | "cron"; expression: string; timeZone: string };
  nextRunAt: string;
  maxAttempts?: number;
};
export type JobSession = {
  active: boolean;
  companyId: number;
  employeeId: string;
  callTool(request: {
    name: string;
    arguments: Record<string, unknown>;
  }): Promise<{ isError: boolean; structuredContent: unknown }>;
};
export function startReportWorker(options: {
  environment: "isolated";
  productionEnabled: false;
  plans: JobPlan[];
  store: ReturnType<typeof createPostgresAutomationStore>;
  clock: { now(): number };
  pollMs?: number;
  batch?: number;
  onError(message: string): void;
  connect(employee: string, company: number): Promise<JobSession | null>;
  notify?(event: {
    notificationId: string;
    employeeId: string;
    companyId: number;
    jobId: string;
    occurrence: string;
    count: number;
  }): Promise<void>;
}): Promise<{
  tick(): Promise<readonly unknown[] | undefined>;
  stop(): Promise<void>;
}>;
export function collectApprovedReport(
  plan: JobPlan,
  occurrence: string,
  approvalId: string,
  session: JobSession,
): Promise<{ receiptId: string; companyId: number }>;
