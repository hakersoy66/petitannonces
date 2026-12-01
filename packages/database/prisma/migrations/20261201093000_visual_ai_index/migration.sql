CREATE TABLE IF NOT EXISTS "ListingVisualEmbedding" (
  "mediaId" TEXT PRIMARY KEY REFERENCES "ListingMedia"("id") ON DELETE CASCADE,
  "sourceUpdatedAt" TIMESTAMP(3) NOT NULL,
  "embedding" JSONB,
  "indexedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "model" TEXT NOT NULL DEFAULT 'clip-vit-b32-int8-v1'
);
