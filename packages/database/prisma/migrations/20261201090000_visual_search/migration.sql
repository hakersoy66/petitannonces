CREATE TABLE IF NOT EXISTS "ListingVisualIndex" (
  "mediaId" TEXT PRIMARY KEY REFERENCES "ListingMedia"("id") ON DELETE CASCADE,
  "sourceUpdatedAt" TIMESTAMP(3) NOT NULL,
  "descriptor" JSONB,
  "indexedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "version" INTEGER NOT NULL DEFAULT 1
);
