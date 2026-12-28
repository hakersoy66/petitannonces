import { createHash, randomInt, randomUUID } from "node:crypto";
import { prisma } from "@pa/database";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { enforceAuthRateLimit } from "./auth-rate-limit.js";
import { getTwilioVerifyRuntime } from "./admin-control.js";

const SESSION_COOKIE = "pa_session";
const OTP_TTL_MS = 10 * 60 * 1000;
// Existing accounts retain access; newer accounts must verify before sensitive actions.
const PHONE_VERIFICATION_REQUIRED_FROM = new Date("2026-12-06T00:42:18Z");
export function requiresPhoneVerification(createdAt:Date){return createdAt>=PHONE_VERIFICATION_REQUIRED_FROM;}
// Normal /publish submissions are allowed without SMS; unverified new sellers go to manual moderation.
// Keep the legacy /submit gate and sensitive commerce/messaging actions protected.
const phoneProtectedActions=new Set(["/listings/:id/submit","/listings/:id/promotions","/billing/stripe/extra-listing/checkout","/conversations","/conversations/:id/messages","/conversations/:id/offers","/conversations/:id/attachments/upload-direct","/pro/stores"]);
export async function phoneVerificationPreHandler(request:FastifyRequest,reply:FastifyReply){
  if(request.method!=="POST"||!phoneProtectedActions.has(request.routeOptions.url??""))return;
  const bearer=request.headers.authorization?.match(/^Bearer\s+([^\s]+)$/i)?.[1];
  const token=request.cookies[SESSION_COOKIE]??bearer;
  if(!token)return;
  const session=await prisma.session.findUnique({where:{tokenHash:sha256(token)},select:{revokedAt:true,expiresAt:true,user:{select:{id:true,createdAt:true,status:true}}}});
  if(!session||session.revokedAt||session.expiresAt<=new Date()||session.user.status!=="ACTIVE"||!requiresPhoneVerification(session.user.createdAt))return;
  const rows=await prisma.$queryRawUnsafe<Array<{verified:boolean}>>(`SELECT ("phoneVerifiedAt" IS NOT NULL AND "phone" IS NOT NULL) AS verified FROM "UserProfile" WHERE "userId"=$1 LIMIT 1`,session.user.id);
  if(!rows[0]?.verified)return reply.code(403).send({error:"phone_verification_required",message:"Vérifiez votre numéro de téléphone dans Mon compte > Sécurité pour continuer.",redirect:"/mon-compte/securite"});
}
function sha256(value:string){return createHash("sha256").update(value).digest("hex")}
function normalizePhone(value:string){const compact=value.replace(/[\s().-]/g,"");if(compact.startsWith("00"))return `+${compact.slice(2)}`;if(/^0\d{9}$/.test(compact))return `+33${compact.slice(1)}`;if(/^33\d{9}$/.test(compact))return `+${compact}`;return compact}
async function requireUser(request:FastifyRequest,reply:FastifyReply){const bearer=request.headers.authorization?.match(/^Bearer\s+([^\s]+)$/i)?.[1];const token=bearer??request.cookies[SESSION_COOKIE];if(!token){reply.code(401).send({error:"unauthenticated"});return null}const session=await prisma.session.findUnique({where:{tokenHash:sha256(token)},include:{user:{include:{profile:true}}}});if(!session||session.revokedAt||session.expiresAt<=new Date()||session.user.status!=="ACTIVE"){reply.code(401).send({error:"unauthenticated"});return null}return{session,user:session.user}}


async function twilioVerifyPost(resource:"Verifications"|"VerificationCheck",fields:Record<string,string>){
  const config=await getTwilioVerifyRuntime();
  if(!config)throw new Error("sms_provider_not_configured");
  const response=await fetch(`https://verify.twilio.com/v2/Services/${encodeURIComponent(config.serviceSid)}/${resource}`,{
    method:"POST",
    headers:{
      authorization:`Basic ${Buffer.from(`${config.username}:${config.password}`).toString("base64")}`,
      "content-type":"application/x-www-form-urlencoded",
    },
    body:new URLSearchParams(fields).toString(),
  });
  const payload=await response.json().catch(()=>({})) as {status?:unknown;code?:unknown;message?:unknown;more_info?:unknown};
  return{response,payload};
}

async function sendViaGateway(phone:string,code:string){
  const gateway=process.env.SMS_GATEWAY_URL;
  if(!gateway){if(process.env.NODE_ENV!=="production")return{mock:true};throw new Error("sms_provider_not_configured")}
  const response=await fetch(gateway,{method:"POST",headers:{"content-type":"application/json",...(process.env.SMS_GATEWAY_TOKEN?{authorization:`Bearer ${process.env.SMS_GATEWAY_TOKEN}`}:{})},body:JSON.stringify({to:phone,body:`Petit Annonces : votre code de vérification est ${code}. Il expire dans 10 minutes.`,sender:process.env.SMS_SENDER??"PetitAnnonces"})});
  if(!response.ok)throw new Error("sms_delivery_failed");
  return{mock:false};
}

