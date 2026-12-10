CREATE TABLE IF NOT EXISTS lajur.retraining_jobs (
  id uuid PRIMARY KEY,
  status text NOT NULL CHECK (status IN ('running', 'completed', 'skipped', 'failed')),
  started_at timestamptz NOT NULL DEFAULT now(),
  lease_until timestamptz NOT NULL,
  finished_at timestamptz,
  detail text,
  report jsonb,
  CHECK ((status = 'running') = (finished_at IS NULL)),
  CHECK ((status = 'completed') = (report IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS retraining_jobs_one_running
  ON lajur.retraining_jobs ((status)) WHERE status = 'running';

ALTER TABLE lajur.retraining_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON lajur.retraining_jobs FROM PUBLIC;
