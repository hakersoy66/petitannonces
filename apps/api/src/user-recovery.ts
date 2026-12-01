import { randomUUID } from "node:crypto";
import { prisma } from "@pa/database";
import type { FastifyInstance } from "fastify";
import { deliverUserEvent } from "./notification-delivery.js";
import { requireAdminRoles } from "./rbac.js";
import { runObservedJob } from "./job-observability.js";
import {ensureListingEditSessionTable} from "./listing-edit-session.js";
import { evaluateListing } from "./publication.js";

const FIRST_DRAFT_DELAY_MINUTES=90;
const SECOND_DRAFT_DELAY_HOURS=24;
const WORKER_INTERVAL_MS=15*60_000;
function retentionHours(){const n=Number(process.env.ABANDONED_DRAFT_RETENTION_HOURS??48);return Number.isFinite(n)?Math.max(1,n):48}
const ADMIN_ROLES=["SUPER_ADMIN","ADMIN","SUPPORT","MARKETING","MODERATOR"] as const;

type DraftRow={
 id:string;sellerId:string;title:string|null;updatedAt:Date;draftSavedAt:Date|null;email:string;name:string;
};

export async function ensureUserRecoverySchema(){
 await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS "DraftRecoveryReminder" (
  "id" TEXT PRIMARY KEY,
  "listingId" TEXT NOT NULL REFERENCES "Listing"("id") ON DELETE CASCADE,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "stage" TEXT NOT NULL,
  "queuedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE("listingId","stage")
 )`);
 await prisma.$executeRawUnsafe(`ALTER TABLE "DraftRecoveryReminder" ADD COLUMN IF NOT EXISTS "readyToPublish" BOOLEAN NOT NULL DEFAULT FALSE`);
 await prisma.$executeRawUnsafe(`ALTER TABLE "DraftRecoveryReminder" ADD COLUMN IF NOT EXISTS "resumeStep" INTEGER`);
 await prisma.$executeRawUnsafe(`ALTER TABLE "DraftRecoveryReminder" ADD COLUMN IF NOT EXISTS "qualityScore" INTEGER`);
 await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "DraftRecoveryReminder_user_created_idx" ON "DraftRecoveryReminder"("userId","createdAt" DESC)`);
}

async function claim(listingId:string,userId:string,stage:"90M"|"24H"|"READY"){
 const rows=await prisma.$queryRawUnsafe<Array<{id:string}>>(
  `INSERT INTO "DraftRecoveryReminder" ("id","listingId","userId","stage") VALUES ($1,$2,$3,$4) ON CONFLICT ("listingId","stage") DO NOTHING RETURNING "id"`,
  randomUUID(),listingId,userId,stage,
 );
 return rows[0]?.id??null;
}

async function refreshDraftQualitySnapshots(limit=30){
 const rows=await prisma.$queryRawUnsafe<Array<{id:string;sellerId:string}>>(`
  SELECT l."id",l."sellerId" FROM "Listing" l
  JOIN "User" uq ON uq."id"=l."sellerId" AND uq."status"='ACTIVE'
  LEFT JOIN "ListingQualitySnapshot" q ON q."listingId"=l."id"
  WHERE l."status"='DRAFT'
   AND NOT EXISTS(SELECT 1 FROM "ListingSpamHold" sh WHERE sh."userId"=l."sellerId" AND sh."status" IN ('PENDING','REJECTED'))
   AND l."updatedAt">(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')-INTERVAL '30 days'
   AND l."updatedAt"<=(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')-INTERVAL '30 minutes'
   AND (COALESCE(length(BTRIM(l."title")),0)>=5 OR COALESCE(length(BTRIM(l."description")),0)>=20 OR EXISTS(SELECT 1 FROM "ListingMedia" lm WHERE lm."listingId"=l."id"))
   AND (q."listingId" IS NULL OR ((q."assessedAt" AT TIME ZONE 'Europe/Paris') AT TIME ZONE 'UTC')<l."updatedAt")
  ORDER BY l."updatedAt" DESC LIMIT $1`,limit);
 let refreshed=0;
 for(const row of rows){
  try{
   const result=await evaluateListing(row.id,row.sellerId);if(!result)continue;
   await prisma.$executeRawUnsafe(`INSERT INTO "ListingQualitySnapshot" ("listingId","sellerId","score","level","issues","assessedAt") VALUES ($1,$2,$3,$4,$5::jsonb,CURRENT_TIMESTAMP) ON CONFLICT ("listingId") DO UPDATE SET "sellerId"=EXCLUDED."sellerId","score"=EXCLUDED."score","level"=EXCLUDED."level","issues"=EXCLUDED."issues","assessedAt"=CURRENT_TIMESTAMP`,row.id,row.sellerId,result.quality.score,result.quality.level,JSON.stringify(result.quality.issues));
   refreshed++;
  }catch{}
 }
 return refreshed;
}