async function consumeLocalChallenges(userId:string){await prisma.$executeRawUnsafe(`UPDATE "PhoneVerificationChallenge" SET "consumedAt"=(CURRENT_TIMESTAMP AT TIME ZONE 'UTC') WHERE "userId"=$1 AND "consumedAt" IS NULL`,userId)}
async function phoneUsedByOther(userId:string,phone:string){
  const rows=await prisma.$queryRawUnsafe<Array<{used:boolean}>>(`SELECT EXISTS(SELECT 1 FROM "UserProfile" WHERE "phone"=$2 AND "phoneVerifiedAt" IS NOT NULL AND "userId"<>$1) AS used`,userId,phone);
  return Boolean(rows[0]?.used);
}
async function markPhoneVerified(userId:string,phone:string){
  return prisma.$transaction(async tx=>{
    await tx.$queryRawUnsafe(`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext($1))`,"phone-verified:"+phone);
    await tx.$queryRawUnsafe(`SELECT 1 FROM "UserProfile" WHERE "userId"=$1 FOR UPDATE`,userId);
    const rows=await tx.$queryRawUnsafe<Array<{used:boolean}>>(`SELECT EXISTS(SELECT 1 FROM "UserProfile" WHERE "phone"=$2 AND "phoneVerifiedAt" IS NOT NULL AND "userId"<>$1) AS used`,userId,phone);
    if(rows[0]?.used)return false;
    await tx.$executeRawUnsafe(`UPDATE "UserProfile" SET "phone"=$2,"phoneVerifiedAt"=CURRENT_TIMESTAMP,"updatedAt"=CURRENT_TIMESTAMP WHERE "userId"=$1`,userId,phone);
    return true;
  });
}

