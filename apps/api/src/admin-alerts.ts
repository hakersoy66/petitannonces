import {createHash} from "node:crypto";
import {z} from "zod";
type AlertQueryClient=Pick<typeof prisma,"$queryRaw">;
import {prisma} from "@pa/database";
import type {FastifyInstance} from "fastify";
import {requireAdminRoles} from "./rbac.js";
const roles=["SUPER_ADMIN","ADMIN","MODERATOR","SUPPORT","COMPLIANCE","FINANCE","MARKETING"] as const;
type Alert={key:string;count:number;urgent:number;records?:AlertRecord[]};
type AlertRecord={id:string;version:string;label:string;detail:string;href:string;urgent:boolean;caseId?:string|null;priceMinor?:number|null;currency?:string;city?:string|null;seller?:string;coverUrl?:string|null;createdAt?:string};
type AlertKey="payments"|"risk"|"listings"|"reports"|"support"|"disputes"|"emails"|"task_due";
const allKeys:AlertKey[]=["payments","risk","listings","reports","support","disputes","emails","task_due"];
async function actionableRecords(tx:AlertQueryClient,key:AlertKey,actorId:string|null=null,allTasks=true){
 if(key==="listings")return tx.$queryRaw<AlertRecord[]>`SELECT l."id" AS id,md5(l."id"||':'||l."updatedAt"::text) AS version,COALESCE(l."title",'Annonce sans titre') AS label,'Validation requise' AS detail,'/moderation' AS href,(l."updatedAt"<CURRENT_TIMESTAMP-INTERVAL '24 hours') AS urgent,(SELECT c."id" FROM "ModerationCase" c WHERE c."targetType"='LISTING' AND c."targetId"=l."id" AND c."status" NOT IN ('RESOLVED','CLOSED') ORDER BY c."priority" DESC,c."createdAt" ASC LIMIT 1) AS "caseId",l."priceMinor" AS "priceMinor",l."currency" AS "currency",l."city" AS "city",l."createdAt" AS "createdAt",COALESCE(bp."tradeName",up."displayName",u."email") AS "seller",(SELECT m."publicUrl" FROM "ListingMedia" m WHERE m."listingId"=l."id" AND m."status"='READY' AND m."publicUrl" IS NOT NULL ORDER BY m."isCover" DESC,m."sortOrder" ASC,m."createdAt" ASC LIMIT 1) AS "coverUrl" FROM "Listing" l JOIN "User" u ON u."id"=l."sellerId" LEFT JOIN "UserProfile" up ON up."userId"=u."id" LEFT JOIN "BusinessProfile" bp ON bp."userId"=u."id" WHERE l."status"='PENDING' ORDER BY l."createdAt" ASC`;
 if(key==="reports")return tx.$queryRaw<AlertRecord[]>`SELECT id,md5(id||':'||"updatedAt"::text) AS version,reason::text AS label,'Signalement ouvert' AS detail,'/moderation' AS href,FALSE AS urgent FROM "TrustReport" WHERE status NOT IN ('DISMISSED','CLOSED')`;
 if(key==="support")return tx.$queryRaw<AlertRecord[]>`SELECT id,md5(id||':'||"lastMessageAt"::text||':'||status::text||':'||priority::text) AS version,reference AS label,subject AS detail,'/support/'||id AS href,(priority IN ('HIGH','URGENT') OR "lastMessageAt"<CURRENT_TIMESTAMP-INTERVAL '24 hours') AS urgent FROM "SupportTicket" WHERE status IN ('OPEN','PENDING_INTERNAL')`;
 if(key==="disputes")return tx.$queryRaw<AlertRecord[]>`SELECT id,md5(id||':'||"updatedAt"::text) AS version,'Litige' AS label,'Dossier non résolu' AS detail,'/finance' AS href,TRUE AS urgent FROM "MarketplaceDispute" WHERE status NOT IN ('RESOLVED_BUYER','RESOLVED_SELLER','CLOSED')`;
 if(key==="emails")return tx.$queryRaw<AlertRecord[]>`SELECT id,md5(id||':'||"updatedAt"::text) AS version,'E-mail non envoyé' AS label,"eventKind" AS detail,'/notifications' AS href,FALSE AS urgent FROM "NotificationDeliveryOutbox" WHERE channel='EMAIL' AND status='FAILED' AND "updatedAt">=CURRENT_TIMESTAMP-INTERVAL '24 hours'`;
 if(key==="task_due")return tx.$queryRaw<AlertRecord[]>`SELECT id,md5(id||':'||revision::text) AS version,title AS label,'Échéance proche ou dépassée' AS detail,'/tasks' AS href,("dueAt"<NOW()) AS urgent FROM "AdminTask" WHERE status IN ('OPEN','IN_PROGRESS') AND "dueAt"<=NOW()+INTERVAL '1 hour' AND (${allTasks} OR "assigneeId"=${actorId})`;
 if(key==="payments")return tx.$queryRaw<AlertRecord[]>`
 SELECT DISTINCT ON (o.id) o.id AS id,md5(p.id||':'||p."updatedAt"::text) AS version,COALESCE(o."orderNumber",o.id) AS label,'Paiement échoué' AS detail,'/finance' AS href,FALSE AS urgent
 FROM "MarketplacePayment" p JOIN "MarketplaceOrder" o ON o.id=p."orderId"
 WHERE p."status"='FAILED' AND p."updatedAt">=CURRENT_TIMESTAMP-INTERVAL '24 hours' AND o."status"='PENDING_PAYMENT'
 AND NOT EXISTS(SELECT 1 FROM "MarketplacePayment" n WHERE n."orderId"=p."orderId" AND n."updatedAt">p."updatedAt" AND n."status" IN ('AUTHORIZED','CAPTURED'))
 ORDER BY o.id,p."updatedAt" DESC,p.id DESC`;
 return tx.$queryRaw<AlertRecord[]>`
 SELECT p."userId" AS id,md5(p.score::text||':'||p.level::text||':'||p.signals::text||':'||COALESCE(p."lastEventAt"::text,'')) AS version,
 COALESCE(NULLIF(up."displayName",''),u."email") AS label,
 ('Score de risque : '||p.score::text||'/100') AS detail,'/risk' AS href,(p.level='CRITICAL') AS urgent
 FROM "UserRiskProfile" p JOIN "User" u ON u.id=p."userId" LEFT JOIN "UserProfile" up ON up."userId"=p."userId"
 WHERE u."status"='ACTIVE' AND p.level IN ('HIGH','CRITICAL')`;
}
async function actionableAlert(tx:AlertQueryClient,key:AlertKey,actorId:string|null=null,allTasks=true):Promise<Alert>{
 const records=await actionableRecords(tx,key,actorId,allTasks);
 const acknowledged=await tx.$queryRaw<Array<{recordId:string;version:string}>>`SELECT "recordId","version" FROM "AdminAlertAcknowledgement" WHERE "alertKey"=${key}`;
 const done=new Map(acknowledged.map(r=>[r.recordId,r.version]));
 const remaining=records.filter(r=>done.get(r.id)!==r.version).sort((a,b)=>Number(b.urgent)-Number(a.urgent));
 return {key,count:remaining.length,urgent:remaining.filter(r=>r.urgent).length,records:remaining.slice(0,100)};
}
export async function registerAdminAlertRoutes(app:FastifyInstance){
 await prisma.$executeRaw`CREATE TABLE IF NOT EXISTS "AdminAlertAcknowledgement" ("alertKey" TEXT NOT NULL,"recordId" TEXT NOT NULL,"version" TEXT NOT NULL,"actorUserId" TEXT NOT NULL,"acknowledgedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY("alertKey","recordId"))`;
 // Owner-requested, one-time cleanup of notification snapshots only.
 // Keep operational records and security decisions unchanged. A new version is visible again.
 await prisma.$transaction(async tx=>{
  const marker=await tx.$queryRaw<Array<{recordId:string}>>`INSERT INTO "AdminAlertAcknowledgement" ("alertKey","recordId","version","actorUserId") VALUES ('system_reset','2026-12-06-owner-cleanup','1','system:owner-requested-cleanup') ON CONFLICT ("alertKey","recordId") DO NOTHING RETURNING "recordId"`;
  if(!marker.length)return;
  for(const key of allKeys){
   const records=await actionableRecords(tx,key);
   if(records.length)await tx.$executeRaw`INSERT INTO "AdminAlertAcknowledgement" ("alertKey","recordId","version","actorUserId") SELECT ${key},r.id,r.version,'system:owner-requested-cleanup' FROM unnest(${records.map(r=>r.id)}::text[],${records.map(r=>r.version)}::text[]) AS r(id,version) ON CONFLICT ("alertKey","recordId") DO UPDATE SET "version"=EXCLUDED."version","actorUserId"=EXCLUDED."actorUserId","acknowledgedAt"=CURRENT_TIMESTAMP`;
  }
 },{timeout:30000});
 app.post("/admin/alerts/acknowledge",{preHandler:requireAdminRoles([...roles])},async(request,reply)=>{
  const body=z.object({key:z.enum(["payments","risk"]),id:z.string().min(1).max(200),version:z.string().regex(/^[a-f0-9]{32}$/)}).safeParse(request.body);
  if(!body.success)return reply.code(400).send({error:"invalid_request"});
  const token=request.cookies.pa_session;
  if(!token)return reply.code(401).send({error:"unauthorized"});
  const session=await prisma.session.findUnique({where:{tokenHash:createHash("sha256").update(token).digest("hex")},select:{userId:true,user:{select:{roles:{select:{role:true}}}}}});
  if(!session)return reply.code(401).send({error:"unauthorized"});
  const {key,id,version}=body.data;
  const allowed=key==="payments"?["SUPER_ADMIN","ADMIN","FINANCE","SUPPORT"]:["SUPER_ADMIN","ADMIN","MODERATOR","COMPLIANCE"];
  if(!session.user.roles.some(r=>allowed.includes(r.role)))return reply.code(403).send({error:"forbidden"});
  const result=await prisma.$transaction(async tx=>{
   const current=(await actionableRecords(tx,key)).find(r=>r.id===id);
   if(!current||current.version!==version)return false;
   await tx.$executeRaw`INSERT INTO "AdminAlertAcknowledgement" ("alertKey","recordId","version","actorUserId") VALUES (${key},${id},${version},${session.userId}) ON CONFLICT ("alertKey","recordId") DO UPDATE SET "version"=EXCLUDED."version","actorUserId"=EXCLUDED."actorUserId","acknowledgedAt"=CURRENT_TIMESTAMP`;
   return true;
  },{timeout:10000});
  if(!result)return reply.code(409).send({error:"alert_changed"});
  return reply.send({acknowledged:true});
 });
 app.get("/admin/alerts",{preHandler:requireAdminRoles([...roles])},async(request,reply)=>{
  const token=request.cookies.pa_session;
  if(!token)return reply.code(401).send({error:"unauthorized"});
  const session=await prisma.session.findUnique({where:{tokenHash:createHash("sha256").update(token).digest("hex")},select:{userId:true,user:{select:{roles:{select:{role:true}}}}}});
  if(!session)return reply.code(401).send({error:"unauthorized"});
  const assigned=session.user.roles.map(r=>r.role);
  const allow=(...extra:string[])=>assigned.some(r=>["SUPER_ADMIN","ADMIN",...extra].includes(r));
  const results=await prisma.$transaction(async tx=>{
   await tx.$executeRaw`SET LOCAL statement_timeout='5000ms'`;
   const alerts:Alert[]=[];
   if(allow("MODERATOR","SUPPORT","COMPLIANCE")){
    alerts.push(await actionableAlert(tx,"listings"),await actionableAlert(tx,"reports"));
   }
   if(allow("SUPPORT")){
    alerts.push(await actionableAlert(tx,"support"));
   }
   if(allow("FINANCE","SUPPORT")){
    alerts.push(await actionableAlert(tx,"payments"));
    alerts.push(await actionableAlert(tx,"disputes"));
   }
   if(allow("MARKETING","SUPPORT")){
    alerts.push(await actionableAlert(tx,"emails"));
   }
   if(allow("MODERATOR","COMPLIANCE")){
    alerts.push(await actionableAlert(tx,"risk"));
   }
   const actorId=session.userId;
   alerts.push(await actionableAlert(tx,"task_due",actorId,allow()));
   return alerts;
  },{timeout:10000});
  return reply.header("Cache-Control","no-store").send({alerts:results.filter(a=>a.count>0),total:results.reduce((n,a)=>n+a.count,0),generatedAt:new Date().toISOString()});
 });
}