function recoveryIssueStep(code:string){if(code==="title_required")return 0;if(code==="ready_photo_required")return 1;if(["price_required","monthly_rent_required","hourly_rate_required","package_weight_required","package_dimensions_required","no_delivery_method"].includes(code))return 3;return 2}
async function draftRecoveryState(row:DraftRow){
 const result=await evaluateListing(row.id,row.sellerId).catch(()=>null);
 if(!result)return{ready:false,resumeStep:2,qualityScore:null as number|null};
 const steps=result.errors.map(recoveryIssueStep).filter(step=>Number.isInteger(step));
 return{ready:result.ready,resumeStep:result.ready?5:(steps.length?Math.min(...steps):2),qualityScore:Number(result.quality?.score??0)};
}

async function queueDraftReminder(row:DraftRow,stage:"90M"|"24H"){

 const current=await prisma.$queryRawUnsafe<Array<{id:string}>>(`SELECT l.id FROM "Listing" l JOIN "User" u ON u.id=l."sellerId" WHERE l.id=$1 AND l."sellerId"=$2 AND l.status='DRAFT' AND l."updatedAt"=$3 AND u.status='ACTIVE' AND u."emailVerifiedAt" IS NOT NULL AND l."updatedAt">(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')-($4::double precision*interval '1 hour')+interval '2 hours' AND NOT EXISTS(SELECT 1 FROM "ListingEditSession" es WHERE es."workingListingId"=l.id) AND NOT EXISTS(SELECT 1 FROM "ListingSpamHold" sh WHERE sh."userId"=l."sellerId" AND sh.status IN ('PENDING','REJECTED'))`,row.id,row.sellerId,row.updatedAt,retentionHours());if(!current.length)return false;
 const reminderId=await claim(row.id,row.sellerId,stage);if(!reminderId)return false;
 const state=await draftRecoveryState(row);
 const listingTitle=row.title?.trim()||"votre annonce";
 const title=state.ready?(stage==="90M"?"Votre annonce est prête à publier":"Votre annonce est toujours prête à publier"):(stage==="90M"?"Votre annonce vous attend":"Souhaitez-vous terminer votre annonce ?");
 const body=state.ready
  ?`« ${listingTitle} » est complète et prête pour la dernière confirmation. Reprenez directement à l’étape Publication pour l’envoyer en modération.`
  :stage==="90M"
   ?`Vous avez commencé « ${listingTitle} » sans terminer la publication. Reprenez votre brouillon avant sa suppression automatique.`
   :`Votre brouillon « ${listingTitle} » est toujours disponible. Terminez-le avant sa suppression automatique.`;
 try{
  const delivery=await deliverUserEvent({
   userId:row.sellerId,eventKind:"LISTING",notificationKind:"LISTING",title,body:body+` Les brouillons non terminés sont supprimés après ${retentionHours()} h d’inactivité.`,
   actionUrl:`/deposer-une-annonce?listingId=${encodeURIComponent(row.id)}&resumeStep=${state.resumeStep}`,
   dedupeKey:`draft-recovery:${row.id}:${stage.toLowerCase()}`,
   metadata:{source:"DRAFT_RECOVERY",listingId:row.id,stage,readyToPublish:state.ready,resumeStep:state.resumeStep,qualityScore:state.qualityScore},
  });
  if(!delivery.inApp&&!delivery.emailQueued&&!delivery.pushQueued)return false;
  await prisma.$executeRawUnsafe(`UPDATE "DraftRecoveryReminder" SET "queuedAt"=CURRENT_TIMESTAMP,"readyToPublish"=$2,"resumeStep"=$3,"qualityScore"=$4 WHERE "id"=$1`,reminderId,state.ready,state.resumeStep,state.qualityScore);
  return true;
 }catch(error){
  await prisma.$executeRawUnsafe(`DELETE FROM "DraftRecoveryReminder" WHERE "id"=$1`,reminderId).catch(()=>undefined);
  throw error;
 }
}

