import {prisma} from "@pa/database";
type Counts={registered:number;verified:number;prepared:number;published:number;mature:number;verified7:number;published7:number};
type Group=Counts&{kind:string};
// Cohort is formed from accounts created in the selected window, not anonymous visitors.
// A retained listing is evidence of activity, not a complete historical event log.
export async function getActivation(start:Date,end:Date){
 const [groups,traffic]=await Promise.all([
 prisma.$queryRawUnsafe<Group[]>(`WITH cohort AS (SELECT id,kind::text AS kind,"createdAt","emailVerifiedAt" FROM "User" WHERE "createdAt">=$1 AND "createdAt"<$2), evidence AS (
 SELECT c.*, COALESCE(c."emailVerifiedAt" >= c."createdAt" AND c."emailVerifiedAt" < $2,false) AS verified,
 EXISTS(SELECT 1 FROM "Listing" l WHERE l."sellerId"=c.id AND l."createdAt">=c."createdAt" AND l."createdAt"<$2 AND (l."publishedAt" IS NOT NULL AND l."publishedAt"<$2 OR l."draftSavedAt" IS NOT NULL AND l."draftSavedAt"<$2 OR l.status<>'DRAFT')) AS prepared,
 EXISTS(SELECT 1 FROM "Listing" l WHERE l."sellerId"=c.id AND l."createdAt">=c."createdAt" AND l."publishedAt">=c."createdAt" AND l."publishedAt"<$2) AS published,
 c."createdAt"+interval '7 days' <= $2 AS mature,
 COALESCE(c."emailVerifiedAt">=c."createdAt" AND c."emailVerifiedAt"<=c."createdAt"+interval '7 days',false) AS verified7,
 EXISTS(SELECT 1 FROM "Listing" l WHERE l."sellerId"=c.id AND l."createdAt">=c."createdAt" AND l."publishedAt">=c."createdAt" AND l."publishedAt"<=c."createdAt"+interval '7 days') AS published7
 FROM cohort c) SELECT kind,count(*)::int AS registered,count(*) FILTER(WHERE verified)::int AS verified,count(*) FILTER(WHERE verified AND (prepared OR published))::int AS prepared,count(*) FILTER(WHERE verified AND published)::int AS published,count(*) FILTER(WHERE mature)::int AS mature,count(*) FILTER(WHERE mature AND verified7)::int AS "verified7",count(*) FILTER(WHERE mature AND verified7 AND published7)::int AS "published7" FROM evidence GROUP BY kind ORDER BY kind`,start,end),
 prisma.$queryRawUnsafe<Array<{sessions:number;signupSessions:number;listingSessions:number}>>(`WITH sessions AS (SELECT "sessionId","startedAt" FROM "SiteAnalyticsSession" WHERE "startedAt">=($1::timestamp AT TIME ZONE 'UTC') AND "startedAt"<($2::timestamp AT TIME ZONE 'UTC')), flags AS (SELECT s."sessionId",bool_or(e.event='SIGN_UP_COMPLETED') AS signup,bool_or(e.event='LISTING_SUBMITTED') AS submitted FROM sessions s LEFT JOIN "SiteAnalyticsEvent" e ON e."sessionId"=s."sessionId" AND e."createdAt">=s."startedAt" AND e."createdAt"<($2::timestamp AT TIME ZONE 'UTC') AND e.event IN ('SIGN_UP_COMPLETED','LISTING_SUBMITTED') GROUP BY s."sessionId") SELECT count(*)::int AS sessions,count(*) FILTER(WHERE signup)::int AS "signupSessions",count(*) FILTER(WHERE submitted)::int AS "listingSessions" FROM flags`,start,end)
 ]);
 const total:Counts={registered:0,verified:0,prepared:0,published:0,mature:0,verified7:0,published7:0};for(const g of groups)for(const k of Object.keys(total) as Array<keyof Counts>)total[k]+=g[k];
 return {total,groups,traffic:traffic[0]??{sessions:0,signupSessions:0,listingSessions:0}};
}
