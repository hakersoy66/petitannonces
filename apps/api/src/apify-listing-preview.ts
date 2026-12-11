import { prisma } from "@pa/database";

const actors = {
  leboncoin: {
    id: "X0CLvyRjAOievM7oh",
    fields: "url,title,description,price,priceCents,location,images,attributes,status",
    input: (url: string) => ({ adUrls: [url], maxItems: 1, enrichSeller: false, enrichSellerPhone: false, enrichEmails: false }),
  },
  facebook: {
    id: "Y0QGH7cuqgKtNbEgt",
    fields: "id,custom_title,marketplace_listing_title,redacted_description,listing_price,location,location_text,condition,listing_photos,primary_listing_photo_url,is_hidden,is_live,is_pending,is_sold,is_draft,listing_is_rejected,attribute_data,energy_efficiency_class_eu,co2_emission_rating",
    input: (url: string) => ({ urls: [url], getListingDetails: true, getAllListingPhotos: true }),
  },
};
const MAX_CHARGE_USD = "0.02";
const DAILY_LIMIT = 20;
const DAILY_USER_LIMIT = 3;
const inFlight = new Map<string, Promise<unknown>>();
let tableReady: Promise<unknown> | undefined;

function prepareTable() {
  tableReady ??= prisma.$executeRaw`
    CREATE TABLE IF NOT EXISTS "ApifyListingLookup" (
      "adId" text PRIMARY KEY,
      "userId" text NOT NULL,
      "requestedAt" timestamptz NOT NULL DEFAULT now(),
      "preview" jsonb
    )`.catch(error => {
      tableReady = undefined;
      throw error;
    });
  return tableReady;
}

type Claim<T> = { start: true } | { start: false; preview: T | null };

async function claimLookup<T>(adId: string, userId: string): Promise<Claim<T>> {
  await prepareTable();
  return prisma.$transaction<Claim<T>>(async tx => {
    // Both counters and the single-ad reservation must hold across API instances.
    await tx.$queryRaw`SELECT 1::integer FROM pg_advisory_xact_lock(1969386089, 1)`;
    await tx.$executeRaw`DELETE FROM "ApifyListingLookup" WHERE "requestedAt" <= now() - interval '24 hours'`;
    const [existing] = await tx.$queryRaw<Array<{ preview: T | null }>>`
      SELECT "preview" FROM "ApifyListingLookup" WHERE "adId" = ${adId}`;
    if (existing) return { start: false, preview: existing.preview };

    const [usage] = await tx.$queryRaw<Array<{ total: number; userTotal: number }>>`
      SELECT count(*)::integer AS "total",
        (count(*) FILTER (WHERE "userId" = ${userId}))::integer AS "userTotal"
      FROM "ApifyListingLookup"`;
    if (!usage || usage.total >= DAILY_LIMIT || usage.userTotal >= DAILY_USER_LIMIT) return { start: false, preview: null };
    await tx.$executeRaw`INSERT INTO "ApifyListingLookup" ("adId", "userId") VALUES (${adId}, ${userId})`;
    return { start: true };
  });
}

async function fetchApifyListingRows(token: string, url: string, actor: typeof actors[keyof typeof actors]): Promise<Record<string, unknown>[]> {
  const headers = { authorization: `Bearer ${token}`, accept: "application/json" };
  const runUrl = new URL(`https://api.apify.com/v2/actors/${actor.id}/runs`);
  runUrl.search = new URLSearchParams({
    waitForFinish: "22",
    timeout: "18",
    maxTotalChargeUsd: MAX_CHARGE_USD,
    restartOnError: "false",
    forcePermissionLevel: "LIMITED_PERMISSIONS",
  }).toString();
  const response = await fetch(runUrl, {
    method: "POST",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify(actor.input(url)),
    redirect: "error",
    signal: AbortSignal.timeout(24000),
  });
  if (!response.ok) throw new Error("apify_import_failed");
  const { data } = await response.json() as { data?: { status?: string; defaultDatasetId?: string } };
  if (data?.status !== "SUCCEEDED" || !data.defaultDatasetId || !/^[A-Za-z0-9]{10,40}$/.test(data.defaultDatasetId)) {
    throw new Error("apify_import_failed");
  }

  const datasetUrl = new URL(`https://api.apify.com/v2/datasets/${data.defaultDatasetId}/items`);
  datasetUrl.search = new URLSearchParams({
    limit: "2",
    fields: actor.fields,
  }).toString();
  const dataset = await fetch(datasetUrl, { headers, redirect: "error", signal: AbortSignal.timeout(4000) });
  if (!dataset.ok) throw new Error("apify_import_failed");
  const rows: unknown = await dataset.json();
  if (!Array.isArray(rows)) throw new Error("apify_import_failed");
  return rows.filter((row): row is Record<string, unknown> => row !== null && typeof row === "object" && !Array.isArray(row));
}

export async function lookupApifyListingPreview<T>(options: {
  url: string;
  adId: string;
  source?: keyof typeof actors;
  userId: string;
  token: string;
  parse: (rows: Record<string, unknown>[]) => T | null;
}): Promise<T | null> {
  const { source = "leboncoin", userId, token, url, parse } = options;
  // Preserve existing Leboncoin cache keys and avoid collisions across marketplaces.
  const adId = source === "facebook" ? `facebook:${options.adId}` : options.adId;
  const pending = inFlight.get(adId);
  if (pending) return pending as Promise<T | null>;

  const lookup = (async () => {
    const claim = await claimLookup<T>(adId, userId);
    if (!claim.start) return claim.preview;
    // A failed or timed-out request retains its reservation. The provider may already have billed it.
    const preview = parse(await fetchApifyListingRows(token, url, actors[source]));
    if (preview) await prisma.$executeRaw`
      UPDATE "ApifyListingLookup" SET "preview" = ${JSON.stringify(preview)}::jsonb WHERE "adId" = ${adId}`;
    return preview;
  })();
  inFlight.set(adId, lookup);
  try {
    return await lookup;
  } finally {
    inFlight.delete(adId);
  }
}