export async function registerPhoneVerificationRoutes(app:FastifyInstance){
  app.get("/account/security",async(request,reply)=>{const auth=await requireUser(request,reply);if(!auth)return;const sessions=await prisma.session.findMany({where:{userId:auth.user.id,revokedAt:null,expiresAt:{gt:new Date()}},select:{id:true,userAgent:true,createdAt:true,lastSeenAt:true,expiresAt:true,tokenHash:true},orderBy:{lastSeenAt:"desc"},take:20});const profileRows=await prisma.$queryRawUnsafe<Array<{phone:string|null;phoneVerifiedAt:Date|null}>>(`SELECT "phone","phoneVerifiedAt" FROM "UserProfile" WHERE "userId"=$1 LIMIT 1`,auth.user.id);const profile=profileRows[0]??{phone:null,phoneVerifiedAt:null};return reply.send({security:{email:auth.user.email,emailVerified:Boolean(auth.user.emailVerifiedAt),phone:profile.phone,phoneVerified:Boolean(profile.phoneVerifiedAt&&profile.phone),phoneVerificationRequired:requiresPhoneVerification(auth.user.createdAt)&&!Boolean(profile.phoneVerifiedAt&&profile.phone),phoneVerifiedAt:profile.phoneVerifiedAt,lastLoginAt:auth.user.lastLoginAt,failedLoginAttempts:auth.user.failedLoginAttempts,lockedUntil:auth.user.lockedUntil},sessions:sessions.map(({tokenHash,...s})=>({...s,current:tokenHash===auth.session.tokenHash}))})});

  app.post("/account/phone-verification/request",async(request,reply)=>{
    const auth=await requireUser(request,reply);if(!auth)return;
    const body=z.object({phone:z.string().trim().min(8).max(24)}).safeParse(request.body);if(!body.success)return reply.code(400).send({error:"invalid_phone"});
    const phone=normalizePhone(body.data.phone);if(!/^\+[1-9]\d{7,14}$/.test(phone))return reply.code(400).send({error:"invalid_phone"});
    if(!(await enforceAuthRateLimit({request,reply,action:"phone_otp_request",identity:`${auth.user.id}:${phone}`,limit:3,windowMs:15*60*1000,blockMs:30*60*1000})))return;

    if(await phoneUsedByOther(auth.user.id,phone))return reply.code(409).send({error:"phone_already_verified"});
    if(!(await enforceAuthRateLimit({request,reply,action:"phone_otp_request_user",identity:auth.user.id,limit:5,windowMs:15*60*1000,blockMs:30*60*1000})))return;
    if(await getTwilioVerifyRuntime()){
      try{
        const {response,payload}=await twilioVerifyPost("Verifications",{To:phone,Channel:"sms"});
        if(!response.ok)return reply.code(response.status===429?429:502).send({error:response.status===429?"rate_limited":"sms_delivery_failed",status:response.status,twilioCode:payload.code??null,detail:String(payload.message??"").slice(0,220)});
        await prisma.$transaction(async tx=>{
          await tx.$executeRawUnsafe(`UPDATE "PhoneVerificationChallenge" SET "consumedAt"=(CURRENT_TIMESTAMP AT TIME ZONE 'UTC') WHERE "userId"=$1 AND "consumedAt" IS NULL`,auth.user.id);
          await tx.$executeRawUnsafe(`INSERT INTO "PhoneVerificationChallenge" ("id","userId","phone","codeHash","createdAt","expiresAt") VALUES ($1,$2,$3,$4,(CURRENT_TIMESTAMP AT TIME ZONE 'UTC'),(CURRENT_TIMESTAMP AT TIME ZONE 'UTC') + ($5::int * INTERVAL '1 millisecond'))`,randomUUID(),auth.user.id,phone,"twilio:"+randomUUID(),OTP_TTL_MS);
        });
        return reply.send({requested:true,expiresInSeconds:600});
      }catch{return reply.code(502).send({error:"sms_delivery_failed"})}
    }

    const code=String(randomInt(100000,1000000));
    let delivery:{mock:boolean};
    try{delivery=await sendViaGateway(phone,code)}catch(error){const message=error instanceof Error?error.message:"sms_delivery_failed";return reply.code(message==="sms_provider_not_configured"?503:502).send({error:message})}
    await consumeLocalChallenges(auth.user.id);
    await prisma.$executeRawUnsafe(`INSERT INTO "PhoneVerificationChallenge" ("id","userId","phone","codeHash","createdAt","expiresAt") VALUES ($1,$2,$3,$4,(CURRENT_TIMESTAMP AT TIME ZONE 'UTC'),(CURRENT_TIMESTAMP AT TIME ZONE 'UTC') + ($5::int * INTERVAL '1 millisecond'))`,randomUUID(),auth.user.id,phone,sha256(code),OTP_TTL_MS);
    return reply.send({requested:true,expiresInSeconds:600,...(delivery.mock&&process.env.NODE_ENV!=="production"?{devOtp:code}:{})});
  });

  app.post("/account/phone-verification/confirm",async(request,reply)=>{
    const auth=await requireUser(request,reply);if(!auth)return;
    const body=z.object({phone:z.string().trim().min(8).max(24),code:z.string().regex(/^\d{6}$/)}).safeParse(request.body);if(!body.success)return reply.code(400).send({error:"invalid_request"});
    const phone=normalizePhone(body.data.phone);
    if(!/^\+[1-9]\d{7,14}$/.test(phone))return reply.code(400).send({error:"invalid_phone"});
    if(await phoneUsedByOther(auth.user.id,phone))return reply.code(409).send({error:"phone_already_verified"});
    if(!(await enforceAuthRateLimit({request,reply,action:"phone_otp_confirm",identity:`${auth.user.id}:${phone}`,limit:6,windowMs:15*60*1000,blockMs:30*60*1000})))return;

    if(await getTwilioVerifyRuntime()){
      try{
        const pending=await prisma.$queryRawUnsafe<Array<{id:string}>>(`SELECT "id" FROM "PhoneVerificationChallenge" WHERE "userId"=$1 AND "phone"=$2 AND "consumedAt" IS NULL AND "expiresAt">(CURRENT_TIMESTAMP AT TIME ZONE 'UTC') AND "codeHash" LIKE 'twilio:%' ORDER BY "createdAt" DESC LIMIT 1`,auth.user.id,phone);
        if(!pending.length)return reply.code(400).send({error:"invalid_or_expired_code"});
        const {response,payload}=await twilioVerifyPost("VerificationCheck",{To:phone,Code:body.data.code});
        if(response.status===404)return reply.code(400).send({error:"invalid_or_expired_code"});
        if(!response.ok)return reply.code(response.status===429?429:502).send({error:response.status===429?"too_many_code_attempts":"sms_verification_unavailable"});
        if(payload.status!=="approved")return reply.code(400).send({error:"invalid_code"});
        await consumeLocalChallenges(auth.user.id);
        if(!(await markPhoneVerified(auth.user.id,phone)))return reply.code(409).send({error:"phone_already_verified"});
        return reply.send({verified:true,phone});
      }catch{return reply.code(502).send({error:"sms_verification_unavailable"})}
    }

    const rows=await prisma.$queryRawUnsafe<Array<{id:string;codeHash:string;attempts:number}>>(`SELECT "id","codeHash","attempts" FROM "PhoneVerificationChallenge" WHERE "userId"=$1 AND "phone"=$2 AND "consumedAt" IS NULL AND "expiresAt">(CURRENT_TIMESTAMP AT TIME ZONE 'UTC') ORDER BY "createdAt" DESC LIMIT 1`,auth.user.id,phone);
    const challenge=rows[0];if(!challenge)return reply.code(400).send({error:"invalid_or_expired_code"});
    if(challenge.attempts>=5)return reply.code(429).send({error:"too_many_code_attempts"});
    if(challenge.codeHash!==sha256(body.data.code)){await prisma.$executeRawUnsafe(`UPDATE "PhoneVerificationChallenge" SET "attempts"="attempts"+1 WHERE "id"=$1`,challenge.id);return reply.code(400).send({error:"invalid_code"})}
    if(!(await markPhoneVerified(auth.user.id,phone)))return reply.code(409).send({error:"phone_already_verified"});
    await consumeLocalChallenges(auth.user.id);
    return reply.send({verified:true,phone});
  });
}
