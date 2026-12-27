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
  // One atomic upsert serializes concurrent requests on the same key. The
  // timestamps remain in PostgreSQL's local clock for existing counters.
  const rows=await prisma.$queryRawUnsafe<Array<{retryAfterSeconds:number|null}>>(`
    INSERT INTO "AuthRateLimit" AS r ("action","keyHash","count","windowStartedAt","blockedUntil","updatedAt")
    VALUES ($1,$2,1,CURRENT_TIMESTAMP::timestamp,NULL,CURRENT_TIMESTAMP::timestamp)
    ON CONFLICT ("action","keyHash") DO UPDATE SET
      "count"=CASE
        WHEN r."blockedUntil">CURRENT_TIMESTAMP::timestamp THEN r."count"
        WHEN r."windowStartedAt"+($3::bigint*INTERVAL '1 millisecond')<=CURRENT_TIMESTAMP::timestamp THEN 1
        ELSE r."count"+1 END,
      "windowStartedAt"=CASE
        WHEN r."blockedUntil">CURRENT_TIMESTAMP::timestamp THEN r."windowStartedAt"
        WHEN r."windowStartedAt"+($3::bigint*INTERVAL '1 millisecond')<=CURRENT_TIMESTAMP::timestamp THEN CURRENT_TIMESTAMP::timestamp
        ELSE r."windowStartedAt" END,
      "blockedUntil"=CASE
        WHEN r."blockedUntil">CURRENT_TIMESTAMP::timestamp THEN r."blockedUntil"
        WHEN r."windowStartedAt"+($3::bigint*INTERVAL '1 millisecond')<=CURRENT_TIMESTAMP::timestamp THEN NULL
        WHEN r."count"+1>$4::int THEN CURRENT_TIMESTAMP::timestamp+($5::bigint*INTERVAL '1 millisecond')
        ELSE NULL END,
      "updatedAt"=CASE WHEN r."blockedUntil">CURRENT_TIMESTAMP::timestamp THEN r."updatedAt" ELSE CURRENT_TIMESTAMP::timestamp END
    RETURNING CEIL(EXTRACT(EPOCH FROM ("blockedUntil"-CURRENT_TIMESTAMP::timestamp)))::int AS "retryAfterSeconds"`,
    args.action,keyHash,args.windowMs,args.limit,args.blockMs??args.windowMs);
  const retryAfter=rows[0]?.retryAfterSeconds;
  if(retryAfter!=null&&retryAfter>0){args.reply.header("Retry-After",String(retryAfter)).code(429).send({error:"rate_limited",retryAfterSeconds:retryAfter});return false}
  return true
}

export async function clearAuthRateLimit(action:string,request:FastifyRequest,identity?:string){const keyHash=sha256(`${clientIp(request)}|${(identity??"").trim().toLowerCase()}`);await prisma.$executeRawUnsafe(`DELETE FROM "AuthRateLimit" WHERE "action"=$1 AND "keyHash"=$2`,action,keyHash)}
