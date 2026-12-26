import { createHash, randomBytes } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { prisma } from "@pa/database";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { enforceAuthRateLimit } from "./auth-rate-limit.js";
import { verifyTurnstileToken } from "./registration-guards.js";
import { nativePasswordResetActionUrl, passwordResetActionUrl, queueTransactionalEmail } from "./transactional-email.js";

const RESET_TTL_MS=1000*60*30;
function sha256(value:string){return createHash("sha256").update(value).digest("hex")}function newOpaqueToken(bytes=32){return randomBytes(bytes).toString("base64url")}
async function hashPassword(password:string){return hash(password,{algorithm:2,memoryCost:19456,timeCost:2,parallelism:1})}

export async function registerAuthRecoveryRoutes(app:FastifyInstance){
 app.post("/auth/forgot-password",async(request,reply)=>{
  const body=z.object({email:z.string().trim().toLowerCase().email(),client:z.enum(["WEB","NATIVE"]).default("WEB"),turnstileToken:z.string().optional()}).safeParse(request.body);
  if(!body.success)return reply.code(400).send({error:"invalid_request"});
  // Plafond global par IP (tous e-mails confondus) : coupe les balayages automatises
  // qui repartissent leurs demandes sur de nombreuses adresses.
  if(!await enforceAuthRateLimit({request,reply,action:"FORGOT_PASSWORD_IP",limit:20,windowMs:15*60*1000,blockMs:15*60*1000,keyScope:"ip"}))return;
  // EXEMPTION TURNSTILE (volontaire) : le client natif (Expo) envoie client:"NATIVE" et ne
  // peut pas produire de jeton Turnstile (aucun widget embarque dans l'application mobile).
  // Le parcours WEB (client:"WEB", valeur par defaut) exige un jeton verifie cote serveur,
  // AVANT toute recherche de compte, pour ne devoiler aucune information (enumeration).
  // Ne pas etendre l'exigence au natif sans d'abord livrer un jeton cote application mobile.
  // Les plafonds globaux (IP + e-mail) et le controle de statut ci-dessous valent pour les deux parcours.
  if(body.data.client!=="NATIVE"&&!await verifyTurnstileToken(body.data.turnstileToken,request.ip))return reply.code(400).send({error:"turnstile_failed"});
  if(!await enforceAuthRateLimit({request,reply,action:"FORGOT_PASSWORD",identity:body.data.email,limit:3,windowMs:15*60*1000,blockMs:15*60*1000}))return;
  // Plafond global par e-mail : insensible aux changements d'IP de l'expediteur.
  if(!await enforceAuthRateLimit({request,reply,action:"FORGOT_PASSWORD_EMAIL",identity:body.data.email,limit:5,windowMs:60*60*1000,blockMs:60*60*1000,keyScope:"identity"}))return;
  const user=await prisma.user.findUnique({where:{email:body.data.email}});
  if(!user)return reply.send({requested:true});
  // Aucun jeton ni e-mail pour un compte supprime ou suspendu ; la reponse reste
  // identique ({requested:true}) pour ne pas devoiler le statut du compte.
  if(user.status==="DELETED"||user.status==="SUSPENDED")return reply.send({requested:true});
  const token=newOpaqueToken();
  await prisma.passwordResetToken.updateMany({where:{userId:user.id,usedAt:null},data:{usedAt:new Date()}});
  await prisma.passwordResetToken.create({data:{userId:user.id,tokenHash:sha256(token),expiresAt:new Date(Date.now()+RESET_TTL_MS)}});
  await queueTransactionalEmail({userId:user.id,eventKind:"AUTH_PASSWORD_RESET",title:"R\u00e9initialisez votre mot de passe",body:"Vous avez demand\u00e9 la r\u00e9initialisation de votre mot de passe Petit Annonces. Ce lien est valable 30 minutes. Si vous n\u2019\u00eates pas \u00e0 l\u2019origine de cette demande, ignorez cet e-mail.",actionUrl:body.data.client==="NATIVE"?nativePasswordResetActionUrl(token):passwordResetActionUrl(token),metadata:{purpose:"PASSWORD_RESET",client:body.data.client}});
  return reply.send({requested:true,cooldownSeconds:300,...(process.env.NODE_ENV!=="production"?{devResetToken:token}:{})});
 });
 app.post("/auth/reset-password",async(request,reply)=>{const body=z.object({token:z.string().min(20),password:z.string().min(10).max(128)}).safeParse(request.body);if(!body.success)return reply.code(400).send({error:"invalid_request"});if(!await enforceAuthRateLimit({request,reply,action:"RESET_PASSWORD",limit:10,windowMs:15*60*1000,blockMs:15*60*1000}))return;const record=await prisma.passwordResetToken.findUnique({where:{tokenHash:sha256(body.data.token)}});if(!record||record.usedAt||record.expiresAt<=new Date())return reply.code(400).send({error:"invalid_or_expired_token"});const passwordHash=await hashPassword(body.data.password);await prisma.$transaction([prisma.passwordResetToken.update({where:{id:record.id},data:{usedAt:new Date()}}),prisma.user.update({where:{id:record.userId},data:{passwordHash,failedLoginAttempts:0,lockedUntil:null}}),prisma.session.updateMany({where:{userId:record.userId,revokedAt:null},data:{revokedAt:new Date()}})]);await queueTransactionalEmail({userId:record.userId,eventKind:"AUTH_PASSWORD_CHANGED",title:"Votre mot de passe a été modifié",body:"Le mot de passe de votre compte Petit Annonces vient d’être modifié. Toutes les anciennes sessions ont été déconnectées.",actionUrl:"/connexion",metadata:{purpose:"PASSWORD_CHANGED"}});return reply.send({reset:true})})
}
