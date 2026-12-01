-- Admin system overview lists the latest jobs across all job names.
CREATE INDEX IF NOT EXISTS "MarketplaceJobRun_startedAt_idx" ON "MarketplaceJobRun" ("startedAt" DESC);
CREATE INDEX IF NOT EXISTS "MarketplaceJobRun_failed_startedAt_idx" ON "MarketplaceJobRun" ("startedAt" DESC) WHERE status='FAILED';
