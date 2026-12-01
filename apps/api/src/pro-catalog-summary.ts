import {prisma} from "@pa/database";
import {getAdminUserPermissions} from "./admin-user-permissions.js";
import {getCommercialPermission} from "./admin-commercial-permissions.js";
export async function getProCatalogSummary(userId:string){
 const [plans,counts,storePlans,storeCounts,permissions,commercial]=await Promise.all([
 prisma.$queryRaw<Array<{cap:number|null;name:string}>>`SELECT p."maxActiveListings" AS cap,p.name FROM "ProfessionalSubscription" s JOIN "ProfessionalPlan" p ON p.id=s."planId" WHERE s."userId"=${userId} AND ((s.status='TRIALING' AND s."trialEndsAt">CURRENT_TIMESTAMP) OR (s.status='ACTIVE' AND (s."currentPeriodEnd" IS NULL OR s."currentPeriodEnd">CURRENT_TIMESTAMP))) ORDER BY p."maxActiveListings" DESC NULLS FIRST,s."createdAt" DESC LIMIT 1`,
 prisma.$queryRaw<Array<{storeId:string|null;published:number;pending:number;drafts:number;expired:number;extra:number}>>`SELECT l."storeId",count(*) FILTER(WHERE l.status='PUBLISHED')::int AS published,count(*) FILTER(WHERE l.status='PENDING')::int AS pending,count(*) FILTER(WHERE l.status='DRAFT')::int AS drafts,count(*) FILTER(WHERE l.status='EXPIRED')::int AS expired,count(*) FILTER(WHERE l.status IN ('PENDING','PUBLISHED') AND EXISTS(SELECT 1 FROM "ListingExtraPublication" e WHERE e."listingId"=l.id AND e."userId"=l."sellerId" AND e."paidAt" IS NOT NULL))::int AS extra FROM "Listing" l WHERE l."sellerId"=${userId} GROUP BY l."storeId"`,
 prisma.$queryRaw<Array<{cap:number}>>`SELECT p."maxStores" AS cap FROM "ProfessionalSubscription" s JOIN "ProfessionalPlan" p ON p.id=s."planId" WHERE s."userId"=${userId} AND ((s.status='TRIALING' AND s."trialEndsAt">CURRENT_TIMESTAMP) OR (s.status='ACTIVE' AND (s."currentPeriodEnd" IS NULL OR s."currentPeriodEnd">CURRENT_TIMESTAMP))) ORDER BY p."maxStores" DESC,s."createdAt" DESC LIMIT 1`,
 prisma.store.findMany({where:{ownerId:userId},select:{id:true,name:true,status:true},orderBy:{createdAt:"asc"}}),
 getAdminUserPermissions(userId),getCommercialPermission(userId)]);
 const total=counts.reduce((a,r)=>({published:a.published+r.published,pending:a.pending+r.pending,drafts:a.drafts+r.drafts,expired:a.expired+r.expired,extra:a.extra+r.extra}),{published:0,pending:0,drafts:0,expired:0,extra:0});
 const planCap=plans[0]?plans[0].cap:10;const occupied=total.published+total.pending;const planUsed=occupied-total.extra;
 const storeCap=Math.min(storePlans[0]?.cap??1,commercial.storeCap??100);const storeUsed=storeCounts.filter(s=>s.status!=="SUSPENDED").length;
 const rows=storeCounts.map(s=>({...s,...(counts.find(c=>c.storeId===s.id)??{published:0,pending:0,drafts:0,expired:0,extra:0})}));
 const assigned=new Set(storeCounts.map(s=>s.id));const unassigned=counts.filter(c=>!c.storeId||!assigned.has(c.storeId)).reduce((a,c)=>({published:a.published+c.published,pending:a.pending+c.pending,drafts:a.drafts+c.drafts,expired:a.expired+c.expired}),{published:0,pending:0,drafts:0,expired:0});
 return {planName:plans[0]?.name??"Sans abonnement valide",planCap,planUsed,planRemaining:planCap===null?null:Math.max(0,planCap-planUsed),adminCap:permissions.listingCap,occupied,publicationBlocked:permissions.publicationBlocked,storeCreationBlocked:permissions.storeCreationBlocked,storeCap,storeUsed,storeRemaining:Math.max(0,storeCap-storeUsed),total,stores:rows,unassigned};
}
