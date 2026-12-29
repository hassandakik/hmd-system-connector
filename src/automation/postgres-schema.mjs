const automationSchemaSql=`
CREATE TABLE hmd_connector_automation_jobs (
 job_id text PRIMARY KEY,
 company_id integer NOT NULL CHECK (company_id > 0),
 owner_employee_id text NOT NULL,
 operation_id text NOT NULL,
 mode text NOT NULL CHECK (mode IN ('read','alert','prepare_sensitive')),
 schedule jsonb NOT NULL CHECK (jsonb_typeof(schedule)='object' AND schedule->>'kind' IN ('interval','cron')),
 enabled boolean NOT NULL DEFAULT true,
 max_attempts integer NOT NULL DEFAULT 3 CHECK (max_attempts BETWEEN 1 AND 5),
 attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count BETWEEN 0 AND 5),
 next_run_at timestamptz NOT NULL,
 retry_at timestamptz,
 plan_hash text CHECK(plan_hash ~ '^[a-f0-9]{64}$'),
 state text NOT NULL DEFAULT 'scheduled' CHECK (state IN ('scheduled','running','failed','disabled')),
 claim_token text,
 lease_expires_at timestamptz,
 last_error text,
 last_result jsonb,
 last_completed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((state='running')=(claim_token IS NOT NULL AND lease_expires_at IS NOT NULL)),
 CHECK (schedule->>'kind'<>'interval' OR schedule->>'expression' ~ '^PT[1-9][0-9]*[HMS]$')
);
CREATE INDEX hmd_connector_automation_due_idx ON hmd_connector_automation_jobs(next_run_at,job_id) WHERE enabled=true;
`;
export {automationSchemaSql};
