import {prisma} from "@pa/database";
import {z} from "zod";
export const aiSettingsSchema=z.object({smartListing:z.boolean(),vision:z.boolean(),description:z.boolean(),visionDailyLimit:z.number().int().min(1).max(200)}).strict();
export const defaultAiSettings={smartListing:true,vision:true,description:true,visionDailyLimit:30};
export async function loadAiSettings(){const rows=await prisma.$queryRawUnsafe<Array<{value:unknown}>>(`SELECT "value" FROM "AdminSetting" WHERE "key"='site.ai-assistant'`);const parsed=aiSettingsSchema.safeParse(rows[0]?.value);return parsed.success?parsed.data:defaultAiSettings}
export function visionDay(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}
export async function visionUsage(){const rows=await prisma.$queryRawUnsafe<Array<{value:unknown}>>(`SELECT "value" FROM "AdminSetting" WHERE "key"=$1`,"ai.vision.usage."+visionDay());return typeof rows[0]?.value==="number"?rows[0].value:0}
export async function reserveVision(limit:number){const rows=await prisma.$queryRawUnsafe<Array<{value:unknown}>>(`INSERT INTO "AdminSetting" ("key","value","updatedAt") VALUES ($1,'1'::jsonb,CURRENT_TIMESTAMP) ON CONFLICT ("key") DO UPDATE SET "value"=to_jsonb(("AdminSetting"."value"::text)::integer+1),"updatedAt"=CURRENT_TIMESTAMP WHERE ("AdminSetting"."value"::text)::integer<$2 RETURNING "value"`,"ai.vision.usage."+visionDay(),limit);return rows.length>0}
