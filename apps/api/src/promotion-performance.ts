import {prisma} from "@pa/database";
type Raw={id:string;listingId:string;title:string|null;listingStatus:string;name:string;source:string;status:string;startsAt:Date|null;endsAt:Date|null;createdAt:Date;observedFrom:Date|null;observedUntil:Date|null;hours:number|null;views:number|null;previousViews:number|null};
export async function getPromotionPerformance(userId:string){
 const rows=await prisma.$queryRawUnsafe<Raw[]>(`WITH history AS (
 SELECT lp.id,lp."listingId",l.title,l.status::text AS "listingStatus",p.name,lp.source,lp.status::text AS status,lp."startsAt",lp."endsAt",lp."createdAt"
 FROM "ListingPromotion" lp JOIN "Listing" l ON l.id=lp."listingId" AND l."sellerId"=lp."userId" JOIN "PromotionProduct" p ON p.id=lp."productId"
 WHERE lp."userId"=$1 ORDER BY lp."createdAt" DESC,lp.id LIMIT 50
 ), window_end AS (
 SELECT *,CASE WHEN status IN ('ACTIVE','EXPIRED') AND "startsAt"<=CURRENT_TIMESTAMP THEN LEAST(COALESCE("endsAt",CURRENT_TIMESTAMP),CURRENT_TIMESTAMP) END AS "observedUntil" FROM history
 ), windows AS (
 SELECT *,CASE WHEN "observedUntil">"startsAt" THEN GREATEST("startsAt","observedUntil"-INTERVAL '30 days') END AS "observedFrom" FROM window_end
 ) SELECT w.*,CASE WHEN "observedFrom" IS NOT NULL THEN EXTRACT(EPOCH FROM ("observedUntil"-"observedFrom"))::float/3600 END AS hours,
 CASE WHEN "observedFrom" IS NOT NULL THEN (SELECT count(*)::int FROM "ListingView" v WHERE v."listingId"=w."listingId" AND v."createdAt">=w."observedFrom" AND v."createdAt"<w."observedUntil") END AS views,
 CASE WHEN "observedFrom" IS NOT NULL THEN (SELECT count(*)::int FROM "ListingView" v WHERE v."listingId"=w."listingId" AND v."createdAt">=w."observedFrom"-("observedUntil"-"observedFrom") AND v."createdAt"<w."observedFrom") END AS "previousViews"
 FROM windows w ORDER BY w."createdAt" DESC,w.id`,userId);
 const now=Date.now();return {asOf:new Date(now).toISOString(),items:rows.map(r=>({...r,displayStatus:r.status==="ACTIVE"?(r.endsAt&&r.endsAt.getTime()<=now?"EXPIRED":r.startsAt&&r.startsAt.getTime()>now?"SCHEDULED":r.startsAt?"ACTIVE":"PENDING"):r.status}))};
}
