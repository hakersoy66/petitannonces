import { createHash } from "node:crypto";
import { prisma } from "@pa/database";
import type { FastifyReply, FastifyRequest } from "fastify";

function sha256(value:string){return createHash("sha256").update(value).digest("hex")}
// Fastify resolves request.ip using ONLY the trusted local Nginx hop.
// Do not read X-Forwarded-For directly: its leftmost address is client-controlled.
function clientIp(request:FastifyRequest){return (request.ip||"unknown").slice(0,120)}

export async function enforceAuthRateLimit(args:{request:FastifyRequest;reply:FastifyReply;action:string;identity?:string;limit:number;windowMs:number;blockMs?:number;keyScope?:"pair"|"identity"|"ip"}){
  // keyScope: "pair" (defaut, IP+identite), "identity" (plafond global par identite,
  // insensible aux changements d'IP) ou "ip" (plafond global par IP).
  const subject=args.keyScope==="identity"?(args.identity??"").trim().toLowerCase():args.keyScope==="ip"?clientIp(args.request):`${clientIp(args.request)}|${(args.identity??"").trim().toLowerCase()}`;
  const keyHash=sha256(subject);
  // Keep duration calculations in PostgreSQL, where these naive timestamps are created.
  // JavaScript Date serialization uses UTC and previously disagreed with the DB clock.
  const rows=await prisma.$queryRawUnsafe<Array<{count:number;elapsedMs:number;retryAfterSeconds:number|null}>>(`SELECT "count",(EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP::timestamp-"windowStartedAt"))*1000)::double precision AS "elapsedMs",CEIL(EXTRACT(EPOCH FROM ("blockedUntil"-CURRENT_TIMESTAMP::timestamp)))::int AS "retryAfterSeconds" FROM "AuthRateLimit" WHERE "action"=$1 AND "keyHash"=$2 LIMIT 1`,args.action,keyHash);
  const row=rows[0];
  if(row?.retryAfterSeconds!=null&&row.retryAfterSeconds>0){const retryAfter=row.retryAfterSeconds;args.reply.header("Retry-After",String(retryAfter)).code(429).send({error:"rate_limited",retryAfterSeconds:retryAfter});return false}
  const windowExpired=!row||row.elapsedMs>=args.windowMs;
  const nextCount=windowExpired?1:(row.count+1);
  const blockMs=nextCount>args.limit?(args.blockMs??args.windowMs):null;
  if(!row){await prisma.$executeRawUnsafe(`INSERT INTO "AuthRateLimit" ("action","keyHash","count","windowStartedAt","blockedUntil","updatedAt") VALUES ($1,$2,$3,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP + ($4::bigint * INTERVAL '1 millisecond'),CURRENT_TIMESTAMP)`,args.action,keyHash,nextCount,blockMs)}
  else if(windowExpired){await prisma.$executeRawUnsafe(`UPDATE "AuthRateLimit" SET "count"=1,"windowStartedAt"=CURRENT_TIMESTAMP,"blockedUntil"=NULL,"updatedAt"=CURRENT_TIMESTAMP WHERE "action"=$1 AND "keyHash"=$2`,args.action,keyHash)}
  else{await prisma.$executeRawUnsafe(`UPDATE "AuthRateLimit" SET "count"=$3,"blockedUntil"=CURRENT_TIMESTAMP + ($4::bigint * INTERVAL '1 millisecond'),"updatedAt"=CURRENT_TIMESTAMP WHERE "action"=$1 AND "keyHash"=$2`,args.action,keyHash,nextCount,blockMs)}
  if(blockMs!==null){const retryAfter=Math.max(1,Math.ceil(blockMs/1000));args.reply.header("Retry-After",String(retryAfter)).code(429).send({error:"rate_limited",retryAfterSeconds:retryAfter});return false}
  return true
}

export async function clearAuthRateLimit(action:string,request:FastifyRequest,identity?:string){const keyHash=sha256(`${clientIp(request)}|${(identity??"").trim().toLowerCase()}`);await prisma.$executeRawUnsafe(`DELETE FROM "AuthRateLimit" WHERE "action"=$1 AND "keyHash"=$2`,action,keyHash)}
