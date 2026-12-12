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
const LEBONCOIN_RUN_TIMEOUT = 120;
const LEBONCOIN_PENDING_LIMIT = 140;
const APIFY_BASE = "https://api.apify.com/v2";
const inFlight = new Map<string, Promise<unknown>>();
let tableReady: Promise<unknown> | undefined;

type Actor = typeof actors[keyof typeof actors];
type Run = { id?: string; status?: string; statusMessage?: string; defaultDatasetId?: string };
type RunState = { apifyLookupState: "running"; runId: string } |
  { apifyLookupState: "timeout" | "empty" | "failed" };
type Reservation<T> = { adId: string; preview: T | RunState | null; ageSeconds: number };
type Claim<T> = { start: true; key: string } |
  { start: false; reservation: Reservation<T> | null; limited?: boolean };
type LookupOptions<T> = { url: string; adId: string; userId: string; token: string; parse: (rows: Record<string, unknown>[]) => T | null };
type LeboncoinResult<T> = { state: "ready"; preview: T } |
  { state: "pending" | "timeout" | "empty" | "failed" | "limited" };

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

function isRunState(value: unknown): value is RunState {
  return typeof value === "object" && value !== null && "apifyLookupState" in value;
}

async function claimLookup<T>(adId: string, userId: string, leboncoin?: { resume: boolean }): Promise<Claim<T>> {
  await prepareTable();
  return prisma.$transaction<Claim<T>>(async tx => {
    // All reservations, including retries, count in the same rolling budgets.
    await tx.$queryRaw`SELECT 1::integer FROM pg_advisory_xact_lock(1969386089, 1)`;
    await tx.$executeRaw`DELETE FROM "ApifyListingLookup" WHERE "requestedAt" <= now() - interval '24 hours'`;
    const retryKey = leboncoin ? `${adId}:retry` : adId;
    const reservations = await tx.$queryRaw<Array<Reservation<T>>>`
      SELECT "adId", "preview", EXTRACT(EPOCH FROM (now() - "requestedAt"))::integer AS "ageSeconds"
      FROM "ApifyListingLookup" WHERE "adId" IN (${adId}, ${retryKey})`;
    const existing = reservations.find(row => row.adId === retryKey) ?? reservations[0];
    const canRetry = leboncoin && !leboncoin.resume && existing?.adId === adId &&
      isRunState(existing.preview) && existing.preview.apifyLookupState === "timeout";
    if (existing && !canRetry) return { start: false, reservation: existing };
    if (leboncoin?.resume) return { start: false, reservation: null };

    const [usage] = await tx.$queryRaw<Array<{ total: number; userTotal: number }>>`
      SELECT count(*)::integer AS "total",
        (count(*) FILTER (WHERE "userId" = ${userId}))::integer AS "userTotal"
      FROM "ApifyListingLookup"`;
    if (!usage || usage.total >= DAILY_LIMIT || usage.userTotal >= DAILY_USER_LIMIT) {
      return { start: false, reservation: null, limited: true };
    }
    const key = canRetry ? retryKey : adId;
    await tx.$executeRaw`INSERT INTO "ApifyListingLookup" ("adId", "userId") VALUES (${key}, ${userId})`;
    return { start: true, key };
  });
}

function apifyHeaders(token: string) {
  return { authorization: `Bearer ${token}`, accept: "application/json" };
}

function validStorageId(id?: string): id is string {
  return !!id && /^[A-Za-z0-9]{10,40}$/.test(id);
}

async function startActor(token: string, url: string, actor: Actor, waitForFinish: number, timeout: number): Promise<Run> {
  const runUrl = new URL(`${APIFY_BASE}/actors/${actor.id}/runs`);
  runUrl.search = new URLSearchParams({
    waitForFinish: String(waitForFinish),
    timeout: String(timeout),
    maxTotalChargeUsd: MAX_CHARGE_USD,
    restartOnError: "false",
    forcePermissionLevel: "LIMITED_PERMISSIONS",
  }).toString();
  const response = await fetch(runUrl, {
    method: "POST",
    headers: { ...apifyHeaders(token), "content-type": "application/json" },
    body: JSON.stringify(actor.input(url)),
    redirect: "error",
    signal: AbortSignal.timeout((waitForFinish + 5) * 1000),
  });
  if (!response.ok) throw new Error("apify_import_failed");
  return (await response.json() as { data?: Run }).data ?? {};
}

async function datasetRows(token: string, datasetId: string, actor: Actor): Promise<Record<string, unknown>[]> {
  const datasetUrl = new URL(`${APIFY_BASE}/datasets/${datasetId}/items`);
  datasetUrl.search = new URLSearchParams({ limit: "2", fields: actor.fields }).toString();
  const dataset = await fetch(datasetUrl, { headers: apifyHeaders(token), redirect: "error", signal: AbortSignal.timeout(4000) });
  if (!dataset.ok) throw new Error("apify_import_failed");
  const rows: unknown = await dataset.json();
  if (!Array.isArray(rows)) throw new Error("apify_import_failed");
  return rows.filter((row): row is Record<string, unknown> => row !== null && typeof row === "object" && !Array.isArray(row));
}

