CREATE TABLE IF NOT EXISTS lajur.photo_contributions (
  id uuid PRIMARY KEY,
  blob_path text NOT NULL UNIQUE,
  sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  image_bytes integer NOT NULL CHECK (image_bytes BETWEEN 1 AND 2000000),
  model_version text NOT NULL,
  predicted_class text NOT NULL CHECK (predicted_class IN ('bus', 'car', 'motorbike')),
  prediction_score double precision NOT NULL CHECK (prediction_score BETWEEN 0 AND 1),
  corrected_class text NOT NULL CHECK (corrected_class IN ('bus', 'car', 'motorbike')),
  consent_version text NOT NULL,
  source_day_key text NOT NULL,
  consent_at timestamptz NOT NULL DEFAULT now(),
  uploaded_at timestamptz,
  review_status text NOT NULL DEFAULT 'pending'
    CHECK (review_status IN ('pending', 'approved', 'rejected')),
  CHECK (review_status <> 'approved' OR uploaded_at IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS photo_contributions_source_day_idx
  ON lajur.photo_contributions (source_day_key);

ALTER TABLE lajur.photo_contributions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON lajur.photo_contributions FROM PUBLIC;
