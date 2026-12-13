-- Daily count of NIBI's Gemini requests, so the server stops before the free tier's daily quota.
-- day: date in America/Los_Angeles, when Gemini API daily quotas reset.
CREATE TABLE IF NOT EXISTS ai_usage (
  day TEXT PRIMARY KEY,
  requests INTEGER NOT NULL DEFAULT 0
);
