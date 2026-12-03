CREATE TABLE IF NOT EXISTS analytics_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at INTEGER NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('view', 'download')),
  path TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  country TEXT,
  referrer TEXT
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_created_at
  ON analytics_events (created_at);

CREATE INDEX IF NOT EXISTS idx_analytics_events_type_created_at
  ON analytics_events (event_type, created_at);

