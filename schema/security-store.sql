-- Phase 3 schema proposal. NEVER apply automatically or to production.
-- Integrate through the ERP's reviewed migration, role/RLS, backup and retention process.
-- Dedicated service DB role only; never expose these records through generic CRUD.
CREATE TABLE hmd_connector_security_records (
  namespace text NOT NULL CHECK (namespace IN (
    'enrollment', 'browser_proof', 'code', 'family', 'access', 'refresh',
    'approval', 'approval_index', 'idempotency'
  )),
  record_key text NOT NULL CHECK (
    (namespace = 'enrollment' AND record_key ~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127},
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (namespace, record_key)
);
CREATE TABLE hmd_connector_security_audit (
  audit_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_payload jsonb NOT NULL CHECK (jsonb_typeof(event_payload) = 'object'),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX hmd_connector_security_audit_recorded_at_idx
  ON hmd_connector_security_audit (recorded_at);
-- Fail closed for non-owner roles until reviewed policies/grants are supplied.
ALTER TABLE hmd_connector_security_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE hmd_connector_security_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON hmd_connector_security_records, hmd_connector_security_audit FROM PUBLIC;
-- Production requires explicit restricted service policies; this draft does not grant access.
) OR
    (namespace <> 'enrollment' AND record_key ~ '^[A-Za-z0-9_-]{43},
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (namespace, record_key)
);
CREATE TABLE hmd_connector_security_audit (
  audit_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_payload jsonb NOT NULL CHECK (jsonb_typeof(event_payload) = 'object'),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX hmd_connector_security_audit_recorded_at_idx
  ON hmd_connector_security_audit (recorded_at);
-- Fail closed for non-owner roles until reviewed policies/grants are supplied.
ALTER TABLE hmd_connector_security_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE hmd_connector_security_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON hmd_connector_security_records, hmd_connector_security_audit FROM PUBLIC;
-- Production requires explicit restricted service policies; this draft does not grant access.
)
  ),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (namespace, record_key)
);
CREATE TABLE hmd_connector_security_audit (
  audit_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_payload jsonb NOT NULL CHECK (jsonb_typeof(event_payload) = 'object'),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX hmd_connector_security_audit_recorded_at_idx
  ON hmd_connector_security_audit (recorded_at);
-- Fail closed for non-owner roles until reviewed policies/grants are supplied.
ALTER TABLE hmd_connector_security_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE hmd_connector_security_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON hmd_connector_security_records, hmd_connector_security_audit FROM PUBLIC;
-- Production requires explicit restricted service policies; this draft does not grant access.