async function storeLookup(key: string, value: unknown, runId?: string) {
  await prisma.$executeRaw`
    UPDATE "ApifyListingLookup" SET "preview" = ${JSON.stringify(value)}::jsonb
    WHERE "adId" = ${key}
      AND (${runId ?? null}::text IS NULL OR "preview"->>'runId' = ${runId ?? null})`;
}

async function completeLeboncoinRun<T>(key: string, run: Run, options: LookupOptions<T>, trackedRunId?: string): Promise<LeboncoinResult<T>> {
  if (run.status === "READY" || run.status === "RUNNING" || run.status === "TIMING-OUT") {
    if (!validStorageId(run.id)) throw new Error("apify_import_failed");
    if (!trackedRunId) await storeLookup(key, { apifyLookupState: "running", runId: run.id });
    return { state: "pending" };
  }
  if (run.status === "SUCCEEDED" && validStorageId(run.defaultDatasetId)) {
    const preview = options.parse(await datasetRows(options.token, run.defaultDatasetId, actors.leboncoin));
    if (preview) {
      await storeLookup(key, preview, trackedRunId);
      return { state: "ready", preview };
    }
  }
  const timedOut = run.status === "TIMED-OUT" ||
    (run.status === "SUCCEEDED" && /\btimeout\b/i.test(run.statusMessage ?? ""));
  const state = timedOut ? "timeout" : run.status === "SUCCEEDED" ? "empty" : "failed";
  await storeLookup(key, { apifyLookupState: state }, trackedRunId);
  return { state };
}

export async function lookupLeboncoinApifyPreview<T>(options: LookupOptions<T> & { resume: boolean }): Promise<LeboncoinResult<T>> {
  const claim = await claimLookup<T>(options.adId, options.userId, { resume: options.resume });
  if (claim.start) {
    try {
      const run = await startActor(options.token, options.url, actors.leboncoin, 22, LEBONCOIN_RUN_TIMEOUT);
      // Persist the provider ID before any result read so a temporary read failure never requires a second paid start.
      if (validStorageId(run.id)) {
        await storeLookup(claim.key, { apifyLookupState: "running", runId: run.id });
        if (run.status !== "SUCCEEDED" && run.status !== "TIMED-OUT" && run.status !== "FAILED" && run.status !== "ABORTED") {
          return { state: "pending" };
        }
        try {
          return await completeLeboncoinRun(claim.key, run, options, run.id);
        } catch { return { state: "pending" }; }
      }
    } catch {
      // The provider may already have accepted the run. Keep the reservation rather than starting it again.
    }
    await storeLookup(claim.key, { apifyLookupState: "failed" });
    return { state: "failed" };
  }
  if (claim.limited) return { state: "limited" };
  const saved = claim.reservation;
  if (!saved) return { state: "failed" };
  if (!saved.preview) return { state: saved.ageSeconds < LEBONCOIN_PENDING_LIMIT ? "pending" : "failed" };
  if (!isRunState(saved.preview)) return { state: "ready", preview: saved.preview };
  const status = saved.preview;
  if (status.apifyLookupState !== "running") return { state: status.apifyLookupState };
  if (!validStorageId(status.runId)) return { state: "failed" };
  try {
    const response = await fetch(`${APIFY_BASE}/actor-runs/${status.runId}`, {
      headers: apifyHeaders(options.token), redirect: "error", signal: AbortSignal.timeout(4000),
    });
    if (response.ok) {
      const { data } = await response.json() as { data?: Run };
      if (data?.id === status.runId) {
        const result = await completeLeboncoinRun(saved.adId, data, options, status.runId);
        if (result.state !== "pending" || saved.ageSeconds < LEBONCOIN_PENDING_LIMIT) return result;
      }
    }
  } catch {
    // The next status request can continue reading the existing run.
  }
  return { state: saved.ageSeconds < LEBONCOIN_PENDING_LIMIT ? "pending" : "failed" };
}

export async function lookupApifyListingPreview<T>(options: LookupOptions<T> & { source: "facebook" }): Promise<T | null> {
  const { userId, token, url, parse } = options;
  // Facebook keeps its current synchronous preview behavior and separate cache keys.
  const adId = `facebook:${options.adId}`;
  const pending = inFlight.get(adId);
  if (pending) return pending as Promise<T | null>;

  const lookup = (async () => {
    const claim = await claimLookup<T>(adId, userId);
    if (!claim.start) {
      const preview = claim.reservation?.preview;
      return preview && !isRunState(preview) ? preview : null;
    }
    const run = await startActor(token, url, actors.facebook, 22, 18);
    if (run.status !== "SUCCEEDED" || !validStorageId(run.defaultDatasetId)) throw new Error("apify_import_failed");
    const preview = parse(await datasetRows(token, run.defaultDatasetId, actors.facebook));
    if (preview) await storeLookup(claim.key, preview);
    return preview;
  })();
  inFlight.set(adId, lookup);
  try {
    return await lookup;
  } finally {
    inFlight.delete(adId);
  }
}
