CREATE TABLE IF NOT EXISTS daily_stats (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  country TEXT NOT NULL,
  source TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, country, source)
);

CREATE INDEX IF NOT EXISTS daily_stats_day_idx ON daily_stats(day);
