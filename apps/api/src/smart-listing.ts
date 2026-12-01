import type {FastifyInstance} from "fastify";
import {prisma} from "@pa/database";
import {requireListingUser} from "./listing-auth.js";
import {loadAiSettings,reserveVision} from "./ai-settings.js";
import {productVision} from "./product-vision.js";
import {describeVisual} from "./visual-descriptor.js";
import {embedVisual,visualCosine,VISUAL_MODEL} from "./visual-ai.js";

type Neighbor={listingId:string;categoryId:string;categoryName:string;categorySlug:string;priceMinor:number|null;currency:string;embedding:number[]};
export async function smartListingSuggestions(photo:Buffer){
 if(!await describeVisual(photo).catch(()=>null))throw Error("invalid_photo");
 const vector=await embedVisual(photo);
 const rows=await prisma.$queryRawUnsafe<Neighbor[]>(`SELECT l.id AS "listingId",c.id AS "categoryId",c.name AS "categoryName",c.slug AS "categorySlug",l."priceMinor",l.currency,e.embedding FROM "ListingVisualEmbedding" e JOIN "ListingMedia" m ON m.id=e."mediaId" AND m."updatedAt"=e."sourceUpdatedAt" JOIN "Listing" l ON l.id=m."listingId" JOIN "Category" c ON c.id=l."categoryId" JOIN "Category" p ON p.id=c."parentId" LEFT JOIN "Category" gp ON gp.id=p."parentId" WHERE e.model=$1 AND e.embedding IS NOT NULL AND m.status='READY' AND l.status='PUBLISHED' AND l.slug IS NOT NULL AND c."isActive" AND p."isActive" AND (gp.id IS NULL OR gp."isActive") AND c.domain='GENERAL' AND NOT EXISTS (SELECT 1 FROM "Category" child WHERE child."parentId"=c.id AND child."isActive") ORDER BY m."isCover" DESC,m."createdAt" DESC LIMIT 20000`,VISUAL_MODEL);
 const nearest=new Map<string,Neighbor&{similarity:number}>();
 for(const row of rows){const similarity=visualCosine(vector,row.embedding);if(similarity<.68)continue;const prev=nearest.get(row.listingId);if(!prev||similarity>prev.similarity)nearest.set(row.listingId,{...row,similarity})}
 const matches=[...nearest.values()].sort((a,b)=>b.similarity-a.similarity).slice(0,30);
 const grouped=new Map<string,typeof matches>();for(const m of matches){const group=grouped.get(m.categoryId)??[];group.push(m);grouped.set(m.categoryId,group)}
 // Use only structured attributes from multiple very close, distinct published listings.
 const closeIds=matches.filter(m=>m.similarity>=.85).map(m=>m.listingId);
 const attrs=closeIds.length?await prisma.listingAttributeValue.findMany({where:{listingId:{in:closeIds},attribute:{key:{in:["brand","model"]}}},select:{listingId:true,valueText:true,valueJson:true,attribute:{select:{key:true,options:{select:{value:true,label:true}}}}}}):[];
 function consensus(g:typeof matches,key:string){const ids=new Set(g.filter(x=>x.similarity>=.85).map(x=>x.listingId));const values=attrs.filter(x=>ids.has(x.listingId)&&x.attribute.key===key).flatMap(x=>{const raw=x.valueText??(typeof x.valueJson==="string"?x.valueJson:"");const label=(x.attribute.options.find(o=>o.value===raw)?.label??raw).trim();return label&&label.length<=80&&!/^(autre|other|inconnu|non renseigné|sans marque|n\/a)$/i.test(label)&&!/@|https?:|[0-9]{9,}/i.test(label)?[{id:x.listingId,label}]:[]});if(new Set(values.map(v=>v.id)).size<2||new Set(values.map(v=>v.label.toLocaleLowerCase("fr"))).size!==1)return "";return values[0]!.label;}
 const candidates=[...grouped.values()].filter(g=>g[0]!.similarity>=.80||g.length>=2&&g[0]!.similarity>=.72).sort((a,b)=>(b[0]!.similarity+.025*Math.min(3,b.length))-(a[0]!.similarity+.025*Math.min(3,a.length))).slice(0,3).map(g=>{
  const top=g[0]!;const prices=g.filter(x=>x.currency==="EUR"&&x.priceMinor!==null&&x.priceMinor>0&&x.similarity>=.72).map(x=>x.priceMinor!).sort((a,b)=>a-b);
  const quantile=(p:number)=>{const index=(prices.length-1)*p,lo=Math.floor(index),hi=Math.ceil(index);return Math.round(prices[lo]!+(prices[hi]!-prices[lo]!)*(index-lo))};
  const brand=consensus(g,"brand");const model=brand?consensus(g,"model"):"";
  return {categoryId:top.categoryId,categoryName:top.categoryName,categorySlug:top.categorySlug,matchCount:g.length,localHint:brand?{brand,model}:null,price:prices.length>=5?{count:prices.length,median:quantile(.5),low:quantile(.25),high:quantile(.75)}:null};
 });
 return {mode:"clip" as const,candidates};
}
const visionLimits=new Map<string,number>();let visionActive=0;
const limits=new Map<string,{count:number;until:number}>();let active=0;
export async function registerSmartListing(app:FastifyInstance){
 app.get("/public/ai-assistant",async(_req,reply)=>{reply.header("Cache-Control","no-store");const s=await loadAiSettings();return reply.send({smartListing:s.smartListing,vision:s.vision,description:s.description})});
 app.post("/listings/ai-product-vision",{bodyLimit:5*1024*1024},async(req,reply)=>{
  reply.header("Cache-Control","no-store");const user=await requireListingUser(req,reply);if(!user)return;const s=await loadAiSettings();if(!s.smartListing||!s.vision)return reply.code(403).send({error:"vision_disabled"});
  if(req.headers["x-photo-analysis-consent"]!=="openai-v1"||!Buffer.isBuffer(req.body)||!/^image\/(jpeg|png|webp)$/.test(String(req.headers["content-type"]??"")))return reply.code(400).send({error:"invalid_photo_or_consent"});
  const now=Date.now();for(const [k,v] of visionLimits)if(v<=now)visionLimits.delete(k);if(visionActive>=2||visionLimits.has(user.id)||visionLimits.size>=10000)return reply.code(429).send({error:"vision_rate_limited"});
  visionLimits.set(user.id,now+30000);visionActive++;
  try{if(!await describeVisual(req.body).catch(()=>null))return reply.code(400).send({error:"invalid_photo"});if(!await reserveVision(s.visionDailyLimit))return reply.code(429).send({error:"vision_daily_limit"});return reply.send({suggestion:await productVision(req.body)})}catch{return reply.code(503).send({error:"vision_unavailable"})}finally{visionActive--}
 });
 app.post("/listings/ai-photo-suggestions",{bodyLimit:5*1024*1024},async(req,reply)=>{
  reply.header("Cache-Control","no-store");const user=await requireListingUser(req,reply);if(!user)return;
  if(!(await loadAiSettings()).smartListing)return reply.code(403).send({error:"smart_listing_disabled"});
  if(!Buffer.isBuffer(req.body)||!/^image\/(jpeg|png|webp|avif|heic|heif)$/.test(String(req.headers["content-type"]??"").split(";")[0]??""))return reply.code(400).send({error:"invalid_photo"});
  const now=Date.now();for(const [k,v] of limits)if(v.until<=now)limits.delete(k);const entry=limits.get(user.id)??{count:0,until:now+60_000};if(active>=2||entry.count>=5||limits.size>=10000&&!limits.has(user.id))return reply.code(429).send({error:"photo_rate_limited"});entry.count++;limits.set(user.id,entry);active++;
  try{return reply.send(await smartListingSuggestions(req.body))}catch(e){if(e instanceof Error&&e.message==="invalid_photo")return reply.code(400).send({error:"invalid_photo"});return reply.code(503).send({error:"photo_unavailable"})}finally{active--}
 });
}
