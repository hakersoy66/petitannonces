import type {FastifyInstance} from "fastify";
import {prisma} from "@pa/database";
import {describeVisual,visualDistance,type VisualDescriptor} from "./visual-descriptor.js";
import {embedVisual,visualCosine,VISUAL_MODEL} from "./visual-ai.js";
import {enrichItems} from "./search.js";
const limits=new Map<string,{count:number;until:number}>();let active=0;
export async function registerVisualSearch(app:FastifyInstance){
 app.post("/search/photo",{bodyLimit:5*1024*1024,onRequest:async(req,reply)=>{
  reply.header("Cache-Control","no-store");
  const now=Date.now();for(const [k,v] of limits)if(v.until<=now)limits.delete(k);
  if(limits.size>=10000&&!limits.has(req.ip))return reply.code(429).send({error:"photo_rate_limited"});
  const entry=limits.get(req.ip)??{count:0,until:now+60_000};if(entry.count>=6)return reply.code(429).send({error:"photo_rate_limited"});entry.count++;limits.set(req.ip,entry);
 }},async(req,reply)=>{
  if(!Buffer.isBuffer(req.body)||!/^image\/(jpeg|png|webp|avif|heic|heif)$/.test(String(req.headers["content-type"]??"").split(";")[0]??""))return reply.code(400).send({error:"invalid_photo"});
  if(active>=3)return reply.code(429).send({error:"photo_busy"});active++;
  try{
   const query=await describeVisual(req.body).catch(()=>null);if(!query)return reply.code(400).send({error:"invalid_photo"});
   const vector=await embedVisual(req.body).catch(()=>null);
   const rows=await prisma.$queryRawUnsafe<Array<{listingId:string;mediaId:string;descriptor:VisualDescriptor|null;embedding:number[]|null}>>(`SELECT m."listingId",m.id AS "mediaId",v.descriptor,CASE WHEN $2::boolean THEN e.embedding ELSE NULL END AS embedding FROM "ListingMedia" m JOIN "Listing" l ON l.id=m."listingId" LEFT JOIN "ListingVisualIndex" v ON v."mediaId"=m.id AND v."sourceUpdatedAt"=m."updatedAt" AND v.version=1 LEFT JOIN "ListingVisualEmbedding" e ON e."mediaId"=m.id AND e."sourceUpdatedAt"=m."updatedAt" AND e.model=$1 WHERE m.status='READY' AND l.status='PUBLISHED' AND l.slug IS NOT NULL AND (v.descriptor IS NOT NULL OR ($2::boolean AND e.embedding IS NOT NULL)) ORDER BY m."isCover" DESC,m."createdAt" DESC LIMIT 20000`,VISUAL_MODEL,Boolean(vector));
   if(!rows.length)return reply.code(503).send({error:"photo_index_preparing"});
   const aiIndexed=vector?rows.filter(r=>Array.isArray(r.embedding)).length:0;
   const matches=new Map<string,{score:number;mediaId:string;match:string}>();
   for(const row of rows){const distance=row.descriptor?visualDistance(query,row.descriptor):1;const cosine=vector&&row.embedding?visualCosine(vector,row.embedding):-1;let score:number,match:string;
    if(distance<.12){score=1.1-distance;match="close"}
    else if(cosine>=.65){score=cosine*.92+(1-distance)*.08;match=cosine>=.85?"ai_close":"ai_similar"}
    else if(cosine===-1&&distance<=.29){score=(1-distance)*.7;match="similar"}
    else continue;
    const old=matches.get(row.listingId);if(!old||score>old.score)matches.set(row.listingId,{score,mediaId:row.mediaId,match});}
   const ids=[...matches].sort((a,b)=>b[1].score-a[1].score).slice(0,24).map(([id])=>id);
   const listings=await prisma.listing.findMany({where:{id:{in:ids},status:"PUBLISHED",slug:{not:null}},select:{id:true,sellerId:true,slug:true,title:true,priceMinor:true,currency:true,city:true,category:{select:{name:true,slug:true,domain:true}},vehicle:{select:{modelYear:true,mileageKm:true,fuel:true}},property:{select:{surfaceM2:true,rooms:true,transactionType:true}}}});
   const enriched=await enrichItems(listings);const byId=new Map(enriched.map(x=>[x.id,x]));
   return reply.send({items:ids.flatMap(id=>{const item=byId.get(id),match=matches.get(id);return item&&match?[{...item,imageUrl:`/api/media/watermark/${encodeURIComponent(match.mediaId)}`,match:match.match}]:[]}),indexedPhotos:rows.length,aiIndexedPhotos:aiIndexed,mode:aiIndexed>0?"ai":"visual"});
  }catch(reqError){req.log.warn({type:"visual_search_error"},"Visual search unavailable");return reply.code(503).send({error:"photo_unavailable"})}finally{active--}
 });
}
