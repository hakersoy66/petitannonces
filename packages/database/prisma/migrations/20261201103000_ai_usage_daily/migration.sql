CREATE TABLE IF NOT EXISTS "AiUsageDaily" (
  "day" DATE NOT NULL,
  "feature" TEXT NOT NULL,
  "outcome" TEXT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY ("day","feature","outcome")
);
INSERT INTO "AiUsageDaily" ("day","feature","outcome","count") VALUES ((now() AT TIME ZONE 'Europe/Paris')::date,'tracking','start',0) ON CONFLICT DO NOTHING;