export async function runDraftRecoverySweep(){
 await ensureUserRecoverySchema();await ensureListingEditSessionTable();
 return runObservedJob("draft-recovery-sweep",async()=>{
  const qualityRefreshed=await refreshDraftQualitySnapshots().catch(()=>0);
  // One first reminder, regardless of completion. Legacy READY counts as a first reminder.
  const first=await prisma.$queryRawUnsafe<DraftRow[]>(`
   SELECT l."id",l."sellerId",l."title",l."updatedAt",l."draftSavedAt",u."email",'' AS "name"
   FROM "Listing" l JOIN "User" u ON u."id"=l."sellerId" AND u."status"='ACTIVE' AND u."emailVerifiedAt" IS NOT NULL
   WHERE l."status"='DRAFT'
    AND l."updatedAt"<=(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')-INTERVAL '90 minutes'
    AND l."updatedAt">(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')-($1::double precision*interval '1 hour')+interval '2 hours'
    AND (COALESCE(length(BTRIM(l."title")),0)>=5 OR COALESCE(length(BTRIM(l."description")),0)>=20 OR EXISTS(SELECT 1 FROM "ListingMedia" lm WHERE lm."listingId"=l."id" AND lm.status='READY'))
    AND NOT EXISTS(SELECT 1 FROM "ListingEditSession" es WHERE es."workingListingId"=l.id)
    AND NOT EXISTS(SELECT 1 FROM "ListingSpamHold" sh WHERE sh."userId"=l."sellerId" AND sh.status IN ('PENDING','REJECTED'))
    AND NOT EXISTS(SELECT 1 FROM "DraftRecoveryReminder" r WHERE r."listingId"=l.id AND r.stage IN ('90M','READY'))
    AND NOT EXISTS(SELECT 1 FROM "DraftRecoveryReminder" r WHERE r."userId"=l."sellerId" AND r."createdAt">=CURRENT_TIMESTAMP-INTERVAL '12 hours')
   ORDER BY l."updatedAt" ASC LIMIT 80`,retentionHours());
  let firstQueued=0,secondQueued=0,failed=0;const contacted=new Set<string>();
  for(const row of first){if(contacted.has(row.sellerId))continue;try{if(await queueDraftReminder(row,"90M")){firstQueued++;contacted.add(row.sellerId)}}catch{failed++}}
  const second=await prisma.$queryRawUnsafe<DraftRow[]>(`
   SELECT l."id",l."sellerId",l."title",l."updatedAt",l."draftSavedAt",u."email",'' AS "name"
   FROM "Listing" l JOIN "User" u ON u."id"=l."sellerId" AND u."status"='ACTIVE' AND u."emailVerifiedAt" IS NOT NULL
   WHERE l."status"='DRAFT'
    AND l."updatedAt"<=(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')-INTERVAL '24 hours'
    AND l."updatedAt">(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')-($1::double precision*interval '1 hour')+interval '2 hours'
    AND EXISTS(SELECT 1 FROM "DraftRecoveryReminder" r WHERE r."listingId"=l.id AND r.stage IN ('90M','READY') AND r."queuedAt"<=CURRENT_TIMESTAMP-INTERVAL '24 hours')
    AND NOT EXISTS(SELECT 1 FROM "DraftRecoveryReminder" r WHERE r."listingId"=l.id AND r.stage='24H')
    AND NOT EXISTS(SELECT 1 FROM "ListingEditSession" es WHERE es."workingListingId"=l.id)
    AND NOT EXISTS(SELECT 1 FROM "ListingSpamHold" sh WHERE sh."userId"=l."sellerId" AND sh.status IN ('PENDING','REJECTED'))
    AND NOT EXISTS(SELECT 1 FROM "DraftRecoveryReminder" r WHERE r."userId"=l."sellerId" AND r."createdAt">=CURRENT_TIMESTAMP-INTERVAL '12 hours')
   ORDER BY l."updatedAt" ASC LIMIT 80`,retentionHours());
  for(const row of second){if(contacted.has(row.sellerId))continue;try{if(await queueDraftReminder(row,"24H")){secondQueued++;contacted.add(row.sellerId)}}catch{failed++}}
  return{qualityRefreshed,firstCandidates:first.length,readyCandidates:0,secondCandidates:second.length,firstQueued,readyQueued:0,secondQueued,failed};
 });
}

