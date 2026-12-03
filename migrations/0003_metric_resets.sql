CREATE TABLE IF NOT EXISTS admin_metric_resets (
  metric TEXT PRIMARY KEY CHECK (metric IN ('views', 'visitors', 'downloads', 'github')),
  reset_at INTEGER NOT NULL,
  baseline INTEGER NOT NULL DEFAULT 0
);
