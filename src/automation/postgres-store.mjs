import { nextScheduleTime } from "./schedule.mjs";

const ident = (value) => {
  if (typeof value !== "string" || !/^[a-z][a-z0-9_]{0,62}$/.test(value))
    throw Error("invalid_automation_table");
  return '"' + value + '"';
};
const changed = (result, code) => {
  if (result?.rowCount !== 1) throw Error(code);
};

function createPostgresAutomationStore(
  pool,
  {
    table = "hmd_connector_automation_jobs",
    leaseMs = 300000,
    randomToken,
  } = {},
) {
  const q = ident(table);
  if (
    !pool ||
    typeof pool.connect !== "function" ||
    typeof pool.query !== "function" ||
    !Number.isSafeInteger(leaseMs) ||
    leaseMs < 30000 ||
    leaseMs > 3600000 ||
    typeof randomToken !== "function"
  )
    throw Error("invalid_automation_store");
  return Object.freeze({
    async register(plan) {
      const {
        jobId,
        companyId,
        employeeId,
        operationId,
        mode,
        schedule,
        nextRunAt,
        maxAttempts = 3,
        planHash,
      } = plan;
      if (
        !/^[a-f0-9]{64}$/.test(planHash) ||
        !Number.isSafeInteger(Date.parse(nextRunAt))
      )
        throw Error("invalid_plan");
      nextScheduleTime(schedule, Date.parse(nextRunAt));
      const result = await pool.query(
        `INSERT INTO ${q} AS job
    (job_id,company_id,owner_employee_id,operation_id,mode,schedule,next_run_at,max_attempts,plan_hash)
    VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::timestamptz,$8,$9)
    ON CONFLICT(job_id) DO UPDATE SET plan_hash=excluded.plan_hash
    WHERE job.plan_hash=excluded.plan_hash AND job.company_id=excluded.company_id
     AND job.owner_employee_id=excluded.owner_employee_id AND job.operation_id=excluded.operation_id
     AND job.mode=excluded.mode AND job.schedule=excluded.schedule AND job.max_attempts=excluded.max_attempts`,
        [
          jobId,
          companyId,
          employeeId,
          operationId,
          mode,
          JSON.stringify(schedule),
          nextRunAt,
          maxAttempts,
          planHash,
        ],
      );
      changed(result, "automation_plan_conflict");
    },
    async claimDue(now, limit) {
      if (
        !Number.isSafeInteger(now) ||
        now < 0 ||
        !Number.isSafeInteger(limit) ||
        limit < 1 ||
        limit > 100
      )
        throw Error("invalid_automation_claim");
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const due = await client.query(
          `SELECT job_id,attempt_count,max_attempts FROM ${q} WHERE enabled=true AND next_run_at<=to_timestamp($1/1000.0) AND (retry_at IS NULL OR retry_at<=to_timestamp($1/1000.0)) AND (state='scheduled' OR (state='running' AND lease_expires_at<=to_timestamp($1/1000.0))) ORDER BY next_run_at,job_id FOR UPDATE SKIP LOCKED LIMIT $2`,
          [now, limit],
        );
        const jobs = [];
        for (const row of due.rows) {
          if (row.attempt_count >= row.max_attempts) {
            await client.query(
              `UPDATE ${q} SET state='failed',last_error='attempts_exhausted',lease_expires_at=NULL,claim_token=NULL WHERE job_id=$1`,
              [row.job_id],
            );
            continue;
          }
          const claimToken = randomToken();
          if (
            typeof claimToken !== "string" ||
            claimToken.length < 32 ||
            claimToken.length > 200
          )
            throw Error("invalid_automation_claim_token");
          const claimed = await client.query(
            `UPDATE ${q} SET state='running',retry_at=NULL,claim_token=$2,lease_expires_at=to_timestamp($3/1000.0),attempt_count=attempt_count+1,updated_at=now() WHERE job_id=$1 AND enabled=true RETURNING job_id AS "jobId",plan_hash AS "planHash",claim_token AS "claimToken",company_id AS "companyId",owner_employee_id AS "ownerEmployeeId",operation_id AS "operationId",mode,schedule,enabled,max_attempts AS "maxAttempts",to_char(next_run_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "nextRunAt"`,
            [row.job_id, claimToken, now + leaseMs],
          );
          changed(claimed, "automation_claim_lost");
          jobs.push(claimed.rows[0]);
        }
        await client.query("COMMIT");
        return jobs;
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
    async complete(jobId, claimToken, result) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const current = await client.query(
          `SELECT schedule,(extract(epoch from next_run_at)*1000)::bigint AS next_ms FROM ${q} WHERE job_id=$1 AND state='running' AND claim_token=$2 FOR UPDATE`,
          [jobId, claimToken],
        );
        if (current.rows.length !== 1) throw Error("automation_claim_lost");
        const next = nextScheduleTime(
          current.rows[0].schedule,
          Number(current.rows[0].next_ms),
        );
        const done = await client.query(
          `UPDATE ${q} SET state='scheduled',claim_token=NULL,lease_expires_at=NULL,attempt_count=0,last_error=NULL,last_result=$4::jsonb,last_completed_at=now(),next_run_at=to_timestamp($3/1000.0),updated_at=now() WHERE job_id=$1 AND state='running' AND claim_token=$2`,
          [jobId, claimToken, next, JSON.stringify(result ?? null)],
        );
        changed(done, "automation_claim_lost");
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
    async fail(jobId, claimToken, message) {
      const failed = await pool.query(
        `UPDATE ${q} SET state=CASE WHEN attempt_count>=max_attempts THEN 'failed' ELSE 'scheduled' END,claim_token=NULL,lease_expires_at=NULL,last_error=left($3,1000),retry_at=CASE WHEN attempt_count>=max_attempts THEN NULL ELSE now()+interval '1 minute' * power(2,attempt_count-1) END,updated_at=now() WHERE job_id=$1 AND state='running' AND claim_token=$2`,
        [jobId, claimToken, String(message)],
      );
      changed(failed, "automation_claim_lost");
    },
    async disable(jobId, claimToken) {
      const disabled = await pool.query(
        `UPDATE ${q} SET enabled=false,state='disabled',claim_token=NULL,lease_expires_at=NULL,updated_at=now() WHERE job_id=$1 AND state='running' AND claim_token=$2`,
        [jobId, claimToken],
      );
      changed(disabled, "automation_disable_lost");
    },
  });
}
export { createPostgresAutomationStore };
