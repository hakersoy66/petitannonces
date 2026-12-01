import {prisma} from "@pa/database";
type Row={id:string;slug:string;title:string|null;priceMinor:number|null;currency:string;city:string|null;imageUrl:string|null;categoryName:string;categorySlug:string;domain:string;reason:string};
export async function getAccountDiscovery(userId:string){
 const rows=await prisma.$queryRawUnsafe<Row[]>(`WITH RECURSIVE active_categories AS (
 SELECT id FROM "Category" WHERE "parentId" IS NULL AND "isActive"=TRUE
 UNION ALL SELECT c.id FROM "Category" c JOIN active_categories a ON c."parentId"=a.id WHERE c."isActive"=TRUE
 ), favorite_categories AS (
 SELECT l."categoryId",count(*)::int AS weight FROM (SELECT "listingId" FROM "FavoriteListing" WHERE "userId"=$1 ORDER BY "createdAt" DESC LIMIT 20) f JOIN "Listing" l ON l.id=f."listingId" AND l.status='PUBLISHED' GROUP BY l."categoryId"
 ), follows AS (SELECT "targetType","targetId" FROM "FollowSubscription" WHERE "followerUserId"=$1 ORDER BY "createdAt" DESC LIMIT 50),
 candidates AS (
 SELECT l.id,l.slug,l.title,l."priceMinor",l.currency,l.city,l."publishedAt",l."categoryId",c.name AS "categoryName",c.slug AS "categorySlug",c.domain::text AS domain,
 CASE WHEN EXISTS(SELECT 1 FROM follows f WHERE (f."targetType"='USER' AND f."targetId"=l."sellerId") OR (f."targetType"='STORE' AND f."targetId"=l."storeId" AND EXISTS(SELECT 1 FROM "Store" s WHERE s.id=l."storeId" AND s.status='ACTIVE'))) THEN 'FOLLOW' ELSE 'FAVORITE_CATEGORY' END AS reason,
 COALESCE(fc.weight,0) AS weight
 FROM "Listing" l JOIN "Category" c ON c.id=l."categoryId" JOIN active_categories a ON a.id=c.id JOIN "User" u ON u.id=l."sellerId" AND u.status='ACTIVE' LEFT JOIN favorite_categories fc ON fc."categoryId"=l."categoryId"
 WHERE l.status='PUBLISHED' AND l.slug IS NOT NULL AND l."sellerId"<>$1 AND NOT EXISTS(SELECT 1 FROM "FavoriteListing" f WHERE f."userId"=$1 AND f."listingId"=l.id)
 AND (fc.weight IS NOT NULL OR EXISTS(SELECT 1 FROM follows f WHERE (f."targetType"='USER' AND f."targetId"=l."sellerId") OR (f."targetType"='STORE' AND f."targetId"=l."storeId" AND EXISTS(SELECT 1 FROM "Store" s WHERE s.id=l."storeId" AND s.status='ACTIVE'))))
 ), ranked AS (SELECT *,row_number() OVER(PARTITION BY "categoryId" ORDER BY (reason='FOLLOW') DESC,"publishedAt" DESC NULLS LAST,id) AS pos FROM candidates)
 SELECT r.id,r.slug,r.title,r."priceMinor",r.currency,r.city,r."categoryName",r."categorySlug",r.domain,r.reason,
 (SELECT m."publicUrl" FROM "ListingMedia" m WHERE m."listingId"=r.id AND m.status='READY' ORDER BY m."isCover" DESC,m."sortOrder",m.id LIMIT 1) AS "imageUrl"
 FROM ranked r WHERE pos<=3 ORDER BY (reason='FOLLOW') DESC,weight DESC,"publishedAt" DESC NULLS LAST,id LIMIT 12`,userId);
 return {items:rows.map(({categoryName,categorySlug,domain,...r})=>({...r,category:{name:categoryName,slug:categorySlug,domain}}))};
}
