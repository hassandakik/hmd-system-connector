-- Optional isolated host store. Only the trusted device adapter may insert.
CREATE TABLE hmd_physical_evidence (
  id text PRIMARY KEY CHECK (id ~ '^[A-Za-z0-9_-]{43}$'),
  data jsonb NOT NULL,
  device_id text NOT NULL CHECK(length(device_id) BETWEEN 1 AND 128),
  event_id text NOT NULL CHECK(length(event_id) BETWEEN 1 AND 128),
  received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  consumed_at timestamptz,
  UNIQUE(device_id,event_id),
  CHECK(data->>'kind' IN ('scan','attendance','count')),
  CHECK(jsonb_typeof(data->'expiresAt')='number')
);
REVOKE ALL ON hmd_physical_evidence FROM PUBLIC;