export async function registerUserRecoveryRoutes(app:FastifyInstance){
 await ensureUserRecoverySchema();
 app.get("/admin/user-attention",{preHandler:requireAdminRoles([...ADMIN_ROLES])},async(_request,reply)=>{
  const [technical,drafts,checkouts,quality,recoverySummary]=await Promise.all([
   prisma.$queryRawUnsafe<Array<any>>(`
    SELECT e."userId",u."email",COALESCE(p."displayName",NULLIF(TRIM(CONCAT_WS(' ',p."firstName",p."lastName")),''),u."email") AS "name",
      e."event",COUNT(*)::int AS "count",MAX(e."createdAt") AS "lastAt",MAX(e."path") AS "path"
    FROM "SiteAnalyticsEvent" e
    JOIN "User" u ON u."id"=e."userId" AND u."status"='ACTIVE'
    LEFT JOIN "UserProfile" p ON p."userId"=u."id"
    WHERE e."userId" IS NOT NULL
      AND NOT EXISTS(SELECT 1 FROM "ListingSpamHold" sh WHERE sh."userId"=e."userId" AND sh."status" IN ('PENDING','REJECTED')) AND e."createdAt">=CURRENT_TIMESTAMP-INTERVAL '24 hours'
      AND e."event" IN ('PHOTO_UPLOAD_FAILED','LISTING_PUBLISH_FAILED','CHECKOUT_FAILED')
    GROUP BY e."userId",u."email",p."displayName",p."firstName",p."lastName",e."event"
    HAVING COUNT(*)>=2
    ORDER BY COUNT(*) DESC,MAX(e."createdAt") DESC LIMIT 30`),
   prisma.$queryRawUnsafe<Array<any>>(`
    SELECT l."id" AS "listingId",l."sellerId" AS "userId",l."title",l."updatedAt",l."draftSavedAt",u."email",
      COALESCE(p."displayName",NULLIF(TRIM(CONCAT_WS(' ',p."firstName",p."lastName")),''),u."email") AS "name",
      EXISTS(SELECT 1 FROM "DraftRecoveryReminder" r WHERE r."listingId"=l."id" AND r."stage" IN ('90M','READY') AND r."queuedAt" IS NOT NULL) AS "reminded",
      COALESCE(rr."readyToPublish",FALSE) AS "readyToPublish",COALESCE(rr."qualityScore",q."score")::int AS "completionScore",rr."resumeStep"
    FROM "Listing" l JOIN "User" u ON u."id"=l."sellerId" AND u."status"='ACTIVE'
    LEFT JOIN "UserProfile" p ON p."userId"=u."id"
    LEFT JOIN "ListingQualitySnapshot" q ON q."listingId"=l."id"
    LEFT JOIN LATERAL (SELECT r."readyToPublish",r."qualityScore",r."resumeStep" FROM "DraftRecoveryReminder" r WHERE r."listingId"=l."id" ORDER BY r."createdAt" DESC LIMIT 1) rr ON TRUE
    WHERE l."status"='DRAFT'
      AND NOT EXISTS(SELECT 1 FROM "ListingSpamHold" sh WHERE sh."userId"=l."sellerId" AND sh."status" IN ('PENDING','REJECTED')) AND l."updatedAt"<=(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')-INTERVAL '${FIRST_DRAFT_DELAY_MINUTES} minutes'
      AND l."updatedAt">(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')-INTERVAL '14 days'
      AND (COALESCE(length(BTRIM(l."title")),0)>=5 OR COALESCE(length(BTRIM(l."description")),0)>=20 OR EXISTS(SELECT 1 FROM "ListingMedia" lm WHERE lm."listingId"=l."id"))
    ORDER BY l."updatedAt" DESC LIMIT 30`),
   prisma.$queryRawUnsafe<Array<any>>(`
    SELECT o."id" AS "orderId",o."buyerId" AS "userId",o."orderNumber",o."createdAt",o."totalAmountMinor",o."currency",
      l."title",u."email",COALESCE(pf."displayName",NULLIF(TRIM(CONCAT_WS(' ',pf."firstName",pf."lastName")),''),u."email") AS "name"
    FROM "MarketplaceOrder" o JOIN "Listing" l ON l."id"=o."listingId" JOIN "User" u ON u."id"=o."buyerId" AND u."status"='ACTIVE'
    LEFT JOIN "UserProfile" pf ON pf."userId"=u."id"
    WHERE o."status"='PENDING_PAYMENT'
      AND NOT EXISTS(SELECT 1 FROM "ListingSpamHold" sh WHERE sh."userId"=o."buyerId" AND sh."status" IN ('PENDING','REJECTED')) AND o."createdAt"<=CURRENT_TIMESTAMP-INTERVAL '30 minutes'
      AND NOT EXISTS(SELECT 1 FROM "MarketplacePayment" mp WHERE mp."orderId"=o."id" AND mp."status" IN ('AUTHORIZED','CAPTURED','PARTIALLY_REFUNDED','REFUNDED'))
    ORDER BY o."createdAt" DESC LIMIT 30`),
   prisma.$queryRawUnsafe<Array<any>>(`
    SELECT q."listingId",q."sellerId" AS "userId",q."score",q."level",q."issues",q."assessedAt",l."title",u."email",
      COALESCE(p."displayName",NULLIF(TRIM(CONCAT_WS(' ',p."firstName",p."lastName")),''),u."email") AS "name"
    FROM "ListingQualitySnapshot" q JOIN "Listing" l ON l."id"=q."listingId" JOIN "User" u ON u."id"=q."sellerId" AND u."status"='ACTIVE'
    LEFT JOIN "UserProfile" p ON p."userId"=u."id"
    WHERE l."status"='DRAFT'
      AND NOT EXISTS(SELECT 1 FROM "ListingSpamHold" sh WHERE sh."userId"=q."sellerId" AND sh."status" IN ('PENDING','REJECTED')) AND l."updatedAt"<=(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')-INTERVAL '30 minutes' AND q."score"<70 AND ((q."assessedAt" AT TIME ZONE 'Europe/Paris') AT TIME ZONE 'UTC')>=l."updatedAt" AND q."assessedAt">=CURRENT_TIMESTAMP-INTERVAL '30 days'
    ORDER BY q."score" ASC,q."assessedAt" DESC LIMIT 30`),
   prisma.$queryRawUnsafe<Array<any>>(`
    SELECT COUNT(DISTINCT "listingId") FILTER(WHERE "stage" IN ('90M','READY') AND "queuedAt" IS NOT NULL)::int AS "firstReminders",
      COUNT(*) FILTER(WHERE "stage"='24H' AND "queuedAt" IS NOT NULL)::int AS "secondReminders"
    FROM "DraftRecoveryReminder" WHERE "createdAt">=CURRENT_TIMESTAMP-INTERVAL '30 days'`),
  ]);
  const eventLabels:Record<string,string>={
   PHOTO_UPLOAD_FAILED:"Échecs d’envoi de photos",
   LISTING_PUBLISH_FAILED:"Échecs de publication",
   CHECKOUT_FAILED:"Échecs de préparation du paiement",
  };
  return reply.send({
   config:{draftFirstDelayMinutes:FIRST_DRAFT_DELAY_MINUTES,draftSecondDelayHours:SECOND_DRAFT_DELAY_HOURS,draftRetentionHours:retentionHours()},
   summary:{technicalAlerts:technical.length,abandonedDrafts:drafts.length,readyDrafts:drafts.filter(row=>Boolean(row.readyToPublish)).length,highCompletionDrafts:drafts.filter(row=>Number(row.completionScore??0)>=80).length,abandonedCheckouts:checkouts.length,lowQualityDrafts:quality.length,firstDraftReminders:Number(recoverySummary[0]?.firstReminders??0),secondDraftReminders:Number(recoverySummary[0]?.secondReminders??0)},
   technical:technical.map(row=>({...row,label:eventLabels[String(row.event)]??String(row.event),count:Number(row.count??0)})),
   drafts,
   checkouts:checkouts.map(row=>({...row,totalAmountMinor:Number(row.totalAmountMinor??0)})),
   quality:quality.map(row=>({...row,score:Number(row.score??0)})),
  });
 });
 app.post("/admin/user-attention/run-draft-recovery",{preHandler:requireAdminRoles(["SUPER_ADMIN","ADMIN","MARKETING"])},async(_request,reply)=>reply.send(await runDraftRecoverySweep()));
}

export function startDraftRecoveryWorker(log?:{info:(value:unknown,message?:string)=>void;error:(value:unknown,message?:string)=>void}){
 let running=false;
 const tick=async()=>{if(running)return;running=true;try{const result=await runDraftRecoverySweep();if(Number((result as any)?.firstQueued??0)+Number((result as any)?.secondQueued??0)>0)log?.info(result,"draft recovery sweep processed")}catch(error){log?.error(error,"draft recovery sweep failed")}finally{running=false}};
 const first=setTimeout(()=>void tick(),90_000);first.unref();
 const timer=setInterval(()=>void tick(),WORKER_INTERVAL_MS);timer.unref();return timer;
}
